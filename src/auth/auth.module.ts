import { Module } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { ConfigService } from '@nestjs/config';
import { JwtModule } from '@nestjs/jwt';
import { AcessoGuard, AutenticacaoGuard } from './guards';

@Module({
  imports: [
    // JWT_SECRET é validado no boot (mínimo de 32 caracteres). Aqui só verificamos tokens.
    JwtModule.registerAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService) => ({
        secret: config.getOrThrow<string>('JWT_SECRET'),
      }),
    }),
  ],
  providers: [
    // A ordem importa: primeiro identifica o usuário, depois confere o acesso.
    { provide: APP_GUARD, useClass: AutenticacaoGuard },
    { provide: APP_GUARD, useClass: AcessoGuard },
  ],
})
export class AuthModule {}
