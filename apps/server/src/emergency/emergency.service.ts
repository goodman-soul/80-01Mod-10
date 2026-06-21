import { Injectable, NotFoundException, OnModuleDestroy } from '@nestjs/common';
import {
  Elder,
  EmergencyContact,
  EmergencyEvent,
  CallAttempt,
  DispositionReport,
  ContactRole,
  ROLE_LABELS,
} from './interfaces/emergency.interface';
import {
  CreateContactDto,
  UpdateContactDto,
  TriggerEventDto,
  RecordCallResultDto,
  ResolveEventDto,
} from './dto/emergency.dto';

export const CALL_TIMEOUT_SECONDS = 30;

@Injectable()
export class EmergencyService implements OnModuleDestroy {
  private elders: Elder[] = [
    { id: 'e1', name: '王淑芳', age: 78, address: '幸福小区3号楼201', healthNotes: '高血压、糖尿病' },
    { id: 'e2', name: '李建国', age: 82, address: '和平社区7号楼502', healthNotes: '冠心病、行动不便' },
    { id: 'e3', name: '张秀英', age: 75, address: '阳光花园12号楼103', healthNotes: '轻度认知障碍' },
  ];

  private contacts: EmergencyContact[] = [
    { id: 'c1', elderId: 'e1', name: '王明', phone: '13800001111', role: 'family', priority: 1, relation: '儿子' },
    { id: 'c2', elderId: 'e1', name: '赵大姐', phone: '13800002222', role: 'neighbor', priority: 2, relation: '对门邻居' },
    { id: 'c3', elderId: 'e1', name: '陈医生', phone: '13800003333', role: 'doctor', priority: 3, relation: '社区签约医生' },
    { id: 'c4', elderId: 'e1', name: '物业前台', phone: '13800004444', role: 'property', priority: 4, relation: '小区物业' },
    { id: 'c5', elderId: 'e2', name: '李芳', phone: '13900001111', role: 'family', priority: 1, relation: '女儿' },
    { id: 'c6', elderId: 'e2', name: '刘叔', phone: '13900002222', role: 'neighbor', priority: 2, relation: '楼下邻居' },
    { id: 'c7', elderId: 'e2', name: '张医生', phone: '13900003333', role: 'doctor', priority: 3, relation: '社区全科医生' },
    { id: 'c8', elderId: 'e2', name: '物业值班', phone: '13900004444', role: 'property', priority: 4, relation: '小区物业' },
    { id: 'c9', elderId: 'e3', name: '张磊', phone: '13700001111', role: 'family', priority: 1, relation: '孙子' },
    { id: 'c10', elderId: 'e3', name: '孙阿姨', phone: '13700002222', role: 'neighbor', priority: 2, relation: '隔壁邻居' },
    { id: 'c11', elderId: 'e3', name: '周医生', phone: '13700003333', role: 'doctor', priority: 3, relation: '社区卫生站' },
    { id: 'c12', elderId: 'e3', name: '物业中心', phone: '13700004444', role: 'property', priority: 4, relation: '小区物业' },
  ];

  private events: EmergencyEvent[] = [];
  private callAttempts: CallAttempt[] = [];
  private reports: DispositionReport[] = [];
  private idCounter = 100;
  private ringingTimers: Map<string, NodeJS.Timeout> = new Map();

  private generateId(): string {
    this.idCounter += 1;
    return String(this.idCounter);
  }

  onModuleDestroy() {
    for (const timer of this.ringingTimers.values()) {
      clearTimeout(timer);
    }
    this.ringingTimers.clear();
  }

  private clearRingingTimer(attemptId: string) {
    const timer = this.ringingTimers.get(attemptId);
    if (timer) {
      clearTimeout(timer);
      this.ringingTimers.delete(attemptId);
    }
  }

  private setRingingTimer(attemptId: string, eventId: string) {
    this.clearRingingTimer(attemptId);
    const timer = setTimeout(() => {
      this.autoTimeoutNoAnswer(attemptId, eventId);
    }, CALL_TIMEOUT_SECONDS * 1000);
    this.ringingTimers.set(attemptId, timer);
  }

  private autoTimeoutNoAnswer(attemptId: string, eventId: string) {
    this.ringingTimers.delete(attemptId);
    const attempt = this.callAttempts.find((a) => a.id === attemptId && a.status === 'ringing');
    if (!attempt) return;
    const event = this.events.find((e) => e.id === eventId);
    if (!event || event.status !== 'active') return;

    attempt.status = 'no_answer';
    attempt.answeredAt = null;
    attempt.duration = null;

    event.currentContactIndex += 1;
    this.initiateCall(eventId);
  }

  getElders(): Elder[] {
    return this.elders;
  }

  getElderById(id: string): Elder {
    const elder = this.elders.find((e) => e.id === id);
    if (!elder) throw new NotFoundException(`老人 ${id} 不存在`);
    return elder;
  }

  getContacts(elderId: string): EmergencyContact[] {
    return this.contacts
      .filter((c) => c.elderId === elderId)
      .sort((a, b) => a.priority - b.priority);
  }

  addContact(dto: CreateContactDto): EmergencyContact {
    const contact: EmergencyContact = {
      id: this.generateId(),
      ...dto,
    };
    this.contacts.push(contact);
    return contact;
  }

  updateContact(elderId: string, contactId: string, dto: UpdateContactDto): EmergencyContact {
    const idx = this.contacts.findIndex((c) => c.id === contactId && c.elderId === elderId);
    if (idx === -1) throw new NotFoundException('联系人不存在');
    this.contacts[idx] = { ...this.contacts[idx], ...dto };
    return this.contacts[idx];
  }

  deleteContact(elderId: string, contactId: string): void {
    const idx = this.contacts.findIndex((c) => c.id === contactId && c.elderId === elderId);
    if (idx === -1) throw new NotFoundException('联系人不存在');
    this.contacts.splice(idx, 1);
  }

  triggerEvent(dto: TriggerEventDto): EmergencyEvent {
    const event: EmergencyEvent = {
      id: this.generateId(),
      elderId: dto.elderId,
      type: dto.type,
      description: dto.description,
      status: 'active',
      currentContactIndex: 0,
      createdAt: new Date().toISOString(),
      resolvedAt: null,
    };
    this.events.push(event);

    this.initiateCall(event.id);

    return event;
  }

  private initiateCall(eventId: string): CallAttempt | null {
    const event = this.events.find((e) => e.id === eventId);
    if (!event || event.status !== 'active') return null;

    const sortedContacts = this.getContacts(event.elderId);
    if (event.currentContactIndex >= sortedContacts.length) return null;

    const contact = sortedContacts[event.currentContactIndex];
    const attempt: CallAttempt = {
      id: this.generateId(),
      eventId,
      contactId: contact.id,
      contactName: contact.name,
      contactRole: contact.role,
      contactPhone: contact.phone,
      status: 'ringing',
      calledAt: new Date().toISOString(),
      answeredAt: null,
      duration: null,
    };
    this.callAttempts.push(attempt);
    this.setRingingTimer(attempt.id, eventId);
    return attempt;
  }

  getEvents(): EmergencyEvent[] {
    return this.events.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  }

  getEventById(id: string): EmergencyEvent & { callAttempts: CallAttempt[] } {
    const event = this.events.find((e) => e.id === id);
    if (!event) throw new NotFoundException(`事件 ${id} 不存在`);
    const attempts = this.callAttempts
      .filter((a) => a.eventId === id)
      .sort((a, b) => new Date(a.calledAt).getTime() - new Date(b.calledAt).getTime());
    return { ...event, callAttempts: attempts };
  }

  recordCallResult(eventId: string, attemptId: string, dto: RecordCallResultDto): CallAttempt {
    const event = this.events.find((e) => e.id === eventId);
    if (!event) throw new NotFoundException(`事件 ${eventId} 不存在`);

    const attempt = this.callAttempts.find((a) => a.id === attemptId && a.eventId === eventId);
    if (!attempt) throw new NotFoundException('通话记录不存在');

    this.clearRingingTimer(attemptId);

    attempt.status = dto.status;
    attempt.answeredAt = dto.status === 'connected' ? new Date().toISOString() : null;
    attempt.duration = dto.duration ?? null;

    if (dto.status !== 'connected' && event.status === 'active') {
      event.currentContactIndex += 1;
      this.initiateCall(eventId);
    }

    return attempt;
  }

  resolveEvent(eventId: string, dto: ResolveEventDto): DispositionReport {
    const event = this.events.find((e) => e.id === eventId);
    if (!event) throw new NotFoundException(`事件 ${eventId} 不存在`);

    for (const attempt of this.callAttempts.filter((a) => a.eventId === eventId)) {
      this.clearRingingTimer(attempt.id);
    }

    event.status = 'resolved';
    event.resolvedAt = new Date().toISOString();

    const elder = this.elders.find((e) => e.id === event.elderId);
    const attempts = this.callAttempts
      .filter((a) => a.eventId === eventId)
      .sort((a, b) => new Date(a.calledAt).getTime() - new Date(b.calledAt).getTime());

    const connectedAttempt = attempts.find((a) => a.status === 'connected');

    const report: DispositionReport = {
      id: this.generateId(),
      eventId,
      elderName: elder?.name ?? '未知',
      eventType: event.type,
      eventDescription: event.description,
      summary: dto.summary,
      actions: dto.actions,
      callTimeline: attempts.map((a) => ({
        contactName: a.contactName,
        contactRole: a.contactRole,
        contactPhone: a.contactPhone,
        status: a.status,
        calledAt: a.calledAt,
        answeredAt: a.answeredAt,
        duration: a.duration,
      })),
      resolvedByName: connectedAttempt?.contactName ?? null,
      createdAt: new Date().toISOString(),
    };
    this.reports.push(report);
    return report;
  }

  getReports(): DispositionReport[] {
    return this.reports.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  }

  getReportById(id: string): DispositionReport {
    const report = this.reports.find((r) => r.id === id);
    if (!report) throw new NotFoundException(`报告 ${id} 不存在`);
    return report;
  }

  getFamilyReport(reportId: string, contactId: string): DispositionReport | null {
    const report = this.reports.find((r) => r.id === reportId);
    if (!report) return null;

    const contact = this.contacts.find((c) => c.id === contactId);
    if (!contact || contact.role !== 'family') return null;

    const maskPhone = (phone: string): string => {
      if (phone.length < 7) return phone;
      return phone.slice(0, 3) + '****' + phone.slice(-4);
    };

    const isFamilyRelatedAction = (action: string): boolean => {
      const familyKeywords = [
        contact.name, '家属', '儿子', '女儿', '孙子', '孙女', '丈夫', '妻子', '配偶', '父亲', '母亲',
        '爸爸', '妈妈', '哥哥', '姐姐', '弟弟', '妹妹', '家人', '亲属',
      ];
      return familyKeywords.some((kw) => action.includes(kw));
    };

    const familyTimeline = report.callTimeline
      .filter((t) => t.contactPhone === contact.phone || t.contactRole === 'family')
      .map((t) => ({
        ...t,
        contactPhone: t.contactPhone === contact.phone ? t.contactPhone : maskPhone(t.contactPhone),
      }));

    const otherFamilyContactsInTimeline = report.callTimeline.filter(
      (t) => t.contactRole === 'family' && t.contactPhone !== contact.phone,
    ).length;

    const summaryNote = otherFamilyContactsInTimeline > 0
      ? `${report.summary}（注：另有 ${otherFamilyContactsInTimeline} 位家属参与了呼叫联络）`
      : report.summary;

    return {
      ...report,
      summary: summaryNote,
      callTimeline: familyTimeline,
      actions: report.actions.filter(isFamilyRelatedAction),
    };
  }

  getCurrentRingingAttempt(eventId: string): (CallAttempt & { timeoutSeconds: number; elapsedSeconds: number }) | null {
    const attempt = this.callAttempts.find(
      (a) => a.eventId === eventId && a.status === 'ringing',
    );
    if (!attempt) return null;
    const elapsed = Math.floor((Date.now() - new Date(attempt.calledAt).getTime()) / 1000);
    return {
      ...attempt,
      timeoutSeconds: CALL_TIMEOUT_SECONDS,
      elapsedSeconds: Math.max(0, elapsed),
    };
  }

  getCallTimeoutConfig(): { timeoutSeconds: number } {
    return { timeoutSeconds: CALL_TIMEOUT_SECONDS };
  }

  reorderContacts(elderId: string, orderedContactIds: string[]): EmergencyContact[] {
    const elderContacts = this.contacts.filter((c) => c.elderId === elderId);
    if (elderContacts.length !== orderedContactIds.length) {
      throw new NotFoundException('排序的联系人数量不匹配');
    }
    orderedContactIds.forEach((id, idx) => {
      const contact = this.contacts.find((c) => c.id === id && c.elderId === elderId);
      if (!contact) throw new NotFoundException(`联系人 ${id} 不存在`);
      contact.priority = idx + 1;
    });
    return this.getContacts(elderId);
  }

  moveContactPriority(elderId: string, contactId: string, direction: 'up' | 'down'): EmergencyContact[] {
    const sorted = this.getContacts(elderId);
    const currentIndex = sorted.findIndex((c) => c.id === contactId);
    if (currentIndex === -1) throw new NotFoundException('联系人不存在');

    const targetIndex = direction === 'up' ? currentIndex - 1 : currentIndex + 1;
    if (targetIndex < 0 || targetIndex >= sorted.length) {
      return sorted;
    }

    const current = sorted[currentIndex];
    const target = sorted[targetIndex];
    const tempPriority = current.priority;
    current.priority = target.priority;
    target.priority = tempPriority;

    return this.getContacts(elderId);
  }

  getRoleLabel(role: ContactRole): string {
    return ROLE_LABELS[role];
  }
}
