import { ContactRole } from '../interfaces/emergency.interface';

export class CreateContactDto {
  elderId: string;
  name: string;
  phone: string;
  role: ContactRole;
  priority: number;
  relation: string;
}

export class UpdateContactDto {
  name?: string;
  phone?: string;
  role?: ContactRole;
  priority?: number;
  relation?: string;
}

export class TriggerEventDto {
  elderId: string;
  type: string;
  description: string;
}

export class RecordCallResultDto {
  status: 'connected' | 'no_answer' | 'busy' | 'failed';
  duration?: number;
}

export class ResolveEventDto {
  summary: string;
  actions: string[];
}
