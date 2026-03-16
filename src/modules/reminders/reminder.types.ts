export interface Reminder {
  id: string;
  phone: string;
  text: string;
  remindAt: Date;
  done: boolean;
  createdAt: Date;
}

export interface ReminderService {
  create(phone: string, text: string, remindAt: Date): Promise<Reminder>;
  list(phone: string): Promise<Reminder[]>;
  delete(phone: string, id: string): Promise<void>;
}

export interface CreateReminderDTO {
  text: string;
  time: string;
  date: string;
}