import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { ExecutionContext, ForbiddenException, UnauthorizedException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { JwtService } from '@nestjs/jwt';
import { AcessoGuard, AutenticacaoGuard } from './guards';
import { CHAVE_ACESSO, CHAVE_PUBLICO } from './decoradores';
import { PAPEL } from './papeis';

function contexto(headers: Record<string, string> = {}) {
  const req: any = { headers };
  const ctx = {
    switchToHttp: () => ({ getRequest: () => req }),
    getHandler: () => function handler() {},
    getClass: () => class Alvo {},
  } as unknown as ExecutionContext;
  return { ctx, req };
}

function reflectorCom(metadados: Record<string, unknown>) {
  const reflector = new Reflector();
  vi
    .spyOn(reflector, 'getAllAndOverride')
    .mockImplementation((chave: any) => metadados[chave] as any);
  return reflector;
}

describe('AutenticacaoGuard', () => {
  const jwt = { verifyAsync: vi.fn() };

  beforeEach(() => {
    vi.resetAllMocks();
    process.env.SERVICE_TOKEN = 'segredo-de-servico';
  });

  const criar = (metadados: Record<string, unknown> = {}) =>
    new AutenticacaoGuard(reflectorCom(metadados), jwt as unknown as JwtService);

  it('libera rota pública sem credenciais', async () => {
    const { ctx } = contexto();
    await expect(criar({ [CHAVE_PUBLICO]: true }).canActivate(ctx)).resolves.toBe(true);
    expect(jwt.verifyAsync).not.toHaveBeenCalled();
  });

  it('aceita X-Service-Token correto e marca a requisição como serviço', async () => {
    const { ctx, req } = contexto({ 'x-service-token': 'segredo-de-servico' });
    await expect(criar().canActivate(ctx)).resolves.toBe(true);
    expect(req.servico).toBe(true);
  });

  it('rejeita X-Service-Token incorreto (cai no fluxo do JWT e dá 401)', async () => {
    const { ctx } = contexto({ 'x-service-token': 'errado' });
    await expect(criar().canActivate(ctx)).rejects.toThrow('Login necessário.');
  });

  it('não aceita token de serviço vazio quando SERVICE_TOKEN não está definido', async () => {
    delete process.env.SERVICE_TOKEN;
    const { ctx } = contexto({ 'x-service-token': 'undefined' });
    await expect(criar().canActivate(ctx)).rejects.toBeInstanceOf(UnauthorizedException);
  });

  it.each([
    ['sem header', {}],
    ['prefixo em minúsculo', { authorization: 'bearer abc' }],
    ['sem prefixo', { authorization: 'abc' }],
    ['prefixo errado', { authorization: 'Token abc' }],
    ['sem token', { authorization: 'Bearer' }],
  ])('retorna 401 "Login necessário." (%s)', async (_nome, headers) => {
    const { ctx } = contexto(headers as Record<string, string>);
    await expect(criar().canActivate(ctx)).rejects.toThrow('Login necessário.');
  });

  it('retorna 401 "Sessão inválida ou expirada." quando o JWT não verifica', async () => {
    jwt.verifyAsync.mockRejectedValue(new Error('invalid signature'));
    const { ctx } = contexto({ authorization: 'Bearer abc' });
    await expect(criar().canActivate(ctx)).rejects.toThrow('Sessão inválida ou expirada.');
  });

  it('aceita JWT válido e guarda o payload em requisicao.usuario', async () => {
    jwt.verifyAsync.mockResolvedValue({ sub: '1', papel: PAPEL.ADMIN });
    const { ctx, req } = contexto({ authorization: 'Bearer abc' });
    await expect(criar().canActivate(ctx)).resolves.toBe(true);
    expect(jwt.verifyAsync).toHaveBeenCalledWith('abc');
    expect(req.usuario).toEqual({ sub: '1', papel: PAPEL.ADMIN });
  });
});

describe('AcessoGuard', () => {
  const criar = (acesso?: unknown) => new AcessoGuard(reflectorCom({ [CHAVE_ACESSO]: acesso }));

  it('rota sem decorador: basta estar logado', () => {
    const { ctx, req } = contexto();
    req.usuario = { sub: '1', papel: PAPEL.CLIENTE };
    expect(criar(undefined).canActivate(ctx)).toBe(true);
  });

  it('chamada de serviço em rota @Papeis (permiteServico: false) -> 403', () => {
    const { ctx, req } = contexto();
    req.servico = true;
    const guard = criar({ papeis: [PAPEL.ADMIN], permiteServico: false });
    expect(() => guard.canActivate(ctx)).toThrow(ForbiddenException);
  });

  it('chamada de serviço em rota sem decorador -> 403', () => {
    const { ctx, req } = contexto();
    req.servico = true;
    expect(() => criar(undefined).canActivate(ctx)).toThrow(ForbiddenException);
  });

  it('chamada de serviço em rota @Interno -> libera', () => {
    const { ctx, req } = contexto();
    req.servico = true;
    expect(criar({ papeis: [PAPEL.ADMIN], permiteServico: true }).canActivate(ctx)).toBe(true);
  });

  it('papel permitido -> libera', () => {
    const { ctx, req } = contexto();
    req.usuario = { sub: '1', papel: PAPEL.FUNCIONARIO };
    const guard = criar({ papeis: [PAPEL.ADMIN, PAPEL.FUNCIONARIO], permiteServico: false });
    expect(guard.canActivate(ctx)).toBe(true);
  });

  it('papel não permitido -> 403', () => {
    const { ctx, req } = contexto();
    req.usuario = { sub: '1', papel: PAPEL.CLIENTE };
    const guard = criar({ papeis: [PAPEL.ADMIN, PAPEL.FUNCIONARIO], permiteServico: false });
    expect(() => guard.canActivate(ctx)).toThrow('Acesso negado para este usuário.');
  });

  it('sem usuário na requisição -> 403', () => {
    const { ctx } = contexto();
    const guard = criar({ papeis: [PAPEL.ADMIN], permiteServico: false });
    expect(() => guard.canActivate(ctx)).toThrow(ForbiddenException);
  });
});