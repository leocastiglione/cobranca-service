import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CreateChargeDto } from './create-charge.dto';
import { Prisma } from '../generated/prisma/browser';
import { UpdateChargeDto } from './update-charge.dto';

// Situação da cobrança: 0 pendente, 1 paga, 2 excluída.
const STATUS_EXCLUIDA = 2;

@Injectable()
export class ChargeService {
    constructor(private readonly prisma: PrismaService) { }

    async criarCobranca(dto: CreateChargeDto) {
        const base = new Prisma.Decimal(dto.cobranca_valor_base);
        const adicional = new Prisma.Decimal(dto.cobranca_valor_adicional ?? 0);
        const desconto = new Prisma.Decimal(dto.cobranca_valor_desconto ?? 0);
        const total = base.plus(adicional).minus(desconto);

        if (total.isNegative()) {
            throw new BadRequestException("O valor total da cobrança não pode ser negativo.");
        }

        const agora = new Date();

        return this.prisma.charge.create({
            data: {
                reserva_id: BigInt(dto.reserva_id),
                cobranca_valor_base: base,
                cobranca_valor_adicional: adicional,
                cobranca_valor_desconto: desconto,
                cobranca_valor_total: total,
                cobranca_criado: agora,
                cobranca_atualizado: agora,
                cobranca_status: 0,
            },
        });
    }

    listar() {
        return this.prisma.charge.findMany({
            where:{
                cobranca_status: {
                    not: STATUS_EXCLUIDA
                }
            },
            orderBy: {
                reserva_id: 'asc'
            }
        });
    }

    async buscaPorCobrancaId(id: number) {

        const cobrancaPorId = await this.prisma.charge.findUnique({
            where: {
                cobranca_id: BigInt(id),
            },

        });

        if (!cobrancaPorId) {
            throw new NotFoundException(`Não existem cobranças com ID ${id} cadastradas`);
        }
        return cobrancaPorId;
    }

    async buscaPorReservaId(id: number) {

        const reservaPorId = await this.prisma.charge.findMany({
            where: {
                reserva_id: BigInt(id),
            },

        });

        if (reservaPorId.length === 0) {
            throw new NotFoundException(`Não existem cobranças com reserva ID ${id} cadastradas`);
        }
        return reservaPorId;
    }

    async atualizarCobranca(id: number, dto: UpdateChargeDto) {
        const cobranca = await this.buscaPorCobrancaId(id);

        const base = new Prisma.Decimal(dto.cobranca_valor_base ?? cobranca.cobranca_valor_base);
        const adicional = new Prisma.Decimal(dto.cobranca_valor_adicional ?? cobranca.cobranca_valor_adicional ?? 0);
        const desconto = new Prisma.Decimal(dto.cobranca_valor_desconto ?? cobranca.cobranca_valor_desconto ?? 0);
        const total = base.plus(adicional).minus(desconto);

        if (total.isNegative()) {
            throw new BadRequestException("O valor total da cobrança não pode ser negativo.");
        }

        return this.prisma.charge.update({
            where: {
                cobranca_id: BigInt(id),
            },
            data: {
                cobranca_valor_base: base,
                cobranca_valor_adicional: adicional,
                cobranca_valor_desconto: desconto,
                cobranca_valor_total: total,
                cobranca_atualizado: new Date(),
                cobranca_status: dto.cobranca_status ?? cobranca.cobranca_status,
            },
        });
    }


    async deletarCobranca(id: number) {
        const cobranca = await this.buscaPorCobrancaId(id);

        if (cobranca.cobranca_status === STATUS_EXCLUIDA) {
            throw new BadRequestException("Esta cobrança já foi excluída e cancelada.");
        }

        return this.prisma.charge.update({
            where: {
                cobranca_id: BigInt(id),
            },
            data: {
                cobranca_status: STATUS_EXCLUIDA,
                cobranca_atualizado: new Date(),
            }
        });
    }

}
