import makeWASocket, {
  DisconnectReason,
  useMultiFileAuthState,
  type WASocket,
  type ChatUpdate,
  type MessageUpsertType,
} from '@whiskeysockets/baileys';
import { Boom } from '@hapi/boom';
import Qrcode from 'qrcode-terminal';
import { logger } from '../lib/logger.js';
import { getEnv } from '../config/env.js';

export type MessageHandler = (message: string, sender: string) => Promise<void>;

let sock: WASocket | null = null;
let messageHandler: MessageHandler | null = null;

export function setMessageHandler(handler: MessageHandler): void {
  messageHandler = handler;
}

function extractMessageContent(message: any): string | null {
  if (message.conversation) {
    return message.conversation;
  }
  if (message.extendedTextMessage?.text) {
    return message.extendedTextMessage.text;
  }
  if (message.imageMessage?.caption) {
    return message.imageMessage.caption;
  }
  if (message.videoMessage?.caption) {
    return message.videoMessage.caption;
  }
  return null;
}

function getSenderJid(message: any): string | null {
  return message.key.participant || message.key.remoteJid;
}

async function handleMessageUpdate(update: ChatUpdate): Promise<void> {
  if (update.messages?.length) {
    for (const msg of update.messages) {
      const shouldIgnore = msg.key.fromMe || msg.key.remoteJid?.endsWith('@g.us');

      if (shouldIgnore) {
        continue;
      }

      const content = extractMessageContent(msg.message);
      if (!content) {
        continue;
      }

      const sender = getSenderJid(msg);
      if (!sender) {
        continue;
      }

      const env = getEnv();
      const allowedPhones = env.ALLOWED_PHONES.split(',').map((p) => p.trim());

      if (!allowedPhones.includes(sender.replace('@s.whatsapp.net', ''))) {
        logger.debug({ sender }, 'Mensagem ignorada - número não autorizado');
        continue;
      }

      logger.info({ sender, content }, 'Mensagem recebida');

      if (messageHandler) {
        try {
          await messageHandler(content, sender);
        } catch (error) {
          logger.error({ error, sender }, 'Erro ao processar mensagem');
        }
      }
    }
  }
}

export async function connectToWhatsApp(): Promise<WASocket> {
  const env = getEnv();
  const authDir = './auth_info';

  const { state, saveCreds } = await useMultiFileAuthState(authDir);

  sock = makeWASocket({
    auth: state,
    printQRInTerminal: true,
    logger: logger as any,
    browser: ['wa-assistant', 'Chrome', '120.0.0'],
  });

  sock.ev.on('creds.update', saveCreds);

  sock.ev.on('connection.update', (update) => {
    const { connection, lastDisconnect, qr } = update;

    if (qr) {
      logger.info('QR Code recebido - escaneie com seu WhatsApp');
      Qrcode.generate(qr, { small: true });
    }

    if (connection === 'close') {
      const reason = (lastDisconnect?.error as Boom)?.output?.statusCode;
      const shouldReconnect = reason !== DisconnectReason.loggedOut;

      logger.warn(
        { reason, shouldReconnect },
        'Conexão encerrada'
      );

      if (shouldReconnect) {
        logger.info('Tentando reconectar...');
        connectToWhatsApp();
      } else {
        logger.error('Logout detectado - remova auth_info e escaneie novamente');
        process.exit(1);
      }
    }

    if (connection === 'open') {
      logger.info({ phone: env.WHATSAPP_PHONE }, 'Conectado ao WhatsApp');
    }
  });

  sock.ev.on('messages.upsert', async ({ messages, type }: { messages: any[]; type: MessageUpsertType }) => {
    if (type === 'notify') {
      await handleMessageUpdate({ messages });
    }
  });

  return sock;
}

export function getSock(): WASocket | null {
  return sock;
}

export async function sendMessage(to: string, text: string): Promise<void> {
  if (!sock) {
    throw new Error('Socket não conectado');
  }

  await sock.sendMessage(to, { text });
  logger.debug({ to, textLength: text.length }, 'Mensagem enviada');
}