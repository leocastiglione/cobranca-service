import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CreateChargeItemDto } from './create-charge_itens.dto';
import { Prisma } from '../generated/prisma/client';
import { UpdateChargeItemDto } from './update-charge_itens.dto';

@Injectable()
export class ChargeItensService {
    constructor(private readonly prisma: PrismaService) { }

    async criarItemCobranca(dto: CreateChargeItemDto) {
        const cobranca = await this.prisma.charge.findUnique({
            where: {
                cobranca_id: BigInt(dto.cobranca_id),
            },
        });

        if (!cobranca) {
            throw new NotFoundException(`Cobrança com ID ${dto.cobranca_id} não encontrada.`);
        }

        const valor_unitario = new Prisma.Decimal(dto.item_cobranca_valor_unitario ?? 0);
        const quantidade = new Prisma.Decimal(dto.item_cobranca_quantidade ?? 0);
        const valor_total = valor_unitario.mul(quantidade);

        return this.prisma.charge_item.create({
            data: {
                cobranca_id: BigInt(dto.cobranca_id),
                item_cobranca_tipo: dto.item_cobranca_tipo,
                item_cobranca_descricao: dto.item_cobranca_descricao,
                item_cobranca_quantidade: dto.item_cobranca_quantidade,
                item_cobranca_valor_unitario: dto.item_cobranca_valor_unitario,
                item_cobranca_valor_total: valor_total,
                item_cobranca_criado: new Date(),
                item_cobranca_status: 0,
            },
        });
    }

    listar() {
        return this.prisma.charge_item.findMany({
            where: {
                item_cobranca_status: {
                    not: 2
                }
            },
            orderBy: {
                item_cobranca_id: 'asc'
            }
        });
    }


    async buscarPorItensId(id: number) {

        const itensPorId = await this.prisma.charge_item.findUnique({
            where: {
                item_cobranca_id: BigInt(id),
            },
        });

        if (!itensPorId) {
            throw new NotFoundException(`Não existe item de cobrança com ID ${id} cadastrado`);
        }
        return itensPorId;
    }


    async buscaItensPorCobrancaId(id: number) {

        const itens = await this.prisma.charge_item.findMany({
            where: {
                cobranca_id: BigInt(id),
                item_cobranca_status: {
                    not: 2,
                },
            },
            orderBy: {
                item_cobranca_id: 'asc',
            },
        });

        if (itens.length === 0) {
            throw new NotFoundException(`Não existem itens de cobrança para a cobrança com ID ${id} cadastrados`);
        }
        return itens;
    }

    async atualizarItemCobranca(id: number, dto: UpdateChargeItemDto) {

        
        
        const item = await this.buscarPorItensId(id);        
        const valor_unitario = new Prisma.Decimal(dto.item_cobranca_valor_unitario ?? item.item_cobranca_valor_unitario ?? 0);
        const quantidade = new Prisma.Decimal(dto.item_cobranca_quantidade ?? item.item_cobranca_quantidade ?? 0);
        const valor_total = valor_unitario.mul(quantidade);

        if (valor_total.isNegative()) {
            throw new BadRequestException("O valor total do item não pode ser negativo.");
        }

        return this.prisma.charge_item.update({
            where: {
                item_cobranca_id: BigInt(id),
            },
            data: {
                cobranca_id: dto.cobranca_id !== undefined ? BigInt(dto.cobranca_id) : undefined,
                item_cobranca_tipo: dto.item_cobranca_tipo,
                item_cobranca_descricao: dto.item_cobranca_descricao,
                item_cobranca_quantidade: dto.item_cobranca_quantidade,
                item_cobranca_valor_unitario: dto.item_cobranca_valor_unitario,
                item_cobranca_valor_total: valor_total,
                item_cobranca_criado: dto.item_cobranca_criado,
                item_cobranca_status: dto.item_cobranca_status,
            },
        });
    }


    async deletarItemCobranca(id: number) {

        const item_cobranca = await this.buscarPorItensId(id);

        if (item_cobranca.item_cobranca_status === 2) {
            throw new BadRequestException("Este item de cobrança já foi excluído.");
        }

        return this.prisma.charge_item.update({
            where: {
                item_cobranca_id: BigInt(id),
            },
            data: {
                item_cobranca_status: 2,
            }
        });
    }

}
