export type ContactRole = 'family' | 'neighbor' | 'doctor' | 'property';

export type EventStatus = 'active' | 'resolved';

export type CallStatus = 'ringing' | 'connected' | 'no_answer' | 'busy' | 'failed';

export interface Elder {
  id: string;
  name: string;
  age: number;
  address: string;
  healthNotes: string;
}

export interface EmergencyContact {
  id: string;
  elderId: string;
  name: string;
  phone: string;
  role: ContactRole;
  priority: number;
  relation: string;
}

export interface EmergencyEvent {
  id: string;
  elderId: string;
  type: string;
  description: string;
  status: EventStatus;
  currentContactIndex: number;
  createdAt: string;
  resolvedAt: string | null;
}

export interface CallAttempt {
  id: string;
  eventId: string;
  contactId: string;
  contactName: string;
  contactRole: ContactRole;
  contactPhone: string;
  status: CallStatus;
  calledAt: string;
  answeredAt: string | null;
  duration: number | null;
}

export interface DispositionReport {
  id: string;
  eventId: string;
  elderName: string;
  eventType: string;
  eventDescription: string;
  summary: string;
  actions: string[];
  callTimeline: {
    contactName: string;
    contactRole: ContactRole;
    contactPhone: string;
    status: CallStatus;
    calledAt: string;
    answeredAt: string | null;
    duration: number | null;
  }[];
  resolvedByName: string | null;
  createdAt: string;
}

export const ROLE_LABELS: Record<ContactRole, string> = {
  family: '家属',
  neighbor: '邻里',
  doctor: '社区医生',
  property: '物业',
};

export const CALL_STATUS_LABELS: Record<CallStatus, string> = {
  ringing: '振铃中',
  connected: '已接通',
  no_answer: '未接听',
  busy: '占线',
  failed: '呼叫失败',
};
