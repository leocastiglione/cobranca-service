import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
vi.mock('../generated/prisma/client.js', async () => {
  const D: any = await import('decimal.js');
  return { Prisma: { Decimal: D.Decimal ?? D.default } };
});
vi.mock('../prisma/prisma.service', () => ({ PrismaService: class {} }));

import { BadRequestException, NotFoundException } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { Decimal } from 'decimal.js';
import { PrismaService } from '../prisma/prisma.service';
import { PaymentService } from './payment.service';

describe('PaymentService', () => {
  let service: PaymentService;
  const prisma = {
    charge: { findUnique: vi.fn(), update: vi.fn() },
    payment: { create: vi.fn(), findMany: vi.fn(), findUnique: vi.fn(), update: vi.fn() },
  };
  const fetchMock = vi.fn();

  beforeEach(async () => {
    vi.resetAllMocks();
    (global as any).fetch = fetchMock;
    process.env.RESERVA_URL = 'http://reserva.test';
    process.env.SERVICE_TOKEN = 'token-de-servico';

    const modulo = await Test.createTestingModule({
      providers: [PaymentService, { provide: PrismaService, useValue: prisma }],
    }).compile();
    service = modulo.get(PaymentService);
    // silencia o logger nos testes de erro
    vi.spyOn((service as any).logger, 'error').mockImplementation(() => undefined);
  });

  const cobranca = (extra: Record<string, unknown> = {}) => ({
    cobranca_id: 10n,
    reserva_id: 5n,
    cobranca_valor_total: new Decimal(100),
    cobranca_status: 0,
    ...extra,
  });

  const dto = { usuario_id: 1, cobranca_id: 10, pagamento_valor: 100 };

  describe('criarPagamento', () => {
    it('lança 404 quando a cobrança não existe', async () => {
      prisma.charge.findUnique.mockResolvedValue(null);
      await expect(service.criarPagamento(dto)).rejects.toBeInstanceOf(NotFoundException);
      expect(prisma.payment.create).not.toHaveBeenCalled();
    });

    it('cria o pagamento convertendo ids e valores', async () => {
      prisma.charge.findUnique.mockResolvedValue(cobranca({ cobranca_status: 1 }));
      prisma.payment.create.mockResolvedValue({ pagamento_id: 1n });

      await service.criarPagamento({ ...dto, pagamento_pago_em: '2026-12-05T10:00:00.000Z' });

      const { data } = prisma.payment.create.mock.calls[0][0];
      expect(data.usuario_id).toBe(1n);
      expect(data.cobranca_id).toBe(10n);
      expect(data.pagamento_valor.toString()).toBe('100');
      expect(data.pagamento_pago_em).toEqual(new Date('2026-12-05T10:00:00.000Z'));
    });

    it('marca a cobrança como paga e notifica a Reserva quando a soma atinge o total', async () => {
      prisma.charge.findUnique.mockResolvedValue(cobranca());
      prisma.payment.create.mockResolvedValue({ pagamento_id: 1n });
      prisma.payment.findMany.mockResolvedValue([
        { pagamento_valor: new Decimal(60) },
        { pagamento_valor: new Decimal(40) },
      ]);
      prisma.charge.update.mockResolvedValue({});
      fetchMock.mockResolvedValue({ status: 200, ok: true });

      await service.criarPagamento(dto);

      expect(prisma.charge.update).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { cobranca_id: 10n },
          data: expect.objectContaining({ cobranca_status: 1 }),
        }),
      );
      expect(fetchMock).toHaveBeenCalledTimes(1);
      const [url, opcoes] = fetchMock.mock.calls[0];
      expect(url).toBe('http://reserva.test/reservas/5/pagamento-confirmado');
      expect(opcoes.method).toBe('POST');
      expect(opcoes.headers['X-Service-Token']).toBe('token-de-servico');
      expect(JSON.parse(opcoes.body)).toEqual({ cobranca_id: 10, valor_pago: 100 });
    });

    it('não marca como paga quando a soma é menor que o total', async () => {
      prisma.charge.findUnique.mockResolvedValue(cobranca());
      prisma.payment.create.mockResolvedValue({ pagamento_id: 1n });
      prisma.payment.findMany.mockResolvedValue([{ pagamento_valor: new Decimal(30) }]);

      await service.criarPagamento({ ...dto, pagamento_valor: 30 });

      expect(prisma.charge.update).not.toHaveBeenCalled();
      expect(fetchMock).not.toHaveBeenCalled();
    });

    it('não reprocessa cobrança que já está paga', async () => {
      prisma.charge.findUnique.mockResolvedValue(cobranca({ cobranca_status: 1 }));
      prisma.payment.create.mockResolvedValue({ pagamento_id: 1n });

      await service.criarPagamento(dto);

      expect(prisma.payment.findMany).not.toHaveBeenCalled();
      expect(fetchMock).not.toHaveBeenCalled();
    });

    describe('notificação da Reserva', () => {
      beforeEach(() => {
        prisma.charge.findUnique.mockResolvedValue(cobranca());
        prisma.payment.create.mockResolvedValue({ pagamento_id: 1n });
        prisma.payment.findMany.mockResolvedValue([{ pagamento_valor: new Decimal(100) }]);
        prisma.charge.update.mockResolvedValue({});
        // elimina a espera entre tentativas
        vi.spyOn(global, 'setTimeout').mockImplementation(((fn: () => void) => {
          fn();
          return 0;
        }) as any);
      });

      afterEach(() => vi.restoreAllMocks());

      it('tenta de novo em erro 5xx e para no primeiro sucesso', async () => {
        fetchMock
          .mockResolvedValueOnce({ status: 503, ok: false })
          .mockResolvedValueOnce({ status: 200, ok: true });

        await service.criarPagamento(dto);

        expect(fetchMock).toHaveBeenCalledTimes(2);
      });

      it('não tenta de novo em erro 4xx', async () => {
        fetchMock.mockResolvedValue({ status: 400, ok: false });

        await service.criarPagamento(dto);

        expect(fetchMock).toHaveBeenCalledTimes(1);
      });

      it('desiste após 3 tentativas e não quebra a criação do pagamento', async () => {
        fetchMock.mockRejectedValue(new Error('ECONNREFUSED'));

        await expect(service.criarPagamento(dto)).resolves.toEqual({ pagamento_id: 1n });

        expect(fetchMock).toHaveBeenCalledTimes(3);
      });
    });
  });

  describe('lista', () => {
    it('não retorna pagamentos excluídos', async () => {
      prisma.payment.findMany.mockResolvedValue([]);
      await service.lista();
      expect(prisma.payment.findMany).toHaveBeenCalledWith(
        expect.objectContaining({ where: { pagamento_status: { not: 2 } } }),
      );
    });
  });

  describe('buscarPorCobrancaId', () => {
    it('lança 404 quando não há pagamentos', async () => {
      prisma.payment.findMany.mockResolvedValue([]);
      await expect(service.buscarPorCobrancaId(10)).rejects.toBeInstanceOf(NotFoundException);
    });
  });

  describe('atualizarPagamento', () => {
    it('lança 404 quando o pagamento não existe', async () => {
      prisma.payment.findUnique.mockResolvedValue(null);
      await expect(service.atualizarPagamento(1, {})).rejects.toBeInstanceOf(NotFoundException);
    });

    it('rejeita pagamento excluído', async () => {
      prisma.payment.findUnique.mockResolvedValue({ pagamento_id: 1n, pagamento_status: 2 });
      await expect(service.atualizarPagamento(1, {})).rejects.toBeInstanceOf(BadRequestException);
    });

    it('lança 404 quando a nova cobrança informada não existe', async () => {
      prisma.payment.findUnique.mockResolvedValue({ pagamento_id: 1n, pagamento_status: 0 });
      prisma.charge.findUnique.mockResolvedValue(null);
      await expect(service.atualizarPagamento(1, { cobranca_id: 99 })).rejects.toBeInstanceOf(
        NotFoundException,
      );
    });

    it('atualiza apenas os campos enviados', async () => {
      prisma.payment.findUnique.mockResolvedValue({ pagamento_id: 1n, pagamento_status: 0 });
      prisma.payment.update.mockResolvedValue({});

      await service.atualizarPagamento(1, { pagamento_valor: 50 });

      const { data, where } = prisma.payment.update.mock.calls[0][0];
      expect(where).toEqual({ pagamento_id: 1n });
      expect(data.pagamento_valor.toString()).toBe('50');
      expect(data.cobranca_id).toBeUndefined();
      expect(data.usuario_id).toBeUndefined();
    });
  });

  describe('removerPagamento', () => {
    it('faz exclusão lógica (status 2)', async () => {
      prisma.payment.findUnique.mockResolvedValue({ pagamento_id: 1n, pagamento_status: 0 });
      prisma.payment.update.mockResolvedValue({});

      await service.removerPagamento(1);

      expect(prisma.payment.update).toHaveBeenCalledWith({
        where: { pagamento_id: 1n },
        data: { pagamento_status: 2 },
      });
    });

    it('rejeita pagamento já excluído', async () => {
      prisma.payment.findUnique.mockResolvedValue({ pagamento_id: 1n, pagamento_status: 2 });
      await expect(service.removerPagamento(1)).rejects.toBeInstanceOf(BadRequestException);
    });
  });
});