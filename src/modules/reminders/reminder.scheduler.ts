import cron from 'node-cron';
import { prisma } from '../../lib/prisma.js';
import { logger } from '../../lib/logger.js';
import { getSock } from '../../client/whatsapp.js';

export function startReminderScheduler(): void {
  cron.schedule('* * * * *', async () => {
    await checkReminders();
  });

  logger.info('ReminderScheduler iniciado');
}

async function checkReminders(): Promise<void> {
  const now = new Date();

  try {
    const dueReminders = await prisma.reminder.findMany({
      where: {
        remindAt: {
          lte: now,
        },
        done: false,
      },
    });

    if (dueReminders.length === 0) {
      return;
    }

    logger.info({ count: dueReminders.length }, 'Verificando lembretes vencidos');

    const sock = getSock();
    if (!sock) {
      logger.warn('Socket não disponível para enviar lembretes');
      return;
    }

    for (const reminder of dueReminders) {
      try {
        await sock.sendMessage(reminder.phone, {
          text: `Lembrete: ${reminder.text}`,
        });

        await prisma.reminder.update({
          where: { id: reminder.id },
          data: { done: true },
        });

        logger.info({ id: reminder.id, phone: reminder.phone }, 'Lembrete enviado');
      } catch (error) {
        logger.error({ error, reminder }, 'Erro ao enviar lembrete');
      }
    }
  } catch (error) {
    logger.error({ error }, 'Erro ao verificar lembretes');
  }
}