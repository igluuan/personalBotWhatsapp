import pino from 'pino';
import { getEnv } from '../config/env.js';

let loggerInstance: pino.Logger | null = null;

export function getLogger(): pino.Logger {
  if (loggerInstance) {
    return loggerInstance;
  }

  const env = getEnv();

  const isDevelopment = env.NODE_ENV === 'development';

  loggerInstance = pino({
    level: env.LOG_LEVEL,
    transport: isDevelopment
      ? {
          target: 'pino-pretty',
          options: {
            colorize: true,
            translateTime: 'HH:MM:ss',
            ignore: 'pid,hostname',
          },
        }
      : undefined,
    formatters: {
      level: (label) => {
        return { level: label };
      },
    },
  });

  return loggerInstance;
}

export const logger = getLogger();