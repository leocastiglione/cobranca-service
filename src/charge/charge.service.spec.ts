import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
// O client gerado do Prisma não é necessário nos testes: só o Decimal é usado.
vi.mock('../generated/prisma/browser', async () => {
  const D: any = await import('decimal.js');
  return { Prisma: { Decimal: D.Decimal ?? D.default } };
});
vi.mock('../prisma/prisma.service', () => ({ PrismaService: class {} }));

import { BadRequestException, NotFoundException } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { Decimal } from 'decimal.js';
import { PrismaService } from '../prisma/prisma.service';
import { ChargeService } from './charge.service';

describe('ChargeService', () => {
  let service: ChargeService;
  const prisma = {
    charge: {
      create: vi.fn(),
      findMany: vi.fn(),
      findUnique: vi.fn(),
      update: vi.fn(),
    },
  };

  beforeEach(async () => {
    vi.resetAllMocks();
    const modulo = await Test.createTestingModule({
      providers: [ChargeService, { provide: PrismaService, useValue: prisma }],
    }).compile();
    service = modulo.get(ChargeService);
  });

  const existente = (extra: Record<string, unknown> = {}) => ({
    cobranca_id: 1n,
    reserva_id: 10n,
    cobranca_valor_base: new Decimal(100),
    cobranca_valor_adicional: new Decimal(10),
    cobranca_valor_desconto: new Decimal(0),
    cobranca_valor_total: new Decimal(110),
    cobranca_status: 0,
    ...extra,
  });

  describe('criarCobranca', () => {
    it('calcula o total (base + adicional - desconto) e cria com status 0', async () => {
      prisma.charge.create.mockResolvedValue({ cobranca_id: 1n });

      await service.criarCobranca({
        reserva_id: 10,
        cobranca_valor_base: 500,
        cobranca_valor_adicional: 50,
        cobranca_valor_desconto: 20,
      });

      const { data } = prisma.charge.create.mock.calls[0][0];
      expect(data.reserva_id).toBe(10n);
      expect(data.cobranca_valor_total.toString()).toBe('530');
      expect(data.cobranca_status).toBe(0);
    });

    it('usa 0 quando adicional e desconto não são enviados', async () => {
      prisma.charge.create.mockResolvedValue({});
      await service.criarCobranca({ reserva_id: 10, cobranca_valor_base: 200 });
      const { data } = prisma.charge.create.mock.calls[0][0];
      expect(data.cobranca_valor_total.toString()).toBe('200');
    });

    it('rejeita total negativo', async () => {
      await expect(
        service.criarCobranca({ reserva_id: 10, cobranca_valor_base: 10, cobranca_valor_desconto: 50 }),
      ).rejects.toBeInstanceOf(BadRequestException);
      expect(prisma.charge.create).not.toHaveBeenCalled();
    });
  });

  describe('listar', () => {
    it('não retorna cobranças excluídas (status 2)', async () => {
      prisma.charge.findMany.mockResolvedValue([]);
      await service.listar();
      expect(prisma.charge.findMany).toHaveBeenCalledWith(
        expect.objectContaining({ where: { cobranca_status: { not: 2 } } }),
      );
    });
  });

  describe('buscaPorCobrancaId', () => {
    it('retorna a cobrança', async () => {
      prisma.charge.findUnique.mockResolvedValue(existente());
      await expect(service.buscaPorCobrancaId(1)).resolves.toMatchObject({ cobranca_id: 1n });
      expect(prisma.charge.findUnique).toHaveBeenCalledWith({ where: { cobranca_id: 1n } });
    });

    it('lança 404 quando não existe', async () => {
      prisma.charge.findUnique.mockResolvedValue(null);
      await expect(service.buscaPorCobrancaId(99)).rejects.toBeInstanceOf(NotFoundException);
    });
  });

  describe('buscaPorReservaId', () => {
    it('lança 404 quando a reserva não tem cobranças', async () => {
      prisma.charge.findMany.mockResolvedValue([]);
      await expect(service.buscaPorReservaId(10)).rejects.toBeInstanceOf(NotFoundException);
    });

    it('retorna as cobranças da reserva', async () => {
      prisma.charge.findMany.mockResolvedValue([existente()]);
      await expect(service.buscaPorReservaId(10)).resolves.toHaveLength(1);
      expect(prisma.charge.findMany).toHaveBeenCalledWith({ where: { reserva_id: 10n } });
    });
  });

  describe('atualizarCobranca', () => {
    it('mantém os valores existentes e recalcula o total', async () => {
      prisma.charge.findUnique.mockResolvedValue(existente());
      prisma.charge.update.mockResolvedValue({});

      await service.atualizarCobranca(1, { cobranca_valor_desconto: 20 });

      const { data, where } = prisma.charge.update.mock.calls[0][0];
      expect(where).toEqual({ cobranca_id: 1n });
      // 100 + 10 - 20
      expect(data.cobranca_valor_total.toString()).toBe('90');
      expect(data.cobranca_status).toBe(0);
    });

    it('rejeita total negativo', async () => {
      prisma.charge.findUnique.mockResolvedValue(existente());
      await expect(
        service.atualizarCobranca(1, { cobranca_valor_desconto: 500 }),
      ).rejects.toBeInstanceOf(BadRequestException);
      expect(prisma.charge.update).not.toHaveBeenCalled();
    });

    it('lança 404 quando a cobrança não existe', async () => {
      prisma.charge.findUnique.mockResolvedValue(null);
      await expect(service.atualizarCobranca(99, {})).rejects.toBeInstanceOf(NotFoundException);
    });
  });

  describe('deletarCobranca', () => {
    it('faz exclusão lógica (status 2)', async () => {
      prisma.charge.findUnique.mockResolvedValue(existente());
      prisma.charge.update.mockResolvedValue({});

      await service.deletarCobranca(1);

      const { data } = prisma.charge.update.mock.calls[0][0];
      expect(data.cobranca_status).toBe(2);
    });

    it('rejeita cobrança já excluída', async () => {
      prisma.charge.findUnique.mockResolvedValue(existente({ cobranca_status: 2 }));
      await expect(service.deletarCobranca(1)).rejects.toBeInstanceOf(BadRequestException);
      expect(prisma.charge.update).not.toHaveBeenCalled();
    });
  });
});