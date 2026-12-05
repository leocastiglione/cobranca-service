# Cobrança-Service

API do serviço de cobrança do projeto **RentCar**. Responsável por cobranças, itens de cobrança e pagamentos vinculados às reservas.

## Tecnologias

- [NestJS](https://nestjs.com/) (TypeScript)
- [Prisma](https://www.prisma.io/) com MySQL/MariaDB
- [JWT] (`@nestjs/jwt`) para autenticação de usuários
- [Swagger] (`@nestjs/swagger`) para documentação
- [Infisical](https://infisical.com/) para gerenciamento de segredos

## Pré-requisitos

- Node.js 20+
- Acesso ao banco de dados MySQL do projeto
- Acesso ao projeto no Infisical (`npm i -g @infisical/cli`)

## Instalação

```bash
npm install
npm run prisma:generate
```

## Variáveis de ambiente

Os valores reais ficam no Infisical (ambiente `dev`).

| Variável | Descrição |
|---|---|
| `DATABASE_URL1` | String de conexão: `mysql://USUARIO:SENHA@HOST:3306/BANCO` |
| `JWT_SECRET` | Chave de assinatura dos JWT (mínimo de 32 caracteres) |
| `JWT_EXPIRES_IN` | Validade do token (ex.: `1h`) |
| `SERVICE_TOKEN` | Token das chamadas entre serviços (header `X-Service-Token`) |
| `PORT` | Porta da API (padrão: 7544) |
| `CORS_ORIGINS` | Origens permitidas, separadas por vírgula (opcional em dev) |

Gerar um segredo:

```bash
node -e "console.log(require('crypto').randomBytes(48).toString('base64url'))"
```

## Executando

```bash
infisical login
npx infisical run --env=dev -- npm run start
```

A API sobe em `http://localhost:7544` e a documentação Swagger em `http://localhost:7544/docs`.

## Autenticação

| Tipo | Como enviar | Onde vale |
|---|---|---|
| JWT | `Authorization: Bearer <token>` | Rotas com `@Papeis` e `@Interno` |
| Serviço | `X-Service-Token: <token>` | Somente rotas com `@Interno` |
| Nenhuma | — | Rotas com `@Publico` (ex.: `/health`) |

O payload do JWT deve conter `sub` e `papel` (1 = Admin, 2 = Funcionário, 3 = Cliente).

Para gerar um token de teste com os mesmos segredos da aplicação:

```bash
infisical run --env=dev -- npx ts-node gen-token.ts
```

## Rotas principais

| Módulo | Rotas |
|---|---|
| `/charge` | `GET /`, `GET /:id`, `GET /reserva/:id`, `POST /`, `PATCH /:id`, `DELETE /:id` |
| `/charge-itens` | `GET /`, `GET /cobranca/:id`, `GET /:id`, `POST /`, `PATCH /:id`, `DELETE /:id` |
| `/payment` | `GET /`, `GET /cobranca/:id`, `POST /`, `PATCH /:id`, `DELETE /:id` |
| `/health` | `GET /` |

Detalhes de cada rota e dos corpos de requisição estão no Swagger (`/docs`).

## Estrutura

```
src/
├── auth/           # guards, decoradores e papéis
├── charge/         # cobranças
├── charge-itens/   # itens da cobrança
├── commons/        # helpers e validators
├── config/         # validações do .env e configurações do secret
├── payment/        # pagamentos
├── health/         # health check
├── prisma/         # modulo e service do BD
└── main.ts
```

## Problemas comuns

- **401 "Login necessário."**: header ausente ou fora do formato `Bearer <token>`.
- **401 "Sessão inválida ou expirada."**: token assinado com outro `JWT_SECRET` ou expirado. Gere o token via Infisical.
- **403**: papel sem permissão, ou token de serviço em rota sem `@Interno`.
- **500 com "Access denied"**: credenciais do banco incorretas. Rode a aplicação com `infisical run`.


CRIAÇÃO DE CREDENCIAL UNIVERSAL NO INFISICAL






COMANDOS ANTES DE RODAR

npm install
npm run prisma:generate


infisical login
infisical init
RUN COM INFISICAL => npx infisical run --env=dev -- npm run start:dev 

OU
npx infisical run --env=dev -- npm run start