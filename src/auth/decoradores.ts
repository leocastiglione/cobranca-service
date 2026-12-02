import { SetMetadata } from '@nestjs/common';
import { PapelCodigo } from './papeis';

export const CHAVE_PUBLICO = 'rota_publica';
export const CHAVE_ACESSO = 'rota_acesso';

export interface Acesso {
  papeis: PapelCodigo[];
  // Se true, chamadas de serviço (X-Service-Token) também podem acessar a rota.
  permiteServico: boolean;
}

// Rota sem login.
export const Publico = () => SetMetadata(CHAVE_PUBLICO, true);

// Rota só para os papéis informados. Chamadas de serviço não passam.
export const Papeis = (...papeis: PapelCodigo[]) =>
  SetMetadata(CHAVE_ACESSO, { papeis, permiteServico: false } satisfies Acesso);

// Rota para os papéis informados e também para chamadas entre serviços.
export const Interno = (...papeis: PapelCodigo[]) =>
  SetMetadata(CHAVE_ACESSO, { papeis, permiteServico: true } satisfies Acesso);
