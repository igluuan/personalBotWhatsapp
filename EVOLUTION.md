# Evolução do Projeto wa-assistant

## Visão Geral

Este documento registra a evolução e implementação do projeto **wa-assistant**, um bot de assistente pessoal para WhatsApp desenvolvido com TypeScript, Node.js, Baileys, Prisma/PostgreSQL e Claude AI.

---

## Cronograma de Implementação

### Fase 0: Setup Inicial (2026-03-15)

**Objetivo:** Configurar a estrutura base do projeto.

**Arquivos criados:**
- `package.json` — Dependências principais e scripts
- `tsconfig.json` — Configuração TypeScript com strict mode
- `.gitignore` — Ignora node_modules, .env, auth_info
- `.env.example` — Template de variáveis de ambiente
- `prisma/schema.prisma` — Schema do banco com modelos Reminder e Note

**Dependências instaladas:**
- `@anthropic-ai/sdk` — Claude AI
- `@whiskeysockets/baileys` — WhatsApp
- `@prisma/client` + `prisma` — ORM
- `axios` — HTTP client
- `date-fns` + `date-fns-tz` — Datas
- `node-cron` — Agendamento
- `pino` + `pino-pretty` — Logging
- `qrcode-terminal` — QR Code
- `zod` — Validação
- `tsx` — Execução em modo desenvolvimento
- `typescript` — Compilação

---

### Fase 1: Configuração Base

**Objetivo:** Criar libs e configurações fundamentais.

**Arquivos criados:**

#### `src/config/env.ts`
- Validação de variáveis de ambiente com Zod
- Schema com validação de tipos
- Variáveis: WHATSAPP_PHONE, ALLOWED_PHONES, DATABASE_URL, ANTHROPIC_API_KEY, OPENWEATHER_API_KEY, OPENWEATHER_UNITS, OPENWEATHER_LANG, TZ, LOG_LEVEL, NODE_ENV

#### `src/lib/logger.ts`
- Pino logger com configuração condicional
- Pretty print em development
- JSON em production

#### `src/lib/prisma.ts`
- Singleton PrismaClient
- Event listeners para warn/error
- Conexão reutilizável

---

### Fase 2: Conexão WhatsApp

**Objetivo:** Implementar conexão com Baileys.

**Arquivos criados:**

#### `src/client/whatsapp.ts`
- Conexão Baileys com sessão persistente (`./auth_info`)
- QR Code no terminal
- Reconexão automática
- Filtros:
  - Ignora mensagens de grupos (`@g.us`)
  - Ignora mensagens do próprio bot (`fromMe`)
  - Whitelist de telefones autorizados
- Funções exportadas:
  - `connectToWhatsApp()` — Inicia conexão
  - `sendMessage(to, text)` — Envia mensagens
  - `setMessageHandler()` — Registra handler de mensagens

#### `src/index.ts`
- Entrypoint da aplicação
- Inicializa config, logger, conexão WhatsApp
- Registra handler de mensagens

---

### Fase 3: IntentService (NLU)

**Objetivo:** Classificar intenções com Claude Haiku.

**Arquivos criados:**

#### `src/ai/intent.service.ts`
- Prompt de sistema com few-shot examples
- Cache em Map para evitar chamadas repetidas
- Modelo: `claude-haiku-3-5-20251001`
- Retorna JSON: `{ intent, entities, confidence }`

**Intenções suportadas:**
| Intent | Entidades |
|--------|-----------|
| `weather.get` | city |
| `reminder.create` | text, time, date |
| `reminder.list` | — |
| `reminder.delete` | text |
| `note.create` | content, tags |
| `note.list` | — |
| `note.search` | query |
| `help` | — |
| `unknown` | — |

---

### Fase 4: Módulo Clima

**Arquivos criados:**

#### `src/modules/weather/weather.types.ts`
- Interfaces WeatherData e WeatherService

#### `src/modules/weather/weather.service.ts`
- API OpenWeatherMap
- Mapeamento de ícones
- Formatação de resposta em português
- Tratamento de erros (cidade não encontrada, API key inválida)

---

### Fase 5: Módulo Lembretes

**Arquivos criados:**

#### `src/modules/reminders/reminder.types.ts`
- Interfaces Reminder, ReminderService, CreateReminderDTO

#### `src/modules/reminders/reminder.service.ts`
- CRUD completo via Prisma
- `create(phone, text, remindAt)` — Cria lembrete
- `list(phone)` — Lista próximos 10 lembretes
- `delete(phone, id)` — Remove por ID
- `deleteByText(phone, text)` — Remove por texto
- `formatReminderList()` — Formata lista para usuário

#### `src/modules/reminders/reminder.scheduler.ts`
- Cron job `* * * * *` (a cada minuto)
- Busca lembretes vencidos (`remindAt <= now AND done = false`)
- Envia mensagem via Baileys
- Marca como `done = true`
- Evita.envio duplicado

---

### Fase 6: Módulo Notas

**Arquivos criados:**

#### `src/modules/notes/note.types.ts`
- Interfaces Note e NoteService

#### `src/modules/notes/note.service.ts`
- `create(phone, content, tags?)` — Cria nota
- `list(phone)` — Lista últimas 10 notas
- `search(phone, query)` — Busca por substring
- `formatNoteList()` — Formata lista para usuário

---

### Fase 7: Roteador de Mensagens

**Arquivos criados:**

#### `src/handlers/message.handler.ts`
- Integra IntentService com todos os módulos
- Normaliza datas e horas para formato brasileiro
- Envia respostas formatadas via WhatsApp
- Tratamento de erros com mensagem amigável
- Inicializa o ReminderScheduler

**Fluxo de processamento:**
1. Recebe mensagem + telefone remetente
2. Chama IntentService para classificar
3. Executa ação conforme intent identificada
4. Formata resposta em português brasileiro
5. Envia via Baileys

---

### Fase 8: Deploy

**Arquivos criados:**

#### `Dockerfile`
- Multi-stage build (base, deps, builder, runner)
- Alpine Linux para menor tamanho
- Prisma generate + build TypeScript
- Usuário não-root em produção

#### `docker-compose.yml`
- Serviço `postgres`: PostgreSQL 16 Alpine
- Serviço `app`: Aplicação Node.js
- Healthcheck no banco
- Volumes persistentes

#### `deploy.sh`
- Script de deploy para VPS Contabo
- git push + pull no servidor
- npm ci + prisma migrate
- Docker compose restart

---

## Estrutura Final

```
wa-assistant/
├── src/
│   ├── index.ts                    # Entrypoint
│   ├── client/
│   │   └── whatsapp.ts             # Conexão Baileys
│   ├── handlers/
│   │   └── message.handler.ts     # Roteador de mensagens
│   ├── modules/
│   │   ├── weather/
│   │   │   ├── weather.service.ts
│   │   │   └── weather.types.ts
│   │   ├── reminders/
│   │   │   ├── reminder.service.ts
│   │   │   ├── reminder.scheduler.ts
│   │   │   └── reminder.types.ts
│   │   └── notes/
│   │       ├── note.service.ts
│   │       └── note.types.ts
│   ├── ai/
│   │   └── intent.service.ts       # Claude Haiku
│   ├── lib/
│   │   ├── prisma.ts               # Singleton Prisma
│   │   └── logger.ts               # Pino logger
│   └── config/
│       └── env.ts                  # Zod validação
├── prisma/
│   └── schema.prisma
├── Dockerfile
├── docker-compose.yml
├── deploy.sh
├── package.json
├── tsconfig.json
├── .env.example
├── .gitignore
├── PLAN.md
├── claude.md
└── EVOLUTION.md
```

---

## Como Executar

### Desenvolvimento
```bash
npm install
docker compose up -d postgres
npm run db:migrate:dev
npm run dev
```

### Produção
```bash
docker compose up -d
```

---

## Decisões Técnicas

1. **Strict TypeScript** — Sem `any` implícito, tipos explícitos em todo lugar
2. **Singleton pattern** — Prisma, Logger, Services com instância única
3. **Async/Await** — Todo código assíncrono com try/catch
4. **Pino logger** — Pretty em dev, JSON em prod
5. **Cache simples** — Map para intents repetidas
6. **Sem framework HTTP** — Bot puro, sem API REST
7. **Português brasileiro** — Todas as respostas em pt-BR, tom casual

---

## Próximos Passos (Futuro)

- [ ] Mensagem de boas-vindas no primeiro contato
- [ ] Mais intents (contatos, tarefas, etc)
- [ ] Tests unitários e de integração
- [ ] Métricas e监控
- [ ] Sistema de plugins para novos módulos
- [ ] Suporte a áudio (transcrição)
- [ ] Agendamento recorrente para lembretes