import { z } from 'zod';

const envSchema = z.object({
  // WhatsApp
  WHATSAPP_PHONE: z.string().min(1),
  ALLOWED_PHONES: z.string().min(1),

  // Database
  DATABASE_URL: z.string().min(1),

  // AI
  ANTHROPIC_API_KEY: z.string().min(1),

  // Weather
  OPENWEATHER_API_KEY: z.string().min(1),
  OPENWEATHER_LANG: z.string().default('pt_br'),
  OPENWEATHER_UNITS: z.string().default('metric'),

  // App
  TZ: z.string().default('America/Bahia'),
  LOG_LEVEL: z.enum(['debug', 'info', 'warn', 'error']).default('info'),
  NODE_ENV: z.enum(['development', 'production']).default('development'),
});

export type Env = z.infer<typeof envSchema>;

let env: Env | null = null;

export function getEnv(): Env {
  if (env) {
    return env;
  }

  const result = envSchema.safeParse(process.env);

  if (!result.success) {
    console.error('Erro de validação de variáveis de ambiente:');
    result.error.issues.forEach((issue) => {
      console.error(`  - ${issue.path.join('.')}: ${issue.message}`);
    });
    process.exit(1);
  }

  env = result.data;
  return env;
}

export function initEnv(): Env {
  return getEnv();
}