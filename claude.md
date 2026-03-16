# wa-assistant — Contexto para Agente de IA

## O que é este projeto

Bot de assistente pessoal que opera dentro do WhatsApp. O usuário envia mensagens em linguagem natural (texto ou áudio) e o bot interpreta a intenção, executa a ação e responde de forma humanizada em português brasileiro.

MVP cobre três módulos: **clima**, **lembretes** e **notas**.

---

## Stack obrigatória

- **Runtime**: Node.js 20 LTS
- **Linguagem**: TypeScript 5.x estrito (`strict: true` no tsconfig)
- **WhatsApp**: `@whiskeysockets/baileys` v6.x
- **ORM**: Prisma com PostgreSQL
- **IA**: Anthropic SDK (`@anthropic-ai/sdk`) — modelo `claude-haiku-3-5-20251001`
- **Clima**: OpenWeatherMap REST API
- **Cron**: `node-cron`
- **Logger**: `pino` (pretty em dev, JSON em prod via `LOG_LEVEL`)
- **Validação de env**: `zod`
- **Datas**: `date-fns` + `date-fns-tz`

Não adicione dependências fora desta lista sem justificativa explícita.

---

## Estrutura de pastas — não altere sem motivo

```
src/
├── index.ts                      # entrypoint
├── client/whatsapp.ts            # conexão Baileys
├── handlers/message.handler.ts   # roteador de mensagens
├── modules/
│   ├── weather/weather.service.ts
│   ├── reminders/reminder.service.ts
│   ├── reminders/reminder.scheduler.ts
│   └── notes/note.service.ts
├── ai/intent.service.ts          # Claude classifica intenção
├── lib/prisma.ts                 # singleton PrismaClient
├── lib/logger.ts                 # instância Pino
└── config/env.ts                 # vars de ambiente com Zod
```

---

## Regras de código

### TypeScript
- `strict: true` sempre ligado
- Sem `any` implícito — use tipos explícitos ou `unknown`
- Prefira `interface` para objetos de domínio, `type` para unions e utilitários
- Exports nomeados em todos os módulos (sem `export default` exceto em `index.ts`)
- Sem `console.log` — use sempre `logger.info / logger.warn / logger.error`

### Async
- Sempre `async/await`, nunca `.then().catch()` encadeado
- Todo `await` dentro de `try/catch` com log do erro e mensagem amigável ao usuário
- Nunca deixe Promise rejeitada sem tratamento

### Serviços
- Cada módulo é uma classe com métodos `async`
- Dependências injetadas via construtor (não importe `prisma` direto dentro do método)
- Métodos públicos retornam tipos explícitos — nunca `Promise<any>`

### Mensagens ao usuário
- Sempre em português brasileiro, tom casual mas claro
- Sem markdown (WhatsApp não renderiza `**bold**` em todos os clientes)
- Use `\n` para quebras de linha
- Resposta máxima: ~300 caracteres para respostas simples, ~800 para listas

---

## IntentService — como funciona

`src/ai/intent.service.ts` chama Claude Haiku com um prompt de sistema fixo. O modelo retorna **somente JSON** no formato:

```json
{
  "intent": "reminder.create",
  "entities": {
    "text": "tomar remédio",
    "time": "21:00",
    "date": "today"
  },
  "confidence": 0.95
}
```

### Intenções válidas no MVP

| Intent | Entidades esperadas |
|---|---|
| `weather.get` | `city` (string) |
| `reminder.create` | `text`, `time`, `date` |
| `reminder.list` | — |
| `reminder.delete` | `text` (descrição do lembrete) |
| `note.create` | `content`, `tags` (array opcional) |
| `note.list` | — |
| `note.search` | `query` |
| `help` | — |
| `unknown` | — |

### Regras do prompt de sistema do IntentService
- Instruir o modelo a retornar **apenas JSON válido**, sem texto antes ou depois
- Incluir exemplos de input → output no prompt (few-shot)
- `date` deve ser normalizado para ISO 8601 relativo ao momento atual
- Se não tiver confiança, retornar `{ "intent": "unknown" }`

---

## Baileys — comportamento esperado

```
src/client/whatsapp.ts
```

- Sessão persistida em `./auth_info/` (não commitar este diretório)
- QR exibido no terminal com `qrcode-terminal` na primeira execução
- Reconexão automática com `DisconnectReason` do Baileys
- Ignorar mensagens de grupos (`msg.key.remoteJid` termina com `@g.us`)
- Ignorar mensagens do próprio bot (`msg.key.fromMe === true`)
- Ignorar mensagens sem conteúdo de texto

---

## ReminderScheduler — comportamento esperado

```
src/modules/reminders/reminder.scheduler.ts
```

- Cron `* * * * *` (dispara a cada minuto)
- Query: `remindAt <= now AND done = false`
- Para cada resultado: envia mensagem via Baileys e faz `update({ done: true })`
- Nunca envia o mesmo lembrete duas vezes
- Log de cada lembrete disparado

---

## Configuração de ambiente

Todas as variáveis são validadas com Zod no boot em `src/config/env.ts`. Se qualquer variável obrigatória estiver ausente, o processo termina com erro descritivo.

```env
DATABASE_URL=postgresql://user:pass@localhost:5432/wa_assistant
ANTHROPIC_API_KEY=sk-ant-...
OPENWEATHER_API_KEY=...
OPENWEATHER_UNITS=metric
OPENWEATHER_LANG=pt_br
ALLOWED_PHONES=5511999999999         # vírgula para múltiplos números
TZ=America/Bahia
LOG_LEVEL=info                       # debug | info | warn | error
NODE_ENV=development                 # development | production
```

---

## Prisma schema

```prisma
generator client {
  provider = "prisma-client-js"
}

datasource db {
  provider = "postgresql"
  url      = env("DATABASE_URL")
}

model Reminder {
  id        String   @id @default(cuid())
  phone     String
  text      String
  remindAt  DateTime
  done      Boolean  @default(false)
  createdAt DateTime @default(now())

  @@index([phone, done])
  @@index([remindAt, done])
}

model Note {
  id        String   @id @default(cuid())
  phone     String
  content   String
  tags      String[] @default([])
  createdAt DateTime @default(now())

  @@index([phone])
}
```

---

## O que NÃO fazer

- Não use `express` ou qualquer framework HTTP — este projeto não tem API REST
- Não use `moment.js` — use `date-fns`
- Não commite `auth_info/`, `.env`, `node_modules/`
- Não use `process.exit()` fora do boot de env
- Não adicione estado global mutável fora de singletons explícitos (`prisma.ts`)
- Não dispare mensagens proativas fora do `ReminderScheduler`
- Não altere o schema do Prisma sem criar uma migration (`prisma migrate dev`)

---

## Como rodar em desenvolvimento

```bash
# 1. instalar dependências
npm install

# 2. subir postgres local (ou usar o VPS)
docker compose up -d postgres

# 3. rodar migrations
npm run db:migrate:dev

# 4. iniciar em watch mode
npm run dev
# → QR aparece no terminal, escanear com WhatsApp
```

## Como fazer deploy no VPS (Contabo)

```bash
# na máquina local
./deploy.sh

# deploy.sh faz:
# 1. git push origin main
# 2. ssh VPS: git pull + npm ci + npm run db:migrate + docker compose restart app
```

---

## Ordem de implementação sugerida para o agente

1. `src/config/env.ts` — validação de ambiente
2. `src/lib/logger.ts` e `src/lib/prisma.ts` — utilitários base
3. `prisma/schema.prisma` + migration inicial
4. `src/client/whatsapp.ts` — conexão Baileys
5. `src/ai/intent.service.ts` — classificação de intenção
6. `src/modules/weather/weather.service.ts`
7. `src/modules/reminders/reminder.service.ts` + `reminder.scheduler.ts`
8. `src/modules/notes/note.service.ts`
9. `src/handlers/message.handler.ts` — conecta tudo
10. `src/index.ts` — entrypoint final
11. `Dockerfile` + `docker-compose.yml` + `deploy.sh`
