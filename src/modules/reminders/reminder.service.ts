import { prisma } from '../../lib/prisma.js';
import { logger } from '../../lib/logger.js';
import type { Reminder, ReminderService } from './reminder.types.js';
import { format } from 'date-fns';
import { parseISO } from 'date-fns';

export class ReminderServiceImpl implements ReminderService {
  async create(phone: string, text: string, remindAt: Date): Promise<Reminder> {
    const reminder = await prisma.reminder.create({
      data: {
        phone,
        text,
        remindAt,
      },
    });

    logger.info({ phone, text, remindAt: reminder.remindAt }, 'Lembrete criado');
    return reminder;
  }

  async list(phone: string): Promise<Reminder[]> {
    const reminders = await prisma.reminder.findMany({
      where: {
        phone,
        done: false,
      },
      orderBy: {
        remindAt: 'asc',
      },
      take: 10,
    });

    return reminders;
  }

  async delete(phone: string, id: string): Promise<void> {
    await prisma.reminder.delete({
      where: {
        id,
        phone,
      },
    });

    logger.info({ phone, id }, 'Lembrete deletado');
  }

  async deleteByText(phone: string, text: string): Promise<boolean> {
    const reminder = await prisma.reminder.findFirst({
      where: {
        phone,
        done: false,
        text: {
          contains: text,
          mode: 'insensitive',
        },
      },
    });

    if (!reminder) {
      return false;
    }

    await prisma.reminder.delete({
      where: { id: reminder.id },
    });

    logger.info({ phone, text, id: reminder.id }, 'Lembrete deletado por texto');
    return true;
  }
}

let reminderServiceInstance: ReminderService | null = null;

export function getReminderService(): ReminderService {
  if (!reminderServiceInstance) {
    reminderServiceInstance = new ReminderServiceImpl();
  }
  return reminderServiceInstance;
}

export function formatReminderList(reminders: Reminder[]): string {
  if (reminders.length === 0) {
    return 'Você não tem lembretes agendados.';
  }

  const list = reminders.map((r, i) => {
    const dateStr = format(r.remindAt, "dd/MM/yyyy 'às' HH:mm");
    return `${i + 1}. ${r.text} — ${dateStr}`;
  });

  return `Seus lembretes (${reminders.length}):\n${list.join('\n')}`;
}