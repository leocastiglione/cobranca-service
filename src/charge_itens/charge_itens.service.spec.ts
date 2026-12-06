import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
vi.mock('../generated/prisma/client', async () => {
  const D: any = await import('decimal.js');
  return { Prisma: { Decimal: D.Decimal ?? D.default } };
});
vi.mock('../prisma/prisma.service', () => ({ PrismaService: class {} }));

import { BadRequestException, NotFoundException } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { Decimal } from 'decimal.js';
import { PrismaService } from '../prisma/prisma.service';
import { ChargeItensService } from './charge_itens.service';

describe('ChargeItensService', () => {
  let service: ChargeItensService;
  const prisma = {
    charge: { findUnique: vi.fn() },
    charge_item: {
      create: vi.fn(),
      findMany: vi.fn(),
      findUnique: vi.fn(),
      update: vi.fn(),
    },
  };

  beforeEach(async () => {
    vi.resetAllMocks();
    const modulo = await Test.createTestingModule({
      providers: [ChargeItensService, { provide: PrismaService, useValue: prisma }],
    }).compile();
    service = modulo.get(ChargeItensService);
  });

  const item = (extra: Record<string, unknown> = {}) => ({
    item_cobranca_id: 1n,
    cobranca_id: 10n,
    item_cobranca_quantidade: new Decimal(2),
    item_cobranca_valor_unitario: new Decimal('75.5'),
    item_cobranca_status: 0,
    ...extra,
  });

  describe('criarItemCobranca', () => {
    it('lança 404 quando a cobrança não existe', async () => {
      prisma.charge.findUnique.mockResolvedValue(null);
      await expect(
        service.criarItemCobranca({ cobranca_id: 10, item_cobranca_tipo: 1 }),
      ).rejects.toBeInstanceOf(NotFoundException);
      expect(prisma.charge_item.create).not.toHaveBeenCalled();
    });

    it('calcula o total (quantidade x valor unitário) e cria com status 0', async () => {
      prisma.charge.findUnique.mockResolvedValue({ cobranca_id: 10n });
      prisma.charge_item.create.mockResolvedValue({});

      await service.criarItemCobranca({
        cobranca_id: 10,
        item_cobranca_tipo: 1,
        item_cobranca_quantidade: 2,
        item_cobranca_valor_unitario: 75.5,
        item_cobranca_valor_total: 9999, // deve ser ignorado
        item_cobranca_status: 2, // deve ser ignorado
      });

      const { data } = prisma.charge_item.create.mock.calls[0][0];
      expect(data.cobranca_id).toBe(10n);
      expect(data.item_cobranca_valor_total.toString()).toBe('151');
      expect(data.item_cobranca_status).toBe(0);
    });
  });

  describe('listar', () => {
    it('não retorna itens excluídos', async () => {
      prisma.charge_item.findMany.mockResolvedValue([]);
      await service.listar();
      expect(prisma.charge_item.findMany).toHaveBeenCalledWith(
        expect.objectContaining({ where: { item_cobranca_status: { not: 2 } } }),
      );
    });
  });

  describe('buscarPorItensId', () => {
    it('lança 404 quando não existe', async () => {
      prisma.charge_item.findUnique.mockResolvedValue(null);
      await expect(service.buscarPorItensId(99)).rejects.toBeInstanceOf(NotFoundException);
    });
  });

  describe('buscaItensPorCobrancaId', () => {
    it('lança 404 quando a cobrança não tem itens', async () => {
      prisma.charge_item.findMany.mockResolvedValue([]);
      await expect(service.buscaItensPorCobrancaId(10)).rejects.toBeInstanceOf(NotFoundException);
    });

    it('retorna os itens não excluídos da cobrança', async () => {
      prisma.charge_item.findMany.mockResolvedValue([item()]);
      await expect(service.buscaItensPorCobrancaId(10)).resolves.toHaveLength(1);
      expect(prisma.charge_item.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { cobranca_id: 10n, item_cobranca_status: { not: 2 } },
        }),
      );
    });
  });

  describe('atualizarItemCobranca', () => {
    it('lança 404 quando o item não existe', async () => {
      prisma.charge_item.findUnique.mockResolvedValue(null);
      await expect(service.atualizarItemCobranca(99, {})).rejects.toBeInstanceOf(NotFoundException);
    });

    it('recalcula o total quando quantidade e valor unitário são enviados', async () => {
      prisma.charge_item.findUnique.mockResolvedValue(item());
      prisma.charge_item.update.mockResolvedValue({});

      await service.atualizarItemCobranca(1, {
        item_cobranca_quantidade: 3,
        item_cobranca_valor_unitario: 10,
      });

      const { data } = prisma.charge_item.update.mock.calls[0][0];
      expect(data.item_cobranca_valor_total.toString()).toBe('30');
    });

    it('rejeita total negativo', async () => {
      prisma.charge_item.findUnique.mockResolvedValue(item());
      await expect(
        service.atualizarItemCobranca(1, {
          item_cobranca_quantidade: 3,
          item_cobranca_valor_unitario: -10,
        }),
      ).rejects.toBeInstanceOf(BadRequestException);
    });

    
    it('mantém o total quando só a descrição é alterada', async () => {
      prisma.charge_item.findUnique.mockResolvedValue(item());
      prisma.charge_item.update.mockResolvedValue({});

      await service.atualizarItemCobranca(1, { item_cobranca_descricao: 'Novo texto' });

      const { data } = prisma.charge_item.update.mock.calls[0][0];
      expect(data.item_cobranca_valor_total.toString()).toBe('151');
    });
  });

  describe('deletarItemCobranca', () => {
    it('faz exclusão lógica (status 2)', async () => {
      prisma.charge_item.findUnique.mockResolvedValue(item());
      prisma.charge_item.update.mockResolvedValue({});

      await service.deletarItemCobranca(1);

      expect(prisma.charge_item.update).toHaveBeenCalledWith({
        where: { item_cobranca_id: 1n },
        data: { item_cobranca_status: 2 },
      });
    });

    it('rejeita item já excluído', async () => {
      prisma.charge_item.findUnique.mockResolvedValue(item({ item_cobranca_status: 2 }));
      await expect(service.deletarItemCobranca(1)).rejects.toBeInstanceOf(BadRequestException);
    });
  });
});