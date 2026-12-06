import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
// Testa a API por HTTP com os guards REAIS e os services mockados (sem banco).
process.env.JWT_SECRET = 'segredo-de-teste-com-mais-de-32-caracteres';
process.env.SERVICE_TOKEN = 'token-de-servico-de-teste';

vi.mock('../src/charge/charge.service', () => ({ ChargeService: class {} }));
vi.mock('../src/payment/payment.service', () => ({ PaymentService: class {} }));

import { INestApplication, ValidationPipe } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { AuthModule } from '../src/auth/auth.module';
import { PAPEL } from '../src/auth/papeis';
import { ChargeController } from '../src/charge/charge.controller';
import { ChargeService } from '../src/charge/charge.service';
import { PaymentController } from '../src/payment/payment.controller';
import { PaymentService } from '../src/payment/payment.service';

describe('API (guards + validação)', () => {
  let app: INestApplication;
  const charge = {
    listar: vi.fn(),
    buscaPorCobrancaId: vi.fn(),
    buscaPorReservaId: vi.fn(),
    criarCobranca: vi.fn(),
    atualizarCobranca: vi.fn(),
    deletarCobranca: vi.fn(),
  };
  const payment = { lista: vi.fn(), criarPagamento: vi.fn() };

  const jwt = new JwtService({ secret: process.env.JWT_SECRET });
  const token = (papel: number) => jwt.sign({ sub: '1', papel }, { expiresIn: '1h' });
  const servico = { 'X-Service-Token': process.env.SERVICE_TOKEN as string };

  beforeAll(async () => {
    const modulo = await Test.createTestingModule({
      imports: [ConfigModule.forRoot({ isGlobal: true, ignoreEnvFile: true }), AuthModule],
      controllers: [ChargeController, PaymentController],
      providers: [
        { provide: ChargeService, useValue: charge },
        { provide: PaymentService, useValue: payment },
      ],
    }).compile();

    app = modulo.createNestApplication();
    app.useGlobalPipes(new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true }));
    await app.init();
  });

  afterAll(() => app.close());

  beforeEach(() => {
    vi.resetAllMocks();
    charge.listar.mockResolvedValue([]);
    charge.buscaPorReservaId.mockResolvedValue([{ cobranca_id: 1 }]);
    charge.criarCobranca.mockResolvedValue({ cobranca_id: 1 });
    charge.deletarCobranca.mockResolvedValue({ cobranca_id: 1 });
    payment.lista.mockResolvedValue([]);
  });

  describe('autenticação', () => {
    it('401 sem credenciais', async () => {
      const res = await request(app.getHttpServer()).get('/charge');
      expect(res.status).toBe(401);
      expect(res.body.message).toBe('Login necessário.');
    });

    it('401 com JWT assinado por outro segredo', async () => {
      const falso = new JwtService({ secret: 'outro-segredo-qualquer-com-32-chars!!' }).sign({
        sub: '1',
        papel: PAPEL.ADMIN,
      });
      const res = await request(app.getHttpServer()).get('/charge').set('Authorization', `Bearer ${falso}`);
      expect(res.status).toBe(401);
      expect(res.body.message).toBe('Sessão inválida ou expirada.');
    });

    it('401 quando o SECRET é enviado no lugar de um JWT', async () => {
      const res = await request(app.getHttpServer())
        .get('/charge')
        .set('Authorization', `Bearer ${process.env.JWT_SECRET}`);
      expect(res.status).toBe(401);
    });

    it('401 com formato "bearer" em minúsculo', async () => {
      const res = await request(app.getHttpServer())
        .get('/charge')
        .set('Authorization', `bearer ${token(PAPEL.ADMIN)}`);
      expect(res.status).toBe(401);
    });
  });

  describe('autorização por papel (@Papeis)', () => {
    it.each([
      ['ADMIN', PAPEL.ADMIN],
      ['FUNCIONARIO', PAPEL.FUNCIONARIO],
    ])('200 em GET /charge para %s', async (_n, papel) => {
      const res = await request(app.getHttpServer())
        .get('/charge')
        .set('Authorization', `Bearer ${token(papel)}`);
      expect(res.status).toBe(200);
    });

    it('403 em GET /charge para CLIENTE', async () => {
      const res = await request(app.getHttpServer())
        .get('/charge')
        .set('Authorization', `Bearer ${token(PAPEL.CLIENTE)}`);
      expect(res.status).toBe(403);
      expect(res.body.message).toBe('Acesso negado para este usuário.');
    });

    it('403 em GET /charge com token de serviço (rota não é @Interno)', async () => {
      const res = await request(app.getHttpServer()).get('/charge').set(servico);
      expect(res.status).toBe(403);
      expect(res.body.message).toBe('Chamada de serviço não permitida nesta rota.');
    });

    it('403 em /payment com token de serviço', async () => {
      const res = await request(app.getHttpServer()).get('/payment').set(servico);
      expect(res.status).toBe(403);
    });

    it('403 em /payment para CLIENTE e 200 para FUNCIONARIO', async () => {
      const cliente = await request(app.getHttpServer())
        .get('/payment')
        .set('Authorization', `Bearer ${token(PAPEL.CLIENTE)}`);
      const staff = await request(app.getHttpServer())
        .get('/payment')
        .set('Authorization', `Bearer ${token(PAPEL.FUNCIONARIO)}`);
      expect(cliente.status).toBe(403);
      expect(staff.status).toBe(200);
    });
  });

  describe('rotas @Interno (serviço permitido)', () => {
    it('200 em GET /charge/reserva/:id com token de serviço', async () => {
      const res = await request(app.getHttpServer()).get('/charge/reserva/10').set(servico);
      expect(res.status).toBe(200);
      expect(charge.buscaPorReservaId).toHaveBeenCalledWith(10);
    });

    it('200 em GET /charge/reserva/:id com JWT de equipe', async () => {
      const res = await request(app.getHttpServer())
        .get('/charge/reserva/10')
        .set('Authorization', `Bearer ${token(PAPEL.ADMIN)}`);
      expect(res.status).toBe(200);
    });

    it('403 em GET /charge/reserva/:id para CLIENTE', async () => {
      const res = await request(app.getHttpServer())
        .get('/charge/reserva/10')
        .set('Authorization', `Bearer ${token(PAPEL.CLIENTE)}`);
      expect(res.status).toBe(403);
    });

    it('201 em POST /charge com token de serviço', async () => {
      const res = await request(app.getHttpServer())
        .post('/charge')
        .set(servico)
        .send({ reserva_id: 10, cobranca_valor_base: 500 });
      expect(res.status).toBe(201);
      expect(charge.criarCobranca).toHaveBeenCalledWith(
        expect.objectContaining({ reserva_id: 10, cobranca_valor_base: 500 }),
      );
    });

    it('200 em DELETE /charge/:id com token de serviço', async () => {
      const res = await request(app.getHttpServer()).delete('/charge/1').set(servico);
      expect(res.status).toBe(200);
      expect(charge.deletarCobranca).toHaveBeenCalledWith(1);
    });
  });

  describe('validação de entrada', () => {
    const post = (corpo: object) => request(app.getHttpServer()).post('/charge').set(servico).send(corpo);

    it('400 quando falta reserva_id', async () => {
      expect((await post({ cobranca_valor_base: 100 })).status).toBe(400);
    });

    it('400 quando falta cobranca_valor_base', async () => {
      expect((await post({ reserva_id: 1 })).status).toBe(400);
    });

    it('400 com campo desconhecido (forbidNonWhitelisted)', async () => {
      expect((await post({ reserva_id: 1, cobranca_valor_base: 100, hack: true })).status).toBe(400);
    });

    it('400 com reserva_id não positivo', async () => {
      expect((await post({ reserva_id: 0, cobranca_valor_base: 100 })).status).toBe(400);
    });

    it('400 com mais de 2 casas decimais', async () => {
      expect((await post({ reserva_id: 1, cobranca_valor_base: 10.555 })).status).toBe(400);
    });

    it('400 quando o :id não é inteiro (ParseIntPipe)', async () => {
      const res = await request(app.getHttpServer()).delete('/charge/abc').set(servico);
      expect(res.status).toBe(400);
    });

    it('POST /payment: 400 sem usuario_id/cobranca_id', async () => {
      const res = await request(app.getHttpServer())
        .post('/payment')
        .set('Authorization', `Bearer ${token(PAPEL.ADMIN)}`)
        .send({ pagamento_valor: 10 });
      expect(res.status).toBe(400);
    });
  });
});