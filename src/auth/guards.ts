import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { JwtService } from '@nestjs/jwt';
import { Request } from 'express';
import { Acesso, CHAVE_ACESSO, CHAVE_PUBLICO } from './decoradores';
import { PayloadToken } from './papeis';

export type RequisicaoAutenticada = Request & {
  usuario?: PayloadToken;
  servico?: boolean;
};

// Exige JWT válido ou X-Service-Token, a menos que a rota seja pública.
@Injectable()
export class AutenticacaoGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly jwt: JwtService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const alvo = [context.getHandler(), context.getClass()];

    if (this.reflector.getAllAndOverride<boolean>(CHAVE_PUBLICO, alvo)) {
      return true;
    }

    const requisicao = context.switchToHttp().getRequest<RequisicaoAutenticada>();

    const tokenServico = requisicao.headers['x-service-token'];
    const esperado = process.env.SERVICE_TOKEN;
    if (esperado && tokenServico === esperado) {
      requisicao.servico = true;
      return true;
    }

    const [tipo, token] = requisicao.headers.authorization?.split(' ') ?? [];
    if (tipo !== 'Bearer' || !token) {
      throw new UnauthorizedException('Login necessário.');
    }

    try {
      requisicao.usuario = await this.jwt.verifyAsync<PayloadToken>(token);
    } catch {
      throw new UnauthorizedException('Sessão inválida ou expirada.');
    }
    return true;
  }
}

// Confere a rota com o papel do usuário ou com a origem de serviço.
@Injectable()
export class AcessoGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const acesso = this.reflector.getAllAndOverride<Acesso | undefined>(
      CHAVE_ACESSO,
      [context.getHandler(), context.getClass()],
    );

    const requisicao = context.switchToHttp().getRequest<RequisicaoAutenticada>();

    if (requisicao.servico) {
      if (acesso?.permiteServico) return true;
      throw new ForbiddenException('Chamada de serviço não permitida nesta rota.');
    }

    // Rota sem papel definido: basta estar logado.
    if (!acesso) return true;

    const papel = requisicao.usuario?.papel;
    if (!papel || !acesso.papeis.includes(papel)) {
      throw new ForbiddenException('Acesso negado para este usuário.');
    }
    return true;
  }
}
