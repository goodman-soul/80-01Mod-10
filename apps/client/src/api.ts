const BASE = '/api/emergency';

async function request<T>(url: string, options?: RequestInit): Promise<T> {
  const res = await fetch(`${BASE}${url}`, {
    headers: { 'Content-Type': 'application/json' },
    ...options,
  });
  if (!res.ok) throw new Error(`API Error: ${res.status}`);
  return res.json();
}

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
  role: 'family' | 'neighbor' | 'doctor' | 'property';
  priority: number;
  relation: string;
}

export interface CallAttempt {
  id: string;
  eventId: string;
  contactId: string;
  contactName: string;
  contactRole: 'family' | 'neighbor' | 'doctor' | 'property';
  contactPhone: string;
  status: 'ringing' | 'connected' | 'no_answer' | 'busy' | 'failed';
  calledAt: string;
  answeredAt: string | null;
  duration: number | null;
  timeoutSeconds?: number;
  elapsedSeconds?: number;
}

export interface EmergencyEvent {
  id: string;
  elderId: string;
  type: string;
  description: string;
  status: 'active' | 'resolved';
  currentContactIndex: number;
  createdAt: string;
  resolvedAt: string | null;
  callAttempts?: CallAttempt[];
  currentRinging?: CallAttempt & { timeoutSeconds: number; elapsedSeconds: number };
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
    contactRole: 'family' | 'neighbor' | 'doctor' | 'property';
    contactPhone: string;
    status: 'ringing' | 'connected' | 'no_answer' | 'busy' | 'failed';
    calledAt: string;
    answeredAt: string | null;
    duration: number | null;
  }[];
  resolvedByName: string | null;
  createdAt: string;
}

export const api = {
  getElders: () => request<Elder[]>('/elders'),

  getContacts: (elderId: string) => request<EmergencyContact[]>(`/elders/${elderId}/contacts`),

  addContact: (elderId: string, data: Omit<EmergencyContact, 'id' | 'elderId'>) =>
    request<EmergencyContact>(`/elders/${elderId}/contacts`, {
      method: 'POST',
      body: JSON.stringify(data),
    }),

  updateContact: (elderId: string, contactId: string, data: Partial<EmergencyContact>) =>
    request<EmergencyContact>(`/elders/${elderId}/contacts/${contactId}`, {
      method: 'PUT',
      body: JSON.stringify(data),
    }),

  deleteContact: (elderId: string, contactId: string) =>
    request<{ success: boolean }>(`/elders/${elderId}/contacts/${contactId}`, { method: 'DELETE' }),

  moveContact: (elderId: string, contactId: string, direction: 'up' | 'down') =>
    request<EmergencyContact[]>(`/elders/${elderId}/contacts/${contactId}/move`, {
      method: 'POST',
      body: JSON.stringify({ direction }),
    }),

  reorderContacts: (elderId: string, orderedContactIds: string[]) =>
    request<EmergencyContact[]>(`/elders/${elderId}/contacts/reorder`, {
      method: 'POST',
      body: JSON.stringify({ orderedContactIds }),
    }),

  getCallTimeoutConfig: () =>
    request<{ timeoutSeconds: number }>('/config/call-timeout'),

  triggerEvent: (data: { elderId: string; type: string; description: string }) =>
    request<{ event: EmergencyEvent; currentCall: CallAttempt | null }>('/trigger', {
      method: 'POST',
      body: JSON.stringify(data),
    }),

  getEvents: () => request<EmergencyEvent[]>('/events'),

  getEvent: (id: string) => request<EmergencyEvent & { callAttempts: CallAttempt[]; currentRinging?: CallAttempt & { timeoutSeconds: number; elapsedSeconds: number } }>(`/events/${id}`),

  recordCallResult: (eventId: string, attemptId: string, data: { status: string; duration?: number }) =>
    request<{ attempt: CallAttempt; nextCall: (CallAttempt & { timeoutSeconds: number; elapsedSeconds: number }) | null }>(
      `/events/${eventId}/call-attempt/${attemptId}/result`,
      { method: 'POST', body: JSON.stringify(data) },
    ),

  resolveEvent: (id: string, data: { summary: string; actions: string[] }) =>
    request<DispositionReport>(`/events/${id}/resolve`, {
      method: 'POST',
      body: JSON.stringify(data),
    }),

  getReports: () => request<DispositionReport[]>('/reports'),

  getReport: (id: string) => request<DispositionReport>(`/reports/${id}`),

  getFamilyReport: (reportId: string, contactId: string) =>
    request<DispositionReport>(`/reports/${reportId}/family/${contactId}`),
};
