import { BadRequestException, Injectable, Logger, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CreatePaymentDto } from './create-payment.dto';
import { Prisma } from '../generated/prisma/client.js';
import { UpdatePaymentDto } from './update-payment.dto';

// Situação da cobrança: 0 pendente, 1 paga, 2 excluída.
const STATUS_PAGA = 1;
const STATUS_EXCLUIDA = 2;

const TENTATIVAS_NOTIFICACAO = 3;
const TIMEOUT_NOTIFICACAO_MS = 5000;

@Injectable()
export class PaymentService {
    private readonly logger = new Logger(PaymentService.name);

    constructor(private readonly prisma: PrismaService) { }

    async criarPagamento(dto: CreatePaymentDto) {
        const cobranca = await this.prisma.charge.findUnique({
            where: {
                cobranca_id: BigInt(dto.cobranca_id),
            },
        });

        if (!cobranca) {
            throw new NotFoundException(`Cobrança com ID ${dto.cobranca_id} não encontrada.`);
        }

        const pagamento = await this.prisma.payment.create({
            data: {
                usuario_id: dto.usuario_id != null ? BigInt(dto.usuario_id) : undefined,

                cobranca_id: BigInt(dto.cobranca_id),

                pagamento_forma: dto.pagamento_forma,

                pagamento_valor: dto.pagamento_valor != null ? new Prisma.Decimal(dto.pagamento_valor) : undefined,

                pagamento_pago_em: dto.pagamento_pago_em != null ? new Date(dto.pagamento_pago_em) : undefined,

                pagamento_transacao_externa_id: dto.pagamento_transacao_externa_id,

                pagamento_status: dto.pagamento_status,

            }
        });

        await this.atualizarSituacaoDaCobranca(cobranca.cobranca_id);

        return pagamento;
    }

    lista() {
        return this.prisma.payment.findMany({
            where: {
                pagamento_status: {
                    not: 2,
                },
            },
            orderBy: {
                pagamento_id: 'asc',
            },
        });
    }

    async buscaPorPagamentoId(id: number) {
        const pagamento = await this.prisma.payment.findUnique({
            where: {
                pagamento_id: BigInt(id),
            },
        });

        if (!pagamento) {
            throw new NotFoundException(`Pagamento com ID ${id} não encontrado.`);
        }

        return pagamento;
    }

    async buscarPorCobrancaId(cobranca_id: number) {
        const pagamentos = await this.prisma.payment.findMany({
            where: {
                cobranca_id: BigInt(cobranca_id),
                pagamento_status: {
                    not: 2,
                },
            },
            orderBy: {
                pagamento_id: 'asc',
            },
        });

        if (pagamentos.length === 0) {
            throw new NotFoundException(`Não foi encontrado pagamento para a cobrança com ID ${cobranca_id}`);
        }
        return pagamentos;
    }

    async atualizarPagamento(id: number, dto: UpdatePaymentDto) {
        const pagamento = await this.buscaPorPagamentoId(id);

        if (pagamento.pagamento_status === 2) {
            throw new BadRequestException('Não é possível atualizar um pagamento excluído.');
        }

        if (dto.cobranca_id !== undefined) {
            const cobranca = await this.prisma.charge.findUnique({
                where: {
                    cobranca_id: BigInt(dto.cobranca_id),
                },
            });

            if (!cobranca) {
                throw new NotFoundException(
                    `Cobrança com ID ${dto.cobranca_id} não encontrada.`,
                );
            }
        }

        return this.prisma.payment.update({
            where: {
                pagamento_id: BigInt(id),
            },
            data: {
                usuario_id: dto.usuario_id !== undefined ? dto.usuario_id === null ? null : BigInt(dto.usuario_id) : undefined,

                cobranca_id: dto.cobranca_id !== undefined ? BigInt(dto.cobranca_id) : undefined,

                pagamento_forma: dto.pagamento_forma,

                pagamento_valor: dto.pagamento_valor !== undefined ? dto.pagamento_valor === null ? null : new Prisma.Decimal(dto.pagamento_valor) : undefined,

                pagamento_pago_em: dto.pagamento_pago_em !== undefined ? dto.pagamento_pago_em === null ? null : new Date(dto.pagamento_pago_em) : undefined,

                pagamento_transacao_externa_id: dto.pagamento_transacao_externa_id,

                pagamento_status: dto.pagamento_status,
            },
        });
    }

    async removerPagamento(id: number) {
        const pagamento = await this.buscaPorPagamentoId(id);

        if (pagamento.pagamento_status === 2) {
            throw new BadRequestException(
                'Este pagamento já foi excluído.',
            );
        }

        return this.prisma.payment.update({
            where: {
                pagamento_id: BigInt(id),
            },
            data: {
                pagamento_status: 2,
            },
        });
    }

    /**
     * Marca a cobrança como paga quando a soma dos pagamentos atinge o total
     * e avisa a reserva. Não faz nada se a cobrança já estiver paga ou excluída.
     */
    private async atualizarSituacaoDaCobranca(cobrancaId: bigint) {
        const cobranca = await this.prisma.charge.findUnique({
            where: { cobranca_id: cobrancaId },
        });

        if (!cobranca || cobranca.cobranca_status === STATUS_PAGA || cobranca.cobranca_status === STATUS_EXCLUIDA) {
            return;
        }

        const pagamentos = await this.prisma.payment.findMany({
            where: {
                cobranca_id: cobrancaId,
                pagamento_status: { not: 2 },
            },
        });

        const totalPago = pagamentos.reduce(
            (soma, pagamento) => soma.plus(pagamento.pagamento_valor ?? 0),
            new Prisma.Decimal(0),
        );

        if (totalPago.lt(cobranca.cobranca_valor_total)) {
            return;
        }

        await this.prisma.charge.update({
            where: { cobranca_id: cobrancaId },
            data: {
                cobranca_status: STATUS_PAGA,
                cobranca_atualizado: new Date(),
            },
        });

        await this.notificarReserva(cobranca.reserva_id, cobranca.cobranca_id, totalPago);
    }

    /**
     * Avisa a Reserva que o pagamento foi confirmado.
     * Tenta de novo em erros de rede ou 5xx. Se todas as tentativas falharem,
     * registra o erro: o reprocessamento ainda não está implementado.
     */
    private async notificarReserva(reservaId: bigint, cobrancaId: bigint, valorPago: InstanceType<typeof Prisma.Decimal>) {
        const url = `${process.env.RESERVA_URL ?? 'http://localhost:7543'}/reservas/${reservaId}/pagamento-confirmado`;
        const corpo = JSON.stringify({
            cobranca_id: Number(cobrancaId),
            valor_pago: Number(valorPago.toFixed(2)),
        });

        for (let tentativa = 1; tentativa <= TENTATIVAS_NOTIFICACAO; tentativa++) {
            try {
                const resposta = await fetch(url, {
                    method: 'POST',
                    headers: {
                        'Content-Type': 'application/json',
                        'X-Service-Token': process.env.SERVICE_TOKEN ?? '',
                    },
                    body: corpo,
                    signal: AbortSignal.timeout(TIMEOUT_NOTIFICACAO_MS),
                });

                if (resposta.status < 500) {
                    if (!resposta.ok) {
                        this.logger.error(`Reserva ${reservaId} recusou a confirmação de pagamento (HTTP ${resposta.status}).`);
                    }
                    return;
                }
            } catch {
                // Erro de rede ou timeout: tenta de novo.
            }

            await new Promise((resolve) => setTimeout(resolve, 1000 * tentativa));
        }

        this.logger.error(
            `Não foi possível notificar a reserva ${reservaId} sobre o pagamento da cobrança ${cobrancaId}. Reprocessamento pendente.`,
        );
    }
}
