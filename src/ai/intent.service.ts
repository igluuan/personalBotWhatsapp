import Anthropic from '@anthropic-ai/sdk';
import { getEnv } from '../config/env.js';
import { logger } from '../lib/logger.js';

export interface IntentResult {
  intent: string;
  entities: Record<string, unknown>;
  confidence: number;
}

const CACHE = new Map<string, IntentResult>();

const SYSTEM_PROMPT = `Você é um classificador de intenções para um assistente pessoal no WhatsApp.

Retorne APENAS JSON válido, sem texto antes ou depois. Use este formato exato:

{"intent": "nomeDaIntencao", "entities": {"campo1": "valor1", "campo2": "valor2"}, "confidence": 0.95}

Intenções válidas:
- "weather.get": requer entidade "city" (cidade)
- "reminder.create": requer "text" (o que lembrar), "time" (hora), "date" (data)
- "reminder.list": sem entidades
- "reminder.delete": requer "text" (descrição do lembrete a cancelar)
- "note.create": requer "content" (conteúdo da nota), opcional "tags" (array de tags)
- "note.list": sem entidades
- "note.search": requer "query" (termo de busca)
- "help": sem entidades
- "unknown": não foi possível entender

Regras:
- dates devem ser normalizadas para ISO 8601 relativo ao momento atual (2026-03-15)
- times no formato HH:MM
- confidence abaixo de 0.5 deve usar "unknown"
- Exemplos:
  Input: "clima em Salvador" → {"intent": "weather.get", "entities": {"city": "Salvador"}, "confidence": 0.95}
  Input: "me lembra de tomar remédio às 20h" → {"intent": "reminder.create", "entities": {"text": "tomar remédio", "time": "20:00", "date": "2026-03-15"}, "confidence": 0.9}
  Input: "nota: comprar café" → {"intent": "note.create", "entities": {"content": "comprar café"}, "confidence": 0.95}`;

export class IntentService {
  private client: Anthropic;

  constructor() {
    const env = getEnv();
    this.client = new Anthropic({
      apiKey: env.ANTHROPIC_API_KEY,
    });
  }

  async classify(message: string): Promise<IntentResult> {
    const cacheKey = message.trim().toLowerCase();
    const cached = CACHE.get(cacheKey);
    if (cached) {
      logger.debug({ message, intent: cached.intent }, 'Intent cache hit');
      return cached;
    }

    try {
      const response = await this.client.messages.create({
        model: 'claude-haiku-3-5-20251001',
        max_tokens: 300,
        system: SYSTEM_PROMPT,
        messages: [
          {
            role: 'user',
            content: message,
          },
        ],
      });

      const content = response.content[0];
      if (!content || content.type !== 'text') {
        logger.warn({ message }, 'Resposta inválida do Claude');
        return { intent: 'unknown', entities: {}, confidence: 0 };
      }

      const jsonMatch = content.text.match(/\{[\s\S]*\}/);
      if (!jsonMatch) {
        logger.warn({ message, response: content.text }, 'JSON não encontrado na resposta');
        return { intent: 'unknown', entities: {}, confidence: 0 };
      }

      const result = JSON.parse(jsonMatch[0]) as IntentResult;

      if (!result.intent) {
        result.intent = 'unknown';
      }
      if (!result.confidence) {
        result.confidence = 0;
      }
      if (!result.entities) {
        result.entities = {};
      }

      CACHE.set(cacheKey, result);
      logger.info({ message, intent: result.intent, confidence: result.confidence }, 'Intent classificada');

      return result;
    } catch (error) {
      logger.error({ error, message }, 'Erro ao classificar intenção');
      return { intent: 'unknown', entities: {}, confidence: 0 };
    }
  }
}

let intentServiceInstance: IntentService | null = null;

export function getIntentService(): IntentService {
  if (!intentServiceInstance) {
    intentServiceInstance = new IntentService();
  }
  return intentServiceInstance;
}