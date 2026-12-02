import { Injectable } from '@nestjs/common';
import { PrismaClient } from '../generated/prisma/client.js';
import { PrismaMariaDb } from '@prisma/adapter-mariadb';
import 'dotenv/config';

@Injectable()
export class PrismaService extends PrismaClient {
  constructor() {
    const databaseUrl = process.env.DATABASE_URL1;

    if (!databaseUrl) {
      throw new Error('Configuração do banco de dados não encontrada');
    }

    const adapter = new PrismaMariaDb(databaseUrl);

    super({ adapter });
  }
}