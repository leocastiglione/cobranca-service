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

## Testes

Os testes usam o [Vitest](https://vitest.dev/) e **não acessam o banco de dados**: o Prisma é simulado (mock). Por isso rodam sem credenciais, sem Infisical e em poucos segundos.

### Como rodar

```bash
npm run vitest        # executa todos os testes uma vez
npx vitest            # modo watch: reexecuta ao salvar um arquivo
npx vitest run src/charge   # roda só os testes de uma pasta
```

Resultado esperado: **5 arquivos e 81 testes passando**.

### O que é testado

| Arquivo | Tipo | Testes | O que verifica |
|---|---|---|---|
| `src/auth/guards.spec.ts` | Unitário | 18 | Autenticação (JWT e `X-Service-Token`), rotas públicas e autorização por papel |
| `src/charge/charge.service.spec.ts` | Unitário | 13 | Cálculo do total, validações, buscas e exclusão lógica de cobranças |
| `src/payment/payment.service.spec.ts` | Unitário | 16 | Quitação da cobrança, notificação da Reserva (com retentativas) e exclusão lógica |
| `src/charge_itens/charge_itens.service.spec.ts` | Unitário | 12 | Cálculo do total do item, validações e exclusão lógica |
| `test/app.e2e-spec.ts` | HTTP | 22 | Rotas com os guards reais: papéis, rotas `@Interno` e validação de entrada |

### Detalhes de cada grupo

**Guards (`guards.spec.ts`)**
- `AutenticacaoGuard`: libera rotas `@Publico`; aceita `X-Service-Token` correto; retorna 401 sem header, com prefixo diferente de `Bearer` ou com JWT inválido/expirado.
- `AcessoGuard`: retorna 403 quando o papel não é permitido ou quando um token de serviço chama uma rota que não é `@Interno`.

**Services (charge, payment e charge_itens)**
- O total é calculado corretamente (cobrança: base + adicional − desconto; item: quantidade × valor unitário) e valores negativos são rejeitados.
- Registros inexistentes retornam 404.
- A exclusão é lógica (status 2): o registro some das listagens e uma segunda exclusão retorna 400.
- No pagamento, a cobrança só vira "paga" quando a soma dos pagamentos atinge o total. Nesse momento a Reserva é notificada. Em erro 5xx ou de rede a chamada é repetida até 3 vezes. Em erro 4xx não há nova tentativa, e a falha na notificação não impede a criação do pagamento.

**Testes HTTP (`app.e2e-spec.ts`)**
- Sobem a aplicação com os guards e o `ValidationPipe` reais, usando services simulados.
- Conferem o acesso por papel (Admin e Funcionário passam; Cliente recebe 403) e que o token de serviço só funciona nas rotas `@Interno`.
- Conferem a validação: campos obrigatórios ausentes, campos desconhecidos, mais de 2 casas decimais, `reserva_id` não positivo e `:id` não numérico retornam 400.

### Como os mocks funcionam

- Os services recebem um objeto `prisma` falso (`vi.fn()` em cada método), e os testes definem o que cada consulta retorna.
- O cliente gerado do Prisma é substituído por uma versão que expõe apenas o `Decimal` (da biblioteca `decimal.js`), usado nos cálculos.
- A chamada `fetch` para a Reserva é simulada, então nenhum serviço externo é acionado.

### Limitações

Como o banco é simulado, os testes **não detectam** erros de SQL, de schema, de migração ou de conexão. Para validar essas partes, teste manualmente pelo Swagger (`/docs`) com `infisical run --env=dev -- npm run start:dev`.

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