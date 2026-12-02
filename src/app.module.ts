import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { validateEnv } from './config/env.validation.js';
import { PrismaModule } from './prisma/prisma.module';
import { HealthModule } from './health/health.module';
import { PaymentModule } from './payment/payment.module';
import { ChargeModule } from './charge/charge.module';
import { ChargeItensModule } from './charge_itens/charge_itens.module';
import secretsConfig from './config/secrets.config.js';
import { AuthModule } from './auth/auth.module';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      cache: true,
      load:[secretsConfig],
      validate: validateEnv,
    }),
    AuthModule,
    PrismaModule,
    HealthModule,
    PaymentModule,
    ChargeModule,
    ChargeItensModule,
  ],
})
export class AppModule { }