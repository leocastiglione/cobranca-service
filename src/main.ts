import { Logger, ValidationPipe } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { NestFactory } from '@nestjs/core';
import { DocumentBuilder, SwaggerModule} from '@nestjs/swagger';


(BigInt.prototype as any).toJSON = function () {
  return this.toString();
};

async function bootstrap(): Promise<void> {
  const { AppModule } = await import('./app.module.js');
  const app = await NestFactory.create(AppModule);

  const swaggerConfig = new DocumentBuilder()
    .setTitle("API Cobrança-Service")
    .setDescription("API para o serviço de cobrança do projeto RentCar")
    .setVersion("1.0")
    .addBearerAuth()
    .addApiKey({ type: 'apiKey', name: 'X-Service-Token', in: 'header' }, 'service-token')
    .build();

  const document = SwaggerModule.createDocument(app, swaggerConfig);
  SwaggerModule.setup('docs', app, document);

  // Em produção, defina CORS_ORIGINS com as origens do front, separadas por vírgula.
  // Sem a variável, qualquer origem é aceita.
  app.enableCors({
    origin: process.env.CORS_ORIGINS?.split(',').map((o) => o.trim()) ?? true,
  });

  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    }),
  );
  const config = app.get(ConfigService);
  const porta = config.get<number>('PORT', 3000);
  await app.listen(porta, '0.0.0.0');
  Logger.log(`API no ar em http://localhost:${porta}`, 'Bootstrap');
}

void bootstrap();
