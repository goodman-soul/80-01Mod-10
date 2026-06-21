import {
  Controller,
  Get,
  Post,
  Put,
  Delete,
  Body,
  Param,
} from '@nestjs/common';
import { EmergencyService } from './emergency.service';
import {
  CreateContactDto,
  UpdateContactDto,
  TriggerEventDto,
  RecordCallResultDto,
  ResolveEventDto,
} from './dto/emergency.dto';

@Controller('emergency')
export class EmergencyController {
  constructor(private readonly service: EmergencyService) {}

  @Get('elders')
  listElders() {
    return this.service.getElders();
  }

  @Get('elders/:id')
  getElder(@Param('id') id: string) {
    return this.service.getElderById(id);
  }

  @Get('elders/:elderId/contacts')
  listContacts(@Param('elderId') elderId: string) {
    return this.service.getContacts(elderId);
  }

  @Post('elders/:elderId/contacts')
  addContact(@Param('elderId') elderId: string, @Body() dto: CreateContactDto) {
    dto.elderId = elderId;
    return this.service.addContact(dto);
  }

  @Put('elders/:elderId/contacts/:contactId')
  updateContact(
    @Param('elderId') elderId: string,
    @Param('contactId') contactId: string,
    @Body() dto: UpdateContactDto,
  ) {
    return this.service.updateContact(elderId, contactId, dto);
  }

  @Delete('elders/:elderId/contacts/:contactId')
  deleteContact(
    @Param('elderId') elderId: string,
    @Param('contactId') contactId: string,
  ) {
    this.service.deleteContact(elderId, contactId);
    return { success: true };
  }

  @Post('elders/:elderId/contacts/reorder')
  reorderContacts(
    @Param('elderId') elderId: string,
    @Body() body: { orderedContactIds: string[] },
  ) {
    return this.service.reorderContacts(elderId, body.orderedContactIds);
  }

  @Post('elders/:elderId/contacts/:contactId/move')
  moveContact(
    @Param('elderId') elderId: string,
    @Param('contactId') contactId: string,
    @Body() body: { direction: 'up' | 'down' },
  ) {
    return this.service.moveContactPriority(elderId, contactId, body.direction);
  }

  @Get('config/call-timeout')
  getCallTimeoutConfig() {
    return this.service.getCallTimeoutConfig();
  }

  @Post('trigger')
  triggerEvent(@Body() dto: TriggerEventDto) {
    const event = this.service.triggerEvent(dto);
    const ringing = this.service.getCurrentRingingAttempt(event.id);
    return { event, currentCall: ringing };
  }

  @Get('events')
  listEvents() {
    return this.service.getEvents();
  }

  @Get('events/:id')
  getEvent(@Param('id') id: string) {
    const event = this.service.getEventById(id);
    const ringing = this.service.getCurrentRingingAttempt(id);
    return { ...event, currentRinging: ringing };
  }

  @Post('events/:eventId/call-attempt/:attemptId/result')
  recordCallResult(
    @Param('eventId') eventId: string,
    @Param('attemptId') attemptId: string,
    @Body() dto: RecordCallResultDto,
  ) {
    const attempt = this.service.recordCallResult(eventId, attemptId, dto);
    const ringing = this.service.getCurrentRingingAttempt(eventId);
    return { attempt, nextCall: ringing };
  }

  @Post('events/:id/resolve')
  resolveEvent(@Param('id') id: string, @Body() dto: ResolveEventDto) {
    return this.service.resolveEvent(id, dto);
  }

  @Get('reports')
  listReports() {
    return this.service.getReports();
  }

  @Get('reports/:id')
  getReport(@Param('id') id: string) {
    return this.service.getReportById(id);
  }

  @Get('reports/:reportId/family/:contactId')
  getFamilyReport(
    @Param('reportId') reportId: string,
    @Param('contactId') contactId: string,
  ) {
    return this.service.getFamilyReport(reportId, contactId);
  }
}
