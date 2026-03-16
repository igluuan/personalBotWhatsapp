export interface Note {
  id: string;
  phone: string;
  content: string;
  tags: string[];
  createdAt: Date;
}

export interface NoteService {
  create(phone: string, content: string, tags?: string[]): Promise<Note>;
  list(phone: string): Promise<Note[]>;
  search(phone: string, query: string): Promise<Note[]>;
}