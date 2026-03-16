# wa-assistant — Plano de Desenvolvimento MVP

## Visão geral

Bot de assistente pessoal no WhatsApp com três módulos no MVP: **clima**, **lembretes** e **notas**. Stack: TypeScript + Node.js + Baileys + PostgreSQL + Prisma + Claude AI.

---

## Stack

| Camada | Tecnologia |
|---|---|
| Linguagem | TypeScript 5.x |
| Runtime | Node.js 20 LTS |
| WhatsApp | Baileys 6.x |
| Banco | PostgreSQL + Prisma ORM |
| IA / NLU | Anthropic Claude (haiku-3-5) |
| Clima | OpenWeatherMap API |
| Scheduler | node-cron |
| Logger | Pino |
| Validação | Zod |
| Dev | tsx (watch mode) |

---

## Estrutura de pastas

```
wa-assistant/
├── src/
│   ├── index.ts                  # entrypoint — inicia Baileys e registra handlers
│   ├── client/
│   │   └── whatsapp.ts           # conexão Baileys, QR, reconexão automática
│   ├── handlers/
│   │   └── message.handler.ts    # roteador principal de mensagens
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
│   │   └── intent.service.ts     # Claude detecta intenção e extrai entidades
│   ├── lib/
│   │   ├── prisma.ts             # singleton do PrismaClient
│   │   └── logger.ts             # instância Pino
│   └── config/
│       └── env.ts                # variáveis de ambiente validadas com Zod
├── prisma/
│   └── schema.prisma
├── .env.example
├── .gitignore
├── tsconfig.json
├── package.json
├── PLAN.md
└── claude.md
```

---

## Schema do banco (Prisma)

```prisma
model Reminder {
  id        String    @id @default(cuid())
  phone     String
  text      String
  remindAt  DateTime
  done      Boolean   @default(false)
  createdAt DateTime  @default(now())
}

model Note {
  id        String   @id @default(cuid())
  phone     String
  content   String
  tags      String[] @default([])
  createdAt DateTime @default(now())
}
```

---

## Fluxo de mensagem

```
Usuário envia mensagem
        │
        ▼
message.handler.ts
        │
        ▼
intent.service.ts  ←── Claude Haiku classifica intenção
        │
   ┌────┴────┬──────────┐
   ▼         ▼          ▼
weather   reminder    notes
service   service     service
   │         │          │
   └────┬────┘          │
        ▼               ▼
   resposta formatada enviada via Baileys
```

---

## Intenções suportadas no MVP

| Intenção | Exemplos de input |
|---|---|
| `weather.get` | "clima em Salvador", "vai chover hoje?" |
| `reminder.create` | "me lembra de tomar remédio às 20h", "lembra eu de ligar amanhã 9h" |
| `reminder.list` | "quais são meus lembretes?", "meus lembretes" |
| `reminder.delete` | "cancela o lembrete do remédio" |
| `note.create` | "nota: comprar café", "anota que preciso renovar CNH" |
| `note.list` | "minhas notas", "lista minhas anotações" |
| `note.search` | "busca nota sobre café", "tem nota sobre CNH?" |
| `help` | "ajuda", "/help", "o que você faz?" |

---

## Módulos — contrato de cada serviço

### WeatherService
```ts
getWeather(city: string): Promise<string>
// retorna mensagem formatada com temp, condição e ícone
```

### ReminderService
```ts
create(phone: string, text: string, remindAt: Date): Promise<Reminder>
list(phone: string): Promise<Reminder[]>
delete(phone: string, id: string): Promise<void>
```

### ReminderScheduler
```ts
// roda a cada minuto via node-cron
// busca reminders com remindAt <= now e done = false
// envia mensagem e marca done = true
```

### NoteService
```ts
create(phone: string, content: string, tags?: string[]): Promise<Note>
list(phone: string): Promise<Note[]>
search(phone: string, query: string): Promise<Note[]>
```

### IntentService (Claude)
```ts
classify(message: string): Promise<{
  intent: string
  entities: Record<string, string>
}>
// Exemplo de retorno:
// { intent: "reminder.create", entities: { text: "tomar remédio", time: "20:00" } }
```

---

## Variáveis de ambiente

```env
# WhatsApp
WHATSAPP_PHONE=5511999999999     # número do bot (com DDI)
ALLOWED_PHONES=5511988887777     # números autorizados (vírgula para múltiplos)

# Banco
DATABASE_URL=postgresql://user:pass@localhost:5432/wa_assistant

# IA
ANTHROPIC_API_KEY=sk-ant-...

# Clima
OPENWEATHER_API_KEY=...
OPENWEATHER_LANG=pt_br
OPENWEATHER_UNITS=metric

# App
TZ=America/Bahia
LOG_LEVEL=info
```

---

## Plano de desenvolvimento — tarefas em ordem

### Fase 0 — Setup (dia 1)
- [ ] `npm init`, instalar dependências
- [ ] Configurar `tsconfig.json` com paths
- [ ] Configurar ESLint + Prettier
- [ ] Criar `prisma/schema.prisma` e rodar primeira migration
- [ ] Criar `src/config/env.ts` com Zod (valida vars no boot)
- [ ] Criar `src/lib/logger.ts` (Pino pretty em dev, JSON em prod)
- [ ] Criar `src/lib/prisma.ts` (singleton)

### Fase 1 — Conexão WhatsApp (dia 1–2)
- [ ] Implementar `src/client/whatsapp.ts`
  - Conexão Baileys com sessão persistente em `./auth_info`
  - QR no terminal via `qrcode-terminal`
  - Reconexão automática com backoff
  - Log de eventos de conexão
- [ ] Implementar `src/index.ts` — inicializa cliente e passa mensagens pro handler

### Fase 2 — Roteador de mensagens (dia 2)
- [ ] Implementar `src/handlers/message.handler.ts`
  - Ignora mensagens de grupos
  - Verifica whitelist (`ALLOWED_PHONES`)
  - Chama `IntentService` e redireciona para módulo correto
  - Trata erros com mensagem amigável

### Fase 3 — IntentService (dia 2–3)
- [ ] Implementar `src/ai/intent.service.ts`
  - Prompt estruturado para Claude Haiku
  - Retorna JSON `{ intent, entities }`
  - Fallback para `unknown` se confiança baixa
  - Cache simples em Map para inputs idênticos

### Fase 4 — Módulo Clima (dia 3)
- [ ] Implementar `src/modules/weather/weather.service.ts`
  - Chama OpenWeatherMap com cidade extraída pelo Claude
  - Formata resposta com temperatura, sensação, condição e umidade
  - Trata cidade não encontrada

### Fase 5 — Módulo Lembretes (dia 3–4)
- [ ] Implementar `src/modules/reminders/reminder.service.ts`
  - CRUD completo contra PostgreSQL via Prisma
- [ ] Implementar `src/modules/reminders/reminder.scheduler.ts`
  - Cron `* * * * *` (todo minuto)
  - Busca lembretes vencidos, envia e marca `done = true`

### Fase 6 — Módulo Notas (dia 4)
- [ ] Implementar `src/modules/notes/note.service.ts`
  - Criar nota com extração de tags automática pelo Claude
  - Listar últimas 10 notas
  - Busca por substring no conteúdo

### Fase 7 — Polish e deploy (dia 5)
- [ ] Mensagem de boas-vindas no primeiro contato
- [ ] Comando `/help` com lista de exemplos
- [ ] Criar `Dockerfile` multi-stage
- [ ] Criar `docker-compose.yml` (app + postgres)
- [ ] Criar `deploy.sh` para VPS Contabo
- [ ] Testar fluxo completo end-to-end

---

## Exemplos de UX esperada

```
Usuário: clima em Salvador
Bot: Salvador, BA — 29°C, sensação de 33°C
     Parcialmente nublado, umidade 78%

Usuário: lembra eu de tomar remédio às 21h
Bot: Lembrete criado! Vou te avisar hoje às 21:00.

[às 21:00]
Bot: Lembrete: tomar remédio

Usuário: nota: renovar CNH até março
Bot: Nota salva! Use "minhas notas" para listar.

Usuário: minhas notas
Bot: Suas notas (1):
     1. Renovar CNH até março — 15/03/2026
```

---

## Dependências principais

```json
{
  "@anthropic-ai/sdk": "^0.39.0",
  "@prisma/client": "^5.22.0",
  "@whiskeysockets/baileys": "^6.7.9",
  "axios": "^1.7.9",
  "date-fns": "^4.1.0",
  "date-fns-tz": "^3.2.0",
  "node-cron": "^3.0.3",
  "pino": "^9.5.0",
  "pino-pretty": "^13.0.0",
  "qrcode-terminal": "^0.12.0",
  "zod": "^3.23.8",
  "tsx": "^4.19.0"
}
```
