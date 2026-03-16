import { prisma } from '../../lib/prisma.js';
import { logger } from '../../lib/logger.js';
import type { Note, NoteService } from './note.types.js';
import { format } from 'date-fns';

export class NoteServiceImpl implements NoteService {
  async create(phone: string, content: string, tags?: string[]): Promise<Note> {
    const note = await prisma.note.create({
      data: {
        phone,
        content,
        tags: tags || [],
      },
    });

    logger.info({ phone, content, tags }, 'Nota criada');
    return note;
  }

  async list(phone: string): Promise<Note[]> {
    const notes = await prisma.note.findMany({
      where: { phone },
      orderBy: { createdAt: 'desc' },
      take: 10,
    });

    return notes;
  }

  async search(phone: string, query: string): Promise<Note[]> {
    const notes = await prisma.note.findMany({
      where: {
        phone,
        content: {
          contains: query,
          mode: 'insensitive',
        },
      },
      orderBy: { createdAt: 'desc' },
      take: 10,
    });

    return notes;
  }
}

let noteServiceInstance: NoteService | null = null;

export function getNoteService(): NoteService {
  if (!noteServiceInstance) {
    noteServiceInstance = new NoteServiceImpl();
  }
  return noteServiceInstance;
}

export function formatNoteList(notes: Note[]): string {
  if (notes.length === 0) {
    return 'Você não tem notas salvas.';
  }

  const list = notes.map((n, i) => {
    const dateStr = format(n.createdAt, 'dd/MM/yyyy');
    const tagsStr = n.tags.length > 0 ? ` [${n.tags.join(', ')}]` : '';
    return `${i + 1}. ${n.content}${tagsStr} — ${dateStr}`;
  });

  return `Suas notas (${notes.length}):\n${list.join('\n')}`;
}