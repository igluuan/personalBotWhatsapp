import { getIntentService } from '../ai/intent.service.js';
import { getWeatherService } from '../modules/weather/weather.service.js';
import { getReminderService, formatReminderList } from '../modules/reminders/reminder.service.js';
import { startReminderScheduler } from '../modules/reminders/reminder.scheduler.js';
import { getNoteService, formatNoteList } from '../modules/notes/note.service.js';
import { sendMessage } from '../client/whatsapp.js';
import { logger } from '../lib/logger.js';
import { parse, parseISO } from 'date-fns';
import { format, addDays } from 'date-fns';
import { ptBR } from 'date-fns/locale';

const HELP_MESSAGE = `Olá! Sou seu assistente pessoal. Aqui estão as coisas que posso fazer:

📖 CLIMA
Me pergunte "clima em [cidade]" para saber o tempo.

⏰ LEMBRETES
- "me lembra de [tarefa] às [hora]" para criar um lembrete
- "meus lembretes" para listar
- "cancela o lembrete de [tarefa]" para remover

📝 NOTAS
- "nota: [texto]" para salvar uma nota
- "minhas notas" para listar
- "busca nota sobre [termo]" para procurar

É só mandar sua mensagem em linguagem natural!`;

function normalizeDate(dateStr: string): Date {
  const today = new Date();
  const lowerDate = dateStr.toLowerCase();

  if (lowerDate === 'today' || lowerDate === 'hoje') {
    return today;
  }
  if (lowerDate === 'tomorrow' || lowerDate === 'amanhã') {
    return addDays(today, 1);
  }

  try {
    return parseISO(dateStr);
  } catch {
    // try parsing brazilian format
    try {
      return parse(dateStr, 'dd/MM/yyyy', new Date());
    } catch {
      return today;
    }
  }
}

function normalizeTime(timeStr: string): { hours: number; minutes: number } {
  const [hours, minutes] = timeStr.split(':').map(Number);
  return { hours: hours || 0, minutes: minutes || 0 };
}

function combineDateTime(date: Date, time: { hours: number; minutes: number }): Date {
  const result = new Date(date);
  result.setHours(time.hours, time.minutes, 0, 0);
  return result;
}

export async function handleMessage(message: string, sender: string): Promise<void> {
  logger.info({ sender, message }, 'Processando mensagem');

  try {
    const intentService = getIntentService();
    const result = await intentService.classify(message);

    logger.debug({ intent: result.intent, entities: result.entities }, 'Intenção detectada');

    let response = '';

    switch (result.intent) {
      case 'weather.get': {
        const city = result.entities.city as string;
        if (!city) {
          response = 'Qual cidade você quer saber o clima?';
        } else {
          const weatherService = getWeatherService();
          response = await weatherService.getWeather(city);
        }
        break;
      }

      case 'reminder.create': {
        const text = result.entities.text as string;
        const timeStr = (result.entities.time as string) || '20:00';
        const dateStr = (result.entities.date as string) || 'today';

        if (!text) {
          response = 'Qual lembrete você quer criar?';
        } else {
          const date = normalizeDate(dateStr);
          const time = normalizeTime(timeStr);
          const remindAt = combineDateTime(date, time);

          const reminderService = getReminderService();
          await reminderService.create(sender, text, remindAt);

          response = `Lembrete criado! Vou te avisar em ${format(remindAt, "dd/MM 'às' HH:mm", { locale: ptBR })}.`;
        }
        break;
      }

      case 'reminder.list': {
        const reminderService = getReminderService();
        const reminders = await reminderService.list(sender);
        response = formatReminderList(reminders);
        break;
      }

      case 'reminder.delete': {
        const text = result.entities.text as string;
        if (!text) {
          response = 'Qual lembrete você quer cancelar?';
        } else {
          const reminderService = getReminderService();
          const deleted = await reminderService.deleteByText(sender, text);
          response = deleted ? 'Lembrete cancelado!' : 'Não encontrei esse lembrete.';
        }
        break;
      }

      case 'note.create': {
        const content = result.entities.content as string;
        if (!content) {
          response = 'Qual nota você quer salvar?';
        } else {
          const tags = result.entities.tags as string[] | undefined;
          const noteService = getNoteService();
          await noteService.create(sender, content, tags);
          response = 'Nota salva! Use "minhas notas" para listar.';
        }
        break;
      }

      case 'note.list': {
        const noteService = getNoteService();
        const notes = await noteService.list(sender);
        response = formatNoteList(notes);
        break;
      }

      case 'note.search': {
        const query = result.entities.query as string;
        if (!query) {
          response = 'O que você quer buscar nas notas?';
        } else {
          const noteService = getNoteService();
          const notes = await noteService.search(sender, query);
          response = notes.length > 0
            ? formatNoteList(notes)
            : `Nenhuma nota encontrada sobre "${query}".`;
        }
        break;
      }

      case 'help': {
        response = HELP_MESSAGE;
        break;
      }

      case 'unknown':
      default: {
        response = 'Não entendi sua mensagem. Digite "ajuda" para ver o que posso fazer.';
        break;
      }
    }

    await sendMessage(sender, response);
    logger.info({ sender, response: response.substring(0, 50) }, 'Resposta enviada');
  } catch (error) {
    logger.error({ error, sender, message }, 'Erro ao processar mensagem');
    await sendMessage(sender, 'Tive um erro ao processar sua mensagem. Tente novamente.');
  }
}

startReminderScheduler();