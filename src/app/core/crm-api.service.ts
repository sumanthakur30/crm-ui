import { Injectable } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';
import {
  Campaign,
  CampaignUpsert,
  ConsultancyDesk,
  ConsultancySummary,
  CloseReason,
  CrmAccount,
  CrmAttachment,
  CrmCase,
  CrmCommissionEntry,
  CrmCommissionRule,
  CrmContact,
  CrmPolicy,
  CrmPolicyRenewal,
  CrmRenewalBoard,
  CrmTag,
  EntitlementsSnapshot,
  FieldForceEmbedConfig,
  ImportPreview,
  ImportResult,
  InsuranceSummary,
  IntegrationCard,
  MetaDesk,
  MetaField,
  WebForm,
  CrmVehicle,
  CrmVehicleOwner,
  CrmPolicyVehicle,
  RegistrationCheck,
  Lead,
  LeadUpsert,
  Opportunity,
  OpportunityStageMove,
  OpportunityUpsert,
  Page,
  Pipeline,
  PracticeDashboard,
  Quotation,
  QuotationUpsert,
  Sequence,
  SequenceUpsert,
  Stage,
  StatusResponse,
  TeamMember,
  TimelineItem,
  Workspace,
  WorkspaceBootstrapRequest,
} from '../models/crm.models';

@Injectable({ providedIn: 'root' })
export class CrmApiService {
  private readonly base = '/api/v1/crm';

  constructor(private readonly http: HttpClient) {}

  status(): Observable<StatusResponse> {
    return this.http.get<StatusResponse>(`${this.base}/status`);
  }

  entitlements(): Observable<EntitlementsSnapshot> {
    return this.http.get<EntitlementsSnapshot>(`${this.base}/entitlements`);
  }

  listTemplates(): Observable<string[]> {
    return this.http.get<string[]>(`${this.base}/templates`);
  }

  bootstrap(body: WorkspaceBootstrapRequest = {}): Observable<Workspace> {
    return this.http.post<Workspace>(`${this.base}/workspaces/bootstrap`, body);
  }

  currentWorkspace(): Observable<Workspace> {
    return this.http.get<Workspace>(`${this.base}/workspaces/current`);
  }

  listPipelines(): Observable<Pipeline[]> {
    return this.http.get<Pipeline[]>(`${this.base}/pipelines`);
  }

  listStages(pipelineId: number): Observable<Stage[]> {
    return this.http.get<Stage[]>(`${this.base}/pipelines/${pipelineId}/stages`);
  }

  listLeads(
    q?: string,
    page = 0,
    size = 50,
    filters?: {
      status?: string;
      stageId?: number | null;
      ownerUserId?: string;
      sourceCode?: string;
      followUp?: string;
      unassigned?: boolean;
      course?: string;
    }
  ): Observable<Page<Lead>> {
    let params = new HttpParams().set('page', page).set('size', size);
    if (q?.trim()) {
      params = params.set('q', q.trim());
    }
    if (filters?.status) {
      params = params.set('status', filters.status);
    }
    if (filters?.stageId != null) {
      params = params.set('stageId', filters.stageId);
    }
    if (filters?.ownerUserId) {
      params = params.set('ownerUserId', filters.ownerUserId);
    }
    if (filters?.sourceCode) {
      params = params.set('sourceCode', filters.sourceCode);
    }
    if (filters?.followUp) {
      params = params.set('followUp', filters.followUp);
    }
    if (filters?.unassigned) {
      params = params.set('unassigned', 'true');
    }
    if (filters?.course?.trim()) {
      params = params.set('course', filters.course.trim());
    }
    return this.http.get<Page<Lead>>(`${this.base}/leads`, { params });
  }

  logOutcome(
    leadId: number,
    body: { outcome: string; note?: string; nextFollowUpDate?: string | null; stageId?: number | null }
  ): Observable<Lead> {
    return this.http.post<Lead>(`${this.base}/leads/${leadId}/outcomes`, body);
  }

  bulkAssignLeads(body: {
    leadIds: number[];
    mode: string;
    ownerUserId?: string | null;
  }): Observable<{ assigned: number }> {
    return this.http.post<{ assigned: number }>(`${this.base}/leads/bulk-assign`, body);
  }

  getLead(id: number): Observable<Lead> {
    return this.http.get<Lead>(`${this.base}/leads/${id}`);
  }

  createLead(body: LeadUpsert): Observable<Lead> {
    return this.http.post<Lead>(`${this.base}/leads`, body);
  }

  updateLead(id: number, body: LeadUpsert): Observable<Lead> {
    return this.http.put<Lead>(`${this.base}/leads/${id}`, body);
  }

  deleteLead(id: number): Observable<void> {
    return this.http.delete<void>(`${this.base}/leads/${id}`);
  }

  moveStage(leadId: number, stageId: number): Observable<Lead> {
    return this.http.post<Lead>(`${this.base}/leads/${leadId}/stage/${stageId}`, {});
  }

  assignLead(leadId: number, body: { mode: string; ownerUserId?: string | null; teamId?: string | null }): Observable<Lead> {
    return this.http.post<Lead>(`${this.base}/leads/${leadId}/assign`, body);
  }

  timeline(leadId: number): Observable<TimelineItem[]> {
    return this.http.get<TimelineItem[]>(`${this.base}/leads/${leadId}/timeline`);
  }

  addNote(leadId: number, body: string): Observable<unknown> {
    return this.http.post(`${this.base}/leads/${leadId}/notes`, { body });
  }

  listMembers(teamId = 'DEFAULT'): Observable<TeamMember[]> {
    const params = new HttpParams().set('teamId', teamId);
    return this.http.get<TeamMember[]>(`${this.base}/assignment/members`, { params });
  }

  upsertMember(body: {
    teamId?: string;
    userId: string;
    displayName?: string;
    active?: boolean;
    sortOrder?: number;
  }): Observable<TeamMember> {
    return this.http.post<TeamMember>(`${this.base}/assignment/members`, body);
  }

  importLeads(file: File, assignRoundRobin = false): Observable<ImportResult> {
    const form = new FormData();
    form.append('file', file, file.name);
    const params = new HttpParams().set('assignRoundRobin', String(assignRoundRobin));
    return this.http.post<ImportResult>(`${this.base}/leads/import`, form, { params });
  }

  previewImport(file: File): Observable<ImportPreview> {
    const form = new FormData();
    form.append('file', file, file.name);
    return this.http.post<ImportPreview>(`${this.base}/leads/imports/preview`, form);
  }

  commitImport(file: File, columnMap: Record<string, string>, assignRoundRobin = false): Observable<ImportResult> {
    const form = new FormData();
    form.append('file', file, file.name);
    let params = new HttpParams().set('assignRoundRobin', String(assignRoundRobin));
    params = params.set('columnMap', JSON.stringify(columnMap));
    return this.http.post<ImportResult>(`${this.base}/leads/imports/commit`, form, { params });
  }

  listIntegrations(): Observable<IntegrationCard[]> {
    return this.http.get<IntegrationCard[]>(`${this.base}/integrations`);
  }

  metaConnect(): Observable<{ authorizeUrl: string }> {
    return this.http.get<{ authorizeUrl: string }>(`${this.base}/integrations/meta/connect`);
  }

  metaDesk(): Observable<MetaDesk> {
    return this.http.get<MetaDesk>(`${this.base}/integrations/meta`);
  }

  saveMetaSelection(body: {
    pages: Array<{ externalId: string; selected: boolean; branchId?: number | null }>;
    forms: Array<{ externalId: string; selected: boolean; branchId?: number | null }>;
    fields: MetaField[];
  }): Observable<MetaDesk> {
    return this.http.put<MetaDesk>(`${this.base}/integrations/meta/selection`, body);
  }

  listWebForms(): Observable<WebForm[]> {
    return this.http.get<WebForm[]>(`${this.base}/forms`);
  }

  createWebForm(body: {
    name: string;
    campaignId?: number | null;
    defaultCourse?: string | null;
    fields: Array<{ externalKey: string; target: string }>;
  }): Observable<WebForm> {
    return this.http.post<WebForm>(`${this.base}/forms`, body);
  }

  activateWebForm(id: number): Observable<WebForm> {
    return this.http.post<WebForm>(`${this.base}/forms/${id}/activate`, {});
  }

  getOpportunity(id: number): Observable<Opportunity> {
    return this.http.get<Opportunity>(`${this.base}/opportunities/${id}`);
  }

  listOpportunities(q?: string, page = 0, size = 50): Observable<Page<Opportunity>> {
    let params = new HttpParams().set('page', page).set('size', size);
    if (q?.trim()) {
      params = params.set('q', q.trim());
    }
    return this.http.get<Page<Opportunity>>(`${this.base}/opportunities`, { params });
  }

  createOpportunity(body: OpportunityUpsert): Observable<Opportunity> {
    return this.http.post<Opportunity>(`${this.base}/opportunities`, body);
  }

  updateOpportunity(id: number, body: OpportunityUpsert): Observable<Opportunity> {
    return this.http.put<Opportunity>(`${this.base}/opportunities/${id}`, body);
  }

  moveOpportunityStage(
    id: number,
    stageId: number,
    body?: OpportunityStageMove
  ): Observable<Opportunity> {
    return this.http.post<Opportunity>(`${this.base}/opportunities/${id}/stage/${stageId}`, body ?? {});
  }

  listCloseReasons(outcome?: string): Observable<CloseReason[]> {
    let params = new HttpParams();
    if (outcome?.trim()) {
      params = params.set('outcome', outcome.trim());
    }
    return this.http.get<CloseReason[]>(`${this.base}/close-reasons`, { params });
  }

  createQuotation(body: QuotationUpsert): Observable<Quotation> {
    return this.http.post<Quotation>(`${this.base}/quotations`, body);
  }

  listQuotationsForOpportunity(opportunityId: number): Observable<Quotation[]> {
    return this.http.get<Quotation[]>(`${this.base}/quotations/by-opportunity/${opportunityId}`);
  }

  sendQuotation(id: number, body?: { channel?: string; recipient?: string }): Observable<Quotation> {
    return this.http.post<Quotation>(`${this.base}/quotations/${id}/send`, body ?? {});
  }

  acceptQuotation(id: number): Observable<Quotation> {
    return this.http.post<Quotation>(`${this.base}/quotations/${id}/accept`, {});
  }

  reviseQuotation(id: number): Observable<Quotation> {
    return this.http.post<Quotation>(`${this.base}/quotations/${id}/revise`, {});
  }

  requestQuoteDiscountApproval(id: number): Observable<Quotation> {
    return this.http.post<Quotation>(`${this.base}/quotations/${id}/request-discount-approval`, {});
  }

  createPaymentLink(id: number): Observable<Quotation> {
    return this.http.post<Quotation>(`${this.base}/quotations/${id}/payment-link`, {});
  }

  markQuotePaid(id: number): Observable<Quotation> {
    return this.http.post<Quotation>(`${this.base}/quotations/${id}/mark-paid`, {});
  }

  quotationPdfUrl(id: number): string {
    return `${this.base}/quotations/${id}/pdf`;
  }

  downloadQuotationPdf(id: number): Observable<Blob> {
    return this.http.get(`${this.base}/quotations/${id}/pdf`, { responseType: 'blob' });
  }

  analyticsSummary(): Observable<Record<string, unknown>> {
    return this.http.get<Record<string, unknown>>(`${this.base}/analytics/summary`);
  }

  analyticsDashboard(): Observable<Record<string, unknown>> {
    return this.http.get<Record<string, unknown>>(`${this.base}/analytics/dashboard`);
  }

  exportAnalyticsCsv(): Observable<Blob> {
    return this.http.get(`${this.base}/analytics/export.csv`, { responseType: 'blob' });
  }

  pipelineAnalytics(): Observable<Record<string, unknown>> {
    return this.http.get<Record<string, unknown>>(`${this.base}/analytics/pipeline`);
  }

  processSlaAging(): Observable<{ tasksCreated: number; openOverdueTasks: number }> {
    return this.http.post<{ tasksCreated: number; openOverdueTasks: number }>(
      `${this.base}/tasks/sla/process-aging`,
      {}
    );
  }

  listOpenTasks(): Observable<Array<Record<string, unknown>>> {
    return this.http.get<Array<Record<string, unknown>>>(`${this.base}/tasks`);
  }

  completeTask(
    id: number,
    body?: { nextFollowUpDate?: string; note?: string }
  ): Observable<Record<string, unknown>> {
    return this.http.post<Record<string, unknown>>(`${this.base}/tasks/${id}/complete`, body ?? {});
  }

  myDay(hotMinScore?: number, hotLimit?: number): Observable<Record<string, unknown>> {
    let params = new HttpParams();
    if (hotMinScore != null) {
      params = params.set('hotMinScore', hotMinScore);
    }
    if (hotLimit != null) {
      params = params.set('hotLimit', hotLimit);
    }
    return this.http.get<Record<string, unknown>>(`${this.base}/my-day`, { params });
  }

  myDayWeek(weekOf?: string): Observable<Record<string, unknown>> {
    let params = new HttpParams();
    if (weekOf) {
      params = params.set('weekOf', weekOf);
    }
    return this.http.get<Record<string, unknown>>(`${this.base}/my-day/week`, { params });
  }

  myDayCalendar(view: 'day' | 'week' | 'month', anchor?: string): Observable<Record<string, unknown>> {
    let params = new HttpParams().set('view', view);
    if (anchor) {
      params = params.set('anchor', anchor);
    }
    return this.http.get<Record<string, unknown>>(`${this.base}/my-day/calendar`, { params });
  }

  listActivities(opts?: {
    from?: string;
    to?: string;
    types?: string;
    limit?: number;
  }): Observable<Array<Record<string, unknown>>> {
    let params = new HttpParams();
    if (opts?.from) {
      params = params.set('from', opts.from);
    }
    if (opts?.to) {
      params = params.set('to', opts.to);
    }
    if (opts?.types) {
      params = params.set('types', opts.types);
    }
    if (opts?.limit != null) {
      params = params.set('limit', opts.limit);
    }
    return this.http.get<Array<Record<string, unknown>>>(`${this.base}/activities`, { params });
  }

  convertLead(id: number, targetSystem: string): Observable<Record<string, unknown>> {
    const params = new HttpParams().set('targetSystem', targetSystem);
    return this.http.post<Record<string, unknown>>(`${this.base}/leads/${id}/convert`, {}, { params });
  }

  convertLeadToCrm(
    id: number,
    body: {
      accountMode: 'CREATE' | 'EXISTING';
      accountId?: number | null;
      account?: Partial<CrmAccount> | null;
      contactMode: 'CREATE' | 'EXISTING' | 'NONE';
      contactId?: number | null;
      contact?: Partial<CrmContact> | null;
      createOpportunity: boolean;
      opportunity?: { name?: string; amount?: number | null; currency?: string | null } | null;
      markLeadConverted?: boolean;
    }
  ): Observable<Record<string, unknown>> {
    return this.http.post<Record<string, unknown>>(`${this.base}/leads/${id}/convert-to-crm`, body);
  }

  ensureWelcomeSequence(): Observable<Sequence> {
    return this.http.post<Sequence>(`${this.base}/sequences/ensure-welcome`, {});
  }

  listSequences(): Observable<Sequence[]> {
    return this.http.get<Sequence[]>(`${this.base}/sequences`);
  }

  upsertSequence(body: SequenceUpsert): Observable<Sequence> {
    return this.http.post<Sequence>(`${this.base}/sequences`, body);
  }

  enrollSequence(body: {
    sequenceId: number;
    leadId?: number | null;
    opportunityId?: number | null;
    recipient: string;
    channel?: string;
  }): Observable<unknown> {
    return this.http.post(`${this.base}/sequences/enrollments`, body);
  }

  processDueSequences(limit = 20): Observable<{ processed: number; completed: number; failed: number }> {
    return this.http.post<{ processed: number; completed: number; failed: number }>(
      `${this.base}/sequences/process-due?limit=${limit}`,
      {}
    );
  }

  sendMessage(body: {
    leadId: number;
    channel: string;
    recipient?: string | null;
    subject?: string | null;
    body: string;
    templateCode?: string | null;
  }): Observable<Record<string, unknown>> {
    return this.http.post<Record<string, unknown>>(`${this.base}/messages/send`, body);
  }

  listSequenceEnrollments(): Observable<Array<Record<string, unknown>>> {
    return this.http.get<Array<Record<string, unknown>>>(`${this.base}/sequences/enrollments`);
  }

  pauseSequenceEnrollment(id: number): Observable<Record<string, unknown>> {
    return this.http.post<Record<string, unknown>>(`${this.base}/sequences/enrollments/${id}/pause`, {});
  }

  resumeSequenceEnrollment(id: number): Observable<Record<string, unknown>> {
    return this.http.post<Record<string, unknown>>(`${this.base}/sequences/enrollments/${id}/resume`, {});
  }

  cancelSequenceEnrollment(id: number): Observable<Record<string, unknown>> {
    return this.http.post<Record<string, unknown>>(`${this.base}/sequences/enrollments/${id}/cancel`, {});
  }

  retrySequenceEnrollment(id: number): Observable<Record<string, unknown>> {
    return this.http.post<Record<string, unknown>>(`${this.base}/sequences/enrollments/${id}/retry`, {});
  }

  fieldForceEmbedConfig(): Observable<FieldForceEmbedConfig> {
    return this.http.get<FieldForceEmbedConfig>(`${this.base}/field-force/embed-config`);
  }

  listTags(): Observable<CrmTag[]> {
    return this.http.get<CrmTag[]>(`${this.base}/tags`);
  }

  createTag(body: { code: string; name: string; color?: string }): Observable<CrmTag> {
    return this.http.post<CrmTag>(`${this.base}/tags`, body);
  }

  deleteTag(id: number): Observable<void> {
    return this.http.delete<void>(`${this.base}/tags/${id}`);
  }

  listObjectTags(objectType: string, objectId: number): Observable<CrmTag[]> {
    return this.http.get<CrmTag[]>(`${this.base}/tags/assignments/${objectType}/${objectId}`);
  }

  assignTag(objectType: string, objectId: number, tagId: number): Observable<CrmTag[]> {
    return this.http.post<CrmTag[]>(`${this.base}/tags/assignments/${objectType}/${objectId}`, { tagId });
  }

  removeTag(objectType: string, objectId: number, tagId: number): Observable<CrmTag[]> {
    return this.http.delete<CrmTag[]>(`${this.base}/tags/assignments/${objectType}/${objectId}/${tagId}`);
  }

  listAttachments(objectType: string, objectId: number): Observable<CrmAttachment[]> {
    return this.http.get<CrmAttachment[]>(`${this.base}/attachments/${objectType}/${objectId}`);
  }

  createAttachment(
    objectType: string,
    objectId: number,
    body: { fileName: string; contentType?: string; storageUrl?: string; note?: string; sizeBytes?: number }
  ): Observable<CrmAttachment> {
    return this.http.post<CrmAttachment>(`${this.base}/attachments/${objectType}/${objectId}`, body);
  }

  deleteAttachment(id: number): Observable<void> {
    return this.http.delete<void>(`${this.base}/attachments/${id}`);
  }

  listCampaigns(): Observable<Campaign[]> {
    return this.http.get<Campaign[]>(`${this.base}/campaigns`);
  }

  upsertCampaign(body: CampaignUpsert): Observable<Campaign> {
    return this.http.post<Campaign>(`${this.base}/campaigns`, body);
  }

  publicCapture(publicKey: string, body: Record<string, unknown>): Observable<Lead> {
    return this.http.post<Lead>(`${this.base}/public/capture/${publicKey}`, body);
  }

  ensureScoreRules(): Observable<Array<Record<string, unknown>>> {
    return this.http.post<Array<Record<string, unknown>>>(`${this.base}/scoring/rules/ensure-defaults`, {});
  }

  listScoreRules(): Observable<Array<Record<string, unknown>>> {
    return this.http.get<Array<Record<string, unknown>>>(`${this.base}/scoring/rules`);
  }

  upsertScoreRule(body: Record<string, unknown>): Observable<Record<string, unknown>> {
    return this.http.post<Record<string, unknown>>(`${this.base}/scoring/rules`, body);
  }

  getScoreBands(): Observable<Record<string, unknown>> {
    return this.http.get<Record<string, unknown>>(`${this.base}/scoring/bands`);
  }

  updateScoreBands(body: { hotMin: number; warmMin: number }): Observable<Record<string, unknown>> {
    return this.http.put<Record<string, unknown>>(`${this.base}/scoring/bands`, body);
  }

  listQualificationSchemas(): Observable<Array<Record<string, unknown>>> {
    return this.http.get<Array<Record<string, unknown>>>(`${this.base}/qualification/schemas`);
  }

  upsertQualificationSchema(body: Record<string, unknown>): Observable<Record<string, unknown>> {
    return this.http.post<Record<string, unknown>>(`${this.base}/qualification/schemas`, body);
  }

  saveLeadQualification(
    leadId: number,
    body: { schemaCode: string; answers: Record<string, unknown> }
  ): Observable<Lead> {
    return this.http.post<Lead>(`${this.base}/qualification/leads/${leadId}`, body);
  }

  scoreEvent(leadId: number, eventType: string, summary?: string): Observable<Lead> {
    return this.http.post<Lead>(`${this.base}/scoring/leads/${leadId}/events`, { eventType, summary });
  }

  rescoreLead(leadId: number): Observable<Lead> {
    return this.http.post<Lead>(`${this.base}/scoring/leads/${leadId}/rescore`, {});
  }

  forecast(): Observable<Record<string, unknown>> {
    return this.http.get<Record<string, unknown>>(`${this.base}/ops/forecast`);
  }

  upsertForecastCommit(body: {
    periodYm: string;
    amount: number;
    note?: string;
  }): Observable<Record<string, unknown>> {
    return this.http.put<Record<string, unknown>>(`${this.base}/ops/forecast/commits`, body);
  }

  listApprovals(status = 'PENDING'): Observable<Array<Record<string, unknown>>> {
    return this.http.get<Array<Record<string, unknown>>>(`${this.base}/ops/approvals`, {
      params: new HttpParams().set('status', status),
    });
  }

  requestApproval(body: Record<string, unknown>): Observable<Record<string, unknown>> {
    return this.http.post<Record<string, unknown>>(`${this.base}/ops/approvals`, body);
  }

  decideApproval(id: number, approve: boolean): Observable<Record<string, unknown>> {
    return this.http.post<Record<string, unknown>>(
      `${this.base}/ops/approvals/${id}/decide?approve=${approve}`,
      {}
    );
  }

  listStageAutomationRules(): Observable<Array<Record<string, unknown>>> {
    return this.http.get<Array<Record<string, unknown>>>(`${this.base}/automation/stage-rules`);
  }

  createStageAutomationRule(body: Record<string, unknown>): Observable<Record<string, unknown>> {
    return this.http.post<Record<string, unknown>>(`${this.base}/automation/stage-rules`, body);
  }

  setStageAutomationActive(id: number, active: boolean): Observable<Record<string, unknown>> {
    const path = active ? 'activate' : 'deactivate';
    return this.http.post<Record<string, unknown>>(`${this.base}/automation/stage-rules/${id}/${path}`, {});
  }

  logCall(body: Record<string, unknown>): Observable<Record<string, unknown>> {
    return this.http.post<Record<string, unknown>>(`${this.base}/ops/calls`, body);
  }

  listCallsByLead(leadId: number): Observable<Array<Record<string, unknown>>> {
    return this.http.get<Array<Record<string, unknown>>>(`${this.base}/ops/calls/by-lead/${leadId}`);
  }

  listOpsCalendar(from?: string): Observable<Array<Record<string, unknown>>> {
    let params = new HttpParams();
    if (from?.trim()) {
      params = params.set('from', from.trim());
    }
    return this.http.get<Array<Record<string, unknown>>>(`${this.base}/ops/calendar`, { params });
  }

  createCalendar(body: Record<string, unknown>): Observable<Record<string, unknown>> {
    return this.http.post<Record<string, unknown>>(`${this.base}/ops/calendar`, body);
  }

  rescheduleCalendar(id: number, startsAt: string): Observable<Record<string, unknown>> {
    return this.http.put<Record<string, unknown>>(`${this.base}/ops/calendar/${id}`, { startsAt });
  }

  cancelCalendar(id: number): Observable<Record<string, unknown>> {
    return this.http.post<Record<string, unknown>>(`${this.base}/ops/calendar/${id}/cancel`, {});
  }

  runReports(): Observable<Record<string, unknown>> {
    return this.http.post<Record<string, unknown>>(`${this.base}/reports/run-due`, {});
  }

  listReportSchedules(): Observable<Array<Record<string, unknown>>> {
    return this.http.get<Array<Record<string, unknown>>>(`${this.base}/reports/schedules`);
  }

  getReportLastResult(code: string): Observable<Record<string, unknown>> {
    return this.http.get<Record<string, unknown>>(`${this.base}/reports/schedules/${code}/last-result`);
  }

  upsertReportSchedule(body: Record<string, unknown>): Observable<Record<string, unknown>> {
    return this.http.post<Record<string, unknown>>(`${this.base}/reports/schedules`, body);
  }

  ensureFieldAcl(): Observable<Array<Record<string, unknown>>> {
    return this.http.post<Array<Record<string, unknown>>>(`${this.base}/acl/fields/ensure-defaults`, {});
  }

  listFieldAcl(): Observable<Array<Record<string, unknown>>> {
    return this.http.get<Array<Record<string, unknown>>>(`${this.base}/acl/fields`);
  }

  adapterIngest(provider: string, body: Record<string, unknown>): Observable<Record<string, unknown>> {
    return this.http.post<Record<string, unknown>>(`${this.base}/adapters/${provider}`, body);
  }

  adapterEvents(): Observable<Array<Record<string, unknown>>> {
    return this.http.get<Array<Record<string, unknown>>>(`${this.base}/adapters/events`);
  }

  findDuplicates(leadId: number): Observable<Array<Record<string, unknown>>> {
    return this.http.get<Array<Record<string, unknown>>>(`${this.base}/leads/${leadId}/duplicates`);
  }

  mergeLeads(survivorId: number, duplicateId: number): Observable<Record<string, unknown>> {
    return this.http.post<Record<string, unknown>>(`${this.base}/leads/${survivorId}/merge/${duplicateId}`, {});
  }

  listDuplicateRules(objectType = 'LEAD'): Observable<Array<Record<string, unknown>>> {
    const params = new HttpParams().set('objectType', objectType);
    return this.http.get<Array<Record<string, unknown>>>(`${this.base}/duplicate-rules`, { params });
  }

  upsertDuplicateRule(body: Record<string, unknown>): Observable<Record<string, unknown>> {
    return this.http.post<Record<string, unknown>>(`${this.base}/duplicate-rules`, body);
  }

  listAccounts(opts?: {
    branchId?: number;
    partnerOwnerUserId?: string;
    mineOnly?: boolean;
  }): Observable<CrmAccount[]> {
    let params = new HttpParams();
    if (opts?.branchId != null) {
      params = params.set('branchId', String(opts.branchId));
    }
    if (opts?.partnerOwnerUserId) {
      params = params.set('partnerOwnerUserId', opts.partnerOwnerUserId);
    }
    if (opts?.mineOnly) {
      params = params.set('mineOnly', 'true');
    }
    return this.http.get<CrmAccount[]>(`${this.base}/accounts`, { params });
  }

  getAccount(id: number): Observable<CrmAccount> {
    return this.http.get<CrmAccount>(`${this.base}/accounts/${id}`);
  }

  getAccountSummary(id: number): Observable<Record<string, unknown>> {
    return this.http.get<Record<string, unknown>>(`${this.base}/accounts/${id}/summary`);
  }

  getClient360(accountId: number): Observable<Record<string, unknown>> {
    return this.http.get<Record<string, unknown>>(`${this.base}/practice/clients/${accountId}/360`);
  }

  practiceDashboard(): Observable<PracticeDashboard> {
    return this.http.get<PracticeDashboard>(`${this.base}/practice/dashboard`);
  }

  practiceFirm(): Observable<Record<string, unknown>> {
    return this.http.get<Record<string, unknown>>(`${this.base}/practice/firm`);
  }

  updatePracticeFirm(body: Record<string, unknown>): Observable<Record<string, unknown>> {
    return this.http.patch<Record<string, unknown>>(`${this.base}/practice/firm`, body);
  }

  ensurePracticeFirmDefaults(): Observable<Record<string, unknown>> {
    return this.http.post<Record<string, unknown>>(`${this.base}/practice/firm/ensure-defaults`, {});
  }

  listPracticeServiceCategories(): Observable<Record<string, unknown>[]> {
    return this.http.get<Record<string, unknown>[]>(`${this.base}/practice/service-categories`);
  }

  createPracticeServiceCategory(body: Record<string, unknown>): Observable<Record<string, unknown>> {
    return this.http.post<Record<string, unknown>>(`${this.base}/practice/service-categories`, body);
  }

  updatePracticeServiceCategory(
    id: number,
    body: Record<string, unknown>
  ): Observable<Record<string, unknown>> {
    return this.http.patch<Record<string, unknown>>(
      `${this.base}/practice/service-categories/${id}`,
      body
    );
  }

  deletePracticeServiceCategory(id: number): Observable<Record<string, unknown>> {
    return this.http.delete<Record<string, unknown>>(`${this.base}/practice/service-categories/${id}`);
  }

  seedPracticeServiceCategories(): Observable<Record<string, unknown>[]> {
    return this.http.post<Record<string, unknown>[]>(`${this.base}/practice/service-categories/seed`, {});
  }

  listPracticeServices(categoryId?: number): Observable<Record<string, unknown>[]> {
    let params = new HttpParams();
    if (categoryId != null) {
      params = params.set('categoryId', categoryId);
    }
    return this.http.get<Record<string, unknown>[]>(`${this.base}/practice/services`, { params });
  }

  getPracticeService(id: number): Observable<Record<string, unknown>> {
    return this.http.get<Record<string, unknown>>(`${this.base}/practice/services/${id}`);
  }

  createPracticeService(body: Record<string, unknown>): Observable<Record<string, unknown>> {
    return this.http.post<Record<string, unknown>>(`${this.base}/practice/services`, body);
  }

  updatePracticeService(id: number, body: Record<string, unknown>): Observable<Record<string, unknown>> {
    return this.http.patch<Record<string, unknown>>(`${this.base}/practice/services/${id}`, body);
  }

  deletePracticeService(id: number): Observable<Record<string, unknown>> {
    return this.http.delete<Record<string, unknown>>(`${this.base}/practice/services/${id}`);
  }

  seedPracticeCatalogue(): Observable<Record<string, unknown>[]> {
    return this.http.post<Record<string, unknown>[]>(`${this.base}/practice/services/seed`, {});
  }

  listPracticeSubscriptions(accountId?: number, status?: string): Observable<Record<string, unknown>[]> {
    let params = new HttpParams();
    if (accountId != null) {
      params = params.set('accountId', accountId);
    }
    if (status) {
      params = params.set('status', status);
    }
    return this.http.get<Record<string, unknown>[]>(`${this.base}/practice/subscriptions`, { params });
  }

  createPracticeSubscription(body: Record<string, unknown>): Observable<Record<string, unknown>> {
    return this.http.post<Record<string, unknown>>(`${this.base}/practice/subscriptions`, body);
  }

  updatePracticeSubscription(
    id: number,
    body: Record<string, unknown>
  ): Observable<Record<string, unknown>> {
    return this.http.patch<Record<string, unknown>>(`${this.base}/practice/subscriptions/${id}`, body);
  }

  deletePracticeSubscription(id: number): Observable<Record<string, unknown>> {
    return this.http.delete<Record<string, unknown>>(`${this.base}/practice/subscriptions/${id}`);
  }

  listPracticeProposals(opts?: {
    accountId?: number;
    leadId?: number;
    status?: string;
  }): Observable<Record<string, unknown>[]> {
    let params = new HttpParams();
    if (opts?.accountId != null) {
      params = params.set('accountId', opts.accountId);
    }
    if (opts?.leadId != null) {
      params = params.set('leadId', opts.leadId);
    }
    if (opts?.status) {
      params = params.set('status', opts.status);
    }
    return this.http.get<Record<string, unknown>[]>(`${this.base}/practice/proposals`, { params });
  }

  getPracticeProposal(id: number): Observable<Record<string, unknown>> {
    return this.http.get<Record<string, unknown>>(`${this.base}/practice/proposals/${id}`);
  }

  createPracticeProposal(body: Record<string, unknown>): Observable<Record<string, unknown>> {
    return this.http.post<Record<string, unknown>>(`${this.base}/practice/proposals`, body);
  }

  updatePracticeProposal(id: number, body: Record<string, unknown>): Observable<Record<string, unknown>> {
    return this.http.patch<Record<string, unknown>>(`${this.base}/practice/proposals/${id}`, body);
  }

  revisePracticeProposal(id: number): Observable<Record<string, unknown>> {
    return this.http.post<Record<string, unknown>>(`${this.base}/practice/proposals/${id}/revise`, {});
  }

  sendPracticeProposal(id: number): Observable<Record<string, unknown>> {
    return this.http.post<Record<string, unknown>>(`${this.base}/practice/proposals/${id}/send`, {});
  }

  acceptPracticeProposal(
    id: number,
    body?: Record<string, unknown>
  ): Observable<Record<string, unknown>> {
    return this.http.post<Record<string, unknown>>(
      `${this.base}/practice/proposals/${id}/accept`,
      body || {}
    );
  }

  rejectPracticeProposal(id: number): Observable<Record<string, unknown>> {
    return this.http.post<Record<string, unknown>>(`${this.base}/practice/proposals/${id}/reject`, {});
  }

  practiceProposalPdfUrl(id: number): string {
    return `${this.base}/practice/proposals/${id}/pdf`;
  }

  practiceProposalPrintUrl(id: number): string {
    return `${this.base}/practice/proposals/${id}/print`;
  }

  /** Authenticated blob — do not window.open the bare URL (no JWT). */
  downloadPracticeProposalPdf(id: number): Observable<Blob> {
    return this.http.get(`${this.base}/practice/proposals/${id}/pdf`, { responseType: 'blob' });
  }

  downloadPracticeProposalPrint(id: number): Observable<Blob> {
    return this.http.get(`${this.base}/practice/proposals/${id}/print`, {
      responseType: 'blob',
      headers: { Accept: 'text/html' },
    });
  }

  practiceEntityMeta(): Observable<{ entityTypes: string[]; clientStatuses: string[] }> {
    return this.http.get<{ entityTypes: string[]; clientStatuses: string[] }>(
      `${this.base}/practice/meta/entity-types`
    );
  }

  listPracticeAssignments(opts?: {
    accountId?: number;
    status?: string;
    assigneeUserId?: string;
  }): Observable<Record<string, unknown>[]> {
    let params = new HttpParams();
    if (opts?.accountId != null) {
      params = params.set('accountId', opts.accountId);
    }
    if (opts?.status) {
      params = params.set('status', opts.status);
    }
    if (opts?.assigneeUserId) {
      params = params.set('assigneeUserId', opts.assigneeUserId);
    }
    return this.http.get<Record<string, unknown>[]>(`${this.base}/practice/assignments`, { params });
  }

  getPracticeAssignment(id: number): Observable<Record<string, unknown>> {
    return this.http.get<Record<string, unknown>>(`${this.base}/practice/assignments/${id}`);
  }

  createPracticeAssignment(body: Record<string, unknown>): Observable<Record<string, unknown>> {
    return this.http.post<Record<string, unknown>>(`${this.base}/practice/assignments`, body);
  }

  updatePracticeAssignment(
    id: number,
    body: Record<string, unknown>
  ): Observable<Record<string, unknown>> {
    return this.http.patch<Record<string, unknown>>(`${this.base}/practice/assignments/${id}`, body);
  }

  markPracticeAssignmentFiled(
    id: number,
    body: Record<string, unknown>
  ): Observable<Record<string, unknown>> {
    return this.http.post<Record<string, unknown>>(
      `${this.base}/practice/assignments/${id}/mark-filed`,
      body
    );
  }

  listPracticeTasks(opts?: {
    assignmentId?: number;
    accountId?: number;
    status?: string;
    assigneeUserId?: string;
  }): Observable<Record<string, unknown>[]> {
    let params = new HttpParams();
    if (opts?.assignmentId != null) {
      params = params.set('assignmentId', opts.assignmentId);
    }
    if (opts?.accountId != null) {
      params = params.set('accountId', opts.accountId);
    }
    if (opts?.status) {
      params = params.set('status', opts.status);
    }
    if (opts?.assigneeUserId) {
      params = params.set('assigneeUserId', opts.assigneeUserId);
    }
    return this.http.get<Record<string, unknown>[]>(`${this.base}/practice/tasks`, { params });
  }

  createPracticeTask(body: Record<string, unknown>): Observable<Record<string, unknown>> {
    return this.http.post<Record<string, unknown>>(`${this.base}/practice/tasks`, body);
  }

  updatePracticeTask(id: number, body: Record<string, unknown>): Observable<Record<string, unknown>> {
    return this.http.patch<Record<string, unknown>>(`${this.base}/practice/tasks/${id}`, body);
  }

  addPracticeTaskComment(
    id: number,
    body: Record<string, unknown>
  ): Observable<Record<string, unknown>> {
    return this.http.post<Record<string, unknown>>(`${this.base}/practice/tasks/${id}/comments`, body);
  }

  logPracticeTaskTime(
    id: number,
    body: Record<string, unknown>
  ): Observable<Record<string, unknown>> {
    return this.http.post<Record<string, unknown>>(`${this.base}/practice/tasks/${id}/time`, body);
  }

  listPracticeComplianceItems(activeOnly?: boolean): Observable<Record<string, unknown>[]> {
    let params = new HttpParams();
    if (activeOnly != null) {
      params = params.set('activeOnly', activeOnly);
    }
    return this.http.get<Record<string, unknown>[]>(`${this.base}/practice/compliance-items`, {
      params,
    });
  }

  getPracticeComplianceItem(id: number): Observable<Record<string, unknown>> {
    return this.http.get<Record<string, unknown>>(`${this.base}/practice/compliance-items/${id}`);
  }

  seedPracticeComplianceItems(): Observable<Record<string, unknown>[]> {
    return this.http.post<Record<string, unknown>[]>(
      `${this.base}/practice/compliance-items/seed`,
      {}
    );
  }

  createPracticeComplianceItem(body: Record<string, unknown>): Observable<Record<string, unknown>> {
    return this.http.post<Record<string, unknown>>(`${this.base}/practice/compliance-items`, body);
  }

  updatePracticeComplianceItem(
    id: number,
    body: Record<string, unknown>
  ): Observable<Record<string, unknown>> {
    return this.http.patch<Record<string, unknown>>(
      `${this.base}/practice/compliance-items/${id}`,
      body
    );
  }

  practiceComplianceCalendar(opts?: {
    from?: string;
    to?: string;
    accountId?: number;
    assigneeUserId?: string;
  }): Observable<Record<string, unknown>> {
    let params = new HttpParams();
    if (opts?.from) {
      params = params.set('from', opts.from);
    }
    if (opts?.to) {
      params = params.set('to', opts.to);
    }
    if (opts?.accountId != null) {
      params = params.set('accountId', opts.accountId);
    }
    if (opts?.assigneeUserId) {
      params = params.set('assigneeUserId', opts.assigneeUserId);
    }
    return this.http.get<Record<string, unknown>>(`${this.base}/practice/compliance/calendar`, {
      params,
    });
  }

  generatePracticeRecurring(body?: Record<string, unknown>): Observable<Record<string, unknown>> {
    return this.http.post<Record<string, unknown>>(
      `${this.base}/practice/recurring/generate`,
      body || {}
    );
  }

  listPracticeReminders(status?: string): Observable<Record<string, unknown>[]> {
    let params = new HttpParams();
    if (status) {
      params = params.set('status', status);
    }
    return this.http.get<Record<string, unknown>[]>(`${this.base}/practice/reminders`, { params });
  }

  createPracticeReminder(body: Record<string, unknown>): Observable<Record<string, unknown>> {
    return this.http.post<Record<string, unknown>>(`${this.base}/practice/reminders`, body);
  }

  processPracticeRemindersDue(): Observable<Record<string, unknown>> {
    return this.http.post<Record<string, unknown>>(`${this.base}/practice/reminders/process-due`, {});
  }

  listPracticeDocumentCategories(activeOnly?: boolean): Observable<Record<string, unknown>[]> {
    let params = new HttpParams();
    if (activeOnly != null) {
      params = params.set('activeOnly', String(activeOnly));
    }
    return this.http.get<Record<string, unknown>[]>(`${this.base}/practice/document-categories`, {
      params,
    });
  }

  seedPracticeDocumentCategories(): Observable<Record<string, unknown>[]> {
    return this.http.post<Record<string, unknown>[]>(
      `${this.base}/practice/document-categories/seed`,
      {}
    );
  }

  listPracticeDocumentFolders(
    accountId: number,
    fiscalYear?: string
  ): Observable<Record<string, unknown>[]> {
    let params = new HttpParams().set('accountId', String(accountId));
    if (fiscalYear) {
      params = params.set('fiscalYear', fiscalYear);
    }
    return this.http.get<Record<string, unknown>[]>(`${this.base}/practice/document-folders`, {
      params,
    });
  }

  createPracticeDocumentFolder(body: Record<string, unknown>): Observable<Record<string, unknown>> {
    return this.http.post<Record<string, unknown>>(`${this.base}/practice/document-folders`, body);
  }

  ensurePracticeFyFolders(
    accountId: number,
    fiscalYear?: string
  ): Observable<Record<string, unknown>> {
    return this.http.post<Record<string, unknown>>(`${this.base}/practice/document-folders/ensure-fy`, {
      accountId,
      fiscalYear,
    });
  }

  listPracticeDocuments(opts?: {
    accountId?: number;
    folderId?: number;
    documentRequestId?: number;
  }): Observable<Record<string, unknown>[]> {
    let params = new HttpParams();
    if (opts?.accountId != null) {
      params = params.set('accountId', String(opts.accountId));
    }
    if (opts?.folderId != null) {
      params = params.set('folderId', String(opts.folderId));
    }
    if (opts?.documentRequestId != null) {
      params = params.set('documentRequestId', String(opts.documentRequestId));
    }
    return this.http.get<Record<string, unknown>[]>(`${this.base}/practice/documents`, { params });
  }

  uploadPracticeDocumentJson(body: Record<string, unknown>): Observable<Record<string, unknown>> {
    return this.http.post<Record<string, unknown>>(`${this.base}/practice/documents`, body);
  }

  listPracticeDocumentVersions(id: number): Observable<Record<string, unknown>[]> {
    return this.http.get<Record<string, unknown>[]>(
      `${this.base}/practice/documents/${id}/versions`
    );
  }

  practiceDocumentDownloadUrl(id: number, version?: number): string {
    const q = version != null ? `?version=${version}` : '';
    return `${this.base}/practice/documents/${id}/download${q}`;
  }

  practiceDocumentPreviewUrl(id: number, version?: number): string {
    const q = version != null ? `?version=${version}` : '';
    return `${this.base}/practice/documents/${id}/preview${q}`;
  }

  listPracticeDocumentRequests(
    accountId?: number,
    status?: string
  ): Observable<Record<string, unknown>[]> {
    let params = new HttpParams();
    if (accountId != null) {
      params = params.set('accountId', String(accountId));
    }
    if (status) {
      params = params.set('status', status);
    }
    return this.http.get<Record<string, unknown>[]>(`${this.base}/practice/document-requests`, {
      params,
    });
  }

  getPracticeDocumentRequest(id: number): Observable<Record<string, unknown>> {
    return this.http.get<Record<string, unknown>>(`${this.base}/practice/document-requests/${id}`);
  }

  createPracticeDocumentRequest(body: Record<string, unknown>): Observable<Record<string, unknown>> {
    return this.http.post<Record<string, unknown>>(`${this.base}/practice/document-requests`, body);
  }

  updatePracticeDocumentRequest(
    id: number,
    body: Record<string, unknown>
  ): Observable<Record<string, unknown>> {
    return this.http.patch<Record<string, unknown>>(
      `${this.base}/practice/document-requests/${id}`,
      body
    );
  }

  transitionPracticeDocumentRequest(
    id: number,
    body: Record<string, unknown>
  ): Observable<Record<string, unknown>> {
    return this.http.post<Record<string, unknown>>(
      `${this.base}/practice/document-requests/${id}/transition`,
      body
    );
  }

  listPracticeCommunications(accountId: number): Observable<Record<string, unknown>[]> {
    return this.http.get<Record<string, unknown>[]>(`${this.base}/practice/communications`, {
      params: new HttpParams().set('accountId', String(accountId)),
    });
  }

  createPracticeCommunication(body: Record<string, unknown>): Observable<Record<string, unknown>> {
    return this.http.post<Record<string, unknown>>(`${this.base}/practice/communications`, body);
  }

  listPracticeNotifications(
    status?: string,
    recipientUserId?: string
  ): Observable<Record<string, unknown>[]> {
    let params = new HttpParams();
    if (status) {
      params = params.set('status', status);
    }
    if (recipientUserId) {
      params = params.set('recipientUserId', recipientUserId);
    }
    return this.http.get<Record<string, unknown>[]>(`${this.base}/practice/notifications`, {
      params,
    });
  }

  practiceNotificationSummary(): Observable<Record<string, unknown>> {
    return this.http.get<Record<string, unknown>>(`${this.base}/practice/notifications/summary`);
  }

  markPracticeNotificationRead(id: number): Observable<Record<string, unknown>> {
    return this.http.post<Record<string, unknown>>(
      `${this.base}/practice/notifications/${id}/read`,
      {}
    );
  }

  dismissPracticeNotification(id: number): Observable<Record<string, unknown>> {
    return this.http.post<Record<string, unknown>>(
      `${this.base}/practice/notifications/${id}/dismiss`,
      {}
    );
  }

  seedPracticeTaxRates(): Observable<Record<string, unknown>[]> {
    return this.http.post<Record<string, unknown>[]>(`${this.base}/practice/tax-rates/seed`, {});
  }

  listPracticeTaxRates(): Observable<Record<string, unknown>[]> {
    return this.http.get<Record<string, unknown>[]>(`${this.base}/practice/tax-rates`);
  }

  listPracticeInvoices(
    accountId?: number,
    status?: string
  ): Observable<Record<string, unknown>[]> {
    let params = new HttpParams();
    if (accountId != null) {
      params = params.set('accountId', String(accountId));
    }
    if (status) {
      params = params.set('status', status);
    }
    return this.http.get<Record<string, unknown>[]>(`${this.base}/practice/invoices`, { params });
  }

  getPracticeInvoice(id: number): Observable<Record<string, unknown>> {
    return this.http.get<Record<string, unknown>>(`${this.base}/practice/invoices/${id}`);
  }

  createPracticeInvoice(body: Record<string, unknown>): Observable<Record<string, unknown>> {
    return this.http.post<Record<string, unknown>>(`${this.base}/practice/invoices`, body);
  }

  updatePracticeInvoice(
    id: number,
    body: Record<string, unknown>
  ): Observable<Record<string, unknown>> {
    return this.http.patch<Record<string, unknown>>(`${this.base}/practice/invoices/${id}`, body);
  }

  issuePracticeInvoice(id: number): Observable<Record<string, unknown>> {
    return this.http.post<Record<string, unknown>>(`${this.base}/practice/invoices/${id}/issue`, {});
  }

  cancelPracticeInvoice(
    id: number,
    body?: Record<string, unknown>
  ): Observable<Record<string, unknown>> {
    return this.http.post<Record<string, unknown>>(
      `${this.base}/practice/invoices/${id}/cancel`,
      body || {}
    );
  }

  recordPracticeInvoicePayment(
    id: number,
    body: Record<string, unknown>
  ): Observable<Record<string, unknown>> {
    return this.http.post<Record<string, unknown>>(
      `${this.base}/practice/invoices/${id}/payments`,
      body
    );
  }

  createPracticeCreditNote(
    id: number,
    body: Record<string, unknown>
  ): Observable<Record<string, unknown>> {
    return this.http.post<Record<string, unknown>>(
      `${this.base}/practice/invoices/${id}/credit-notes`,
      body
    );
  }

  practiceInvoicePdfUrl(id: number): string {
    return `${this.base}/practice/invoices/${id}/pdf`;
  }

  practiceInvoicePrintUrl(id: number): string {
    return `${this.base}/practice/invoices/${id}/print`;
  }

  /** Authenticated blob — bare href to /print|/pdf causes browser HTTP 401. */
  downloadPracticeInvoicePdf(id: number): Observable<Blob> {
    return this.http.get(`${this.base}/practice/invoices/${id}/pdf`, { responseType: 'blob' });
  }

  downloadPracticeInvoicePrint(id: number): Observable<Blob> {
    return this.http.get(`${this.base}/practice/invoices/${id}/print`, {
      responseType: 'blob',
      headers: { Accept: 'text/html' },
    });
  }

  practiceReceivablesAgeing(): Observable<Record<string, unknown>> {
    return this.http.get<Record<string, unknown>>(`${this.base}/practice/receivables/ageing`);
  }

  practiceReceivablesSummary(): Observable<Record<string, unknown>> {
    return this.http.get<Record<string, unknown>>(`${this.base}/practice/receivables/summary`);
  }

  seedPracticeExpenseCategories(): Observable<Record<string, unknown>[]> {
    return this.http.post<Record<string, unknown>[]>(
      `${this.base}/practice/expense-categories/seed`,
      {}
    );
  }

  listPracticeExpenseCategories(): Observable<Record<string, unknown>[]> {
    return this.http.get<Record<string, unknown>[]>(`${this.base}/practice/expense-categories`);
  }

  listPracticeExpenses(): Observable<Record<string, unknown>[]> {
    return this.http.get<Record<string, unknown>[]>(`${this.base}/practice/expenses`);
  }

  createPracticeExpense(body: Record<string, unknown>): Observable<Record<string, unknown>> {
    return this.http.post<Record<string, unknown>>(`${this.base}/practice/expenses`, body);
  }

  createPracticeDebitNote(body: Record<string, unknown>): Observable<Record<string, unknown>> {
    return this.http.post<Record<string, unknown>>(`${this.base}/practice/debit-notes`, body);
  }

  listPracticeEmployees(
    activeOnly?: boolean,
    branchId?: number
  ): Observable<Record<string, unknown>[]> {
    let params = new HttpParams();
    if (activeOnly != null) {
      params = params.set('activeOnly', String(activeOnly));
    }
    if (branchId != null) {
      params = params.set('branchId', String(branchId));
    }
    return this.http.get<Record<string, unknown>[]>(`${this.base}/practice/employees`, { params });
  }

  getPracticeEmployee(id: number): Observable<Record<string, unknown>> {
    return this.http.get<Record<string, unknown>>(`${this.base}/practice/employees/${id}`);
  }

  createPracticeEmployee(body: Record<string, unknown>): Observable<Record<string, unknown>> {
    return this.http.post<Record<string, unknown>>(`${this.base}/practice/employees`, body);
  }

  updatePracticeEmployee(
    id: number,
    body: Record<string, unknown>
  ): Observable<Record<string, unknown>> {
    return this.http.patch<Record<string, unknown>>(`${this.base}/practice/employees/${id}`, body);
  }

  deletePracticeEmployee(id: number): Observable<Record<string, unknown>> {
    return this.http.delete<Record<string, unknown>>(`${this.base}/practice/employees/${id}`);
  }

  practiceEmployeeWorkload(): Observable<Record<string, unknown>[]> {
    return this.http.get<Record<string, unknown>[]>(`${this.base}/practice/employees/workload`);
  }

  suggestPracticeAssignee(body?: Record<string, unknown>): Observable<Record<string, unknown>> {
    return this.http.post<Record<string, unknown>>(
      `${this.base}/practice/employees/suggest-assignee`,
      body || {}
    );
  }

  listPracticeTimesheets(opts?: {
    employeeId?: number;
    accountId?: number;
    status?: string;
    from?: string;
    to?: string;
  }): Observable<Record<string, unknown>[]> {
    let params = new HttpParams();
    if (opts?.employeeId != null) {
      params = params.set('employeeId', String(opts.employeeId));
    }
    if (opts?.accountId != null) {
      params = params.set('accountId', String(opts.accountId));
    }
    if (opts?.status) {
      params = params.set('status', opts.status);
    }
    if (opts?.from) {
      params = params.set('from', opts.from);
    }
    if (opts?.to) {
      params = params.set('to', opts.to);
    }
    return this.http.get<Record<string, unknown>[]>(`${this.base}/practice/timesheets`, { params });
  }

  createPracticeTimesheet(body: Record<string, unknown>): Observable<Record<string, unknown>> {
    return this.http.post<Record<string, unknown>>(`${this.base}/practice/timesheets`, body);
  }

  submitPracticeTimesheet(id: number): Observable<Record<string, unknown>> {
    return this.http.post<Record<string, unknown>>(`${this.base}/practice/timesheets/${id}/submit`, {});
  }

  approvePracticeTimesheet(
    id: number,
    body?: Record<string, unknown>
  ): Observable<Record<string, unknown>> {
    return this.http.post<Record<string, unknown>>(
      `${this.base}/practice/timesheets/${id}/approve`,
      body || {}
    );
  }

  rejectPracticeTimesheet(
    id: number,
    body?: Record<string, unknown>
  ): Observable<Record<string, unknown>> {
    return this.http.post<Record<string, unknown>>(
      `${this.base}/practice/timesheets/${id}/reject`,
      body || {}
    );
  }

  deletePracticeTimesheet(id: number): Observable<Record<string, unknown>> {
    return this.http.delete<Record<string, unknown>>(`${this.base}/practice/timesheets/${id}`);
  }

  practiceProfitability(opts?: {
    from?: string;
    to?: string;
    accountId?: number;
  }): Observable<Record<string, unknown>> {
    let params = new HttpParams();
    if (opts?.from) {
      params = params.set('from', opts.from);
    }
    if (opts?.to) {
      params = params.set('to', opts.to);
    }
    if (opts?.accountId != null) {
      params = params.set('accountId', String(opts.accountId));
    }
    return this.http.get<Record<string, unknown>>(`${this.base}/practice/mis/profitability`, {
      params,
    });
  }

  practiceExceptions(): Observable<Record<string, unknown>> {
    return this.http.get<Record<string, unknown>>(`${this.base}/practice/mis/exceptions`);
  }

  practicePartnerBriefing(): Observable<Record<string, unknown>> {
    return this.http.get<Record<string, unknown>>(`${this.base}/practice/mis/partner-briefing`);
  }

  exportPracticeMisCsv(
    report: string,
    from?: string,
    to?: string
  ): Observable<Blob> {
    let params = new HttpParams().set('report', report);
    if (from) {
      params = params.set('from', from);
    }
    if (to) {
      params = params.set('to', to);
    }
    return this.http.get(`${this.base}/practice/mis/export.csv`, {
      params,
      responseType: 'blob',
    });
  }

  // —— Phase 7: branches, portal, AI, integrations, audit ——

  listPracticeBranches(activeOnly?: boolean): Observable<Record<string, unknown>[]> {
    let params = new HttpParams();
    if (activeOnly != null) {
      params = params.set('activeOnly', String(activeOnly));
    }
    return this.http.get<Record<string, unknown>[]>(`${this.base}/practice/branches`, { params });
  }

  createPracticeBranch(body: Record<string, unknown>): Observable<Record<string, unknown>> {
    return this.http.post<Record<string, unknown>>(`${this.base}/practice/branches`, body);
  }

  updatePracticeBranch(id: number, body: Record<string, unknown>): Observable<Record<string, unknown>> {
    return this.http.patch<Record<string, unknown>>(`${this.base}/practice/branches/${id}`, body);
  }

  deletePracticeBranch(id: number): Observable<Record<string, unknown>> {
    return this.http.delete<Record<string, unknown>>(`${this.base}/practice/branches/${id}`);
  }

  listPracticePortalUsers(accountId?: number): Observable<Record<string, unknown>[]> {
    let params = new HttpParams();
    if (accountId != null) {
      params = params.set('accountId', String(accountId));
    }
    return this.http.get<Record<string, unknown>[]>(`${this.base}/practice/portal-users`, { params });
  }

  linkPracticePortalUser(body: Record<string, unknown>): Observable<Record<string, unknown>> {
    return this.http.post<Record<string, unknown>>(`${this.base}/practice/portal-users`, body);
  }

  unlinkPracticePortalUser(id: number): Observable<Record<string, unknown>> {
    return this.http.delete<Record<string, unknown>>(`${this.base}/practice/portal-users/${id}`);
  }

  portalMe(): Observable<Record<string, unknown>> {
    return this.http.get<Record<string, unknown>>(`${this.base}/practice/portal/me`);
  }

  portalInvoices(): Observable<Record<string, unknown>[]> {
    return this.http.get<Record<string, unknown>[]>(`${this.base}/practice/portal/invoices`);
  }

  portalPayments(): Observable<Record<string, unknown>[]> {
    return this.http.get<Record<string, unknown>[]>(`${this.base}/practice/portal/payments`);
  }

  portalAssignments(): Observable<Record<string, unknown>[]> {
    return this.http.get<Record<string, unknown>[]>(`${this.base}/practice/portal/assignments`);
  }

  portalDocuments(): Observable<Record<string, unknown>[]> {
    return this.http.get<Record<string, unknown>[]>(`${this.base}/practice/portal/documents`);
  }

  portalDocumentRequests(): Observable<Record<string, unknown>[]> {
    return this.http.get<Record<string, unknown>[]>(`${this.base}/practice/portal/document-requests`);
  }

  portalUploadDocument(body: Record<string, unknown>): Observable<Record<string, unknown>> {
    return this.http.post<Record<string, unknown>>(`${this.base}/practice/portal/documents`, body);
  }

  practiceAiSearch(q: string): Observable<Record<string, unknown>> {
    return this.http.post<Record<string, unknown>>(`${this.base}/practice/ai/search`, { q });
  }

  practiceAiSummarize(accountId: number): Observable<Record<string, unknown>> {
    return this.http.post<Record<string, unknown>>(`${this.base}/practice/ai/summarize`, { accountId });
  }

  practiceAiPropose(body: Record<string, unknown>): Observable<Record<string, unknown>> {
    return this.http.post<Record<string, unknown>>(`${this.base}/practice/ai/propose`, body);
  }

  listPracticeAiProposals(opts?: {
    status?: string;
    accountId?: number;
  }): Observable<Record<string, unknown>[]> {
    let params = new HttpParams();
    if (opts?.status) {
      params = params.set('status', opts.status);
    }
    if (opts?.accountId != null) {
      params = params.set('accountId', String(opts.accountId));
    }
    return this.http.get<Record<string, unknown>[]>(`${this.base}/practice/ai/proposals`, { params });
  }

  confirmPracticeAiProposal(
    id: number,
    body?: Record<string, unknown>
  ): Observable<Record<string, unknown>> {
    return this.http.post<Record<string, unknown>>(
      `${this.base}/practice/ai/proposals/${id}/confirm`,
      body || {}
    );
  }

  rejectPracticeAiProposal(
    id: number,
    body?: Record<string, unknown>
  ): Observable<Record<string, unknown>> {
    return this.http.post<Record<string, unknown>>(
      `${this.base}/practice/ai/proposals/${id}/reject`,
      body || {}
    );
  }

  practiceIntegrations(): Observable<Record<string, unknown>> {
    return this.http.get<Record<string, unknown>>(`${this.base}/practice/integrations`);
  }

  upsertPracticeIntegration(body: Record<string, unknown>): Observable<Record<string, unknown>> {
    return this.http.put<Record<string, unknown>>(`${this.base}/practice/integrations`, body);
  }

  listPracticeAudit(opts?: {
    entityType?: string;
    entityId?: number;
    limit?: number;
  }): Observable<Record<string, unknown>[]> {
    let params = new HttpParams();
    if (opts?.entityType) {
      params = params.set('entityType', opts.entityType);
    }
    if (opts?.entityId != null) {
      params = params.set('entityId', String(opts.entityId));
    }
    if (opts?.limit != null) {
      params = params.set('limit', String(opts.limit));
    }
    return this.http.get<Record<string, unknown>[]>(`${this.base}/practice/audit`, { params });
  }

  accountTimeline(id: number): Observable<TimelineItem[]> {
    return this.http.get<TimelineItem[]>(`${this.base}/accounts/${id}/timeline`);
  }

  opportunityTimeline(id: number): Observable<TimelineItem[]> {
    return this.http.get<TimelineItem[]>(`${this.base}/opportunities/${id}/timeline`);
  }

  addAccountNote(id: number, body: string): Observable<unknown> {
    return this.http.post(`${this.base}/accounts/${id}/notes`, { body });
  }

  addOpportunityNote(id: number, body: string): Observable<unknown> {
    return this.http.post(`${this.base}/opportunities/${id}/notes`, { body });
  }

  upsertAccount(body: Partial<CrmAccount> & { name: string }): Observable<CrmAccount> {
    return this.http.post<CrmAccount>(`${this.base}/accounts`, body);
  }

  listContacts(accountId?: number): Observable<CrmContact[]> {
    let params = new HttpParams();
    if (accountId != null) {
      params = params.set('accountId', accountId);
    }
    return this.http.get<CrmContact[]>(`${this.base}/contacts`, { params });
  }

  upsertContact(
    body: Partial<CrmContact> & { displayName: string }
  ): Observable<CrmContact> {
    return this.http.post<CrmContact>(`${this.base}/contacts`, body);
  }

  // —— Phase 4 AI ——
  summarizeLead(leadId: number, language?: string): Observable<Record<string, unknown>> {
    let params = new HttpParams();
    if (language) {
      params = params.set('language', language);
    }
    return this.http.post<Record<string, unknown>>(`${this.base}/ai/leads/${leadId}/summarize`, {}, { params });
  }

  nextBestAction(leadId: number, language?: string): Observable<Record<string, unknown>> {
    let params = new HttpParams();
    if (language) {
      params = params.set('language', language);
    }
    return this.http.post<Record<string, unknown>>(`${this.base}/ai/leads/${leadId}/nba`, {}, { params });
  }

  explainScore(leadId: number, language?: string): Observable<Record<string, unknown>> {
    let params = new HttpParams();
    if (language) {
      params = params.set('language', language);
    }
    return this.http.post<Record<string, unknown>>(`${this.base}/ai/leads/${leadId}/score-explain`, {}, { params });
  }

  churnUpsell(leadId: number, language?: string): Observable<Record<string, unknown>> {
    let params = new HttpParams();
    if (language) {
      params = params.set('language', language);
    }
    return this.http.post<Record<string, unknown>>(`${this.base}/ai/leads/${leadId}/churn-upsell`, {}, { params });
  }

  draftMessage(leadId: number, channel = 'WHATSAPP', language?: string): Observable<Record<string, unknown>> {
    let params = new HttpParams().set('channel', channel);
    if (language) {
      params = params.set('language', language);
    }
    return this.http.post<Record<string, unknown>>(`${this.base}/ai/leads/${leadId}/draft`, {}, { params });
  }

  winPredict(opportunityId: number, language?: string): Observable<Record<string, unknown>> {
    let params = new HttpParams();
    if (language) {
      params = params.set('language', language);
    }
    return this.http.post<Record<string, unknown>>(
      `${this.base}/ai/opportunities/${opportunityId}/win-predict`,
      {},
      { params }
    );
  }

  ocrCard(body: Record<string, unknown>, language?: string): Observable<Record<string, unknown>> {
    let params = new HttpParams();
    if (language) {
      params = params.set('language', language);
    }
    return this.http.post<Record<string, unknown>>(`${this.base}/ai/ocr/card`, body, { params });
  }

  copilot(body: Record<string, unknown>): Observable<Record<string, unknown>> {
    return this.http.post<Record<string, unknown>>(`${this.base}/ai/copilot`, body);
  }

  listAiInsights(relatedType: string, relatedId: number): Observable<Array<Record<string, unknown>>> {
    const params = new HttpParams().set('relatedType', relatedType).set('relatedId', relatedId);
    return this.http.get<Array<Record<string, unknown>>>(`${this.base}/ai/insights`, { params });
  }

  aiStatus(): Observable<Record<string, unknown>> {
    return this.http.get<Record<string, unknown>>(`${this.base}/ai/status`);
  }

  listTerritories(): Observable<Array<Record<string, unknown>>> {
    return this.http.get<Array<Record<string, unknown>>>(`${this.base}/labs/territories`);
  }

  // —— Phase 4 Enterprise ——
  enterpriseSettings(): Observable<Record<string, unknown>> {
    return this.http.get<Record<string, unknown>>(`${this.base}/enterprise/settings`);
  }

  updateEnterpriseSettings(body: Record<string, unknown>): Observable<Record<string, unknown>> {
    return this.http.put<Record<string, unknown>>(`${this.base}/enterprise/settings`, body);
  }

  ssoStatus(): Observable<Record<string, unknown>> {
    return this.http.get<Record<string, unknown>>(`${this.base}/enterprise/sso`);
  }

  ssoHandshakeStatus(): Observable<Record<string, unknown>> {
    return this.http.get<Record<string, unknown>>(`${this.base}/sso/status`);
  }

  ssoAuthorize(): Observable<Record<string, unknown>> {
    return this.http.get<Record<string, unknown>>(`${this.base}/sso/authorize`);
  }

  meters(): Observable<Record<string, unknown>> {
    return this.http.get<Record<string, unknown>>(`${this.base}/meters`);
  }

  setSeatsUsed(used: number): Observable<Record<string, unknown>> {
    return this.http.put<Record<string, unknown>>(`${this.base}/meters/seats`, { used });
  }

  requestAuditExport(body: Record<string, unknown> = {}): Observable<Record<string, unknown>> {
    return this.http.post<Record<string, unknown>>(`${this.base}/enterprise/audit-exports`, body);
  }

  listAuditExports(): Observable<Array<Record<string, unknown>>> {
    return this.http.get<Array<Record<string, unknown>>>(`${this.base}/enterprise/audit-exports`);
  }

  // —— Cases + CSAT (minimal) ——
  listCases(status?: string): Observable<CrmCase[]> {
    let params = new HttpParams();
    if (status?.trim()) {
      params = params.set('status', status.trim());
    }
    return this.http.get<CrmCase[]>(`${this.base}/cases`, { params });
  }

  getCase(id: number): Observable<CrmCase> {
    return this.http.get<CrmCase>(`${this.base}/cases/${id}`);
  }

  createCase(body: Record<string, unknown>): Observable<CrmCase> {
    return this.http.post<CrmCase>(`${this.base}/cases`, body);
  }

  updateCaseStatus(id: number, body: Record<string, unknown>): Observable<CrmCase> {
    return this.http.put<CrmCase>(`${this.base}/cases/${id}/status`, body);
  }

  submitCaseCsat(id: number, body: { score: number; comment?: string }): Observable<CrmCase> {
    return this.http.post<CrmCase>(`${this.base}/cases/${id}/csat`, body);
  }

  getPublicCsatSurvey(token: string): Observable<Record<string, unknown>> {
    return this.http.get<Record<string, unknown>>(`${this.base}/public/cases/${token}`);
  }

  submitPublicCsat(token: string, body: { score: number; comment?: string }): Observable<Record<string, unknown>> {
    return this.http.post<Record<string, unknown>>(`${this.base}/public/cases/${token}/csat`, body);
  }

  consultancyDesk(): Observable<ConsultancyDesk> {
    return this.http.get<ConsultancyDesk>(`${this.base}/consultancy`);
  }

  saveConsultancyInstitution(body: { code: string; name: string }): Observable<unknown> {
    return this.http.post(`${this.base}/consultancy/institutions`, body);
  }

  saveConsultancyCourse(body: { code: string; name: string; category?: string }): Observable<unknown> {
    return this.http.post(`${this.base}/consultancy/courses`, body);
  }

  saveConsultancySession(body: { code: string; name: string }): Observable<unknown> {
    return this.http.post(`${this.base}/consultancy/sessions`, body);
  }

  saveConsultancyConsultant(body: { code: string; name: string; phone?: string; city?: string }): Observable<unknown> {
    return this.http.post(`${this.base}/consultancy/consultants`, body);
  }

  saveConsultancyOffer(body: {
    institutionId: number;
    courseId: number;
    sessionId: number;
    feeAmount: number | null;
  }): Observable<unknown> {
    return this.http.post(`${this.base}/consultancy/offers`, body);
  }

  openConsultancyPlacement(body: {
    leadId: number;
    institutionId: number;
    courseId: number;
    sessionId: number;
    consultantId?: number | null;
  }): Observable<unknown> {
    return this.http.post(`${this.base}/consultancy/placements`, body);
  }

  confirmConsultancyPlacement(id: number, enrolmentNo: string): Observable<unknown> {
    return this.http.post(`${this.base}/consultancy/placements/${id}/confirm`, { enrolmentNo });
  }

  cancelConsultancyPlacement(id: number, reason: string): Observable<unknown> {
    return this.http.post(`${this.base}/consultancy/placements/${id}/cancel`, { reason });
  }

  addConsultancyTxn(
    id: number,
    body: { ledger: string; txnKind: string; amount: number; referenceNo?: string; note?: string }
  ): Observable<ConsultancySummary> {
    return this.http.post<ConsultancySummary>(`${this.base}/consultancy/placements/${id}/transactions`, body);
  }

  saveConsultancyAgreement(body: {
    party: string;
    method: string;
    rate: number;
    baseKind: string;
    triggerCode: string;
    effectiveFrom: string;
  }): Observable<unknown> {
    return this.http.post(`${this.base}/consultancy/agreements`, body);
  }

  saveConsultancyRule(body: {
    sourceCode?: string;
    courseCode?: string;
    city?: string;
    ownerUserId: string;
  }): Observable<unknown> {
    return this.http.post(`${this.base}/consultancy/assignment-rules`, body);
  }

  clickToDial(body: {
    phone: string;
    leadId?: number | null;
    opportunityId?: number | null;
    caseId?: number | null;
  }): Observable<Record<string, unknown>> {
    return this.http.post<Record<string, unknown>>(`${this.base}/cti/click-to-dial`, body);
  }

  // —— Insurance (FEATURE_CRM_INSURANCE) ——
  listPolicies(opts?: {
    status?: string;
    accountId?: number;
    renewalWindow?: string;
    q?: string;
  }): Observable<CrmPolicy[]> {
    let params = new HttpParams();
    if (opts?.status?.trim()) {
      params = params.set('status', opts.status.trim());
    }
    if (opts?.accountId != null) {
      params = params.set('accountId', opts.accountId);
    }
    if (opts?.renewalWindow?.trim()) {
      params = params.set('renewalWindow', opts.renewalWindow.trim());
    }
    if (opts?.q?.trim()) {
      params = params.set('q', opts.q.trim());
    }
    return this.http.get<CrmPolicy[]>(`${this.base}/policies`, { params });
  }

  getPolicy(id: number): Observable<CrmPolicy> {
    return this.http.get<CrmPolicy>(`${this.base}/policies/${id}`);
  }

  createPolicy(body: Record<string, unknown>): Observable<CrmPolicy> {
    return this.http.post<CrmPolicy>(`${this.base}/policies`, body);
  }

  updatePolicy(id: number, body: Record<string, unknown>): Observable<CrmPolicy> {
    return this.http.patch<CrmPolicy>(`${this.base}/policies/${id}`, body);
  }

  activatePolicy(id: number): Observable<CrmPolicy> {
    return this.http.post<CrmPolicy>(`${this.base}/policies/${id}/activate`, {});
  }

  deletePolicy(id: number): Observable<Record<string, unknown>> {
    return this.http.delete<Record<string, unknown>>(`${this.base}/policies/${id}`);
  }

  ensurePolicyRenewal(policyId: number): Observable<CrmPolicyRenewal> {
    return this.http.post<CrmPolicyRenewal>(`${this.base}/policies/${policyId}/ensure-renewal`, {});
  }

  listPolicyRenewals(opts?: {
    status?: string;
    policyId?: number;
    openOnly?: boolean;
  }): Observable<CrmPolicyRenewal[]> {
    let params = new HttpParams();
    if (opts?.status?.trim()) {
      params = params.set('status', opts.status.trim());
    }
    if (opts?.policyId != null) {
      params = params.set('policyId', opts.policyId);
    }
    if (opts?.openOnly != null) {
      params = params.set('openOnly', String(opts.openOnly));
    }
    return this.http.get<CrmPolicyRenewal[]>(`${this.base}/policy-renewals`, { params });
  }

  renewalBoard(): Observable<CrmRenewalBoard> {
    return this.http.get<CrmRenewalBoard>(`${this.base}/policy-renewals/board`);
  }

  createPolicyRenewal(body: Record<string, unknown>): Observable<CrmPolicyRenewal> {
    return this.http.post<CrmPolicyRenewal>(`${this.base}/policy-renewals`, body);
  }

  completePolicyRenewal(
    id: number,
    body: { outcome: 'RENEWED' | 'LAPSED' | string; renewedPolicyId?: number | null }
  ): Observable<CrmPolicyRenewal> {
    return this.http.post<CrmPolicyRenewal>(`${this.base}/policy-renewals/${id}/complete`, body);
  }

  listCommissionRules(): Observable<CrmCommissionRule[]> {
    return this.http.get<CrmCommissionRule[]>(`${this.base}/commission-rules`);
  }

  createCommissionRule(body: Record<string, unknown>): Observable<CrmCommissionRule> {
    return this.http.post<CrmCommissionRule>(`${this.base}/commission-rules`, body);
  }

  updateCommissionRule(id: number, body: Record<string, unknown>): Observable<CrmCommissionRule> {
    return this.http.patch<CrmCommissionRule>(`${this.base}/commission-rules/${id}`, body);
  }

  deleteCommissionRule(id: number): Observable<Record<string, unknown>> {
    return this.http.delete<Record<string, unknown>>(`${this.base}/commission-rules/${id}`);
  }

  listCommissionEntries(opts?: {
    status?: string;
    agentUserId?: string;
    policyId?: number;
  }): Observable<CrmCommissionEntry[]> {
    let params = new HttpParams();
    if (opts?.status?.trim()) {
      params = params.set('status', opts.status.trim());
    }
    if (opts?.agentUserId?.trim()) {
      params = params.set('agentUserId', opts.agentUserId.trim());
    }
    if (opts?.policyId != null) {
      params = params.set('policyId', opts.policyId);
    }
    return this.http.get<CrmCommissionEntry[]>(`${this.base}/commission-entries`, { params });
  }

  markCommissionPaid(id: number, body: Record<string, unknown> = {}): Observable<CrmCommissionEntry> {
    return this.http.post<CrmCommissionEntry>(`${this.base}/commission-entries/${id}/mark-paid`, body);
  }

  insuranceSummary(): Observable<InsuranceSummary> {
    return this.http.get<InsuranceSummary>(`${this.base}/analytics/insurance-summary`);
  }

  // —— Motor Insurance Phase 1 (FEATURE_CRM_INSURANCE) ——
  listVehicles(opts?: { accountId?: number; q?: string }): Observable<CrmVehicle[]> {
    let params = new HttpParams();
    if (opts?.accountId != null) {
      params = params.set('accountId', opts.accountId);
    }
    if (opts?.q?.trim()) {
      params = params.set('q', opts.q.trim());
    }
    return this.http.get<CrmVehicle[]>(`${this.base}/vehicles`, { params });
  }

  getVehicle(id: number): Observable<CrmVehicle> {
    return this.http.get<CrmVehicle>(`${this.base}/vehicles/${id}`);
  }

  checkVehicleRegistration(registration: string, excludeId?: number): Observable<RegistrationCheck> {
    let params = new HttpParams().set('registration', registration);
    if (excludeId != null) {
      params = params.set('excludeId', excludeId);
    }
    return this.http.get<RegistrationCheck>(`${this.base}/vehicles/check-registration`, { params });
  }

  createVehicle(body: Record<string, unknown>): Observable<CrmVehicle> {
    return this.http.post<CrmVehicle>(`${this.base}/vehicles`, body);
  }

  updateVehicle(id: number, body: Record<string, unknown>): Observable<CrmVehicle> {
    return this.http.patch<CrmVehicle>(`${this.base}/vehicles/${id}`, body);
  }

  deleteVehicle(id: number): Observable<Record<string, unknown>> {
    return this.http.delete<Record<string, unknown>>(`${this.base}/vehicles/${id}`);
  }

  listVehicleOwners(vehicleId: number): Observable<CrmVehicleOwner[]> {
    return this.http.get<CrmVehicleOwner[]>(`${this.base}/vehicles/${vehicleId}/owners`);
  }

  addVehicleOwner(vehicleId: number, body: Record<string, unknown>): Observable<CrmVehicleOwner> {
    return this.http.post<CrmVehicleOwner>(`${this.base}/vehicles/${vehicleId}/owners`, body);
  }

  endVehicleOwner(
    vehicleId: number,
    ownershipId: number,
    body: Record<string, unknown> = {}
  ): Observable<CrmVehicleOwner> {
    return this.http.post<CrmVehicleOwner>(
      `${this.base}/vehicles/${vehicleId}/owners/${ownershipId}/end`,
      body
    );
  }

  listPolicyVehicles(policyId: number): Observable<CrmPolicyVehicle[]> {
    return this.http.get<CrmPolicyVehicle[]>(`${this.base}/policies/${policyId}/vehicles`);
  }

  attachPolicyVehicle(policyId: number, body: Record<string, unknown>): Observable<CrmPolicyVehicle> {
    return this.http.post<CrmPolicyVehicle>(`${this.base}/policies/${policyId}/vehicles`, body);
  }

  updatePolicyVehicle(
    policyId: number,
    linkId: number,
    body: Record<string, unknown>
  ): Observable<CrmPolicyVehicle> {
    return this.http.patch<CrmPolicyVehicle>(
      `${this.base}/policies/${policyId}/vehicles/${linkId}`,
      body
    );
  }

  detachPolicyVehicle(policyId: number, linkId: number): Observable<Record<string, unknown>> {
    return this.http.delete<Record<string, unknown>>(
      `${this.base}/policies/${policyId}/vehicles/${linkId}`
    );
  }

  copyPolicyVehicles(toPolicyId: number, fromPolicyId: number): Observable<CrmPolicyVehicle[]> {
    return this.http.post<CrmPolicyVehicle[]>(
      `${this.base}/policies/${toPolicyId}/vehicles/copy-from/${fromPolicyId}`,
      {}
    );
  }
}
