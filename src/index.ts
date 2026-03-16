import { config as dotenvConfig } from 'dotenv';
import { fileURLToPath } from 'url';
import { dirname, resolve } from 'path';

// Find .env file in same directory as index.ts
const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);
const envPath = resolve(__dirname, '../.env');

dotenvConfig({ path: envPath, override: true });

console.error('DEBUG: .env loaded from:', envPath);
console.error('DEBUG: WHATSAPP_PHONE =', process.env.WHATSAPP_PHONE);
console.error('DEBUG: ANTHROPIC_KEY =', process.env.ANTHROPIC_API_KEY?.substring(0, 15));

import { initEnv } from './config/env.js';
import { logger } from './lib/logger.js';
import { connectToWhatsApp } from './client/whatsapp.js';
import { handleMessage } from './handlers/message.handler.js';

async function main(): Promise<void> {
  logger.info('Iniciando wa-assistant...');

  const env = initEnv();
  logger.info({ env: { ...env, ANTHROPIC_API_KEY: '***', OPENWEATHER_API_KEY: '***' } }, 'Configuração carregada');

  await connectToWhatsApp();

  const { setMessageHandler } = await import('./client/whatsapp.js');
  setMessageHandler(handleMessage);

  logger.info('Bot pronto para receber mensagens');
}

main().catch((error) => {
  logger.fatal({ error }, 'Erro fatal ao iniciar o bot');
  process.exit(1);
});