import { Component, OnDestroy, OnInit, ViewEncapsulation } from '@angular/core';
import { CrmUiChangeService } from './core/crm-ui-change.service';
import { CRM_UI } from './core/crm-ui.token';
import { Router } from '@angular/router';
import { Observable, Subscription } from 'rxjs';
import { NavigationEnd } from '@angular/router';
import { filter } from 'rxjs/operators';
import { CrmApiService } from './core/crm-api.service';
import {
  emptyLeadProfile,
  isFollowUpOverdue,
  LeadProfileFields,
  mergeLeadProfile,
  readLeadProfile,
} from './core/lead-profile';
import { TenantService } from './core/tenant.service';
import { AuthSessionService } from './core/auth-session.service';
import { CrmModuleId, CrmNavService } from './core/crm-nav.service';
import {
  Campaign,
  CloseReason,
  CrmAccount,
  CrmAttachment,
  CrmCase,
  CrmCommissionEntry,
  CrmCommissionRule,
  ConsultancyDesk,
  CrmContact,
  CrmPolicy,
  CrmPolicyRenewal,
  CrmPolicyVehicle,
  CrmRenewalBoard,
  CrmTag,
  CrmVehicle,
  EntitlementsSnapshot,
  FieldForceEmbedConfig,
  ImportPreview,
  ImportResult,
  InsuranceSummary,
  IntegrationCard,
  Lead,
  MetaDesk,
  MetaField,
  WebForm,
  Opportunity,
  Pipeline,
  PracticeDashboard,
  Quotation,
  Sequence,
  SequenceStep,
  Stage,
  TeamMember,
  TimelineItem,
  Workspace,
} from './models/crm.models';

export interface LeadKanbanColumn {
  stage: Stage;
  leads: Lead[];
}

export interface DealKanbanColumn {
  stage: Stage;
  opps: Opportunity[];
}

type BootLoader = 'leads' | 'opps' | 'accounts' | 'campaigns';

const BOOT_DEDUPE_MS = 5000;

@Component({
  selector: 'app-root',
  templateUrl: './app.component.html',
  styleUrls: ['./app.component.scss'],
  // Desk/shell templates were split out of this component; keep the shared SCSS
  // global so chrome/nav/desk class selectors still apply (Emulated would scope
  // them only to app.component.html and leave https://crm.sugamflow.com unstyled).
  encapsulation: ViewEncapsulation.None,
  providers: [CrmUiChangeService, { provide: CRM_UI, useExisting: AppComponent }],
})
export class AppComponent implements OnInit, OnDestroy {
  title = 'SugamFlow CRM';
  module: CrmModuleId = 'home';
  private bootLoads: { at: number; covered: Set<BootLoader> } | null = null;
  private navSub: Subscription | null = null;
  private routeSub: Subscription | null = null;
  /** Hide CRM chrome on token CSAT survey route. */
  surveyActive = false;
  view: 'list' | 'kanban' = 'kanban';
  /** Cached for template — getters that allocate each CD cycle freeze Chrome ("Page Unresponsive"). */
  kanbanColumns: LeadKanbanColumn[] = [];
  dealKanbanColumns: DealKanbanColumn[] = [];
  hasAuthToken = false;

  tenantDraft = '';
  shopDraft = '';
  workspaceName = 'Demo Workspace';
  convertEnabled = false;
  ctiEnabled = false;
  inboundSigningEnabled = false;
  lastConvert: Record<string, unknown> | null = null;
  templateCode = 'RETAIL';
  templates: string[] = ['GENERIC', 'EDUCATION', 'ADMISSION_CONSULTANCY', 'RETAIL', 'MEDICAL_DISTRIBUTOR'];
  searchQ = '';
  leadPage = 0;
  leadPageSize = 50;
  leadTotalPages = 1;
  authTokenDraft = '';
  authUserDraft = '';
  loginShopId = 'PRACTICE-DEMO-01';
  loginUsername = 'demo';
  loginPassword = '';
  showLogin = false;
  /** Admin/developer chrome (tenant/shop/bootstrap/bearer). Off by default for normal users. */
  showDeveloperTools = false;
  /** Premium shell: collapsed desktop sidebar. */
  sidebarCollapsed = false;
  /** Premium shell: mobile drawer open. */
  sidebarMobileOpen = false;
  /** Last Ping / status diagnostic — only shown in Developer panel, never as customer flash. */
  developerStatusLine = '';
  firmProfileForm: {
    name: string;
    legalName: string;
    firmGstin: string;
    firmPan: string;
    firmStateCode: string;
    firmAddress: string;
    addressLine1: string;
    city: string;
    pincode: string;
    firmPhone: string;
    firmEmail: string;
    logoUrl: string;
    bankName: string;
    bankAccountName: string;
    bankAccountNumber: string;
    bankIfsc: string;
    bankUpi: string;
    invoiceFooter: string;
    signatureLabel: string;
  } = {
    name: '',
    legalName: '',
    firmGstin: '',
    firmPan: '',
    firmStateCode: '',
    firmAddress: '',
    addressLine1: '',
    city: '',
    pincode: '',
    firmPhone: '',
    firmEmail: '',
    logoUrl: '',
    bankName: '',
    bankAccountName: '',
    bankAccountNumber: '',
    bankIfsc: '',
    bankUpi: '',
    invoiceFooter: '',
    signatureLabel: '',
  };
  firmProfile: Record<string, unknown> | null = null;

  workspace: Workspace | null = null;
  consultancy: ConsultancyDesk | null = null;
  consultancyForms = {
    institution: { code: '', name: '' },
    course: { code: '', name: '', category: '' },
    session: { code: '', name: '' },
    consultant: { code: '', name: '', phone: '', city: '' },
    offer: { institutionId: null as number | null, courseId: null as number | null, sessionId: null as number | null, feeAmount: null as number | null },
    placement: {
      leadId: null as number | null,
      institutionId: null as number | null,
      courseId: null as number | null,
      sessionId: null as number | null,
      consultantId: null as number | null,
    },
    txn: { placementId: null as number | null, ledger: 'STUDENT_FEE', txnKind: 'RECEIPT', amount: null as number | null, referenceNo: '', note: '' },
    agreement: { party: 'INSTITUTION', method: 'PERCENT', rate: null as number | null, baseKind: 'FEE', triggerCode: 'ADMISSION', effectiveFrom: '' },
    rule: { sourceCode: '', courseCode: '', city: '', ownerUserId: '' },
    enrolmentNo: '',
    cancelReason: '',
  };
  pipelines: Pipeline[] = [];
  stages: Stage[] = [];
  dealStages: Stage[] = [];
  leads: Lead[] = [];
  opportunities: Opportunity[] = [];
  quotations: Quotation[] = [];
  campaigns: Campaign[] = [];
  accounts: CrmAccount[] = [];
  contacts: CrmContact[] = [];
  leadContacts: CrmContact[] = [];
  selectedAccount: CrmAccount | null = null;
  totalLeads = 0;
  totalOpps = 0;
  leadsHasMore = false;
  leadsLoading = false;
  members: TeamMember[] = [];

  selectedLead: Lead | null = null;
  selectedOpp: Opportunity | null = null;
  selectedQuote: Quotation | null = null;
  timeline: TimelineItem[] = [];
  oppTimeline: TimelineItem[] = [];
  oppNoteDraft = '';
  noteDraft = '';
  messageForm = {
    channel: 'WHATSAPP' as 'WHATSAPP' | 'SMS' | 'EMAIL',
    recipient: '',
    subject: '',
    body: '',
  };
  assignMode: 'ROUND_ROBIN' | 'MANUAL' = 'ROUND_ROBIN';
  manualOwner = '';

  /** Prompt when moving a deal into a won/lost stage. */
  closePrompt: {
    opp: Opportunity;
    stageId: number;
    outcome: 'WON' | 'LOST';
  } | null = null;
  closeReasons: CloseReason[] = [];
  closeReasonCode = '';
  closeReasonNote = '';

  memberForm = { userId: '', displayName: '' };

  leadForm = {
    title: '',
    displayName: '',
    companyName: '',
    email: '',
    phone: '',
    sourceCode: 'CALL',
    course: '',
    campaignId: null as number | null,
    accountId: null as number | null,
    contactId: null as number | null,
    utmSource: '',
    utmMedium: '',
    utmCampaign: '',
    priority: 'MEDIUM',
    amount: null as number | null,
    currency: 'INR',
    ownerUserId: '',
    profile: emptyLeadProfile(),
  };

  /** Edit form bound in lead drawer (PUT /leads/{id}). */
  editLeadForm = {
    title: '',
    displayName: '',
    companyName: '',
    email: '',
    phone: '',
    sourceCode: '',
    priority: 'MEDIUM',
    status: 'OPEN',
    profile: emptyLeadProfile(),
  };
  editingLead = false;

  accountForm = {
    id: null as number | null,
    name: '',
    entityType: 'OTHER',
    clientStatus: 'PROSPECT',
    pan: '',
    tan: '',
    cin: '',
    llpin: '',
    tradeName: '',
    gstin: '',
    phone: '',
    email: '',
    stateCode: '',
    pincode: '',
    partnerOwnerUserId: '',
    branchId: null as number | null,
  };

  /** Directory status chip: '' = working set (hides archived), ALL, or a clientStatus value. */
  accountStatusFilter = '';
  /** Soft-archive confirmation target on Client 360 / directory. */
  archiveConfirmAccount: CrmAccount | null = null;
  /** Dedicated Client 360 / form routes — suppress accounts side drawer. */
  useClient360Page = true;
  contactEditingId: number | null = null;
  showContactEditor = false;

  readonly practiceEntityTypes = [
    'INDIVIDUAL',
    'PROPRIETORSHIP',
    'PARTNERSHIP',
    'LLP',
    'PVT_LTD',
    'PUBLIC_LTD',
    'TRUST',
    'SOCIETY',
    'SECTION_8',
    'OTHER',
  ];
  readonly practiceClientStatuses = ['PROSPECT', 'ACTIVE', 'ON_HOLD', 'INACTIVE', 'CLOSED'];
  practiceDashboard: PracticeDashboard | null = null;
  practiceCategories: Record<string, unknown>[] = [];
  practiceServices: Record<string, unknown>[] = [];
  practiceSubscriptions: Record<string, unknown>[] = [];
  practiceProposals: Record<string, unknown>[] = [];
  proposalFilterStatus = '';
  /** Catalogue directory chips: '' = working (hides archived), ACTIVE, ARCHIVED, ALL. */
  catalogueStatusFilter = '';
  catalogueListQuery = '';
  catalogueCategoryFilterId: number | null = null;
  selectedPracticeService: Record<string, unknown> | null = null;
  archiveConfirmService: Record<string, unknown> | null = null;
  practiceServiceForm = {
    id: null as number | null,
    categoryId: null as number | null,
    code: '',
    name: '',
    description: '',
    defaultFee: null as number | null,
    feeFrequency: 'YEARLY',
    sacCode: '',
    active: true,
  };
  subscriptionForm = {
    accountId: null as number | null,
    serviceItemId: null as number | null,
    serviceName: '',
    feeAmount: null as number | null,
    feeFrequency: 'YEARLY',
    retainership: true,
    billingDay: 1 as number | null,
    notes: '',
  };
  proposalForm = {
    title: '',
    accountId: null as number | null,
    leadId: null as number | null,
    validUntil: '',
    engagementLetter: '',
    terms: '',
    lineServiceItemId: null as number | null,
    lineServiceName: '',
    lineFeeAmount: null as number | null,
    lineFeeFrequency: 'YEARLY',
    lineRetainership: true,
  };
  readonly practiceAssignmentStatuses = [
    'OPEN',
    'IN_PROGRESS',
    'PENDING_REVIEW',
    'COMPLETED',
    'ON_HOLD',
    'CANCELLED',
  ];
  readonly practiceTaskStatuses = [
    'NEW',
    'IN_PROGRESS',
    'PENDING_REVIEW',
    'COMPLETED',
    'ON_HOLD',
    'REWORK',
    'CANCELLED',
  ];
  practiceAssignments: Record<string, unknown>[] = [];
  practiceTasks: Record<string, unknown>[] = [];
  practiceComplianceItems: Record<string, unknown>[] = [];
  practiceComplianceCalendar: Record<string, unknown> | null = null;
  practiceComplianceEvents: Record<string, unknown>[] = [];
  practiceReminders: Record<string, unknown>[] = [];
  practiceDocumentCategories: Record<string, unknown>[] = [];
  practiceDocumentFolders: Record<string, unknown>[] = [];
  practiceDocuments: Record<string, unknown>[] = [];
  practiceDocumentRequests: Record<string, unknown>[] = [];
  practiceCommunications: Record<string, unknown>[] = [];
  practiceNotifications: Record<string, unknown>[] = [];
  practiceNotificationSummary: Record<string, unknown> | null = null;
  practiceDocumentVersions: Record<string, unknown>[] = [];
  practiceInvoices: Record<string, unknown>[] = [];
  practiceExpenses: Record<string, unknown>[] = [];
  practiceExpenseCategories: Record<string, unknown>[] = [];
  practiceTaxRates: Record<string, unknown>[] = [];
  practiceReceivablesSummary: Record<string, unknown> | null = null;
  practiceReceivablesAgeing: Record<string, unknown> | null = null;
  practiceEmployees: Record<string, unknown>[] = [];
  practiceWorkload: Record<string, unknown>[] = [];
  practiceTimesheets: Record<string, unknown>[] = [];
  practiceProfitability: Record<string, unknown> | null = null;
  practiceExceptions: Record<string, unknown> | null = null;
  practicePartnerBriefing: Record<string, unknown> | null = null;
  practiceAssigneeSuggestion: Record<string, unknown> | null = null;
  misFrom = '';
  misTo = '';
  // Phase 7 advanced
  practiceBranches: Record<string, unknown>[] = [];
  practicePortalUsers: Record<string, unknown>[] = [];
  practiceAiProposals: Record<string, unknown>[] = [];
  practiceIntegrations: Record<string, unknown> | null = null;
  practiceAuditEvents: Record<string, unknown>[] = [];
  portalMe: Record<string, unknown> | null = null;
  portalInvoices: Record<string, unknown>[] = [];
  portalPayments: Record<string, unknown>[] = [];
  portalAssignments: Record<string, unknown>[] = [];
  portalDocuments: Record<string, unknown>[] = [];
  portalDocumentRequests: Record<string, unknown>[] = [];
  /** Portal request chips: '' = working (hides VERIFIED/REJECTED), status, or ALL. */
  portalRequestListQuery = '';
  portalRequestStatusFilter = '';
  clientBranchFilterId: number | null = null;
  partnerMineOnly = false;
  /** Clients desk search (name / PAN / GSTIN / phone / trade name). */
  accountListQuery = '';
  aiSearchQ = '';
  aiSearchResult: Record<string, unknown> | null = null;
  aiSummarizeAccountId: number | null = null;
  aiSummarizeResult: Record<string, unknown> | null = null;
  readonly practiceAiProposalTypes = [
    'SEARCH_HITS',
    'CLIENT_SUMMARY',
    'DRAFT_NOTE',
    'DRAFT_TASK',
    'DRAFT_EMAIL',
    'FILING_SUGGESTION',
    'PAYMENT_SUGGESTION',
    'OTHER',
  ];
  branchForm = { code: '', name: '', city: '', stateCode: '' };
  portalLinkForm = {
    accountId: null as number | null,
    userId: '',
    displayName: '',
  };
  portalUploadForm = { title: '', fileName: 'upload.txt', textContent: '' };
  aiProposeForm = {
    proposalType: 'DRAFT_NOTE',
    accountId: null as number | null,
    title: '',
    summary: '',
  };
  readonly practiceEmployeeRoles = [
    'PARTNER',
    'MANAGER',
    'EXECUTIVE',
    'ARTICLE',
    'INTERN',
    'ACCOUNTANT',
    'OTHER',
  ];
  /** MIS employee directory chips: '' = working (hides archived), ACTIVE, ARCHIVED, ALL. */
  misEmployeeListQuery = '';
  misEmployeeStatusFilter = '';
  selectedPracticeEmployee: Record<string, unknown> | null = null;
  archiveConfirmEmployee: Record<string, unknown> | null = null;
  employeeForm = {
    id: null as number | null,
    displayName: '',
    userId: '',
    email: '',
    roleCode: 'EXECUTIVE',
    skills: '',
    costRatePerHour: 500 as number | null,
    capacityHoursWeek: 40 as number | null,
  };
  timesheetForm = {
    employeeId: null as number | null,
    accountId: null as number | null,
    assignmentId: null as number | null,
    workDate: '',
    hours: null as number | null,
    billable: true,
    description: '',
  };
  /** @deprecated Prefer financeStatusFilter + client-side chips. */
  invoiceFilterStatus = '';
  /** Finance invoice directory chips: '' = working (hides CANCELLED), DRAFT, ISSUED, PAID, CANCELLED, ALL. */
  financeListQuery = '';
  financeStatusFilter = '';
  selectedPracticeInvoice: Record<string, unknown> | null = null;
  archiveConfirmInvoice: Record<string, unknown> | null = null;
  invoiceForm = {
    id: null as number | null,
    accountId: null as number | null,
    invoiceDate: '',
    dueDate: '',
    notes: '',
    lineType: 'RETAINERSHIP',
    description: '',
    sacCode: '998221',
    quantity: 1 as number | null,
    unitRate: null as number | null,
  };
  expenseForm = {
    categoryId: null as number | null,
    expenseDate: '',
    amount: null as number | null,
    description: '',
    vendorName: '',
  };
  readonly practiceDocumentRequestStatuses = [
    'REQUESTED',
    'PARTIALLY_RECEIVED',
    'RECEIVED',
    'VERIFIED',
    'REJECTED',
  ];
  readonly practiceCommChannels = ['CALL', 'MEETING', 'NOTE', 'FOLLOW_UP', 'EMAIL_STUB', 'WHATSAPP_STUB'];
  documentRequestFilterStatus = '';
  /** Docs directory chips: '' = working (hides REJECTED), ALL, or a status value. */
  docsStatusFilter = '';
  docsListQuery = '';
  selectedPracticeDocumentRequest: Record<string, unknown> | null = null;
  archiveConfirmDocumentRequest: Record<string, unknown> | null = null;
  documentRequestForm = {
    id: null as number | null,
    title: '',
    accountId: null as number | null,
    fiscalYear: '',
    dueDate: '',
    description: '',
  };
  documentUploadForm = {
    title: '',
    fileName: 'note.txt',
    textContent: '',
    folderId: null as number | null,
    documentRequestId: null as number | null,
    fiscalYear: '',
  };
  communicationForm = {
    channel: 'NOTE',
    direction: 'INTERNAL',
    subject: '',
    body: '',
    followUpAt: '',
  };
  assignmentFilterStatus = '';
  /** Work directory chips: '' = working (hides CANCELLED), ALL, or a status value. */
  workStatusFilter = '';
  workListQuery = '';
  selectedPracticeAssignment: Record<string, unknown> | null = null;
  archiveConfirmAssignment: Record<string, unknown> | null = null;
  taskFilterStatus = '';
  assignmentForm = {
    id: null as number | null,
    title: '',
    accountId: null as number | null,
    subscriptionId: null as number | null,
    complianceItemId: null as number | null,
    periodKey: '',
    dueDate: '',
    assigneeUserId: '',
    reviewerUserId: '',
    status: 'OPEN',
    createDefaultTask: true,
  };
  complianceCalendarFrom = '';
  complianceCalendarTo = '';
  complianceCalendarAccountId: number | null = null;
  complianceCalendarAssignee = '';
  /** Compliance master chips: '' = working (hides archived), ACTIVE, ARCHIVED, ALL. */
  complianceStatusFilter = '';
  complianceListQuery = '';
  selectedPracticeComplianceItem: Record<string, unknown> | null = null;
  archiveConfirmComplianceItem: Record<string, unknown> | null = null;
  complianceItemForm = {
    id: null as number | null,
    code: '',
    name: '',
    category: '',
    description: '',
    frequency: 'MONTHLY',
    dueDayOfMonth: null as number | null,
    dueMonthOfYear: null as number | null,
    leadDays: 7 as number | null,
    effectiveFrom: '',
    effectiveTo: '',
    sourceRef: '',
    active: true,
  };

  contactForm = {
    displayName: '',
    email: '',
    phone: '',
    title: '',
  };

  /** Sprint 2 / Practice — Client 360 drawer tabs */
  accountTab:
    | 'overview'
    | 'contacts'
    | 'services'
    | 'work'
    | 'compliance'
    | 'finance'
    | 'documents'
    | 'communications'
    | 'timeline'
    | 'erp' = 'overview';
  accountSummary: Record<string, unknown> | null = null;
  accountTimeline: TimelineItem[] = [];
  accountNoteDraft = '';
  orderEnabled = false;
  orderProductMapped = false;

  /** Sprint 2 — lead → CRM party convert wizard */
  partyConvertForm = {
    accountMode: 'CREATE' as 'CREATE' | 'EXISTING',
    accountId: null as number | null,
    accountName: '',
    accountGstin: '',
    accountPhone: '',
    accountEmail: '',
    accountEntityType: 'OTHER',
    accountClientStatus: 'ACTIVE',
    accountPan: '',
    contactMode: 'CREATE' as 'CREATE' | 'EXISTING' | 'NONE',
    contactId: null as number | null,
    contactName: '',
    contactEmail: '',
    contactPhone: '',
    contactTitle: '',
    createOpportunity: true,
    oppName: '',
    oppAmount: null as number | null,
    markLeadConverted: true,
  };
  lastPartyConvert: Record<string, unknown> | null = null;
  /** Known lead sources. Free-text names stay text fields; these are controlled codes. */
  readonly leadSourceOptions: Array<{ code: string; label: string }> = [
    { code: 'CALL', label: 'Phone call' },
    { code: 'VISIT', label: 'Market visit' },
    { code: 'WALKIN', label: 'Walk-in' },
    { code: 'WEBSITE', label: 'Website' },
    { code: 'REFERRAL', label: 'Referral' },
    { code: 'WHATSAPP', label: 'WhatsApp' },
    { code: 'CAMPAIGN', label: 'Campaign' },
    { code: 'AD', label: 'Advertisement' },
    { code: 'MARKETPLACE', label: 'Marketplace' },
    { code: 'MANUAL', label: 'Manual entry' },
  ];
  showCreateLead = false;
  showCreateMore = false;
  showLeadTools = false;
  showLeadFilters = false;
  leadFilterStatus = '';
  leadFilterSource = '';
  leadFilterOwner = '';
  leadFilterFollowUp = '';
  leadFilterUnassigned = false;
  leadFilterCourse = '';
  selectedLeadIds: number[] = [];
  bulkOwner = '';
  showOutcome = false;
  outcomeForm = {
    outcome: 'NO_ANSWER',
    note: '',
    nextFollowUpDate: '',
    stageId: null as number | null,
  };
  leadFilterStageId: number | null = null;
  leadDrawerTab: 'overview' | 'convert' | 'activity' | 'shop' | 'policy' | 'more' = 'overview';
  convertStep = 1;
  showMoreLeadActions = false;
  duplicateHits: Array<Record<string, unknown>> = [];
  duplicateRules: Array<Record<string, unknown>> = [];

  campaignForm = {
    code: '',
    name: '',
    channel: 'PAID_SEARCH',
    utmSource: 'google',
    utmMedium: 'cpc',
    utmCampaign: '',
    landingUrl: '',
  };

  captureDemo = {
    publicKey: '',
    title: 'Landing page lead',
    phone: '',
    email: '',
  };

  oppForm = {
    name: '',
    amount: null as number | null,
    currency: 'INR',
    leadId: null as number | null,
    accountId: null as number | null,
    nextFollowUpDate: '',
  };
  oppFollowUpDate = '';

  quoteForm = {
    opportunityId: null as number | null,
    customerName: '',
    customerGstin: '',
    placeOfSupply: 'KA',
    sellerStateCode: '29',
    buyerStateCode: '29',
    discountAmount: 0,
    terms: 'Payment due within 15 days.',
    lineDescription: 'Professional services',
    hsn: '9983',
    qty: 1,
    unitPrice: 10000,
    gstRate: 18,
    productId: null as number | null,
  };

  sendForm = {
    channel: 'WHATSAPP' as 'WHATSAPP' | 'EMAIL' | 'SMS' | '',
    recipient: '',
  };

  sequenceId: number | null = null;
  sequences: Sequence[] = [];
  sequenceDraft: {
    code: string;
    name: string;
    channelDefault: string;
    steps: Array<{
      delayHours: number;
      channel: string;
      subjectTemplate: string;
      bodyTemplate: string;
    }>;
  } = {
    code: 'WELCOME_FOLLOWUP',
    name: 'Welcome follow-up',
    channelDefault: 'WHATSAPP',
    steps: [],
  };
  enrollRecipient = '';
  enrollChannel = 'WHATSAPP';
  convertTarget: 'SHOP_CUSTOMER' | 'SCHOOL_INQUIRY' | 'FIELD_FORCE' = 'SHOP_CUSTOMER';

  ffEmbed: FieldForceEmbedConfig | null = null;
  ffVisitUrl = '';
  showFfEmbed = false;

  catalogTags: CrmTag[] = [];
  leadTags: CrmTag[] = [];
  tagToAssign: number | null = null;
  tagCreateForm = { code: '', name: '', color: '#2980b9' };
  leadCalls: Array<Record<string, unknown>> = [];
  opsCalendarEvents: Array<Record<string, unknown>> = [];
  opsCalendarFrom = '';
  leadAttachments: CrmAttachment[] = [];
  attachmentDraft = { fileName: '', storageUrl: '', note: '' };

  offlineNote = '';
  offlineReady = typeof navigator !== 'undefined' ? navigator.onLine : true;
  installPromptEvent: any = null;
  analytics: Record<string, unknown> | null = null;
  dashboardScope = '';
  dashboardRolePack: string[] = [];
  dashboardKpis = {
    openDeals: 0,
    wonDeals: 0,
    lostDeals: 0,
    overdueTasks: 0,
    pipelineAmount: 0,
    openLeads: 0,
    hotLeads: 0,
  };
  reportSchedules: Array<Record<string, unknown>> = [];
  lastReportResult: Record<string, unknown> | null = null;
  leadFunnel: Array<Record<string, unknown>> = [];
  leadSources: Array<Record<string, unknown>> = [];
  campaignStats: Array<Record<string, unknown>> = [];
  utmSources: Array<Record<string, unknown>> = [];
  dealFunnel: Array<Record<string, unknown>> = [];
  openTasks: Array<Record<string, unknown>> = [];
  myDay: Record<string, unknown> | null = null;
  myDayActivities: Array<Record<string, unknown>> = [];
  forecast: Record<string, unknown> | null = null;
  forecastCommitForm = { periodYm: '', amount: 0, note: '' };

  get forecastCommits(): Array<Record<string, unknown>> {
    const rows = this.forecast?.['commits'];
    return Array.isArray(rows) ? (rows as Array<Record<string, unknown>>) : [];
  }
  approvals: Array<Record<string, unknown>> = [];
  fieldAcl: Array<Record<string, unknown>> = [];
  adapterEvents: Array<Record<string, unknown>> = [];
  scoreRules: Array<Record<string, unknown>> = [];
  scoreBands: Record<string, unknown> | null = null;
  scoreBandForm = { hotMin: 70, warmMin: 40 };
  scoreRuleDraft = { code: '', name: '', eventType: '', points: 5 };
  qualificationSchemas: Array<Record<string, unknown>> = [];
  qualificationAnswers: Record<string, string> = {};
  qualificationSchemaCode = 'BANT';
  stageAutomationRules: Array<Record<string, unknown>> = [];
  stageRuleForm = {
    objectType: 'OPPORTUNITY' as 'LEAD' | 'OPPORTUNITY',
    toStageCode: 'NEGOTIATION',
    actionType: 'CREATE_TASK' as 'CREATE_TASK' | 'TIMELINE_NOTE' | 'ENROLL_SEQUENCE',
    title: 'Follow up after stage move',
    sequenceId: null as number | null,
  };
  pipelineAnalytics: Record<string, unknown> | null = null;
  sequenceEnrollments: Array<Record<string, unknown>> = [];
  callForm = { phone: '', outcome: 'CONNECTED', durationSec: 60 };
  meetingTitle = 'Discovery call';
  meetingWhen = '';
  movingMeetingId: number | null = null;
  meetingMoveWhen = '';
  adapterProvider: 'META' | 'GOOGLE' | 'MISSED_CALL' | 'CHATBOT' = 'META';
  adapterPhone = '';
  adapterName = '';
  reportCode = 'DAILY_FUNNEL';

  enterpriseSettings: Record<string, unknown> | null = null;
  enterpriseForm = {
    dataResidency: 'IN',
    preferredLanguage: 'en',
    aiEnabled: true,
    auditExportEnabled: true,
    ssoEnabled: false,
    ssoProvider: '',
    ssoMetadataUrl: '',
  };
  ssoNote = '';
  ssoHandshake: Record<string, unknown> | null = null;
  ssoAuthorizeUrl = '';
  meters: Record<string, unknown> | null = null;
  seatsDraft = 0;
  aiStatusInfo: Record<string, unknown> | null = null;
  aiProviderLabel = '';
  territories: Array<Record<string, unknown>> = [];
  auditExports: Array<Record<string, unknown>> = [];
  aiInsights: Array<Record<string, unknown>> = [];
  lastInsight: Record<string, unknown> | null = null;
  copilotQuestion = '';
  aiLanguage = 'en';

  cases: CrmCase[] = [];
  caseFilterStatus = '';
  caseForm = {
    subject: '',
    priority: 'MEDIUM',
    assignedTo: '',
    relatedLeadId: null as number | null,
    relatedOpportunityId: null as number | null,
  };
  csatDraft: Record<number, { score: number; comment: string }> = {};

  /** Insurance desks (FEATURE_CRM_INSURANCE) — additive; retail convert unchanged. */
  policies: CrmPolicy[] = [];
  accountPolicies: CrmPolicy[] = [];
  policyFilterStatus = '';
  policyFilterRenewalWindow = '';
  policyFilterQ = '';
  policyForm = {
    accountId: null as number | null,
    policyNumber: '',
    productType: '',
    insurerCode: '',
    premiumAmount: null as number | null,
    premiumFrequency: 'YEARLY',
    startDate: '',
    endDate: '',
    ownerUserId: '',
  };
  renewalBoard: CrmRenewalBoard | null = null;
  renewalBuckets: Array<{ label: string; rows: CrmPolicyRenewal[] }> = [];
  renewalForm = {
    policyId: null as number | null,
    dueDate: '',
    assignedTo: '',
    createTask: true,
  };
  commissionRules: CrmCommissionRule[] = [];
  commissionEntries: CrmCommissionEntry[] = [];
  commissionEntryFilterStatus = '';
  commissionRuleForm = {
    productType: '',
    insurerCode: '',
    agentPct: 10 as number | null,
    adminPct: 0 as number | null,
    priority: 100,
  };
  insuranceSummary: InsuranceSummary | null = null;
  /** Lead drawer — Issue policy (FEATURE_CRM_INSURANCE); does not replace ERP convert. */
  issuePolicyForm = {
    accountId: null as number | null,
    contactId: null as number | null,
    policyNumber: '',
    productType: '',
    insurerCode: '',
    premiumAmount: null as number | null,
    premiumFrequency: 'YEARLY',
    startDate: '',
    endDate: '',
    activateAfterCreate: false,
  };
  lastIssuedPolicy: CrmPolicy | null = null;

  /** Motor Insurance Phase 1 — vehicle register + motor policy schedule. */
  vehicles: CrmVehicle[] = [];
  selectedVehicle: CrmVehicle | null = null;
  vehicleFilterAccountId: number | null = null;
  vehicleFilterQ = '';
  vehicleRegWarning = '';
  vehicleForm = {
    registrationNumber: '',
    accountId: null as number | null,
    make: '',
    model: '',
    variant: '',
    manufacturingYear: null as number | null,
    vehicleClass: 'PRIVATE_CAR',
    fuelType: '',
    chassisNumber: '',
    engineNumber: '',
    rtoCode: '',
  };
  vehicleOwnerForm = {
    accountId: null as number | null,
    ownershipRole: 'REGISTERED_OWNER',
  };
  motorPolicies: CrmPolicy[] = [];
  selectedMotorPolicy: CrmPolicy | null = null;
  policyVehicles: CrmPolicyVehicle[] = [];
  motorPolicyFilterStatus = '';
  motorPolicyFilterAccountId: number | null = null;
  motorPolicyFilterQ = '';
  motorPolicyForm = {
    accountId: null as number | null,
    policyNumber: '',
    productType: 'MOTOR',
    insurerCode: '',
    premiumAmount: null as number | null,
    premiumFrequency: 'YEARLY',
    startDate: '',
    endDate: '',
    vehicleId: null as number | null,
    coverType: 'COMPREHENSIVE',
    idvAmount: null as number | null,
  };
  policyVehicleForm = {
    vehicleId: null as number | null,
    coverType: 'COMPREHENSIVE',
    idvAmount: null as number | null,
  };

  importFile: File | null = null;
  importResult: ImportResult | null = null;
  assignRoundRobin = false;
  integrationCards: IntegrationCard[] = [];
  webForms: WebForm[] = [];
  selectedIntegration = 'WEBSITE';
  formDraft = {
    name: '',
    defaultCourse: '',
    campaignId: null as number | null,
    fields: [
      { externalKey: 'phone', target: 'CONTACT_PHONE' },
      { externalKey: 'email', target: 'CONTACT_EMAIL' },
      { externalKey: 'name', target: 'CONTACT_NAME' },
      { externalKey: 'course', target: 'COURSE' },
    ],
  };
  wizardFile: File | null = null;
  importPreview: ImportPreview | null = null;
  importColumnMap: Record<string, string> = {};
  wizardResult: ImportResult | null = null;
  metaDesk: MetaDesk | null = null;
  metaFields: MetaField[] = [
    { externalKey: 'phone_number', target: 'CONTACT_PHONE' },
    { externalKey: 'full_name', target: 'CONTACT_NAME' },
    { externalKey: 'email', target: 'CONTACT_EMAIL' },
  ];

  busy = false;
  message = '';
  error = '';

  /** When null, treat modules as allowed (fail-open until first fetch). */
  entitlements: EntitlementsSnapshot | null = null;

  constructor(
    private readonly api: CrmApiService,
    readonly tenant: TenantService,
    readonly auth: AuthSessionService,
    private readonly router: Router,
    private readonly nav: CrmNavService,
    private readonly uiChange: CrmUiChangeService
  ) {
    this.tenantDraft = tenant.tenantId;
    this.shopDraft = tenant.shopId;
    this.authTokenDraft = auth.getAccessToken() || '';
    this.authUserDraft = auth.getUsername() || '';
    this.hasAuthToken = !!this.authTokenDraft;
  }

  ngOnInit(): void {
    this.restoreDeveloperToolsPref();
    this.updateSurveyRoute(this.router.url);
    this.routeSub = this.router.events
      .pipe(filter((e): e is NavigationEnd => e instanceof NavigationEnd))
      .subscribe((e) => this.updateSurveyRoute(e.urlAfterRedirects));
    this.navSub = this.nav.module$.subscribe((m) => {
      if (this.module !== m) {
        this.applyModule(m, false);
      } else {
        this.module = m;
      }
    });
    this.nav.leadId$.subscribe((id) => {
      if (id == null) {
        return;
      }
      if (this.selectedLead?.id === id) {
        return;
      }
      this.api.getLead(id).subscribe({
        next: (lead) => this.openLead(lead, true),
        error: (err) => this.setError(err, 'Open lead failed'),
      });
    });
    this.loadTemplates();
    this.loadFfEmbedConfig();
    if (this.auth.getAccessToken()) {
      this.refreshStatus();
      this.bootstrapSession();
    } else {
      this.showLogin = true;
      this.message = 'Sign in to open your practice dashboard';
    }
    window.addEventListener('online', () => (this.offlineReady = true));
    window.addEventListener('offline', () => (this.offlineReady = false));
    window.addEventListener('beforeinstallprompt', (e) => {
      e.preventDefault();
      this.installPromptEvent = e;
    });
  }

  ngOnDestroy(): void {
    this.navSub?.unsubscribe();
    this.routeSub?.unsubscribe();
  }

  private updateSurveyRoute(url: string): void {
    this.surveyActive = url.startsWith('/survey/');
  }

  promptInstall(): void {
    const ev = this.installPromptEvent;
    if (!ev?.prompt) {
      this.message = 'Install not available in this browser yet — use Add to Home Screen';
      return;
    }
    ev.prompt();
  }

  /** Module gate — true when checks are off or the flag is enabled. */
  private moduleGateKey(m: CrmModuleId): keyof NonNullable<EntitlementsSnapshot['modules']> | null {
    if (m === 'quotes') {
      return 'quotes';
    }
    if (m === 'campaigns') {
      return 'campaigns';
    }
    if (m === 'enterprise') {
      return 'ai';
    }
    if (m === 'ops') {
      return 'ops';
    }
    if (m === 'insights') {
      return 'insights';
    }
    if (m === 'cases') {
      return 'cases';
    }
    if (m === 'policies') {
      return 'policies';
    }
    if (m === 'renewals') {
      return 'renewals';
    }
    if (m === 'commission') {
      return 'commission';
    }
    if (m === 'motorDashboard') {
      return 'motorDashboard';
    }
    if (m === 'vehicles') {
      return 'vehicles';
    }
    if (m === 'motorPolicies' || m === 'motorQuotes' || m === 'motorClaims') {
      return 'motorPolicies';
    }
    return null;
  }

  can(module: keyof NonNullable<EntitlementsSnapshot['modules']>): boolean {
    if (!this.entitlements) {
      return true;
    }
    if (!this.entitlements.checksEnabled) {
      return true;
    }
    return this.entitlements.modules?.[module] !== false;
  }

  canChannel(channel: 'WHATSAPP' | 'SMS' | 'EMAIL'): boolean {
    if (!this.entitlements?.checksEnabled) {
      return true;
    }
    const f = this.entitlements.features || {};
    const key =
      channel === 'WHATSAPP'
        ? 'FEATURE_CRM_WHATSAPP'
        : channel === 'SMS'
          ? 'FEATURE_CRM_SMS'
          : 'FEATURE_CRM_EMAIL';
    return f[key] !== false;
  }

  upgradeHint(module: string): string {
    return `Upgrade your CRM plan to unlock ${module}. Configure in SugamFlow Super Admin → Platform Subscription.`;
  }

  loadEntitlements(): void {
    this.api.entitlements().subscribe({
      next: (snap) => {
        this.entitlements = snap;
        if (snap.checksEnabled && this.module !== 'home' && this.module !== 'leads' && !this.can(this.module as keyof NonNullable<EntitlementsSnapshot['modules']>)) {
          this.module = 'home';
        }
      },
      error: () => {
        /* keep null → fail-open UI until service is up */
      },
    });
  }

  private rebuildLeadKanban(): void {
    const stages =
      this.leadFilterStageId == null
        ? this.stages
        : this.stages.filter((stage) => Number(stage.id) === Number(this.leadFilterStageId));
    this.kanbanColumns = stages.map((stage) => ({
      stage,
      leads: this.visibleLeads().filter((l) => Number(l.stageId) === Number(stage.id)),
    }));
  }

  private rebuildDealKanban(): void {
    this.dealKanbanColumns = this.dealStages.map((stage) => ({
      stage,
      opps: this.opportunities.filter((o) => Number(o.stageId) === Number(stage.id)),
    }));
  }

  trackByKanbanCol(_index: number, col: { stage: Stage }): number {
    return col.stage.id;
  }

  trackById(_index: number, item: { id: number }): number {
    return item.id;
  }

  trackByLeadId(_index: number, lead: Lead): number {
    return lead.id;
  }

  trackByOppId(_index: number, opp: Opportunity): number {
    return opp.id;
  }

  setModule(m: CrmModuleId): void {
    const gateKey = this.moduleGateKey(m);
    if (gateKey && !this.can(gateKey)) {
      this.error = this.upgradeHint(m);
      return;
    }
    // Do not strip child routes when already under accounts / catalogue / work / compliance / documents / finance / mis.
    const url = this.router.url.split('?')[0];
    const stayOnAccountsChild =
      m === 'accounts' && (url === '/accounts' || url.startsWith('/accounts/'));
    const stayOnCatalogueChild =
      m === 'catalogue' && (url === '/catalogue' || url.startsWith('/catalogue/'));
    const stayOnWorkChild = m === 'work' && (url === '/work' || url.startsWith('/work/'));
    const stayOnComplianceChild =
      m === 'compliance' && (url === '/compliance' || url.startsWith('/compliance/'));
    const stayOnDocumentsChild =
      m === 'documents' && (url === '/documents' || url.startsWith('/documents/'));
    const stayOnFinanceChild =
      m === 'finance' && (url === '/finance' || url.startsWith('/finance/'));
    const stayOnMisChild = m === 'mis' && (url === '/mis' || url.startsWith('/mis/'));
    if (
      !stayOnAccountsChild &&
      !stayOnCatalogueChild &&
      !stayOnWorkChild &&
      !stayOnComplianceChild &&
      !stayOnDocumentsChild &&
      !stayOnFinanceChild &&
      !stayOnMisChild
    ) {
      void this.router.navigate(['/', m]);
    }
    this.applyModule(m, true);
  }

  private applyModule(m: CrmModuleId, fromClick: boolean): void {
    const gateKey = this.moduleGateKey(m);
    if (gateKey && !this.can(gateKey)) {
      if (!fromClick) {
        void this.router.navigate(['/home']);
      }
      this.error = this.upgradeHint(m);
      return;
    }
    this.module = m;
    this.nav.setModule(m);
    this.error = '';
    if (m !== 'accounts') {
      this.closeAccount();
    }
    if (m !== 'enterprise') {
      this.selectedLead = null;
      this.selectedOpp = null;
      this.selectedQuote = null;
    }
    const covered = this.consumeBootLoads(fromClick);
    if (m === 'home') {
      this.loadMyDay();
      this.loadPracticeDashboard();
      if (this.isPracticeFirm()) {
        this.loadPracticePartnerBriefing();
        this.loadPracticeComplianceCalendar();
        this.invoiceFilterStatus = '';
        this.loadPracticeInvoices();
        this.loadPracticeNotifications();
      }
    } else if (m === 'deals') {
      if (!covered.has('opps')) {
        this.loadOpportunities();
      }
    } else if (m === 'quotes') {
      if (!covered.has('opps')) {
        this.loadOpportunities();
      }
    } else if (m === 'insights') {
      this.loadInsights();
    } else if (m === 'accounts') {
      if (this.isPracticeFirm()) {
        this.loadPracticeBranches();
      }
      this.loadAccounts();
    } else if (m === 'catalogue') {
      if (!this.isPracticeFirm()) {
        this.error = 'Catalogue is for CA/CS practice workspaces (template CA_CS_PRACTICE).';
        void this.router.navigate(['/home']);
        return;
      }
      this.loadPracticeCatalogue();
    } else if (m === 'proposals') {
      if (!this.isPracticeFirm()) {
        this.error = 'Proposals are for CA/CS practice workspaces (template CA_CS_PRACTICE).';
        void this.router.navigate(['/home']);
        return;
      }
      this.loadPracticeCatalogue();
      this.loadPracticeProposals();
      if (!this.accounts.length) {
        this.loadAccounts();
      }
    } else if (m === 'work') {
      if (!this.isPracticeFirm()) {
        this.error = 'Work desk is for CA/CS practice workspaces (template CA_CS_PRACTICE).';
        void this.router.navigate(['/home']);
        return;
      }
      this.loadPracticeAssignments();
      this.loadPracticeTasks();
      if (!this.accounts.length) {
        this.loadAccounts();
      }
    } else if (m === 'compliance') {
      if (!this.isPracticeFirm()) {
        this.error = 'Compliance desk is for CA/CS practice workspaces (template CA_CS_PRACTICE).';
        void this.router.navigate(['/home']);
        return;
      }
      this.ensureComplianceCalendarMonth();
      this.loadPracticeComplianceItems();
      this.loadPracticeComplianceCalendar();
      this.loadPracticeReminders();
      if (!this.accounts.length) {
        this.loadAccounts();
      }
    } else if (m === 'documents') {
      if (!this.isPracticeFirm()) {
        this.error = 'Documents desk is for CA/CS practice workspaces (template CA_CS_PRACTICE).';
        void this.router.navigate(['/home']);
        return;
      }
      this.loadPracticeDocumentCategories();
      this.loadPracticeDocumentRequests();
      this.loadPracticeNotifications();
      if (!this.accounts.length) {
        this.loadAccounts();
      }
    } else if (m === 'finance') {
      if (!this.isPracticeFirm()) {
        this.error = 'Finance desk is for CA/CS practice workspaces (template CA_CS_PRACTICE).';
        void this.router.navigate(['/home']);
        return;
      }
      this.loadPracticeFinanceDesk();
      if (!this.accounts.length) {
        this.loadAccounts();
      }
    } else if (m === 'mis') {
      if (!this.isPracticeFirm()) {
        this.error = 'MIS desk is for CA/CS practice workspaces (template CA_CS_PRACTICE).';
        void this.router.navigate(['/home']);
        return;
      }
      this.loadPracticeMisDesk();
      if (!this.accounts.length) {
        this.loadAccounts();
      }
    } else if (m === 'portal') {
      if (!this.isPracticeFirm()) {
        this.error = 'Client portal is for CA/CS practice workspaces (template CA_CS_PRACTICE).';
        void this.router.navigate(['/home']);
        return;
      }
      this.loadPracticePortalDesk();
    } else if (m === 'advanced') {
      if (!this.isPracticeFirm()) {
        this.error = 'Advanced desk is for CA/CS practice workspaces (template CA_CS_PRACTICE).';
        void this.router.navigate(['/home']);
        return;
      }
      if (this.isClientPortalUser()) {
        void this.router.navigate(['/portal']);
        return;
      }
      this.loadPracticeAdvancedDesk();
      if (!this.accounts.length) {
        this.loadAccounts();
      }
    } else if (m === 'campaigns') {
      if (!covered.has('campaigns')) {
        this.loadCampaigns();
      }
    } else if (m === 'integrations') {
      this.loadIntegrations();
      if (!covered.has('campaigns')) {
        this.loadCampaigns();
      }
    } else if (m === 'ops') {
      this.loadOps();
    } else if (m === 'cases') {
      this.loadCases();
    } else if (m === 'policies') {
      this.loadPolicies();
      this.loadInsuranceSummary();
    } else if (m === 'renewals') {
      this.loadRenewals();
    } else if (m === 'commission') {
      this.loadCommissionRules();
      this.loadCommissionEntries();
      this.loadInsuranceSummary();
    } else if (m === 'vehicles') {
      this.loadVehicles();
      if (!this.accounts.length) {
        this.loadAccounts();
      }
    } else if (m === 'motorPolicies') {
      this.loadMotorPolicies();
      this.loadVehicles();
      if (!this.accounts.length) {
        this.loadAccounts();
      }
    } else if (m === 'motorDashboard' || m === 'motorQuotes' || m === 'motorClaims') {
      /* stub / landing — no fake KPI fetch */
    } else if (m === 'enterprise') {
      this.loadEnterprise();
      this.loadDuplicateRules();
      this.loadAiStatus();
      this.loadTerritories();
      if (this.selectedLead) {
        this.loadLeadInsights();
      }
    } else if (m === 'leads') {
      if (!covered.has('leads')) {
        this.loadLeads();
      }
    } else if (m === 'consultancy') {
      this.loadConsultancy();
      if (!covered.has('campaigns')) {
        this.loadCampaigns();
      }
    }
    this.touchUi();
  }

  saveTenant(): void {
    this.tenant.setTenantId(this.tenantDraft);
    this.tenant.setShopId(this.shopDraft);
    this.tenantDraft = this.tenant.tenantId;
    this.shopDraft = this.tenant.shopId;
    this.message = this.shopDraft
      ? `Tenant ${this.tenant.tenantId} · shop ${this.shopDraft}`
      : `Tenant set to ${this.tenant.tenantId}`;
    this.error = '';
    this.workspace = null;
    this.selectedLead = null;
    this.selectedOpp = null;
    this.selectedQuote = null;
    if (this.auth.getAccessToken()) {
      this.bootstrapSession();
    } else {
      this.showLogin = true;
      this.error = 'Sign in required before loading CRM data (HTTP 401 without Bearer token)';
    }
    this.touchUi();
  }

  saveAuth(): void {
    this.auth.setAccessToken(this.authTokenDraft?.trim() || null);
    this.auth.setUsername(this.authUserDraft?.trim() || null);
    this.hasAuthToken = !!this.auth.getAccessToken();
    this.message = this.hasAuthToken
      ? 'Bearer token saved for CRM API calls'
      : 'Auth token cleared — tenant header only';
    this.error = '';
  }

  login(): void {
    if (!this.loginShopId.trim() || !this.loginUsername.trim() || !this.loginPassword) {
      this.error = 'shopId, username, and password required';
      return;
    }
    this.busy = true;
    this.auth.login(this.loginShopId.trim(), this.loginUsername.trim(), this.loginPassword).subscribe({
      next: (res) => {
        this.busy = false;
        if (res.mfaRequired) {
          this.error = 'MFA required — complete MFA, then sign in again';
          return;
        }
        // Ensure token is persisted before any CRM reload (interceptor reads localStorage).
        if (res.accessToken) {
          this.auth.setAccessToken(res.accessToken);
        }
        this.authTokenDraft = this.auth.getAccessToken() || '';
        this.authUserDraft = res.username || this.loginUsername;
        this.hasAuthToken = !!this.authTokenDraft;
        const shop = String(res.shopId || this.loginShopId).trim();
        this.tenantDraft = shop;
        this.shopDraft = shop;
        this.tenant.setTenantId(shop);
        this.tenant.setShopId(shop);
        this.loginPassword = '';
        this.showLogin = false;
        this.message = `Logged in as ${res.username}`;
        this.error = '';
        this.bootstrapSession();
        this.refreshStatus();
        if (this.isClientPortalUser()) {
          void this.router.navigate(['/portal']);
        } else {
          void this.router.navigate(['/home']);
        }
        window.setTimeout(() => {
          if (this.message.startsWith('Logged in as ')) {
            this.message = '';
            this.uiChange.notify();
          }
        }, 2500);
      },
      error: (err) => {
        this.busy = false;
        this.setError(err, 'Login failed — is auth-service up?');
      },
    });
  }

  toggleDeveloperTools(): void {
    this.showDeveloperTools = !this.showDeveloperTools;
    try {
      localStorage.setItem('sf.crm.showDeveloperTools', this.showDeveloperTools ? '1' : '0');
    } catch {
      /* ignore */
    }
    this.uiChange.notify();
  }

  private restoreDeveloperToolsPref(): void {
    try {
      this.showDeveloperTools = localStorage.getItem('sf.crm.showDeveloperTools') === '1';
      this.sidebarCollapsed = localStorage.getItem('sf.crm.sidebarCollapsed') === '1';
    } catch {
      this.showDeveloperTools = false;
      this.sidebarCollapsed = false;
    }
  }

  toggleSidebarCollapsed(): void {
    this.sidebarCollapsed = !this.sidebarCollapsed;
    try {
      localStorage.setItem('sf.crm.sidebarCollapsed', this.sidebarCollapsed ? '1' : '0');
    } catch {
      /* ignore */
    }
    this.uiChange.notify();
  }

  toggleMobileSidebar(): void {
    this.sidebarMobileOpen = !this.sidebarMobileOpen;
    this.uiChange.notify();
  }

  toggleHeaderMenu(): void {
    if (typeof window !== 'undefined' && window.innerWidth <= 900) {
      this.toggleMobileSidebar();
      return;
    }
    this.toggleSidebarCollapsed();
  }

  closeMobileSidebar(): void {
    if (!this.sidebarMobileOpen) {
      return;
    }
    this.sidebarMobileOpen = false;
    this.uiChange.notify();
  }

  get pageTitle(): string {
    const m = this.module;
    if (m === 'home') {
      return this.isPracticeFirm() ? 'Dashboard' : 'My Day';
    }
    if (m === 'accounts') {
      return this.isPracticeFirm() ? 'Clients' : 'Accounts';
    }
    const titles: Partial<Record<CrmModuleId, string>> = {
      leads: 'Leads',
      deals: 'Deals',
      quotes: 'Quotes',
      insights: 'Reports & Analytics',
      catalogue: 'Catalogue',
      proposals: 'Proposals',
      work: 'Work Management',
      compliance: 'Compliance',
      documents: 'Documents',
      finance: 'Billing & Invoices',
      mis: 'Finance',
      portal: 'Client portal',
      advanced: 'Firm settings',
      campaigns: 'Campaigns',
      cases: 'Cases',
      policies: 'Policies',
      renewals: 'Renewals',
      commission: 'Commission',
      motorDashboard: 'Motor Dashboard',
      vehicles: 'Vehicle Register',
      motorPolicies: 'Insurance Policies',
      motorQuotes: 'Quotes',
      motorClaims: 'Claims',
      ops: 'Ops',
      enterprise: 'AI / Enterprise',
    };
    return titles[m] || 'SugamFlow CRM';
  }

  get pageCrumb(): string {
    if (!this.workspace) {
      return this.isPracticeFirm() ? 'Practice workspace' : 'CRM workspace';
    }
    const kind = this.isPracticeFirm() ? 'CA / CS Practice' : this.workspace.templateCode || 'Workspace';
    return `${this.workspace.name} · ${kind}`;
  }

  dashboardGreeting(): string {
    const hour = new Date().getHours();
    const part = hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening';
    return `${part}, Welcome to SugamFlow`;
  }

  sessionDisplayName(): string {
    return this.auth.getUsername() || this.authUserDraft || this.loginUsername || 'User';
  }

  sessionInitials(): string {
    const name = this.sessionDisplayName().trim();
    if (!name) {
      return 'SF';
    }
    const parts = name.split(/[\s._-]+/).filter(Boolean);
    if (parts.length >= 2) {
      return (parts[0][0] + parts[1][0]).toUpperCase();
    }
    return name.slice(0, 2).toUpperCase();
  }

  unreadNotificationCount(): number {
    const summary = this.practiceNotificationSummary;
    if (summary && summary['unreadCount'] != null) {
      return Number(summary['unreadCount']) || 0;
    }
    return (this.practiceNotifications || []).filter((n) => !n['readAt'] && n['status'] !== 'READ').length;
  }

  logout(): void {
    this.auth.clear();
    this.authTokenDraft = '';
    this.authUserDraft = '';
    this.hasAuthToken = false;
    this.message = 'Logged out';
  }

  refreshStatus(): void {
    this.api.status().subscribe({
      next: (s) => {
        this.convertEnabled = !!s.convertEnabled;
        this.ctiEnabled = !!s.ctiEnabled;
        this.inboundSigningEnabled = !!s.inboundSigningEnabled;
        this.orderEnabled = !!s.orderEnabled;
        this.orderProductMapped = !!s.orderProductMapped;
        this.aiProviderLabel = s.aiProvider || '';
        this.developerStatusLine =
          `${s.service} phase ${s.phase}` +
          (s.convertEnabled ? ' · convert on' : ' · convert off') +
          (s.orderEnabled ? ' · order on' : ' · order off') +
          (s.ctiEnabled ? ' · CTI on' : ' · CTI off') +
          (s.aiProvider ? ` · AI ${s.aiProvider}` : '') +
          (s.inboundSigningEnabled ? ' · inbound signing on' : ' · inbound signing off');
        if (this.showDeveloperTools) {
          this.message = this.developerStatusLine;
        }
        this.error = '';
        this.uiChange.notify();
      },
      error: (err) => this.setError(err, 'Status check failed — is crm-service on :8095?'),
    });
  }

  loadAiStatus(): void {
    if (!this.can('ai')) {
      this.aiStatusInfo = null;
      return;
    }
    this.api.aiStatus().subscribe({
      next: (s) => (this.aiStatusInfo = s || null),
      error: () => (this.aiStatusInfo = null),
    });
  }

  loadTerritories(): void {
    this.api.listTerritories().subscribe({
      next: (rows) => (this.territories = rows || []),
      error: () => (this.territories = []),
    });
  }

  loadTemplates(): void {
    this.api.listTemplates().subscribe({
      next: (codes) => {
        if (codes?.length) {
          this.templates = codes;
        }
      },
      error: () => {
        /* keep defaults */
      },
    });
  }

  /** Session bootstrap — workspace, entitlements, members; module data via applyModule. */
  bootstrapSession(): void {
    if (!this.auth.getAccessToken()) {
      this.hasAuthToken = false;
      this.showLogin = true;
      this.error = 'Sign in required — CRM APIs need a Bearer JWT (Auth login)';
      this.touchUi();
      return;
    }
    this.hasAuthToken = true;
    this.loadEntitlements();
    this.loadMembers();
    this.loadCurrentWorkspace();
    if (this.isClientPortalUser() && this.module !== 'portal') {
      void this.router.navigate(['/portal']);
      this.applyModule('portal', false);
    } else {
      this.applyModule(this.module, false);
    }
    this.touchUi();
  }

  /** @deprecated Use bootstrapSession — kept for any external callers. */
  reloadAll(): void {
    this.bootstrapSession();
  }

  touchUi(): void {
    this.uiChange.notify();
  }

  loadMoreLeads(): void {
    if (this.leadsLoading || !this.leadsHasMore) {
      return;
    }
    this.leadPage += 1;
    this.loadLeads(false);
  }

  /**
   * The first route-driven module apply right after boot must not repeat the lists
   * reloadAll() already requested. Later applies (clicks, back button) always load.
   */
  private consumeBootLoads(fromClick: boolean): Set<BootLoader> {
    const boot = this.bootLoads;
    this.bootLoads = null;
    if (!boot || fromClick || Date.now() - boot.at > BOOT_DEDUPE_MS) {
      return new Set<BootLoader>();
    }
    return boot.covered;
  }

  bootstrapWorkspace(): void {
    this.busy = true;
    this.api
      .bootstrap({
        name: this.workspaceName || 'Demo Workspace',
        templateCode: this.templateCode || 'GENERIC',
      })
      .subscribe({
        next: (ws) => {
          this.workspace = ws;
          this.message = `Workspace ready: ${ws.name} (${ws.templateCode || this.templateCode})`;
          this.error = '';
          this.busy = false;
          this.loadPipelinesAndStages(ws.defaultPipelineId);
          this.loadLeads();
          this.loadOpportunities();
        },
        error: (err) => {
          this.busy = false;
          this.setError(err, 'Bootstrap failed');
        },
      });
  }

  loadCurrentWorkspace(): void {
    this.api.currentWorkspace().subscribe({
      next: (ws) => {
        const wasPractice = this.isPracticeFirm();
        this.workspace = ws;
        this.templateCode = ws.templateCode || this.templateCode;
        this.loadPipelinesAndStages(ws.defaultPipelineId);
        // applyModule may have run before workspace arrived — reload practice home bindings once firm type is known.
        if (this.isPracticeFirm() && this.module === 'home' && !wasPractice) {
          this.loadPracticePartnerBriefing();
          this.loadPracticeComplianceCalendar();
          this.invoiceFilterStatus = '';
          this.loadPracticeInvoices();
          this.loadPracticeNotifications();
        }
        this.uiChange.notify();
      },
      error: () => {
        /* no workspace yet */
      },
    });
  }

  loadPipelinesAndStages(defaultPipelineId?: number | null): void {
    this.api.listPipelines().subscribe({
      next: (pipes) => {
        this.pipelines = pipes || [];
        const leadPipe =
          this.pipelines.find((p) => (p.objectType || '').toUpperCase() === 'LEAD' && p.isDefault) ||
          this.pipelines.find((p) => (p.objectType || '').toUpperCase() === 'LEAD') ||
          this.pipelines.find((p) => p.id === defaultPipelineId) ||
          this.pipelines[0];
        const dealPipe =
          this.pipelines.find((p) => (p.objectType || '').toUpperCase() === 'OPPORTUNITY' && p.isDefault) ||
          this.pipelines.find((p) => (p.objectType || '').toUpperCase() === 'OPPORTUNITY');

        if (leadPipe?.id) {
          this.api.listStages(leadPipe.id).subscribe({
            next: (stages) => {
              this.stages = (stages || []).slice().sort((a, b) => a.sortOrder - b.sortOrder);
              this.rebuildLeadKanban();
            },
            error: (err) => this.setError(err, 'Failed to load lead stages'),
          });
        } else {
          this.stages = [];
          this.rebuildLeadKanban();
        }

        if (dealPipe?.id) {
          this.api.listStages(dealPipe.id).subscribe({
            next: (stages) => {
              this.dealStages = (stages || []).slice().sort((a, b) => a.sortOrder - b.sortOrder);
              this.rebuildDealKanban();
            },
            error: (err) => this.setError(err, 'Failed to load deal stages'),
          });
        } else {
          this.dealStages = [];
          this.rebuildDealKanban();
        }
      },
      error: () => {
        this.pipelines = [];
        this.stages = [];
        this.dealStages = [];
        this.rebuildLeadKanban();
        this.rebuildDealKanban();
      },
    });
  }

  searchLeads(): void {
    this.leadPage = 0;
    this.loadLeads(true);
  }

  prevLeadPage(): void {
    if (this.leadPage === 0) {
      return;
    }
    this.leadPage -= 1;
    this.loadLeads(false);
  }

  nextLeadPage(): void {
    if (this.leadPage + 1 >= this.leadTotalPages) {
      return;
    }
    this.leadPage += 1;
    this.loadLeads(false);
  }

  loadLeads(reset = true): void {
    if (!this.auth.getAccessToken()) {
      this.setError({ status: 401, message: 'Sign in required' }, 'Sign in required before loading leads');
      this.showLogin = true;
      return;
    }
    if (reset) {
      this.leadPage = 0;
    }
    this.leadsLoading = true;
    this.api
      .listLeads(this.searchQ, this.leadPage, this.leadPageSize, {
        status: this.leadFilterStatus,
        stageId: this.leadFilterStageId,
        ownerUserId: this.leadFilterOwner,
        sourceCode: this.leadFilterSource,
        followUp: this.leadFilterFollowUp,
        unassigned: this.leadFilterUnassigned,
        course: this.leadFilterCourse,
      })
      .subscribe({
      next: (page) => {
        const chunk = page.content || [];
        this.leads = reset ? chunk : [...this.leads, ...chunk];
        this.totalLeads = page.totalElements ?? this.leads.length;
        this.leadsHasMore = this.leads.length < this.totalLeads;
        this.leadsLoading = false;
        this.leadTotalPages = Math.max(1, page.totalPages || 1);
        this.leadPage = page.number ?? this.leadPage;
        this.error = '';
        if (this.selectedLead) {
          const fresh = this.leads.find((l) => l.id === this.selectedLead!.id);
          if (fresh) {
            this.selectedLead = fresh;
          }
        }
        this.rebuildLeadKanban();
        this.touchUi();
      },
      error: (err) => {
        this.leadsLoading = false;
        this.setError(err, 'Failed to load leads');
      },
    });
  }

  loadOpportunities(): void {
    this.api.listOpportunities(this.searchQ).subscribe({
      next: (page) => {
        this.opportunities = page.content || [];
        this.totalOpps = page.totalElements ?? this.opportunities.length;
        if (this.selectedOpp) {
          const fresh = this.opportunities.find((o) => o.id === this.selectedOpp!.id);
          if (fresh) {
            const editingSameDate = this.oppFollowUpDate === this.dealFollowUp(this.selectedOpp);
            this.selectedOpp = fresh;
            if (editingSameDate) {
              this.oppFollowUpDate = this.dealFollowUp(fresh);
            }
            this.loadQuotesForOpp(fresh.id);
          }
        }
        this.rebuildDealKanban();
      },
      error: (err) => this.setError(err, 'Failed to load opportunities'),
    });
  }

  loadMembers(): void {
    this.api.listMembers('DEFAULT').subscribe({
      next: (m) => (this.members = m || []),
      error: () => (this.members = []),
    });
  }

  createLead(): void {
    if (!this.leadForm.title.trim()) {
      this.error = 'Title is required';
      return;
    }
    this.busy = true;
    this.api
      .createLead({
        title: this.leadForm.title.trim(),
        displayName: this.leadForm.displayName || null,
        companyName: this.leadForm.companyName || null,
        email: this.leadForm.email || null,
        phone: this.leadForm.phone || null,
        sourceCode: this.leadForm.sourceCode || null,
        campaignId: this.leadForm.campaignId,
        accountId: this.leadForm.accountId,
        contactId: this.leadForm.contactId,
        utmSource: this.leadForm.utmSource || null,
        utmMedium: this.leadForm.utmMedium || null,
        utmCampaign: this.leadForm.utmCampaign || null,
        priority: this.leadForm.priority || null,
        amount: this.leadForm.amount,
        currency: this.leadForm.currency || null,
        ownerUserId: this.leadForm.ownerUserId || null,
        attributes: this.leadAttributes(),
      })
      .subscribe({
        next: (lead) => {
          this.busy = false;
          this.message = 'Lead created';
          this.error = '';
          this.leadForm = {
            title: '',
            displayName: '',
            companyName: '',
            email: '',
            phone: '',
            sourceCode: 'CALL',
            course: '',
            campaignId: null,
            accountId: null,
            contactId: null,
            utmSource: '',
            utmMedium: '',
            utmCampaign: '',
            priority: 'MEDIUM',
            amount: null,
            currency: 'INR',
            ownerUserId: '',
            profile: emptyLeadProfile(),
          };
          this.loadLeads();
          this.openLead(lead);
        },
        error: (err) => {
          this.busy = false;
          this.setError(err, 'Create lead failed');
        },
      });
  }

  onLeadAccountChange(): void {
    this.leadForm.contactId = null;
    this.leadContacts = [];
    if (this.leadForm.accountId) {
      this.api.listContacts(this.leadForm.accountId).subscribe({
        next: (list) => (this.leadContacts = list || []),
        error: () => (this.leadContacts = []),
      });
    }
  }

  accountName(id?: number | null): string {
    if (id == null) {
      return '—';
    }
    return this.accounts.find((a) => a.id === id)?.name || `#${id}`;
  }

  filteredAccounts(): CrmAccount[] {
    const q = (this.accountListQuery || '').trim().toLowerCase();
    const status = (this.accountStatusFilter || '').trim().toUpperCase();
    return this.accounts.filter((a) => {
      const st = (a.clientStatus || 'PROSPECT').toUpperCase();
      if (status === 'ALL') {
        // keep
      } else if (status === 'ARCHIVED') {
        if (st !== 'INACTIVE' && st !== 'CLOSED') {
          return false;
        }
      } else if (status) {
        if (st !== status) {
          return false;
        }
      } else if (st === 'INACTIVE' || st === 'CLOSED') {
        // Default directory hides soft-archived clients
        return false;
      }
      if (!q) {
        return true;
      }
      const hay = [a.name, a.tradeName, a.pan, a.gstin, a.phone, a.email, a.entityType, a.clientStatus]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();
      return hay.includes(q);
    });
  }

  accountStatusCounts(): Record<string, number> {
    const counts: Record<string, number> = {
      TOTAL: this.accounts.length,
      ACTIVE: 0,
      PROSPECT: 0,
      ON_HOLD: 0,
      ARCHIVED: 0,
    };
    for (const a of this.accounts) {
      const st = (a.clientStatus || 'PROSPECT').toUpperCase();
      if (st === 'INACTIVE' || st === 'CLOSED') {
        counts['ARCHIVED']++;
      } else if (counts[st] != null) {
        counts[st]++;
      }
    }
    return counts;
  }

  entityShowsCin(entityType?: string | null): boolean {
    const t = (entityType || this.accountForm.entityType || '').toUpperCase();
    return t === 'PVT_LTD' || t === 'PUBLIC_LTD' || t === 'SECTION_8';
  }

  entityShowsLlpin(entityType?: string | null): boolean {
    return (entityType || this.accountForm.entityType || '').toUpperCase() === 'LLP';
  }

  openClientDirectory(): void {
    this.archiveConfirmAccount = null;
    void this.router.navigate(['/accounts']);
  }

  openClientCreate(): void {
    this.resetAccountForm();
    void this.router.navigate(['/accounts/new']);
  }

  openClient(account: CrmAccount): void {
    if (!account?.id) {
      return;
    }
    // Keep JWT/tenant in the SPA — never full-page navigate to /api/...
    this.selectAccount(account);
    void this.router.navigateByUrl(`/accounts/${account.id}`);
  }

  openClientEdit(account: CrmAccount): void {
    if (!account?.id) {
      return;
    }
    this.fillAccountForm(account);
    void this.router.navigateByUrl(`/accounts/${account.id}/edit`);
  }

  resetAccountForm(): void {
    this.accountForm = {
      id: null,
      name: '',
      entityType: 'OTHER',
      clientStatus: 'PROSPECT',
      pan: '',
      tan: '',
      cin: '',
      llpin: '',
      tradeName: '',
      gstin: '',
      phone: '',
      email: '',
      stateCode: '',
      pincode: '',
      partnerOwnerUserId: '',
      branchId: null,
    };
  }

  fillAccountForm(account: CrmAccount): void {
    this.accountForm = {
      id: account.id,
      name: account.name || '',
      entityType: account.entityType || 'OTHER',
      clientStatus: account.clientStatus || 'PROSPECT',
      pan: account.pan || '',
      tan: account.tan || '',
      cin: account.cin || '',
      llpin: account.llpin || '',
      tradeName: account.tradeName || '',
      gstin: account.gstin || '',
      phone: account.phone || '',
      email: account.email || '',
      stateCode: account.stateCode || '',
      pincode: account.pincode || '',
      partnerOwnerUserId: account.partnerOwnerUserId || '',
      branchId: account.branchId ?? null,
    };
  }

  loadAccountById(id: number, thenNavigateEdit = false): void {
    if (!this.auth.getAccessToken()) {
      this.showLogin = true;
      this.error = 'Sign in required to open Client 360';
      this.uiChange.notify();
      return;
    }
    const shop = this.auth.getShopId();
    if (shop) {
      this.tenant.setTenantId(shop);
      this.tenant.setShopId(shop);
    }
    this.api.getAccount(id).subscribe({
      next: (account) => {
        this.selectAccount(account);
        if (thenNavigateEdit) {
          this.fillAccountForm(account);
        }
        this.uiChange.notify();
      },
      error: (err) => {
        this.setError(err, 'Failed to load client');
        // Stay on 360 shell for in-app login; do not bounce in a way that triggers a document 401.
        this.uiChange.notify();
      },
    });
  }

  requestArchiveAccount(account: CrmAccount): void {
    this.archiveConfirmAccount = account;
    this.uiChange.notify();
  }

  cancelArchiveAccount(): void {
    this.archiveConfirmAccount = null;
    this.uiChange.notify();
  }

  confirmArchiveAccount(): void {
    const account = this.archiveConfirmAccount;
    if (!account) {
      return;
    }
    this.busy = true;
    this.api
      .upsertAccount({
        id: account.id,
        name: account.name,
        clientStatus: 'INACTIVE',
      })
      .subscribe({
        next: (saved) => {
          this.busy = false;
          this.message = `${saved.name} archived (INACTIVE)`;
          this.error = '';
          this.archiveConfirmAccount = null;
          this.loadAccounts();
          if (this.selectedAccount?.id === saved.id) {
            this.selectedAccount = saved;
          }
          this.uiChange.notify();
        },
        error: (err) => {
          this.busy = false;
          this.setError(err, 'Archive failed');
        },
      });
  }

  startCreateContact(): void {
    this.contactEditingId = null;
    this.contactForm = { displayName: '', email: '', phone: '', title: '' };
    this.showContactEditor = true;
    this.uiChange.notify();
  }

  startEditContact(contact: { id: number; displayName?: string; email?: string | null; phone?: string | null; title?: string | null }): void {
    this.contactEditingId = contact.id;
    this.contactForm = {
      displayName: contact.displayName || '',
      email: contact.email || '',
      phone: contact.phone || '',
      title: contact.title || '',
    };
    this.showContactEditor = true;
    this.uiChange.notify();
  }

  cancelContactEditor(): void {
    this.showContactEditor = false;
    this.contactEditingId = null;
    this.contactForm = { displayName: '', email: '', phone: '', title: '' };
    this.uiChange.notify();
  }

  notifyUi(): void {
    this.uiChange.notify();
  }

  loadAccounts(): void {
    this.api
      .listAccounts({
        branchId: this.clientBranchFilterId ?? undefined,
        mineOnly: this.partnerMineOnly || undefined,
      })
      .subscribe({
        next: (list) => {
          this.accounts = Array.isArray(list) ? list : [];
          if (this.selectedAccount) {
            const fresh = this.accounts.find((a) => a.id === this.selectedAccount!.id);
            this.selectedAccount = fresh || null;
            if (this.selectedAccount) {
              this.loadContactsForAccount(this.selectedAccount.id);
            }
          }
          this.uiChange.notify();
        },
        error: (err) => this.setError(err, 'Failed to load accounts'),
      });
  }

  selectAccount(account: CrmAccount): void {
    this.selectedAccount = account;
    this.accountTab = 'overview';
    this.accountNoteDraft = '';
    this.subscriptionForm.accountId = account.id;
    this.loadContactsForAccount(account.id);
    this.loadAccountDetail(account.id);
    this.loadAccountPolicies(account.id);
    if (this.isPracticeFirm()) {
      this.loadPracticeSubscriptions(account.id);
      this.loadPracticeCatalogue();
      this.loadPracticeAssignments(account.id);
      this.loadPracticeClientDocuments(account.id);
      this.loadPracticeInvoices(account.id);
      this.documentRequestForm.accountId = account.id;
    }
  }

  closeAccount(): void {
    this.selectedAccount = null;
    this.accountSummary = null;
    this.accountTimeline = [];
    this.accountNoteDraft = '';
    this.contacts = [];
    this.accountPolicies = [];
    this.practiceSubscriptions = [];
    this.practiceAssignments = [];
    this.practiceDocuments = [];
    this.practiceInvoices = [];
    this.practiceDocumentFolders = [];
    this.practiceDocumentRequests = [];
    this.practiceCommunications = [];
    this.practiceDocumentVersions = [];
  }

  loadAccountDetail(accountId: number): void {
    this.api.getClient360(accountId).subscribe({
      next: (s) => {
        this.accountSummary = s || null;
        const subs = s?.['subscriptions'];
        if (Array.isArray(subs)) {
          this.practiceSubscriptions = subs as Record<string, unknown>[];
        }
        const assignments = s?.['assignments'];
        if (Array.isArray(assignments)) {
          this.practiceAssignments = assignments as Record<string, unknown>[];
        }
        const docs = s?.['documents'];
        if (Array.isArray(docs)) {
          this.practiceDocuments = docs as Record<string, unknown>[];
        }
        const reqs = s?.['documentRequests'];
        if (Array.isArray(reqs)) {
          this.practiceDocumentRequests = reqs as Record<string, unknown>[];
        }
        const comms = s?.['communications'];
        if (Array.isArray(comms)) {
          this.practiceCommunications = comms as Record<string, unknown>[];
        }
        this.uiChange.notify();
      },
      error: () => {
        this.api.getAccountSummary(accountId).subscribe({
          next: (s) => (this.accountSummary = s || null),
          error: (err) => {
            this.accountSummary = null;
            this.setError(err, 'Failed to load account summary');
          },
        });
      },
    });
    this.loadAccountTimeline(accountId);
  }

  isPracticeFirm(): boolean {
    const code = (this.workspace?.templateCode || this.templateCode || '').toUpperCase();
    return code === 'CA_CS_PRACTICE' || code === 'PROFESSIONAL';
  }

  /** CLIENT / PORTAL role — separate portal routes; staff desks hidden. */
  isClientPortalUser(): boolean {
    const role = (this.auth.getRole() || '').toUpperCase();
    return role === 'CLIENT' || role === 'PORTAL';
  }

  ensureComplianceCalendarMonth(): void {
    if (this.complianceCalendarFrom && this.complianceCalendarTo) {
      return;
    }
    const now = new Date();
    const y = now.getFullYear();
    const m = now.getMonth();
    const pad = (n: number) => String(n).padStart(2, '0');
    this.complianceCalendarFrom = `${y}-${pad(m + 1)}-01`;
    const last = new Date(y, m + 1, 0).getDate();
    this.complianceCalendarTo = `${y}-${pad(m + 1)}-${pad(last)}`;
  }

  loadPracticeDashboard(): void {
    this.api.practiceDashboard().subscribe({
      next: (d) => {
        this.practiceDashboard = d || null;
        this.uiChange.notify();
      },
      error: () => {
        this.practiceDashboard = null;
      },
    });
    if (this.isPracticeFirm()) {
      this.api.listPracticeServiceCategories().subscribe({
        next: (rows) => {
          this.practiceCategories = rows || [];
          this.uiChange.notify();
        },
        error: () => {
          this.practiceCategories = [];
        },
      });
    }
  }

  seedPracticeCategories(): void {
    this.busy = true;
    this.api.seedPracticeServiceCategories().subscribe({
      next: (rows) => {
        this.busy = false;
        this.practiceCategories = rows || [];
        this.message = `Seeded ${this.practiceCategories.length} service categories`;
        this.loadPracticeDashboard();
        this.uiChange.notify();
      },
      error: (err) => {
        this.busy = false;
        this.setError(err, 'Seed service categories failed');
      },
    });
  }

  loadPracticeCatalogue(): void {
    this.api.listPracticeServiceCategories().subscribe({
      next: (rows) => {
        this.practiceCategories = rows || [];
        this.uiChange.notify();
      },
      error: () => {
        this.practiceCategories = [];
      },
    });
    this.api.listPracticeServices().subscribe({
      next: (rows) => {
        this.practiceServices = rows || [];
        this.uiChange.notify();
      },
      error: () => {
        this.practiceServices = [];
      },
    });
  }

  seedPracticeCatalogue(): void {
    this.busy = true;
    this.api.seedPracticeCatalogue().subscribe({
      next: (rows) => {
        this.busy = false;
        this.practiceServices = rows || [];
        this.message = `Seeded catalogue (${this.practiceServices.length} services)`;
        this.loadPracticeCatalogue();
        this.loadPracticeDashboard();
        this.uiChange.notify();
      },
      error: (err) => {
        this.busy = false;
        this.setError(err, 'Seed catalogue failed');
      },
    });
  }

  practiceCategoryLabel(categoryId: unknown): string {
    const id = Number(categoryId);
    if (!Number.isFinite(id)) {
      return categoryId == null ? '—' : String(categoryId);
    }
    const cat = this.practiceCategories.find((c) => Number(c['id']) === id);
    if (!cat) {
      return `#${id}`;
    }
    const letter = cat['letter'] ? `${cat['letter']} · ` : '';
    return `${letter}${cat['name'] || cat['code'] || id}`;
  }

  filteredPracticeServices(): Record<string, unknown>[] {
    const q = (this.catalogueListQuery || '').trim().toLowerCase();
    const status = (this.catalogueStatusFilter || '').trim().toUpperCase();
    const catId = this.catalogueCategoryFilterId;
    return this.practiceServices.filter((s) => {
      const active = s['active'] !== false;
      if (status === 'ALL') {
        // keep
      } else if (status === 'ARCHIVED') {
        if (active) {
          return false;
        }
      } else if (status === 'ACTIVE') {
        if (!active) {
          return false;
        }
      } else if (!active) {
        // Default directory hides soft-archived services
        return false;
      }
      if (catId != null && Number(s['categoryId']) !== Number(catId)) {
        return false;
      }
      if (!q) {
        return true;
      }
      const hay = [s['code'], s['name'], s['description'], s['feeFrequency'], s['sacCode'], this.practiceCategoryLabel(s['categoryId'])]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();
      return hay.includes(q);
    });
  }

  catalogueStatusCounts(): Record<string, number> {
    const counts: Record<string, number> = {
      TOTAL: this.practiceServices.length,
      ACTIVE: 0,
      ARCHIVED: 0,
    };
    for (const s of this.practiceServices) {
      if (s['active'] === false) {
        counts['ARCHIVED']++;
      } else {
        counts['ACTIVE']++;
      }
    }
    return counts;
  }

  openCatalogueDirectory(): void {
    this.archiveConfirmService = null;
    void this.router.navigate(['/catalogue']);
  }

  openCatalogueCreate(): void {
    this.resetPracticeServiceForm();
    void this.router.navigate(['/catalogue/new']);
  }

  openCatalogueService(service: Record<string, unknown> | { id: unknown }): void {
    const id = Number(service?.['id']);
    if (!Number.isFinite(id)) {
      return;
    }
    void this.router.navigateByUrl(`/catalogue/${id}`);
  }

  openCatalogueEdit(service: Record<string, unknown>): void {
    const id = Number(service?.['id']);
    if (!Number.isFinite(id)) {
      return;
    }
    this.fillPracticeServiceForm(service);
    void this.router.navigateByUrl(`/catalogue/${id}/edit`);
  }

  resetPracticeServiceForm(): void {
    this.practiceServiceForm = {
      id: null,
      categoryId: this.practiceCategories[0] ? (Number(this.practiceCategories[0]['id']) || null) : null,
      code: '',
      name: '',
      description: '',
      defaultFee: null,
      feeFrequency: 'YEARLY',
      sacCode: '',
      active: true,
    };
  }

  fillPracticeServiceForm(service: Record<string, unknown>): void {
    this.practiceServiceForm = {
      id: Number(service['id']) || null,
      categoryId: service['categoryId'] != null ? Number(service['categoryId']) : null,
      code: String(service['code'] || ''),
      name: String(service['name'] || ''),
      description: String(service['description'] || ''),
      defaultFee: service['defaultFee'] != null ? Number(service['defaultFee']) : null,
      feeFrequency: String(service['feeFrequency'] || 'YEARLY'),
      sacCode: String(service['sacCode'] || ''),
      active: service['active'] !== false,
    };
  }

  loadPracticeServiceById(id: number, thenEdit = false): void {
    if (!this.auth.getAccessToken()) {
      this.showLogin = true;
      this.error = 'Sign in required to open catalogue service';
      this.uiChange.notify();
      return;
    }
    this.api.getPracticeService(id).subscribe({
      next: (service) => {
        this.selectedPracticeService = service;
        if (thenEdit) {
          this.fillPracticeServiceForm(service);
        }
        this.uiChange.notify();
      },
      error: (err) => {
        this.selectedPracticeService = null;
        this.setError(err, 'Failed to load catalogue service');
        this.uiChange.notify();
      },
    });
  }

  savePracticeServiceItem(): void {
    const f = this.practiceServiceForm;
    if (f.categoryId == null || !f.code.trim() || !f.name.trim()) {
      this.error = 'Category, code, and name are required';
      return;
    }
    this.busy = true;
    const body: Record<string, unknown> = {
      categoryId: f.categoryId,
      code: f.code.trim(),
      name: f.name.trim(),
      description: f.description || undefined,
      defaultFee: f.defaultFee,
      feeFrequency: f.feeFrequency,
      sacCode: f.sacCode || undefined,
      active: f.active !== false,
    };
    const req =
      f.id != null
        ? this.api.updatePracticeService(f.id, body)
        : this.api.createPracticeService(body);
    req.subscribe({
      next: (saved) => {
        this.busy = false;
        this.message = f.id != null ? 'Service updated' : 'Service saved';
        this.error = '';
        this.loadPracticeCatalogue();
        const id = Number(saved?.['id'] ?? f.id);
        if (Number.isFinite(id)) {
          this.selectedPracticeService = saved;
          void this.router.navigateByUrl(`/catalogue/${id}`);
        } else {
          this.openCatalogueDirectory();
        }
        this.uiChange.notify();
      },
      error: (err) => {
        this.busy = false;
        this.setError(err, 'Save service failed');
      },
    });
  }

  /** @deprecated Prefer savePracticeServiceItem + dedicated routes; kept for any residual callers. */
  createPracticeServiceItem(): void {
    this.savePracticeServiceItem();
  }

  requestArchivePracticeService(service: Record<string, unknown>): void {
    this.archiveConfirmService = service;
    this.uiChange.notify();
  }

  cancelArchivePracticeService(): void {
    this.archiveConfirmService = null;
    this.uiChange.notify();
  }

  confirmArchivePracticeService(): void {
    const service = this.archiveConfirmService;
    const id = Number(service?.['id']);
    if (!Number.isFinite(id)) {
      return;
    }
    this.busy = true;
    this.api.updatePracticeService(id, { active: false }).subscribe({
      next: (saved) => {
        this.busy = false;
        this.message = `${saved['name'] || 'Service'} archived`;
        this.error = '';
        this.archiveConfirmService = null;
        this.selectedPracticeService = saved;
        this.loadPracticeCatalogue();
        this.uiChange.notify();
      },
      error: (err) => {
        this.busy = false;
        this.setError(err, 'Archive failed');
      },
    });
  }

  restorePracticeService(service: Record<string, unknown>): void {
    const id = Number(service?.['id']);
    if (!Number.isFinite(id)) {
      return;
    }
    this.busy = true;
    this.api.updatePracticeService(id, { active: true }).subscribe({
      next: (saved) => {
        this.busy = false;
        this.message = `${saved['name'] || 'Service'} restored`;
        this.error = '';
        this.selectedPracticeService = saved;
        this.loadPracticeCatalogue();
        this.uiChange.notify();
      },
      error: (err) => {
        this.busy = false;
        this.setError(err, 'Restore failed');
      },
    });
  }

  deletePracticeServiceItem(id: unknown): void {
    const n = Number(id);
    if (!n) {
      return;
    }
    this.busy = true;
    this.api.deletePracticeService(n).subscribe({
      next: () => {
        this.busy = false;
        this.message = 'Service removed';
        this.loadPracticeCatalogue();
      },
      error: (err) => {
        this.busy = false;
        this.setError(err, 'Delete service failed');
      },
    });
  }

  loadPracticeSubscriptions(accountId?: number): void {
    this.api.listPracticeSubscriptions(accountId).subscribe({
      next: (rows) => {
        this.practiceSubscriptions = rows || [];
        this.uiChange.notify();
      },
      error: () => {
        this.practiceSubscriptions = [];
      },
    });
  }

  createPracticeSubscription(): void {
    const f = this.subscriptionForm;
    const accountId = f.accountId ?? this.selectedAccount?.id ?? null;
    if (accountId == null) {
      this.error = 'Account id required for subscription';
      return;
    }
    if (!f.serviceItemId && !f.serviceName.trim()) {
      this.error = 'Pick a catalogue service or enter a service name';
      return;
    }
    this.busy = true;
    this.api
      .createPracticeSubscription({
        accountId,
        serviceItemId: f.serviceItemId,
        serviceName: f.serviceName || undefined,
        feeAmount: f.feeAmount,
        feeFrequency: f.feeFrequency,
        retainership: f.retainership,
        billingDay: f.billingDay,
        notes: f.notes || undefined,
        status: 'ACTIVE',
      })
      .subscribe({
        next: () => {
          this.busy = false;
          this.message = 'Subscription attached';
          this.loadPracticeSubscriptions(accountId);
          this.loadAccountDetail(accountId);
        },
        error: (err) => {
          this.busy = false;
          this.setError(err, 'Create subscription failed');
        },
      });
  }

  deletePracticeSubscription(id: unknown): void {
    const n = Number(id);
    if (!n) {
      return;
    }
    this.busy = true;
    this.api.deletePracticeSubscription(n).subscribe({
      next: () => {
        this.busy = false;
        this.message = 'Subscription removed';
        const accountId = this.selectedAccount?.id;
        if (accountId != null) {
          this.loadPracticeSubscriptions(accountId);
        }
      },
      error: (err) => {
        this.busy = false;
        this.setError(err, 'Delete subscription failed');
      },
    });
  }

  loadPracticeProposals(): void {
    this.api
      .listPracticeProposals({
        status: this.proposalFilterStatus || undefined,
      })
      .subscribe({
        next: (rows) => {
          this.practiceProposals = rows || [];
          this.uiChange.notify();
        },
        error: (err) => {
          this.practiceProposals = [];
          this.setError(err, 'Load proposals failed');
        },
      });
  }

  createPracticeProposal(): void {
    const f = this.proposalForm;
    if (!f.title.trim()) {
      this.error = 'Proposal title is required';
      return;
    }
    const lines: Record<string, unknown>[] = [];
    if (f.lineServiceItemId != null || f.lineServiceName.trim() || f.lineFeeAmount != null) {
      lines.push({
        serviceItemId: f.lineServiceItemId,
        serviceName: f.lineServiceName || undefined,
        feeAmount: f.lineFeeAmount,
        feeFrequency: f.lineFeeFrequency,
        retainership: f.lineRetainership,
      });
    }
    this.busy = true;
    this.api
      .createPracticeProposal({
        title: f.title.trim(),
        accountId: f.accountId,
        leadId: f.leadId,
        validUntil: f.validUntil || undefined,
        engagementLetter: f.engagementLetter || undefined,
        terms: f.terms || undefined,
        lines,
      })
      .subscribe({
        next: () => {
          this.busy = false;
          this.message = 'Proposal draft saved';
          this.proposalForm = {
            title: '',
            accountId: f.accountId,
            leadId: null,
            validUntil: '',
            engagementLetter: '',
            terms: '',
            lineServiceItemId: null,
            lineServiceName: '',
            lineFeeAmount: null,
            lineFeeFrequency: 'YEARLY',
            lineRetainership: true,
          };
          this.loadPracticeProposals();
        },
        error: (err) => {
          this.busy = false;
          this.setError(err, 'Create proposal failed');
        },
      });
  }

  sendPracticeProposal(id: unknown): void {
    const n = Number(id);
    if (!n) {
      return;
    }
    this.busy = true;
    this.api.sendPracticeProposal(n).subscribe({
      next: () => {
        this.busy = false;
        this.message = 'Proposal marked SENT';
        this.loadPracticeProposals();
      },
      error: (err) => {
        this.busy = false;
        this.setError(err, 'Send proposal failed');
      },
    });
  }

  revisePracticeProposal(id: unknown): void {
    const n = Number(id);
    if (!n) {
      return;
    }
    this.busy = true;
    this.api.revisePracticeProposal(n).subscribe({
      next: () => {
        this.busy = false;
        this.message = 'Proposal revised (new draft version)';
        this.loadPracticeProposals();
      },
      error: (err) => {
        this.busy = false;
        this.setError(err, 'Revise proposal failed');
      },
    });
  }

  acceptPracticeProposal(id: unknown): void {
    const n = Number(id);
    if (!n) {
      return;
    }
    this.busy = true;
    this.api.acceptPracticeProposal(n, {}).subscribe({
      next: (res) => {
        this.busy = false;
        const subs = Array.isArray(res['subscriptions']) ? (res['subscriptions'] as unknown[]).length : 0;
        this.message = `Proposal accepted · ${subs} subscription(s)`;
        this.loadPracticeProposals();
        this.loadPracticeDashboard();
      },
      error: (err) => {
        this.busy = false;
        this.setError(err, 'Accept proposal failed');
      },
    });
  }

  practiceProposalPrintHref(id: unknown): string {
    return this.api.practiceProposalPrintUrl(Number(id));
  }

  practiceProposalPdfHref(id: unknown): string {
    return this.api.practiceProposalPdfUrl(Number(id));
  }

  openPracticeProposalPrint(id: unknown, proposalNumber?: unknown): void {
    const n = Number(id);
    if (!n) {
      return;
    }
    this.busy = true;
    this.api.downloadPracticeProposalPrint(n).subscribe({
      next: (blob) => {
        this.busy = false;
        const url = URL.createObjectURL(blob);
        const win = window.open(url, '_blank', 'noopener');
        if (!win) {
          const a = document.createElement('a');
          a.href = url;
          a.download = `${proposalNumber || 'proposal'}-${n}.html`;
          a.click();
        }
        setTimeout(() => URL.revokeObjectURL(url), 120_000);
      },
      error: (err) => {
        this.busy = false;
        this.setError(err, 'Proposal print failed');
      },
    });
  }

  openPracticeProposalPdf(id: unknown, proposalNumber?: unknown): void {
    const n = Number(id);
    if (!n) {
      return;
    }
    this.busy = true;
    this.api.downloadPracticeProposalPdf(n).subscribe({
      next: (blob) => {
        this.busy = false;
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `${proposalNumber || 'proposal'}-${n}.pdf`;
        a.click();
        URL.revokeObjectURL(url);
      },
      error: (err) => {
        this.busy = false;
        this.setError(err, 'Proposal PDF download failed');
      },
    });
  }

  loadPracticeAssignments(accountId?: number): void {
    this.api
      .listPracticeAssignments({
        accountId: accountId ?? undefined,
        // Directory chips filter client-side; keep server status only for legacy callers that set it.
        status: accountId != null && this.assignmentFilterStatus ? this.assignmentFilterStatus : undefined,
      })
      .subscribe({
        next: (rows) => {
          this.practiceAssignments = rows || [];
          this.uiChange.notify();
        },
        error: () => {
          this.practiceAssignments = [];
        },
      });
  }

  filteredPracticeAssignments(): Record<string, unknown>[] {
    const q = (this.workListQuery || '').trim().toLowerCase();
    const status = (this.workStatusFilter || '').trim().toUpperCase();
    return this.practiceAssignments.filter((a) => {
      const st = String(a['status'] || 'OPEN').toUpperCase();
      if (status === 'ALL') {
        // keep
      } else if (status === 'CANCELLED') {
        if (st !== 'CANCELLED') {
          return false;
        }
      } else if (status) {
        if (st !== status) {
          return false;
        }
      } else if (st === 'CANCELLED') {
        return false;
      }
      if (!q) {
        return true;
      }
      const hay = [
        a['title'],
        a['periodKey'],
        a['status'],
        a['complianceStatus'],
        this.accountName(a['accountId'] as number),
        a['assigneeUserId'],
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();
      return hay.includes(q);
    });
  }

  workStatusCounts(): Record<string, number> {
    const counts: Record<string, number> = {
      TOTAL: this.practiceAssignments.length,
      OPEN: 0,
      IN_PROGRESS: 0,
      PENDING_REVIEW: 0,
      COMPLETED: 0,
      ON_HOLD: 0,
      CANCELLED: 0,
    };
    for (const a of this.practiceAssignments) {
      const st = String(a['status'] || 'OPEN').toUpperCase();
      if (counts[st] != null) {
        counts[st]++;
      }
    }
    return counts;
  }

  openWorkDirectory(): void {
    this.archiveConfirmAssignment = null;
    void this.router.navigate(['/work']);
  }

  openWorkCreate(): void {
    this.resetAssignmentForm();
    void this.router.navigate(['/work/new']);
  }

  openWorkAssignment(assignment: Record<string, unknown> | { id: unknown }): void {
    const id = Number(assignment?.['id']);
    if (!Number.isFinite(id)) {
      return;
    }
    void this.router.navigateByUrl(`/work/${id}`);
  }

  openWorkEdit(assignment: Record<string, unknown>): void {
    const id = Number(assignment?.['id']);
    if (!Number.isFinite(id)) {
      return;
    }
    this.fillAssignmentForm(assignment);
    void this.router.navigateByUrl(`/work/${id}/edit`);
  }

  resetAssignmentForm(): void {
    this.assignmentForm = {
      id: null,
      title: '',
      accountId: null,
      subscriptionId: null,
      complianceItemId: null,
      periodKey: '',
      dueDate: '',
      assigneeUserId: '',
      reviewerUserId: '',
      status: 'OPEN',
      createDefaultTask: true,
    };
  }

  fillAssignmentForm(assignment: Record<string, unknown>): void {
    this.assignmentForm = {
      id: Number(assignment['id']) || null,
      title: String(assignment['title'] || ''),
      accountId: assignment['accountId'] != null ? Number(assignment['accountId']) : null,
      subscriptionId: assignment['subscriptionId'] != null ? Number(assignment['subscriptionId']) : null,
      complianceItemId: assignment['complianceItemId'] != null ? Number(assignment['complianceItemId']) : null,
      periodKey: String(assignment['periodKey'] || ''),
      dueDate: String(assignment['dueDate'] || ''),
      assigneeUserId: String(assignment['assigneeUserId'] || ''),
      reviewerUserId: String(assignment['reviewerUserId'] || ''),
      status: String(assignment['status'] || 'OPEN'),
      createDefaultTask: false,
    };
  }

  loadPracticeAssignmentById(id: number, thenEdit = false): void {
    if (!this.auth.getAccessToken()) {
      this.showLogin = true;
      this.error = 'Sign in required to open assignment';
      this.uiChange.notify();
      return;
    }
    this.api.getPracticeAssignment(id).subscribe({
      next: (assignment) => {
        this.selectedPracticeAssignment = assignment;
        const tasks = assignment['tasks'];
        if (Array.isArray(tasks)) {
          this.practiceTasks = tasks as Record<string, unknown>[];
        } else {
          this.loadPracticeTasksForAssignment(id);
        }
        if (thenEdit) {
          this.fillAssignmentForm(assignment);
        }
        this.uiChange.notify();
      },
      error: (err) => {
        this.selectedPracticeAssignment = null;
        this.setError(err, 'Failed to load assignment');
        this.uiChange.notify();
      },
    });
  }

  savePracticeAssignment(): void {
    const f = this.assignmentForm;
    if (f.accountId == null || !f.title.trim()) {
      this.error = 'Client and title are required';
      return;
    }
    this.busy = true;
    if (f.id != null) {
      this.api
        .updatePracticeAssignment(f.id, {
          title: f.title.trim(),
          periodKey: f.periodKey || undefined,
          dueDate: f.dueDate || undefined,
          assigneeUserId: f.assigneeUserId || undefined,
          reviewerUserId: f.reviewerUserId || undefined,
          status: f.status || undefined,
        })
        .subscribe({
          next: (saved) => {
            this.busy = false;
            this.message = 'Assignment updated';
            this.error = '';
            this.selectedPracticeAssignment = saved;
            this.loadPracticeAssignments();
            void this.router.navigateByUrl(`/work/${f.id}`);
            this.uiChange.notify();
          },
          error: (err) => {
            this.busy = false;
            this.setError(err, 'Update assignment failed');
          },
        });
      return;
    }
    this.api
      .createPracticeAssignment({
        title: f.title.trim(),
        accountId: f.accountId,
        subscriptionId: f.subscriptionId,
        complianceItemId: f.complianceItemId,
        periodKey: f.periodKey || undefined,
        dueDate: f.dueDate || undefined,
        assigneeUserId: f.assigneeUserId || undefined,
        reviewerUserId: f.reviewerUserId || undefined,
        createDefaultTask: f.createDefaultTask,
      })
      .subscribe({
        next: (saved) => {
          this.busy = false;
          this.message = 'Assignment created';
          this.error = '';
          this.loadPracticeAssignments();
          this.loadPracticeDashboard();
          const id = Number(saved?.['id']);
          if (Number.isFinite(id)) {
            this.selectedPracticeAssignment = saved;
            void this.router.navigateByUrl(`/work/${id}`);
          } else {
            this.openWorkDirectory();
          }
          this.uiChange.notify();
        },
        error: (err) => {
          this.busy = false;
          this.setError(err, 'Create assignment failed');
        },
      });
  }

  /** @deprecated Prefer savePracticeAssignment + dedicated routes. */
  createPracticeAssignment(): void {
    this.savePracticeAssignment();
  }

  requestArchivePracticeAssignment(assignment: Record<string, unknown>): void {
    this.archiveConfirmAssignment = assignment;
    this.uiChange.notify();
  }

  cancelArchivePracticeAssignment(): void {
    this.archiveConfirmAssignment = null;
    this.uiChange.notify();
  }

  confirmArchivePracticeAssignment(): void {
    const assignment = this.archiveConfirmAssignment;
    const id = Number(assignment?.['id']);
    if (!Number.isFinite(id)) {
      return;
    }
    this.busy = true;
    this.api.updatePracticeAssignment(id, { status: 'CANCELLED' }).subscribe({
      next: (saved) => {
        this.busy = false;
        this.message = `${saved['title'] || 'Assignment'} archived (CANCELLED)`;
        this.error = '';
        this.archiveConfirmAssignment = null;
        this.selectedPracticeAssignment = saved;
        this.loadPracticeAssignments();
        this.uiChange.notify();
      },
      error: (err) => {
        this.busy = false;
        this.setError(err, 'Archive failed');
      },
    });
  }

  markPracticeFiled(id: number): void {
    const filedBy = window.prompt('Filed by (required)');
    if (!filedBy || !filedBy.trim()) {
      return;
    }
    const acknowledgmentRef = window.prompt('Acknowledgment / ARN ref (required)');
    if (!acknowledgmentRef || !acknowledgmentRef.trim()) {
      return;
    }
    this.busy = true;
    this.api
      .markPracticeAssignmentFiled(id, {
        filedBy: filedBy.trim(),
        acknowledgmentRef: acknowledgmentRef.trim(),
      })
      .subscribe({
        next: (saved) => {
          this.busy = false;
          this.message = 'Filing confirmed';
          this.selectedPracticeAssignment = saved;
          this.loadPracticeAssignments();
          this.loadPracticeDashboard();
          this.uiChange.notify();
        },
        error: (err) => {
          this.busy = false;
          this.setError(err, 'Mark filed failed');
        },
      });
  }

  loadPracticeTasks(assignmentId?: number): void {
    this.api
      .listPracticeTasks({
        assignmentId: assignmentId ?? undefined,
        status: this.taskFilterStatus || undefined,
      })
      .subscribe({
        next: (rows) => {
          this.practiceTasks = rows || [];
          this.uiChange.notify();
        },
        error: () => {
          this.practiceTasks = [];
        },
      });
  }

  loadPracticeTasksForAssignment(assignmentId: number): void {
    this.loadPracticeTasks(assignmentId);
    this.message = `Tasks for assignment #${assignmentId}`;
  }

  updatePracticeTaskStatus(id: number, status: string): void {
    this.api.updatePracticeTask(id, { status }).subscribe({
      next: () => {
        this.loadPracticeTasks();
        this.loadPracticeDashboard();
      },
      error: (err) => this.setError(err, 'Update task failed'),
    });
  }

  logPracticeTaskTime(id: number): void {
    this.api.logPracticeTaskTime(id, { minutes: 15 }).subscribe({
      next: () => {
        this.message = 'Logged +15 minutes';
        this.loadPracticeTasks();
      },
      error: (err) => this.setError(err, 'Log time failed'),
    });
  }

  addPracticeTaskComment(id: number): void {
    const text = window.prompt('Comment');
    if (!text || !text.trim()) {
      return;
    }
    this.api.addPracticeTaskComment(id, { text: text.trim(), by: 'desk' }).subscribe({
      next: () => {
        this.message = 'Comment added';
        this.loadPracticeTasks();
      },
      error: (err) => this.setError(err, 'Add comment failed'),
    });
  }

  generatePracticeRecurring(): void {
    this.busy = true;
    this.api.generatePracticeRecurring({ createDefaultTask: true, includeCompliance: true }).subscribe({
      next: (res) => {
        this.busy = false;
        this.message = `Recurring generate · created ${res['createdCount'] || 0} · skipped ${res['skippedCount'] || 0}`;
        this.loadPracticeAssignments();
        this.loadPracticeTasks();
        this.loadPracticeDashboard();
      },
      error: (err) => {
        this.busy = false;
        this.setError(err, 'Generate recurring failed');
      },
    });
  }

  loadPracticeComplianceItems(): void {
    this.api.listPracticeComplianceItems().subscribe({
      next: (rows) => {
        this.practiceComplianceItems = rows || [];
        this.uiChange.notify();
      },
      error: () => {
        this.practiceComplianceItems = [];
      },
    });
  }

  filteredPracticeComplianceItems(): Record<string, unknown>[] {
    const q = (this.complianceListQuery || '').trim().toLowerCase();
    const status = (this.complianceStatusFilter || '').trim().toUpperCase();
    return this.practiceComplianceItems.filter((c) => {
      const active = c['active'] !== false;
      if (status === 'ALL') {
        // keep
      } else if (status === 'ARCHIVED') {
        if (active) {
          return false;
        }
      } else if (status === 'ACTIVE') {
        if (!active) {
          return false;
        }
      } else if (!active) {
        return false;
      }
      if (!q) {
        return true;
      }
      const hay = [c['code'], c['name'], c['category'], c['frequency'], c['sourceRef'], c['description']]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();
      return hay.includes(q);
    });
  }

  complianceStatusCounts(): Record<string, number> {
    const counts: Record<string, number> = {
      TOTAL: this.practiceComplianceItems.length,
      ACTIVE: 0,
      ARCHIVED: 0,
    };
    for (const c of this.practiceComplianceItems) {
      if (c['active'] === false) {
        counts['ARCHIVED']++;
      } else {
        counts['ACTIVE']++;
      }
    }
    return counts;
  }

  openComplianceDirectory(): void {
    this.archiveConfirmComplianceItem = null;
    void this.router.navigate(['/compliance']);
  }

  openComplianceCreate(): void {
    this.resetComplianceItemForm();
    void this.router.navigate(['/compliance/new']);
  }

  openComplianceItem(item: Record<string, unknown> | { id: unknown }): void {
    const id = Number(item?.['id']);
    if (!Number.isFinite(id)) {
      return;
    }
    void this.router.navigateByUrl(`/compliance/${id}`);
  }

  openComplianceEdit(item: Record<string, unknown>): void {
    const id = Number(item?.['id']);
    if (!Number.isFinite(id)) {
      return;
    }
    this.fillComplianceItemForm(item);
    void this.router.navigateByUrl(`/compliance/${id}/edit`);
  }

  resetComplianceItemForm(): void {
    const today = new Date();
    const y = today.getFullYear();
    const m = String(today.getMonth() + 1).padStart(2, '0');
    const d = String(today.getDate()).padStart(2, '0');
    this.complianceItemForm = {
      id: null,
      code: '',
      name: '',
      category: '',
      description: '',
      frequency: 'MONTHLY',
      dueDayOfMonth: null,
      dueMonthOfYear: null,
      leadDays: 7,
      effectiveFrom: `${y}-${m}-${d}`,
      effectiveTo: '',
      sourceRef: '',
      active: true,
    };
  }

  fillComplianceItemForm(item: Record<string, unknown>): void {
    this.complianceItemForm = {
      id: Number(item['id']) || null,
      code: String(item['code'] || ''),
      name: String(item['name'] || ''),
      category: String(item['category'] || ''),
      description: String(item['description'] || ''),
      frequency: String(item['frequency'] || 'MONTHLY'),
      dueDayOfMonth: item['dueDayOfMonth'] != null ? Number(item['dueDayOfMonth']) : null,
      dueMonthOfYear: item['dueMonthOfYear'] != null ? Number(item['dueMonthOfYear']) : null,
      leadDays: item['leadDays'] != null ? Number(item['leadDays']) : 7,
      effectiveFrom: String(item['effectiveFrom'] || ''),
      effectiveTo: String(item['effectiveTo'] || ''),
      sourceRef: String(item['sourceRef'] || ''),
      active: item['active'] !== false,
    };
  }

  loadPracticeComplianceItemById(id: number, thenEdit = false): void {
    if (!this.auth.getAccessToken()) {
      this.showLogin = true;
      this.error = 'Sign in required to open compliance item';
      this.uiChange.notify();
      return;
    }
    this.api.getPracticeComplianceItem(id).subscribe({
      next: (item) => {
        this.selectedPracticeComplianceItem = item;
        if (thenEdit) {
          this.fillComplianceItemForm(item);
        }
        this.uiChange.notify();
      },
      error: (err) => {
        this.selectedPracticeComplianceItem = null;
        this.setError(err, 'Failed to load compliance item');
        this.uiChange.notify();
      },
    });
  }

  savePracticeComplianceItem(): void {
    const f = this.complianceItemForm;
    if (!f.code.trim() || !f.name.trim()) {
      this.error = 'Code and name are required';
      return;
    }
    this.busy = true;
    const body: Record<string, unknown> = {
      code: f.code.trim(),
      name: f.name.trim(),
      category: f.category || undefined,
      description: f.description || undefined,
      frequency: f.frequency,
      dueDayOfMonth: f.dueDayOfMonth,
      dueMonthOfYear: f.dueMonthOfYear,
      leadDays: f.leadDays,
      effectiveFrom: f.effectiveFrom || undefined,
      effectiveTo: f.effectiveTo || undefined,
      sourceRef: f.sourceRef || undefined,
      active: f.active !== false,
    };
    const req =
      f.id != null
        ? this.api.updatePracticeComplianceItem(f.id, body)
        : this.api.createPracticeComplianceItem(body);
    req.subscribe({
      next: (saved) => {
        this.busy = false;
        this.message = f.id != null ? 'Compliance item updated' : 'Compliance item saved';
        this.error = '';
        this.loadPracticeComplianceItems();
        const id = Number(saved?.['id'] ?? f.id);
        if (Number.isFinite(id)) {
          this.selectedPracticeComplianceItem = saved;
          void this.router.navigateByUrl(`/compliance/${id}`);
        } else {
          this.openComplianceDirectory();
        }
        this.uiChange.notify();
      },
      error: (err) => {
        this.busy = false;
        this.setError(err, 'Save compliance item failed');
      },
    });
  }

  requestArchivePracticeComplianceItem(item: Record<string, unknown>): void {
    this.archiveConfirmComplianceItem = item;
    this.uiChange.notify();
  }

  cancelArchivePracticeComplianceItem(): void {
    this.archiveConfirmComplianceItem = null;
    this.uiChange.notify();
  }

  confirmArchivePracticeComplianceItem(): void {
    const item = this.archiveConfirmComplianceItem;
    const id = Number(item?.['id']);
    if (!Number.isFinite(id)) {
      return;
    }
    this.busy = true;
    this.api.updatePracticeComplianceItem(id, { active: false }).subscribe({
      next: (saved) => {
        this.busy = false;
        this.message = `${saved['name'] || 'Item'} archived`;
        this.error = '';
        this.archiveConfirmComplianceItem = null;
        this.selectedPracticeComplianceItem = saved;
        this.loadPracticeComplianceItems();
        this.uiChange.notify();
      },
      error: (err) => {
        this.busy = false;
        this.setError(err, 'Archive failed');
      },
    });
  }

  restorePracticeComplianceItem(item: Record<string, unknown>): void {
    const id = Number(item?.['id']);
    if (!Number.isFinite(id)) {
      return;
    }
    this.busy = true;
    this.api.updatePracticeComplianceItem(id, { active: true }).subscribe({
      next: (saved) => {
        this.busy = false;
        this.message = `${saved['name'] || 'Item'} restored`;
        this.error = '';
        this.selectedPracticeComplianceItem = saved;
        this.loadPracticeComplianceItems();
        this.uiChange.notify();
      },
      error: (err) => {
        this.busy = false;
        this.setError(err, 'Restore failed');
      },
    });
  }

  seedPracticeCompliance(): void {
    this.busy = true;
    this.api.seedPracticeComplianceItems().subscribe({
      next: (rows) => {
        this.busy = false;
        this.practiceComplianceItems = rows || [];
        this.message = `Seeded ${this.practiceComplianceItems.length} compliance items`;
        this.loadPracticeDashboard();
        this.uiChange.notify();
      },
      error: (err) => {
        this.busy = false;
        this.setError(err, 'Seed compliance failed');
      },
    });
  }

  loadPracticeComplianceCalendar(): void {
    this.ensureComplianceCalendarMonth();
    this.api
      .practiceComplianceCalendar({
        from: this.complianceCalendarFrom || undefined,
        to: this.complianceCalendarTo || undefined,
        accountId: this.complianceCalendarAccountId ?? undefined,
        assigneeUserId: this.complianceCalendarAssignee || undefined,
      })
      .subscribe({
        next: (cal) => {
          this.practiceComplianceCalendar = cal || null;
          const events = cal?.['events'];
          this.practiceComplianceEvents = Array.isArray(events)
            ? (events as Record<string, unknown>[])
            : [];
          this.uiChange.notify();
        },
        error: () => {
          this.practiceComplianceCalendar = null;
          this.practiceComplianceEvents = [];
        },
      });
  }

  loadPracticeReminders(): void {
    this.api.listPracticeReminders().subscribe({
      next: (rows) => {
        this.practiceReminders = rows || [];
        this.uiChange.notify();
      },
      error: () => {
        this.practiceReminders = [];
      },
    });
  }

  processPracticeReminders(): void {
    this.busy = true;
    this.api.processPracticeRemindersDue().subscribe({
      next: (res) => {
        this.busy = false;
        this.message = `Processed ${res['processed'] || 0} reminder(s)`;
        this.loadPracticeReminders();
      },
      error: (err) => {
        this.busy = false;
        this.setError(err, 'Process reminders failed');
      },
    });
  }

  loadPracticeDocumentCategories(): void {
    this.api.listPracticeDocumentCategories().subscribe({
      next: (rows) => {
        this.practiceDocumentCategories = rows || [];
        this.uiChange.notify();
      },
      error: () => {
        this.practiceDocumentCategories = [];
      },
    });
  }

  seedPracticeDocumentCategories(): void {
    this.busy = true;
    this.api.seedPracticeDocumentCategories().subscribe({
      next: (rows) => {
        this.busy = false;
        this.practiceDocumentCategories = rows || [];
        this.message = 'Document categories seeded';
        this.uiChange.notify();
      },
      error: (err) => {
        this.busy = false;
        this.setError(err, 'Seed document categories failed');
      },
    });
  }

  loadPracticeClientDocuments(accountId: number): void {
    this.api.listPracticeDocuments({ accountId }).subscribe({
      next: (rows) => {
        this.practiceDocuments = rows || [];
        this.uiChange.notify();
      },
      error: () => {
        this.practiceDocuments = [];
      },
    });
    this.api.listPracticeDocumentFolders(accountId).subscribe({
      next: (rows) => {
        this.practiceDocumentFolders = rows || [];
        this.uiChange.notify();
      },
      error: () => {
        this.practiceDocumentFolders = [];
      },
    });
    this.api.listPracticeDocumentRequests(accountId).subscribe({
      next: (rows) => {
        this.practiceDocumentRequests = rows || [];
        this.uiChange.notify();
      },
      error: () => {
        /* desk may own firm-wide list */
      },
    });
    this.api.listPracticeCommunications(accountId).subscribe({
      next: (rows) => {
        this.practiceCommunications = rows || [];
        this.uiChange.notify();
      },
      error: () => {
        this.practiceCommunications = [];
      },
    });
  }

  ensurePracticeClientFolders(): void {
    const accountId = this.selectedAccount?.id;
    if (!accountId) {
      return;
    }
    this.busy = true;
    this.api.ensurePracticeFyFolders(accountId, this.documentUploadForm.fiscalYear || undefined).subscribe({
      next: (res) => {
        this.busy = false;
        const folders = res?.['folders'];
        this.practiceDocumentFolders = Array.isArray(folders)
          ? (folders as Record<string, unknown>[])
          : [];
        this.message = `FY folders ready (${res?.['fiscalYear'] || ''})`;
        this.uiChange.notify();
      },
      error: (err) => {
        this.busy = false;
        this.setError(err, 'Ensure FY folders failed');
      },
    });
  }

  uploadPracticeDocumentNote(): void {
    const accountId = this.selectedAccount?.id;
    if (!accountId || !this.documentUploadForm.textContent.trim()) {
      this.error = 'Select a client and enter document text';
      return;
    }
    this.busy = true;
    this.api
      .uploadPracticeDocumentJson({
        accountId,
        title: this.documentUploadForm.title || this.documentUploadForm.fileName,
        fileName: this.documentUploadForm.fileName || 'note.txt',
        textContent: this.documentUploadForm.textContent,
        contentType: 'text/plain',
        folderId: this.documentUploadForm.folderId,
        documentRequestId: this.documentUploadForm.documentRequestId,
        fiscalYear: this.documentUploadForm.fiscalYear || undefined,
      })
      .subscribe({
        next: () => {
          this.busy = false;
          this.message = 'Document uploaded (private vault)';
          this.documentUploadForm.textContent = '';
          this.loadPracticeClientDocuments(accountId);
          this.loadAccountDetail(accountId);
        },
        error: (err) => {
          this.busy = false;
          this.setError(err, 'Upload document failed');
        },
      });
  }

  loadPracticeDocumentVersions(id: unknown): void {
    const n = Number(id);
    if (!n) {
      return;
    }
    this.api.listPracticeDocumentVersions(n).subscribe({
      next: (rows) => {
        this.practiceDocumentVersions = rows || [];
        this.uiChange.notify();
      },
      error: (err) => this.setError(err, 'Load versions failed'),
    });
  }

  openPracticeDocumentDownload(id: unknown): void {
    const n = Number(id);
    if (!n) {
      return;
    }
    window.open(this.api.practiceDocumentDownloadUrl(n), '_blank');
  }

  openPracticeDocumentPreview(id: unknown): void {
    const n = Number(id);
    if (!n) {
      return;
    }
    window.open(this.api.practiceDocumentPreviewUrl(n), '_blank');
  }

  loadPracticeDocumentRequests(): void {
    // Directory chips filter client-side; avoid double-filtering with server status.
    this.api.listPracticeDocumentRequests(undefined, undefined).subscribe({
      next: (rows) => {
        this.practiceDocumentRequests = rows || [];
        this.uiChange.notify();
      },
      error: () => {
        this.practiceDocumentRequests = [];
      },
    });
  }

  filteredPracticeDocumentRequests(): Record<string, unknown>[] {
    const q = (this.docsListQuery || '').trim().toLowerCase();
    const status = (this.docsStatusFilter || '').trim().toUpperCase();
    return this.practiceDocumentRequests.filter((r) => {
      const st = String(r['status'] || 'REQUESTED').toUpperCase();
      if (status === 'ALL') {
        // keep
      } else if (status === 'REJECTED') {
        if (st !== 'REJECTED') {
          return false;
        }
      } else if (status === 'RECEIVED') {
        if (st !== 'RECEIVED' && st !== 'PARTIALLY_RECEIVED') {
          return false;
        }
      } else if (status) {
        if (st !== status) {
          return false;
        }
      } else if (st === 'REJECTED') {
        return false;
      }
      if (!q) {
        return true;
      }
      const hay = [
        r['title'],
        r['description'],
        r['fiscalYear'],
        r['status'],
        this.accountName(r['accountId'] as number),
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();
      return hay.includes(q);
    });
  }

  docsStatusCounts(): Record<string, number> {
    const counts: Record<string, number> = {
      TOTAL: this.practiceDocumentRequests.length,
      REQUESTED: 0,
      PARTIALLY_RECEIVED: 0,
      RECEIVED: 0,
      VERIFIED: 0,
      REJECTED: 0,
    };
    for (const r of this.practiceDocumentRequests) {
      const st = String(r['status'] || 'REQUESTED').toUpperCase();
      if (counts[st] != null) {
        counts[st]++;
      }
    }
    return counts;
  }

  openDocsDirectory(): void {
    this.archiveConfirmDocumentRequest = null;
    void this.router.navigate(['/documents']);
  }

  openDocsCreate(): void {
    this.resetDocumentRequestForm();
    void this.router.navigate(['/documents/new']);
  }

  openDocsRequest(request: Record<string, unknown> | { id: unknown }): void {
    const id = Number(request?.['id']);
    if (!Number.isFinite(id)) {
      return;
    }
    void this.router.navigateByUrl(`/documents/${id}`);
  }

  openDocsEdit(request: Record<string, unknown>): void {
    const id = Number(request?.['id']);
    if (!Number.isFinite(id)) {
      return;
    }
    this.fillDocumentRequestForm(request);
    void this.router.navigateByUrl(`/documents/${id}/edit`);
  }

  resetDocumentRequestForm(): void {
    this.documentRequestForm = {
      id: null,
      title: '',
      accountId: null,
      fiscalYear: '',
      dueDate: '',
      description: '',
    };
  }

  fillDocumentRequestForm(request: Record<string, unknown>): void {
    this.documentRequestForm = {
      id: Number(request['id']) || null,
      title: String(request['title'] || ''),
      accountId: request['accountId'] != null ? Number(request['accountId']) : null,
      fiscalYear: String(request['fiscalYear'] || ''),
      dueDate: String(request['dueDate'] || ''),
      description: String(request['description'] || ''),
    };
  }

  loadPracticeDocumentRequestById(id: number, thenEdit = false): void {
    if (!this.auth.getAccessToken()) {
      this.showLogin = true;
      this.error = 'Sign in required to open document request';
      this.uiChange.notify();
      return;
    }
    this.api.getPracticeDocumentRequest(id).subscribe({
      next: (request) => {
        this.selectedPracticeDocumentRequest = request;
        if (thenEdit) {
          this.fillDocumentRequestForm(request);
        }
        this.uiChange.notify();
      },
      error: (err) => {
        this.selectedPracticeDocumentRequest = null;
        this.setError(err, 'Failed to load document request');
        this.uiChange.notify();
      },
    });
  }

  savePracticeDocumentRequest(): void {
    const f = this.documentRequestForm;
    if (!f.title.trim() || !f.accountId) {
      this.error = 'Title and client are required';
      return;
    }
    this.busy = true;
    const body: Record<string, unknown> = {
      title: f.title.trim(),
      accountId: f.accountId,
      fiscalYear: f.fiscalYear || undefined,
      dueDate: f.dueDate || undefined,
      description: f.description || undefined,
    };
    if (f.id != null) {
      this.api.updatePracticeDocumentRequest(f.id, body).subscribe({
        next: (saved) => {
          this.busy = false;
          this.message = 'Document request updated';
          this.error = '';
          this.selectedPracticeDocumentRequest = saved;
          this.loadPracticeDocumentRequests();
          void this.router.navigateByUrl(`/documents/${f.id}`);
          this.uiChange.notify();
        },
        error: (err) => {
          this.busy = false;
          this.setError(err, 'Update document request failed');
        },
      });
      return;
    }
    this.api.createPracticeDocumentRequest(body).subscribe({
      next: (saved) => {
        this.busy = false;
        this.message = 'Document request created';
        this.error = '';
        this.loadPracticeDocumentRequests();
        this.loadPracticeNotifications();
        if (this.selectedAccount?.id === f.accountId) {
          this.loadPracticeClientDocuments(f.accountId);
        }
        const id = Number(saved?.['id']);
        if (Number.isFinite(id)) {
          this.selectedPracticeDocumentRequest = saved;
          void this.router.navigateByUrl(`/documents/${id}`);
        } else {
          this.openDocsDirectory();
        }
        this.uiChange.notify();
      },
      error: (err) => {
        this.busy = false;
        this.setError(err, 'Create document request failed');
      },
    });
  }

  /** @deprecated Prefer savePracticeDocumentRequest + dedicated routes. */
  createPracticeDocumentRequest(): void {
    this.savePracticeDocumentRequest();
  }

  requestArchivePracticeDocumentRequest(request: Record<string, unknown>): void {
    this.archiveConfirmDocumentRequest = request;
    this.uiChange.notify();
  }

  cancelArchivePracticeDocumentRequest(): void {
    this.archiveConfirmDocumentRequest = null;
    this.uiChange.notify();
  }

  confirmArchivePracticeDocumentRequest(): void {
    const request = this.archiveConfirmDocumentRequest;
    const id = Number(request?.['id']);
    if (!Number.isFinite(id)) {
      return;
    }
    this.busy = true;
    this.api
      .transitionPracticeDocumentRequest(id, {
        status: 'REJECTED',
        rejectionReason: 'Archived from Docs desk',
      })
      .subscribe({
        next: (saved) => {
          this.busy = false;
          this.message = `${saved['title'] || 'Request'} archived (REJECTED)`;
          this.error = '';
          this.archiveConfirmDocumentRequest = null;
          this.selectedPracticeDocumentRequest = saved;
          this.loadPracticeDocumentRequests();
          this.loadPracticeNotifications();
          this.uiChange.notify();
        },
        error: (err) => {
          this.busy = false;
          this.setError(err, 'Archive failed');
        },
      });
  }

  transitionPracticeDocumentRequest(id: unknown, status: string): void {
    const n = Number(id);
    if (!n) {
      return;
    }
    this.busy = true;
    this.api
      .transitionPracticeDocumentRequest(n, {
        status,
        verifiedBy: status === 'VERIFIED' ? 'desk' : undefined,
        rejectionReason: status === 'REJECTED' ? 'Incomplete pack' : undefined,
      })
      .subscribe({
        next: (saved) => {
          this.busy = false;
          this.message = `Request → ${status}`;
          this.selectedPracticeDocumentRequest = saved;
          this.loadPracticeDocumentRequests();
          this.loadPracticeNotifications();
          if (this.selectedAccount?.id) {
            this.loadPracticeClientDocuments(this.selectedAccount.id);
          }
          this.uiChange.notify();
        },
        error: (err) => {
          this.busy = false;
          this.setError(err, 'Transition request failed');
        },
      });
  }

  createPracticeCommunication(): void {
    const accountId = this.selectedAccount?.id;
    if (!accountId) {
      this.error = 'Select a client first';
      return;
    }
    const f = this.communicationForm;
    this.busy = true;
    this.api
      .createPracticeCommunication({
        accountId,
        channel: f.channel,
        direction: f.direction,
        subject: f.subject || undefined,
        body: f.body || undefined,
        followUpAt: f.followUpAt ? new Date(f.followUpAt).toISOString() : undefined,
        createdBy: 'desk',
      })
      .subscribe({
        next: () => {
          this.busy = false;
          this.message = 'Communication logged';
          this.communicationForm = {
            channel: 'NOTE',
            direction: 'INTERNAL',
            subject: '',
            body: '',
            followUpAt: '',
          };
          this.loadPracticeClientDocuments(accountId);
          this.loadPracticeNotifications();
        },
        error: (err) => {
          this.busy = false;
          this.setError(err, 'Log communication failed');
        },
      });
  }

  loadPracticeNotifications(): void {
    this.api.listPracticeNotifications().subscribe({
      next: (rows) => {
        this.practiceNotifications = rows || [];
        this.uiChange.notify();
      },
      error: () => {
        this.practiceNotifications = [];
      },
    });
    this.api.practiceNotificationSummary().subscribe({
      next: (s) => {
        this.practiceNotificationSummary = s || null;
        this.uiChange.notify();
      },
      error: () => {
        this.practiceNotificationSummary = null;
      },
    });
  }

  markPracticeNotificationRead(id: unknown): void {
    const n = Number(id);
    if (!n) {
      return;
    }
    this.api.markPracticeNotificationRead(n).subscribe({
      next: () => this.loadPracticeNotifications(),
      error: (err) => this.setError(err, 'Mark read failed'),
    });
  }

  loadPracticeFinanceDesk(): void {
    this.loadPracticeInvoices();
    this.loadPracticeExpenses();
    this.loadPracticeExpenseCategories();
    this.loadPracticeTaxRates();
    this.loadPracticeReceivables();
  }

  loadPracticeMisDesk(): void {
    this.loadPracticeEmployees();
    this.loadPracticeWorkload();
    this.loadPracticeTimesheets();
    this.loadPracticeProfitability();
    this.loadPracticeExceptions();
    this.loadPracticePartnerBriefing();
  }

  loadPracticePortalDesk(): void {
    this.api.portalMe().subscribe({
      next: (me) => {
        this.portalMe = me || null;
        this.uiChange.notify();
      },
      error: (err) => {
        this.portalMe = null;
        this.setError(err, 'Portal profile requires an active portal-user link for X-User-Id');
      },
    });
    this.api.portalInvoices().subscribe({
      next: (rows) => {
        this.portalInvoices = rows || [];
        this.uiChange.notify();
      },
      error: () => (this.portalInvoices = []),
    });
    this.api.portalPayments().subscribe({
      next: (rows) => {
        this.portalPayments = rows || [];
        this.uiChange.notify();
      },
      error: () => (this.portalPayments = []),
    });
    this.api.portalAssignments().subscribe({
      next: (rows) => {
        this.portalAssignments = rows || [];
        this.uiChange.notify();
      },
      error: () => (this.portalAssignments = []),
    });
    this.api.portalDocuments().subscribe({
      next: (rows) => {
        this.portalDocuments = rows || [];
        this.uiChange.notify();
      },
      error: () => (this.portalDocuments = []),
    });
    this.api.portalDocumentRequests().subscribe({
      next: (rows) => {
        this.portalDocumentRequests = rows || [];
        this.uiChange.notify();
      },
      error: () => (this.portalDocumentRequests = []),
    });
  }

  portalSummaryCounts(): Record<string, number> {
    const openReq = this.portalDocumentRequests.filter((r) => {
      const st = String(r['status'] || '').toUpperCase();
      return st === 'REQUESTED' || st === 'PARTIALLY_RECEIVED';
    }).length;
    const openAsg = this.portalAssignments.filter((a) => {
      const st = String(a['status'] || '').toUpperCase();
      return st !== 'COMPLETED' && st !== 'DELIVERED' && st !== 'CANCELLED';
    }).length;
    const unpaid = this.portalInvoices.filter((inv) => {
      const st = String(inv['status'] || '').toUpperCase();
      return st === 'ISSUED' || st === 'PARTIAL';
    }).length;
    return {
      openRequests: openReq,
      openAssignments: openAsg,
      unpaidInvoices: unpaid,
      vaultDocs: this.portalDocuments.length,
    };
  }

  portalRequestStatusCounts(): Record<string, number> {
    const counts: Record<string, number> = {
      TOTAL: this.portalDocumentRequests.length,
      REQUESTED: 0,
      PARTIALLY_RECEIVED: 0,
      RECEIVED: 0,
      VERIFIED: 0,
      REJECTED: 0,
    };
    for (const r of this.portalDocumentRequests) {
      const st = String(r['status'] || 'REQUESTED').toUpperCase();
      if (counts[st] != null) {
        counts[st]++;
      }
    }
    return counts;
  }

  filteredPortalDocumentRequests(): Record<string, unknown>[] {
    const q = this.portalRequestListQuery.trim().toLowerCase();
    const filter = this.portalRequestStatusFilter;
    return this.portalDocumentRequests.filter((r) => {
      const st = String(r['status'] || '').toUpperCase();
      if (filter === '') {
        if (st === 'VERIFIED' || st === 'REJECTED') {
          return false;
        }
      } else if (filter !== 'ALL' && st !== filter) {
        return false;
      }
      if (!q) {
        return true;
      }
      const hay = [r['title'], r['status'], r['dueDate'], r['fiscalYear'], r['description']]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();
      return hay.includes(q);
    });
  }

  resetPortalUploadForm(): void {
    this.portalUploadForm = { title: '', fileName: 'upload.txt', textContent: '' };
  }

  portalUploadDocument(): void {
    if (!this.portalUploadForm.title.trim()) {
      this.error = 'Title required';
      return;
    }
    this.busy = true;
    this.api
      .portalUploadDocument({
        title: this.portalUploadForm.title.trim(),
        fileName: this.portalUploadForm.fileName || 'upload.txt',
        textContent: this.portalUploadForm.textContent || '',
      })
      .subscribe({
        next: () => {
          this.busy = false;
          this.message = 'Document uploaded to vault';
          this.resetPortalUploadForm();
          this.loadPracticePortalDesk();
        },
        error: (err) => {
          this.busy = false;
          this.setError(err, 'Portal upload failed');
        },
      });
  }

  loadPracticeAdvancedDesk(): void {
    this.loadPracticeBranches();
    this.loadPracticePortalUsers();
    this.loadPracticeAiProposals();
    this.loadPracticeIntegrations();
    this.loadPracticeAudit();
    this.loadFirmProfile();
  }

  loadFirmProfile(): void {
    this.api.practiceFirm().subscribe({
      next: (firm) => {
        this.firmProfile = firm || null;
        this.firmProfileForm = {
          name: String(firm?.['name'] || ''),
          legalName: String(firm?.['legalName'] || firm?.['name'] || ''),
          firmGstin: String(firm?.['firmGstin'] || ''),
          firmPan: String(firm?.['firmPan'] || ''),
          firmStateCode: String(firm?.['firmStateCode'] || ''),
          firmAddress: String(firm?.['firmAddress'] || ''),
          addressLine1: String(firm?.['addressLine1'] || ''),
          city: String(firm?.['city'] || ''),
          pincode: String(firm?.['pincode'] || ''),
          firmPhone: String(firm?.['firmPhone'] || ''),
          firmEmail: String(firm?.['firmEmail'] || ''),
          logoUrl: String(firm?.['logoUrl'] || ''),
          bankName: String(firm?.['bankName'] || ''),
          bankAccountName: String(firm?.['bankAccountName'] || ''),
          bankAccountNumber: String(firm?.['bankAccountNumber'] || ''),
          bankIfsc: String(firm?.['bankIfsc'] || ''),
          bankUpi: String(firm?.['bankUpi'] || ''),
          invoiceFooter: String(firm?.['invoiceFooter'] || ''),
          signatureLabel: String(firm?.['signatureLabel'] || ''),
        };
        this.uiChange.notify();
      },
      error: () => {
        this.firmProfile = null;
      },
    });
  }

  saveFirmProfile(): void {
    const body: Record<string, unknown> = {};
    const f = this.firmProfileForm;
    const put = (key: string, val: string) => {
      const t = (val || '').trim();
      body[key] = t;
    };
    put('name', f.name || f.legalName);
    put('legalName', f.legalName || f.name);
    put('firmGstin', f.firmGstin);
    put('firmPan', f.firmPan);
    put('firmStateCode', f.firmStateCode);
    put('firmAddress', f.firmAddress);
    put('addressLine1', f.addressLine1);
    put('city', f.city);
    put('pincode', f.pincode);
    put('firmPhone', f.firmPhone);
    put('firmEmail', f.firmEmail);
    put('logoUrl', f.logoUrl);
    put('bankName', f.bankName);
    put('bankAccountName', f.bankAccountName);
    put('bankAccountNumber', f.bankAccountNumber);
    put('bankIfsc', f.bankIfsc);
    put('bankUpi', f.bankUpi);
    put('invoiceFooter', f.invoiceFooter);
    put('signatureLabel', f.signatureLabel);
    this.busy = true;
    this.api.updatePracticeFirm(body).subscribe({
      next: (firm) => {
        this.busy = false;
        this.firmProfile = firm || null;
        this.message = 'Firm letterhead saved — used on tax invoices';
        this.error = '';
        this.bootstrapSession();
        this.uiChange.notify();
      },
      error: (err) => {
        this.busy = false;
        this.setError(err, 'Save firm profile failed');
      },
    });
  }

  outstandingInvoices(): Record<string, unknown>[] {
    return (this.practiceInvoices || [])
      .filter((inv) => {
        const status = String(inv['status'] || '');
        const outstanding = Number(inv['outstandingAmount'] || 0);
        return outstanding > 0 && status !== 'CANCELLED' && status !== 'DRAFT' && status !== 'PAID';
      })
      .slice(0, 8);
  }

  upcomingComplianceEvents(): Record<string, unknown>[] {
    const events = this.practiceComplianceEvents || [];
    return events.slice(0, 8);
  }

  loadPracticeBranches(): void {
    this.api.listPracticeBranches().subscribe({
      next: (rows) => {
        this.practiceBranches = rows || [];
        this.uiChange.notify();
      },
      error: () => (this.practiceBranches = []),
    });
  }

  createPracticeBranch(): void {
    if (!this.branchForm.code.trim() || !this.branchForm.name.trim()) {
      this.error = 'Branch code and name required';
      return;
    }
    this.busy = true;
    this.api
      .createPracticeBranch({
        code: this.branchForm.code.trim(),
        name: this.branchForm.name.trim(),
        city: this.branchForm.city || null,
        stateCode: this.branchForm.stateCode || null,
      })
      .subscribe({
        next: () => {
          this.busy = false;
          this.message = 'Branch saved';
          this.branchForm = { code: '', name: '', city: '', stateCode: '' };
          this.loadPracticeBranches();
        },
        error: (err) => {
          this.busy = false;
          this.setError(err, 'Create branch failed');
        },
      });
  }

  deletePracticeBranch(id: unknown): void {
    const n = Number(id);
    if (!n) {
      return;
    }
    this.api.deletePracticeBranch(n).subscribe({
      next: () => {
        this.message = 'Branch deleted';
        this.loadPracticeBranches();
      },
      error: (err) => this.setError(err, 'Delete branch failed'),
    });
  }

  loadPracticePortalUsers(): void {
    this.api.listPracticePortalUsers().subscribe({
      next: (rows) => {
        this.practicePortalUsers = rows || [];
        this.uiChange.notify();
      },
      error: () => (this.practicePortalUsers = []),
    });
  }

  linkPracticePortalUser(): void {
    if (!this.portalLinkForm.accountId || !this.portalLinkForm.userId.trim()) {
      this.error = 'accountId and userId required';
      return;
    }
    this.busy = true;
    this.api
      .linkPracticePortalUser({
        accountId: this.portalLinkForm.accountId,
        userId: this.portalLinkForm.userId.trim(),
        displayName: this.portalLinkForm.displayName || null,
      })
      .subscribe({
        next: () => {
          this.busy = false;
          this.message = 'Portal user linked';
          this.portalLinkForm = { accountId: null, userId: '', displayName: '' };
          this.loadPracticePortalUsers();
        },
        error: (err) => {
          this.busy = false;
          this.setError(err, 'Link portal user failed');
        },
      });
  }

  unlinkPracticePortalUser(id: unknown): void {
    const n = Number(id);
    if (!n) {
      return;
    }
    this.api.unlinkPracticePortalUser(n).subscribe({
      next: () => {
        this.message = 'Portal user unlinked';
        this.loadPracticePortalUsers();
      },
      error: (err) => this.setError(err, 'Unlink failed'),
    });
  }

  loadPracticeAiProposals(): void {
    this.api.listPracticeAiProposals().subscribe({
      next: (rows) => {
        this.practiceAiProposals = rows || [];
        this.uiChange.notify();
      },
      error: () => (this.practiceAiProposals = []),
    });
  }

  runPracticeAiSearch(): void {
    if (!this.aiSearchQ.trim()) {
      this.error = 'Search query required';
      return;
    }
    this.busy = true;
    this.api.practiceAiSearch(this.aiSearchQ.trim()).subscribe({
      next: (res) => {
        this.busy = false;
        this.aiSearchResult = res || null;
        this.uiChange.notify();
      },
      error: (err) => {
        this.busy = false;
        this.setError(err, 'AI search failed');
      },
    });
  }

  runPracticeAiSummarize(): void {
    if (!this.aiSummarizeAccountId) {
      this.error = 'Account id required';
      return;
    }
    this.busy = true;
    this.api.practiceAiSummarize(this.aiSummarizeAccountId).subscribe({
      next: (res) => {
        this.busy = false;
        this.aiSummarizeResult = res || null;
        this.uiChange.notify();
      },
      error: (err) => {
        this.busy = false;
        this.setError(err, 'AI summarize failed');
      },
    });
  }

  proposePracticeAi(): void {
    this.busy = true;
    this.api
      .practiceAiPropose({
        proposalType: this.aiProposeForm.proposalType,
        accountId: this.aiProposeForm.accountId,
        title: this.aiProposeForm.title || undefined,
        summary: this.aiProposeForm.summary || undefined,
        draftPayload: {
          body: this.aiProposeForm.summary || this.aiProposeForm.title || 'AI draft note',
          subject: this.aiProposeForm.title || 'AI draft',
        },
      })
      .subscribe({
        next: () => {
          this.busy = false;
          this.message = 'AI proposal created (draft only — confirm to apply safe types)';
          this.aiProposeForm = {
            proposalType: 'DRAFT_NOTE',
            accountId: null,
            title: '',
            summary: '',
          };
          this.loadPracticeAiProposals();
          this.loadPracticeAudit();
        },
        error: (err) => {
          this.busy = false;
          this.setError(err, 'AI propose failed');
        },
      });
  }

  confirmPracticeAiProposal(id: unknown): void {
    const n = Number(id);
    if (!n) {
      return;
    }
    this.busy = true;
    this.api.confirmPracticeAiProposal(n).subscribe({
      next: (res) => {
        this.busy = false;
        this.message = res?.['applied']
          ? 'Confirmed and applied (safe draft only)'
          : 'Confirmed (marker/ack — no filing or payment mutation)';
        this.loadPracticeAiProposals();
        this.loadPracticeAudit();
      },
      error: (err) => {
        this.busy = false;
        this.setError(err, 'AI confirm failed');
      },
    });
  }

  rejectPracticeAiProposal(id: unknown): void {
    const n = Number(id);
    if (!n) {
      return;
    }
    this.api.rejectPracticeAiProposal(n, { reason: 'Rejected from Advanced desk' }).subscribe({
      next: () => {
        this.message = 'AI proposal rejected';
        this.loadPracticeAiProposals();
        this.loadPracticeAudit();
      },
      error: (err) => this.setError(err, 'AI reject failed'),
    });
  }

  loadPracticeIntegrations(): void {
    this.api.practiceIntegrations().subscribe({
      next: (res) => {
        this.practiceIntegrations = res || null;
        this.uiChange.notify();
      },
      error: () => (this.practiceIntegrations = null),
    });
  }

  togglePracticeIntegration(row: Record<string, unknown>): void {
    const code = String(row['integrationCode'] || '');
    if (!code) {
      return;
    }
    this.api
      .upsertPracticeIntegration({
        integrationCode: code,
        enabled: !row['enabled'],
        configured: !!row['configured'],
        secretRef: row['secretPresent'] ? 'server-ref-masked' : '',
      })
      .subscribe({
        next: () => {
          this.message = `${code} updated (stub — no live calls)`;
          this.loadPracticeIntegrations();
          this.loadPracticeAudit();
        },
        error: (err) => this.setError(err, 'Integration update failed'),
      });
  }

  loadPracticeAudit(): void {
    this.api.listPracticeAudit({ limit: 50 }).subscribe({
      next: (rows) => {
        this.practiceAuditEvents = rows || [];
        this.uiChange.notify();
      },
      error: () => (this.practiceAuditEvents = []),
    });
  }

  loadPracticeEmployees(): void {
    // activeOnly=false so ARCHIVED chip can include soft-archived staff
    this.api.listPracticeEmployees(false, this.clientBranchFilterId ?? undefined).subscribe({
      next: (rows) => {
        this.practiceEmployees = rows || [];
        this.uiChange.notify();
      },
      error: () => {
        this.practiceEmployees = [];
      },
    });
  }

  filteredPracticeEmployees(): Record<string, unknown>[] {
    const q = this.misEmployeeListQuery.trim().toLowerCase();
    const filter = this.misEmployeeStatusFilter;
    return this.practiceEmployees.filter((e) => {
      const active = e['active'] !== false;
      if (filter === '') {
        if (!active) {
          return false;
        }
      } else if (filter === 'ACTIVE') {
        if (!active) {
          return false;
        }
      } else if (filter === 'ARCHIVED') {
        if (active) {
          return false;
        }
      }
      if (!q) {
        return true;
      }
      const hay = [e['displayName'], e['email'], e['roleCode'], e['userId'], e['skills']]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();
      return hay.includes(q);
    });
  }

  misEmployeeStatusCounts(): Record<string, number> {
    const counts: Record<string, number> = {
      TOTAL: this.practiceEmployees.length,
      ACTIVE: 0,
      ARCHIVED: 0,
    };
    for (const e of this.practiceEmployees) {
      if (e['active'] === false) {
        counts['ARCHIVED']++;
      } else {
        counts['ACTIVE']++;
      }
    }
    return counts;
  }

  openMisDirectory(): void {
    this.archiveConfirmEmployee = null;
    void this.router.navigate(['/mis']);
  }

  openMisEmployeeCreate(): void {
    this.resetEmployeeForm();
    void this.router.navigate(['/mis/employees/new']);
  }

  openMisTimesheetCreate(): void {
    void this.router.navigate(['/mis/timesheets/new']);
  }

  openMisEmployee(employee: Record<string, unknown> | { id: unknown }): void {
    const id = Number(employee?.['id']);
    if (!Number.isFinite(id)) {
      return;
    }
    void this.router.navigateByUrl(`/mis/employees/${id}`);
  }

  openMisEmployeeEdit(employee: Record<string, unknown>): void {
    const id = Number(employee?.['id']);
    if (!Number.isFinite(id)) {
      return;
    }
    this.fillEmployeeForm(employee);
    void this.router.navigateByUrl(`/mis/employees/${id}/edit`);
  }

  resetEmployeeForm(): void {
    this.employeeForm = {
      id: null,
      displayName: '',
      userId: '',
      email: '',
      roleCode: 'EXECUTIVE',
      skills: '',
      costRatePerHour: 500,
      capacityHoursWeek: 40,
    };
  }

  fillEmployeeForm(employee: Record<string, unknown>): void {
    this.employeeForm = {
      id: Number(employee['id']) || null,
      displayName: String(employee['displayName'] || ''),
      userId: String(employee['userId'] || ''),
      email: String(employee['email'] || ''),
      roleCode: String(employee['roleCode'] || 'EXECUTIVE'),
      skills: String(employee['skills'] || ''),
      costRatePerHour:
        employee['costRatePerHour'] != null ? Number(employee['costRatePerHour']) : 500,
      capacityHoursWeek:
        employee['capacityHoursWeek'] != null ? Number(employee['capacityHoursWeek']) : 40,
    };
  }

  loadPracticeEmployeeById(id: number, thenEdit = false): void {
    if (!this.auth.getAccessToken()) {
      this.showLogin = true;
      this.error = 'Sign in required to open employee';
      this.uiChange.notify();
      return;
    }
    this.api.getPracticeEmployee(id).subscribe({
      next: (employee) => {
        this.selectedPracticeEmployee = employee;
        if (thenEdit) {
          this.fillEmployeeForm(employee);
        }
        this.uiChange.notify();
      },
      error: (err) => {
        this.selectedPracticeEmployee = null;
        this.setError(err, 'Failed to load employee');
        this.uiChange.notify();
      },
    });
  }

  savePracticeEmployee(): void {
    const f = this.employeeForm;
    if (!f.displayName.trim()) {
      this.error = 'Employee name is required';
      return;
    }
    this.busy = true;
    const body: Record<string, unknown> = {
      displayName: f.displayName.trim(),
      userId: f.userId || undefined,
      email: f.email || undefined,
      roleCode: f.roleCode,
      skills: f.skills || undefined,
      costRatePerHour: f.costRatePerHour ?? 500,
      capacityHoursWeek: f.capacityHoursWeek ?? 40,
    };
    if (f.id != null) {
      this.api.updatePracticeEmployee(f.id, body).subscribe({
        next: (saved) => {
          this.busy = false;
          this.message = 'Employee updated';
          this.error = '';
          this.selectedPracticeEmployee = saved;
          this.loadPracticeMisDesk();
          void this.router.navigateByUrl(`/mis/employees/${f.id}`);
          this.uiChange.notify();
        },
        error: (err) => {
          this.busy = false;
          this.setError(err, 'Update employee failed');
        },
      });
      return;
    }
    this.api.createPracticeEmployee(body).subscribe({
      next: (saved) => {
        this.busy = false;
        this.message = 'Employee saved';
        this.error = '';
        this.loadPracticeMisDesk();
        this.loadPracticeDashboard();
        const id = Number(saved?.['id']);
        if (Number.isFinite(id)) {
          this.selectedPracticeEmployee = saved;
          void this.router.navigateByUrl(`/mis/employees/${id}`);
        } else {
          this.openMisDirectory();
        }
        this.uiChange.notify();
      },
      error: (err) => {
        this.busy = false;
        this.setError(err, 'Save employee failed');
      },
    });
  }

  /** @deprecated Prefer savePracticeEmployee + dedicated routes. */
  createPracticeEmployee(): void {
    this.savePracticeEmployee();
  }

  requestArchivePracticeEmployee(employee: Record<string, unknown>): void {
    this.archiveConfirmEmployee = employee;
    this.uiChange.notify();
  }

  cancelArchivePracticeEmployee(): void {
    this.archiveConfirmEmployee = null;
    this.uiChange.notify();
  }

  confirmArchivePracticeEmployee(): void {
    const employee = this.archiveConfirmEmployee;
    const id = Number(employee?.['id']);
    if (!Number.isFinite(id)) {
      return;
    }
    this.busy = true;
    this.api.updatePracticeEmployee(id, { active: false }).subscribe({
      next: (saved) => {
        this.busy = false;
        this.message = `${saved['displayName'] || 'Employee'} archived`;
        this.error = '';
        this.archiveConfirmEmployee = null;
        this.selectedPracticeEmployee = saved;
        this.loadPracticeMisDesk();
        this.uiChange.notify();
      },
      error: (err) => {
        this.busy = false;
        this.setError(err, 'Archive failed');
      },
    });
  }

  restorePracticeEmployee(employee: Record<string, unknown>): void {
    const id = Number(employee?.['id']);
    if (!Number.isFinite(id)) {
      return;
    }
    this.busy = true;
    this.api.updatePracticeEmployee(id, { active: true }).subscribe({
      next: (saved) => {
        this.busy = false;
        this.message = `${saved['displayName'] || 'Employee'} restored`;
        this.error = '';
        this.selectedPracticeEmployee = saved;
        this.loadPracticeMisDesk();
        this.uiChange.notify();
      },
      error: (err) => {
        this.busy = false;
        this.setError(err, 'Restore failed');
      },
    });
  }

  loadPracticeWorkload(): void {
    this.api.practiceEmployeeWorkload().subscribe({
      next: (rows) => {
        this.practiceWorkload = rows || [];
        this.uiChange.notify();
      },
      error: () => {
        this.practiceWorkload = [];
      },
    });
  }

  loadPracticeTimesheets(): void {
    this.api.listPracticeTimesheets().subscribe({
      next: (rows) => {
        this.practiceTimesheets = rows || [];
        this.uiChange.notify();
      },
      error: () => {
        this.practiceTimesheets = [];
      },
    });
  }

  loadPracticeProfitability(): void {
    this.api
      .practiceProfitability({
        from: this.misFrom || undefined,
        to: this.misTo || undefined,
      })
      .subscribe({
        next: (p) => {
          this.practiceProfitability = p || null;
          this.uiChange.notify();
        },
        error: () => {
          this.practiceProfitability = null;
        },
      });
  }

  loadPracticeExceptions(): void {
    this.api.practiceExceptions().subscribe({
      next: (e) => {
        this.practiceExceptions = e || null;
        this.uiChange.notify();
      },
      error: () => {
        this.practiceExceptions = null;
      },
    });
  }

  loadPracticePartnerBriefing(): void {
    this.api.practicePartnerBriefing().subscribe({
      next: (b) => {
        this.practicePartnerBriefing = b || null;
        this.uiChange.notify();
      },
      error: () => {
        this.practicePartnerBriefing = null;
      },
    });
  }

  createPracticeTimesheet(): void {
    const f = this.timesheetForm;
    if (!f.employeeId || !f.accountId || f.hours == null) {
      this.error = 'Employee, client, and hours are required';
      return;
    }
    this.busy = true;
    this.api
      .createPracticeTimesheet({
        employeeId: f.employeeId,
        accountId: f.accountId,
        assignmentId: f.assignmentId || undefined,
        workDate: f.workDate || undefined,
        hours: f.hours,
        billable: f.billable,
        description: f.description || undefined,
      })
      .subscribe({
        next: () => {
          this.busy = false;
          this.message = 'Timesheet draft saved';
          this.timesheetForm = {
            employeeId: f.employeeId,
            accountId: f.accountId,
            assignmentId: null,
            workDate: '',
            hours: null,
            billable: true,
            description: '',
          };
          this.loadPracticeTimesheets();
          this.loadPracticeWorkload();
          this.openMisDirectory();
        },
        error: (err) => {
          this.busy = false;
          this.setError(err, 'Save timesheet failed');
        },
      });
  }

  submitPracticeTimesheet(id: number): void {
    this.busy = true;
    this.api.submitPracticeTimesheet(id).subscribe({
      next: () => {
        this.busy = false;
        this.message = 'Timesheet submitted';
        this.loadPracticeTimesheets();
        this.loadPracticeWorkload();
      },
      error: (err) => {
        this.busy = false;
        this.setError(err, 'Submit timesheet failed');
      },
    });
  }

  approvePracticeTimesheet(id: number): void {
    this.busy = true;
    this.api.approvePracticeTimesheet(id, {}).subscribe({
      next: () => {
        this.busy = false;
        this.message = 'Timesheet approved';
        this.loadPracticeTimesheets();
        this.loadPracticeProfitability();
        this.loadPracticeWorkload();
        this.loadPracticeDashboard();
      },
      error: (err) => {
        this.busy = false;
        this.setError(err, 'Approve timesheet failed');
      },
    });
  }

  rejectPracticeTimesheet(id: number): void {
    this.busy = true;
    this.api.rejectPracticeTimesheet(id, { reason: 'Rejected from MIS desk' }).subscribe({
      next: () => {
        this.busy = false;
        this.message = 'Timesheet rejected';
        this.loadPracticeTimesheets();
      },
      error: (err) => {
        this.busy = false;
        this.setError(err, 'Reject timesheet failed');
      },
    });
  }

  suggestPracticeAssignee(): void {
    this.busy = true;
    this.api.suggestPracticeAssignee({ skills: 'GST,ROC,Audit' }).subscribe({
      next: (s) => {
        this.busy = false;
        this.practiceAssigneeSuggestion = s || null;
        this.message = 'Assignee suggestion ready';
        this.uiChange.notify();
      },
      error: (err) => {
        this.busy = false;
        this.setError(err, 'Suggest assignee failed');
      },
    });
  }

  exportPracticeMis(report: string): void {
    this.busy = true;
    this.api.exportPracticeMisCsv(report, this.misFrom || undefined, this.misTo || undefined).subscribe({
      next: (blob) => {
        this.busy = false;
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `practice-${report}.csv`;
        a.click();
        URL.revokeObjectURL(url);
        this.message = `${report} CSV downloaded`;
      },
      error: (err) => {
        this.busy = false;
        this.setError(err, 'Export failed');
      },
    });
  }

  loadPracticeReceivables(): void {
    this.api.practiceReceivablesSummary().subscribe({
      next: (s) => {
        this.practiceReceivablesSummary = s || null;
        this.uiChange.notify();
      },
      error: () => {
        this.practiceReceivablesSummary = null;
      },
    });
    this.api.practiceReceivablesAgeing().subscribe({
      next: (a) => {
        this.practiceReceivablesAgeing = a || null;
        this.uiChange.notify();
      },
      error: () => {
        this.practiceReceivablesAgeing = null;
      },
    });
  }

  loadPracticeTaxRates(): void {
    this.api.listPracticeTaxRates().subscribe({
      next: (rows) => {
        this.practiceTaxRates = rows || [];
        this.uiChange.notify();
      },
      error: () => {
        this.practiceTaxRates = [];
      },
    });
  }

  seedPracticeTaxRates(): void {
    this.busy = true;
    this.api.seedPracticeTaxRates().subscribe({
      next: (rows) => {
        this.busy = false;
        this.practiceTaxRates = rows || [];
        this.message = 'SAC tax rates seeded';
        this.uiChange.notify();
      },
      error: (err) => {
        this.busy = false;
        this.setError(err, 'Seed tax rates failed');
      },
    });
  }

  loadPracticeInvoices(accountId?: number): void {
    // Load full set for client-side chips (do not pass status — Working hides CANCELLED locally)
    this.api.listPracticeInvoices(accountId, undefined).subscribe({
      next: (rows) => {
        this.practiceInvoices = rows || [];
        this.uiChange.notify();
      },
      error: () => {
        this.practiceInvoices = [];
      },
    });
  }

  filteredPracticeInvoices(): Record<string, unknown>[] {
    const q = this.financeListQuery.trim().toLowerCase();
    const filter = this.financeStatusFilter;
    return this.practiceInvoices.filter((inv) => {
      const st = String(inv['status'] || '').toUpperCase();
      if (filter === '') {
        if (st === 'CANCELLED') {
          return false;
        }
      } else if (filter !== 'ALL' && st !== filter) {
        return false;
      }
      if (!q) {
        return true;
      }
      const hay = [
        inv['invoiceNumber'],
        inv['status'],
        inv['notes'],
        this.accountName(inv['accountId'] as number),
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();
      return hay.includes(q);
    });
  }

  financeStatusCounts(): Record<string, number> {
    const counts: Record<string, number> = {
      TOTAL: this.practiceInvoices.length,
      DRAFT: 0,
      ISSUED: 0,
      PARTIAL: 0,
      PAID: 0,
      CANCELLED: 0,
    };
    for (const inv of this.practiceInvoices) {
      const st = String(inv['status'] || 'DRAFT').toUpperCase();
      if (counts[st] != null) {
        counts[st]++;
      }
    }
    return counts;
  }

  openFinanceDirectory(): void {
    this.archiveConfirmInvoice = null;
    void this.router.navigate(['/finance']);
  }

  openFinanceCreate(): void {
    this.resetInvoiceForm();
    void this.router.navigate(['/finance/new']);
  }

  openExpenseCreate(): void {
    void this.router.navigate(['/finance/expenses/new']);
  }

  openFinanceInvoice(invoice: Record<string, unknown> | { id: unknown }): void {
    const id = Number(invoice?.['id']);
    if (!Number.isFinite(id)) {
      return;
    }
    void this.router.navigateByUrl(`/finance/${id}`);
  }

  openFinanceEdit(invoice: Record<string, unknown>): void {
    const id = Number(invoice?.['id']);
    if (!Number.isFinite(id)) {
      return;
    }
    this.fillInvoiceForm(invoice);
    void this.router.navigateByUrl(`/finance/${id}/edit`);
  }

  resetInvoiceForm(): void {
    this.invoiceForm = {
      id: null,
      accountId: null,
      invoiceDate: '',
      dueDate: '',
      notes: '',
      lineType: 'RETAINERSHIP',
      description: '',
      sacCode: '998221',
      quantity: 1,
      unitRate: null,
    };
  }

  fillInvoiceForm(invoice: Record<string, unknown>): void {
    const lines = (invoice['lines'] as Record<string, unknown>[] | undefined) || [];
    const first = lines[0] || {};
    this.invoiceForm = {
      id: Number(invoice['id']) || null,
      accountId: invoice['accountId'] != null ? Number(invoice['accountId']) : null,
      invoiceDate: String(invoice['invoiceDate'] || ''),
      dueDate: String(invoice['dueDate'] || ''),
      notes: String(invoice['notes'] || ''),
      lineType: String(first['lineType'] || 'RETAINERSHIP'),
      description: String(first['description'] || ''),
      sacCode: String(first['sacCode'] || '998221'),
      quantity: first['quantity'] != null ? Number(first['quantity']) : 1,
      unitRate: first['unitRate'] != null ? Number(first['unitRate']) : null,
    };
  }

  loadPracticeInvoiceById(id: number, thenEdit = false): void {
    if (!this.auth.getAccessToken()) {
      this.showLogin = true;
      this.error = 'Sign in required to open invoice';
      this.uiChange.notify();
      return;
    }
    this.api.getPracticeInvoice(id).subscribe({
      next: (invoice) => {
        this.selectedPracticeInvoice = invoice;
        if (thenEdit) {
          this.fillInvoiceForm(invoice);
        }
        this.uiChange.notify();
      },
      error: (err) => {
        this.selectedPracticeInvoice = null;
        this.setError(err, 'Failed to load invoice');
        this.uiChange.notify();
      },
    });
  }

  private invoiceLinePayload(): Record<string, unknown> {
    const f = this.invoiceForm;
    const line: Record<string, unknown> = {
      lineType: f.lineType,
      description: f.description,
      sacCode: f.sacCode || '998221',
      quantity: f.quantity ?? 1,
      unitRate: f.unitRate,
    };
    if (f.lineType === 'HOURLY') {
      line['hours'] = f.quantity ?? 1;
    }
    return line;
  }

  savePracticeInvoice(): void {
    const f = this.invoiceForm;
    if (!f.accountId || !f.description || f.unitRate == null) {
      this.error = 'Client, description, and unit rate are required';
      return;
    }
    this.busy = true;
    const body: Record<string, unknown> = {
      accountId: f.accountId,
      invoiceDate: f.invoiceDate || undefined,
      dueDate: f.dueDate || undefined,
      notes: f.notes || undefined,
      lines: [this.invoiceLinePayload()],
    };
    if (f.id != null) {
      this.api.updatePracticeInvoice(f.id, body).subscribe({
        next: (saved) => {
          this.busy = false;
          this.message = 'Invoice draft updated';
          this.error = '';
          this.selectedPracticeInvoice = saved;
          this.loadPracticeFinanceDesk();
          void this.router.navigateByUrl(`/finance/${f.id}`);
          this.uiChange.notify();
        },
        error: (err) => {
          this.busy = false;
          this.setError(err, 'Update invoice failed');
        },
      });
      return;
    }
    this.api.createPracticeInvoice(body).subscribe({
      next: (saved) => {
        this.busy = false;
        this.message = 'Invoice draft created (server tax totals)';
        this.error = '';
        this.loadPracticeFinanceDesk();
        this.loadPracticeDashboard();
        const id = Number(saved?.['id']);
        if (Number.isFinite(id)) {
          this.selectedPracticeInvoice = saved;
          void this.router.navigateByUrl(`/finance/${id}`);
        } else {
          this.openFinanceDirectory();
        }
        this.uiChange.notify();
      },
      error: (err) => {
        this.busy = false;
        this.setError(err, 'Create invoice failed');
      },
    });
  }

  /** @deprecated Prefer savePracticeInvoice + dedicated routes. */
  createPracticeInvoice(): void {
    this.savePracticeInvoice();
  }

  private refreshSelectedInvoice(id: number): void {
    this.api.getPracticeInvoice(id).subscribe({
      next: (invoice) => {
        this.selectedPracticeInvoice = invoice;
        this.uiChange.notify();
      },
      error: () => {
        /* list refresh still happens */
      },
    });
  }

  issuePracticeInvoice(id: unknown): void {
    const n = Number(id);
    if (!n) {
      return;
    }
    this.busy = true;
    this.api.issuePracticeInvoice(n).subscribe({
      next: (saved) => {
        this.busy = false;
        this.message = 'Invoice issued';
        this.selectedPracticeInvoice = saved || this.selectedPracticeInvoice;
        this.loadPracticeFinanceDesk();
        this.loadPracticeDashboard();
        this.refreshSelectedInvoice(n);
        this.uiChange.notify();
      },
      error: (err) => {
        this.busy = false;
        this.setError(err, 'Issue invoice failed');
      },
    });
  }

  /** @deprecated Prefer request/confirmArchivePracticeInvoice on detail. */
  cancelPracticeInvoice(id: unknown): void {
    const n = Number(id);
    if (!n) {
      return;
    }
    this.requestArchivePracticeInvoice(
      this.selectedPracticeInvoice?.['id'] === n
        ? this.selectedPracticeInvoice!
        : { id: n }
    );
  }

  requestArchivePracticeInvoice(invoice: Record<string, unknown>): void {
    this.archiveConfirmInvoice = invoice;
    this.uiChange.notify();
  }

  cancelArchivePracticeInvoice(): void {
    this.archiveConfirmInvoice = null;
    this.uiChange.notify();
  }

  confirmArchivePracticeInvoice(): void {
    const invoice = this.archiveConfirmInvoice;
    const id = Number(invoice?.['id']);
    if (!Number.isFinite(id)) {
      return;
    }
    this.busy = true;
    this.api.cancelPracticeInvoice(id, { reason: 'Archived from Finance desk' }).subscribe({
      next: (saved) => {
        this.busy = false;
        this.message = `${saved['invoiceNumber'] || 'Invoice'} archived (CANCELLED)`;
        this.error = '';
        this.archiveConfirmInvoice = null;
        this.selectedPracticeInvoice = saved;
        this.loadPracticeFinanceDesk();
        this.loadPracticeDashboard();
        this.uiChange.notify();
      },
      error: (err) => {
        this.busy = false;
        this.setError(err, 'Archive failed');
      },
    });
  }

  promptPracticePayment(inv: Record<string, unknown>): void {
    const id = Number(inv['id']);
    if (!id) {
      return;
    }
    const outstanding = Number(inv['outstandingAmount'] || 0);
    const raw = window.prompt(`Payment amount (outstanding ₹${outstanding})`, String(outstanding));
    if (raw == null || raw === '') {
      return;
    }
    const amount = Number(raw);
    if (!(amount > 0)) {
      this.error = 'Invalid payment amount';
      return;
    }
    this.busy = true;
    this.api.recordPracticeInvoicePayment(id, { amount, method: 'NEFT' }).subscribe({
      next: () => {
        this.busy = false;
        this.message = 'Payment / receipt recorded';
        this.loadPracticeFinanceDesk();
        this.loadPracticeDashboard();
        this.refreshSelectedInvoice(id);
      },
      error: (err) => {
        this.busy = false;
        this.setError(err, 'Record payment failed');
      },
    });
  }

  promptPracticeCreditNote(inv: Record<string, unknown>): void {
    const id = Number(inv['id']);
    if (!id) {
      return;
    }
    const raw = window.prompt('Credit note amount', '100');
    if (raw == null || raw === '') {
      return;
    }
    const amount = Number(raw);
    if (!(amount > 0)) {
      this.error = 'Invalid credit amount';
      return;
    }
    const reason = window.prompt('Reason', 'Adjustment') || 'Adjustment';
    this.busy = true;
    this.api.createPracticeCreditNote(id, { amount, reason }).subscribe({
      next: () => {
        this.busy = false;
        this.message = 'Credit note issued';
        this.loadPracticeFinanceDesk();
        this.loadPracticeDashboard();
        this.refreshSelectedInvoice(id);
      },
      error: (err) => {
        this.busy = false;
        this.setError(err, 'Credit note failed');
      },
    });
  }

  practiceInvoicePdfHref(id: unknown): string {
    return this.api.practiceInvoicePdfUrl(Number(id));
  }

  practiceInvoicePrintHref(id: unknown): string {
    return this.api.practiceInvoicePrintUrl(Number(id));
  }

  /** Open invoice print HTML via authenticated blob (JWT + tenant headers). */
  openPracticeInvoicePrint(id: unknown, invoiceNumber?: unknown): void {
    const n = Number(id);
    if (!n) {
      return;
    }
    this.busy = true;
    this.api.downloadPracticeInvoicePrint(n).subscribe({
      next: (blob) => {
        this.busy = false;
        const url = URL.createObjectURL(blob);
        const win = window.open(url, '_blank', 'noopener');
        if (!win) {
          // Popup blocked — fall back to same-tab download of HTML
          const a = document.createElement('a');
          a.href = url;
          a.download = `${invoiceNumber || 'invoice'}-${n}.html`;
          a.click();
        }
        setTimeout(() => URL.revokeObjectURL(url), 120_000);
      },
      error: (err) => {
        this.busy = false;
        this.setError(err, 'Invoice print failed');
      },
    });
  }

  openPracticeInvoicePdf(id: unknown, invoiceNumber?: unknown): void {
    const n = Number(id);
    if (!n) {
      return;
    }
    this.busy = true;
    this.api.downloadPracticeInvoicePdf(n).subscribe({
      next: (blob) => {
        this.busy = false;
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `${invoiceNumber || 'invoice'}-${n}.pdf`;
        a.click();
        URL.revokeObjectURL(url);
      },
      error: (err) => {
        this.busy = false;
        this.setError(err, 'Invoice PDF download failed');
      },
    });
  }

  loadPracticeExpenseCategories(): void {
    this.api.listPracticeExpenseCategories().subscribe({
      next: (rows) => {
        this.practiceExpenseCategories = rows || [];
        this.uiChange.notify();
      },
      error: () => {
        this.practiceExpenseCategories = [];
      },
    });
  }

  seedPracticeExpenseCategories(): void {
    this.busy = true;
    this.api.seedPracticeExpenseCategories().subscribe({
      next: (rows) => {
        this.busy = false;
        this.practiceExpenseCategories = rows || [];
        this.message = 'Expense categories seeded';
        this.uiChange.notify();
      },
      error: (err) => {
        this.busy = false;
        this.setError(err, 'Seed expense categories failed');
      },
    });
  }

  loadPracticeExpenses(): void {
    this.api.listPracticeExpenses().subscribe({
      next: (rows) => {
        this.practiceExpenses = rows || [];
        this.uiChange.notify();
      },
      error: () => {
        this.practiceExpenses = [];
      },
    });
  }

  createPracticeExpense(): void {
    const f = this.expenseForm;
    if (f.amount == null || !f.description) {
      this.error = 'Amount and description required';
      return;
    }
    this.busy = true;
    this.api
      .createPracticeExpense({
        categoryId: f.categoryId,
        expenseDate: f.expenseDate || undefined,
        amount: f.amount,
        description: f.description,
        vendorName: f.vendorName || undefined,
      })
      .subscribe({
        next: () => {
          this.busy = false;
          this.message = 'Expense recorded';
          this.expenseForm = {
            categoryId: f.categoryId,
            expenseDate: '',
            amount: null,
            description: '',
            vendorName: '',
          };
          this.loadPracticeExpenses();
          this.loadPracticeDashboard();
          this.openFinanceDirectory();
        },
        error: (err) => {
          this.busy = false;
          this.setError(err, 'Create expense failed');
        },
      });
  }

  dismissPracticeNotification(id: unknown): void {
    const n = Number(id);
    if (!n) {
      return;
    }
    this.api.dismissPracticeNotification(n).subscribe({
      next: () => this.loadPracticeNotifications(),
      error: (err) => this.setError(err, 'Dismiss failed'),
    });
  }

  practiceSectionCount(section: keyof PracticeDashboard, key: string): string {
    const block = this.practiceDashboard?.[section];
    if (!block || typeof block !== 'object') {
      return '—';
    }
    const v = (block as Record<string, unknown>)[key];
    return v == null ? '—' : String(v);
  }

  practiceSectionLive(section: keyof PracticeDashboard): boolean {
    const block = this.practiceDashboard?.[section];
    return !!(block && typeof block === 'object' && (block as Record<string, unknown>)['live'] === true);
  }

  loadAccountTimeline(accountId: number): void {
    this.api.accountTimeline(accountId).subscribe({
      next: (items) => (this.accountTimeline = items || []),
      error: () => (this.accountTimeline = []),
    });
  }

  addAccountNote(): void {
    if (!this.selectedAccount || !this.accountNoteDraft.trim()) {
      return;
    }
    this.busy = true;
    this.api.addAccountNote(this.selectedAccount.id, this.accountNoteDraft.trim()).subscribe({
      next: () => {
        this.busy = false;
        this.accountNoteDraft = '';
        this.message = 'Account note added';
        this.loadAccountTimeline(this.selectedAccount!.id);
      },
      error: (err) => {
        this.busy = false;
        this.setError(err, 'Failed to add account note');
      },
    });
  }

  accountSummaryRows(key: 'leads' | 'opportunities' | 'contacts'): Array<Record<string, unknown>> {
    const rows = this.accountSummary?.[key];
    return Array.isArray(rows) ? (rows as Array<Record<string, unknown>>) : [];
  }

  accountErp(): Record<string, unknown> | null {
    const erp = this.accountSummary?.['erp'];
    return erp && typeof erp === 'object' ? (erp as Record<string, unknown>) : null;
  }

  accountErpRows(key: 'orders' | 'invoices' | 'payments'): Array<Record<string, unknown>> {
    const erp = this.accountErp();
    const rows = erp?.[key];
    return Array.isArray(rows) ? (rows as Array<Record<string, unknown>>) : [];
  }

  loadContactsForAccount(accountId: number): void {
    this.api.listContacts(accountId).subscribe({
      next: (list) => (this.contacts = list || []),
      error: (err) => {
        this.contacts = [];
        this.setError(err, 'Failed to load contacts');
      },
    });
  }

  onPartyAccountModeChange(): void {
    if (this.partyConvertForm.accountMode === 'EXISTING' && !this.accounts.length) {
      this.loadAccounts();
    }
  }

  onPartyAccountPicked(): void {
    const id = this.partyConvertForm.accountId;
    if (id == null) {
      return;
    }
    this.api.listContacts(id).subscribe({
      next: (list) => (this.leadContacts = list || []),
      error: () => (this.leadContacts = []),
    });
  }

  resetPartyConvertForm(lead?: Lead | null): void {
    const src = lead || this.selectedLead;
    this.partyConvertForm = {
      accountMode: src?.accountId ? 'EXISTING' : 'CREATE',
      accountId: src?.accountId ?? null,
      accountName: src?.companyName || src?.displayName || '',
      accountGstin: '',
      accountPhone: src?.phone || '',
      accountEmail: src?.email || '',
      accountEntityType: 'OTHER',
      accountClientStatus: 'ACTIVE',
      accountPan: '',
      contactMode: src?.contactId ? 'EXISTING' : 'CREATE',
      contactId: src?.contactId ?? null,
      contactName: src?.displayName || '',
      contactEmail: src?.email || '',
      contactPhone: src?.phone || '',
      contactTitle: '',
      createOpportunity: true,
      oppName: src?.title ? `Deal · ${src.title}` : '',
      oppAmount: null,
      markLeadConverted: true,
    };
    this.lastPartyConvert = null;
    if (this.partyConvertForm.accountId) {
      this.onPartyAccountPicked();
    }
  }

  convertLeadToCrmParty(): void {
    if (!this.selectedLead) {
      return;
    }
    const f = this.partyConvertForm;
    if (f.accountMode === 'EXISTING' && f.accountId == null) {
      this.error = 'Pick an existing account';
      return;
    }
    if (f.contactMode === 'EXISTING' && f.contactId == null) {
      this.error = 'Pick an existing contact';
      return;
    }
    this.busy = true;
    this.error = '';
    this.api
      .convertLeadToCrm(this.selectedLead.id, {
        accountMode: f.accountMode,
        accountId: f.accountMode === 'EXISTING' ? f.accountId : null,
        account:
          f.accountMode === 'CREATE'
            ? {
                name: f.accountName || undefined,
                gstin: f.accountGstin || undefined,
                phone: f.accountPhone || undefined,
                email: f.accountEmail || undefined,
                entityType: f.accountEntityType || undefined,
                clientStatus: f.accountClientStatus || 'ACTIVE',
                pan: f.accountPan || undefined,
              }
            : null,
        contactMode: f.contactMode,
        contactId: f.contactMode === 'EXISTING' ? f.contactId : null,
        contact:
          f.contactMode === 'CREATE'
            ? {
                displayName: f.contactName || undefined,
                email: f.contactEmail || undefined,
                phone: f.contactPhone || undefined,
                title: f.contactTitle || undefined,
              }
            : null,
        createOpportunity: f.createOpportunity,
        opportunity: f.createOpportunity
          ? { name: f.oppName || undefined, amount: f.oppAmount, currency: 'INR' }
          : null,
        markLeadConverted: f.markLeadConverted,
      })
      .subscribe({
        next: (res) => {
          this.busy = false;
          this.lastPartyConvert = res;
          const acct = res['accountId'] != null ? `#${res['accountId']}` : '—';
          const opp = res['opportunityId'] != null ? ` · opp #${res['opportunityId']}` : '';
          this.message = `CRM convert ${res['status'] || 'OK'} · account ${acct}${opp}`;
          this.loadLeads();
          this.loadAccounts();
          if (this.selectedLead) {
            this.loadTimeline(this.selectedLead.id);
          }
        },
        error: (err) => {
          this.busy = false;
          this.setError(err, 'CRM party convert failed');
        },
      });
  }

  loadDuplicateRules(): void {
    this.api.listDuplicateRules('LEAD').subscribe({
      next: (rows) => (this.duplicateRules = rows || []),
      error: () => (this.duplicateRules = []),
    });
  }

  toggleDuplicateRule(rule: Record<string, unknown>): void {
    const id = Number(rule['id']);
    if (!id) {
      return;
    }
    this.busy = true;
    this.api
      .upsertDuplicateRule({
        id,
        code: rule['code'],
        objectType: rule['objectType'] || 'LEAD',
        matchField: rule['matchField'],
        normalizeMode: rule['normalizeMode'],
        enabled: !rule['enabled'],
        weight: rule['weight'],
      })
      .subscribe({
        next: () => {
          this.busy = false;
          this.message = `Duplicate rule ${rule['code']} ${rule['enabled'] ? 'disabled' : 'enabled'}`;
          this.loadDuplicateRules();
        },
        error: (err) => {
          this.busy = false;
          this.setError(err, 'Update duplicate rule failed');
        },
      });
  }

  loadScoreBands(): void {
    this.api.getScoreBands().subscribe({
      next: (b) => {
        this.scoreBands = b || null;
        this.scoreBandForm = {
          hotMin: Number(b?.['hotMin'] ?? 70),
          warmMin: Number(b?.['warmMin'] ?? 40),
        };
      },
      error: () => (this.scoreBands = null),
    });
  }

  saveScoreBands(): void {
    this.busy = true;
    this.api.updateScoreBands(this.scoreBandForm).subscribe({
      next: (b) => {
        this.busy = false;
        this.scoreBands = b;
        this.message = `Score bands: Hot ≥ ${b['hotMin']}, Warm ≥ ${b['warmMin']}`;
        if (this.module === 'home') {
          this.loadMyDay();
        }
      },
      error: (err) => {
        this.busy = false;
        this.setError(err, 'Save score bands failed');
      },
    });
  }

  reloadScoreRules(): void {
    this.api.ensureScoreRules().subscribe({
      next: (r) => (this.scoreRules = r || []),
      error: () => (this.scoreRules = []),
    });
  }

  saveScoreRulePoints(rule: Record<string, unknown>): void {
    const id = Number(rule['id']);
    if (!id) {
      return;
    }
    this.busy = true;
    this.api
      .upsertScoreRule({
        id,
        code: rule['code'],
        name: rule['name'],
        eventType: rule['eventType'],
        points: Number(rule['points'] ?? 0),
        active: rule['active'] !== false,
      })
      .subscribe({
        next: () => {
          this.busy = false;
          this.message = `Score rule ${rule['code']} saved`;
          this.reloadScoreRules();
        },
        error: (err) => {
          this.busy = false;
          this.setError(err, 'Update score rule failed');
        },
      });
  }

  toggleScoreRule(rule: Record<string, unknown>): void {
    const id = Number(rule['id']);
    if (!id) {
      return;
    }
    this.busy = true;
    this.api
      .upsertScoreRule({
        id,
        code: rule['code'],
        name: rule['name'],
        eventType: rule['eventType'],
        points: Number(rule['points'] ?? 0),
        active: !rule['active'],
      })
      .subscribe({
        next: () => {
          this.busy = false;
          this.message = `Score rule ${rule['code']} ${rule['active'] ? 'disabled' : 'enabled'}`;
          this.reloadScoreRules();
        },
        error: (err) => {
          this.busy = false;
          this.setError(err, 'Toggle score rule failed');
        },
      });
  }

  createScoreRule(): void {
    const code = (this.scoreRuleDraft.code || '').trim().toUpperCase();
    const eventType = (this.scoreRuleDraft.eventType || '').trim().toUpperCase();
    if (!code || !eventType) {
      this.error = 'Score rule code and event type required';
      return;
    }
    this.busy = true;
    this.api
      .upsertScoreRule({
        code,
        name: this.scoreRuleDraft.name || code,
        eventType,
        points: Number(this.scoreRuleDraft.points) || 0,
        active: true,
      })
      .subscribe({
        next: () => {
          this.busy = false;
          this.message = `Score rule ${code} created`;
          this.scoreRuleDraft = { code: '', name: '', eventType: '', points: 5 };
          this.reloadScoreRules();
        },
        error: (err) => {
          this.busy = false;
          this.setError(err, 'Create score rule failed');
        },
      });
  }

  loadQualificationSchemas(): void {
    this.api.listQualificationSchemas().subscribe({
      next: (rows) => (this.qualificationSchemas = rows || []),
      error: () => (this.qualificationSchemas = []),
    });
  }

  toggleQualificationSchema(schema: Record<string, unknown>): void {
    const id = Number(schema['id']);
    if (!id) {
      return;
    }
    this.busy = true;
    this.api
      .upsertQualificationSchema({
        id,
        code: schema['code'],
        name: schema['name'],
        active: !schema['active'],
        fields: schema['fields'],
      })
      .subscribe({
        next: () => {
          this.busy = false;
          this.message = `Schema ${schema['code']} ${schema['active'] ? 'disabled' : 'enabled'}`;
          this.loadQualificationSchemas();
        },
        error: (err) => {
          this.busy = false;
          this.setError(err, 'Update qualification schema failed');
        },
      });
  }

  visibleLeads(): Lead[] {
    return this.leads.filter((lead) => this.leadPassesFilters(lead));
  }

  leadOwnerOptions(): string[] {
    const owners = new Set<string>();
    for (const member of this.members) {
      if (member.userId) {
        owners.add(member.userId);
      }
    }
    for (const lead of this.leads) {
      if (lead.ownerUserId) {
        owners.add(lead.ownerUserId);
      }
    }
    return Array.from(owners).sort();
  }

  applyLeadFilters(): void {
    this.searchLeads();
  }

  clearLeadFilters(): void {
    this.leadFilterStatus = '';
    this.leadFilterSource = '';
    this.leadFilterOwner = '';
    this.leadFilterStageId = null;
    this.leadFilterFollowUp = '';
    this.leadFilterUnassigned = false;
    this.leadFilterCourse = '';
    this.searchLeads();
  }

  toggleStageFilter(stageId: number): void {
    this.leadFilterStageId = this.leadFilterStageId === stageId ? null : stageId;
    this.searchLeads();
  }

  private leadAttributes(): Record<string, unknown> {
    const attributes = mergeLeadProfile(null, this.leadForm.profile);
    const course = (this.leadForm.course || '').trim();
    if (course) {
      attributes['course'] = course;
    }
    return attributes;
  }

  stageLeadCount(stageId: number): number {
    return this.leads.filter((lead) => Number(lead.stageId) === Number(stageId)).length;
  }

  sourceLabel(code: string | null | undefined): string {
    const match = this.leadSourceOptions.find((option) => option.code === code);
    return match?.label || code || '—';
  }

  isKnownSource(code: string | null | undefined): boolean {
    return this.leadSourceOptions.some((option) => option.code === code);
  }

  openConvertWizard(): void {
    this.leadDrawerTab = 'convert';
    this.convertStep = 1;
    this.showMoreLeadActions = false;
    if (this.selectedLead) {
      this.resetPartyConvertForm(this.selectedLead);
    }
  }

  convertStepBack(): void {
    this.convertStep = Math.max(1, this.convertStep - 1);
    this.error = '';
  }

  convertStepNext(): void {
    const form = this.partyConvertForm;
    if (this.convertStep === 1 && form.accountMode === 'EXISTING' && form.accountId == null) {
      this.error = 'Pick an existing account, or choose Create new.';
      return;
    }
    if (this.convertStep === 2 && form.contactMode === 'EXISTING' && form.contactId == null) {
      this.error = 'Pick an existing contact, or choose Create new.';
      return;
    }
    this.error = '';
    this.convertStep = Math.min(4, this.convertStep + 1);
  }

  convertAccountSummary(): string {
    const form = this.partyConvertForm;
    if (form.accountMode === 'EXISTING') {
      return this.accountName(form.accountId) || 'Existing account';
    }
    return form.accountName || this.selectedLead?.companyName || this.selectedLead?.displayName || 'New account';
  }

  convertContactSummary(): string {
    const form = this.partyConvertForm;
    if (form.contactMode === 'NONE') {
      return 'No contact';
    }
    if (form.contactMode === 'EXISTING') {
      const contact = this.leadContacts.find((row) => row.id === form.contactId);
      return contact?.displayName || 'Existing contact';
    }
    return form.contactName || this.selectedLead?.displayName || 'New contact';
  }

  private leadPassesFilters(lead: Lead): boolean {
    if (this.leadFilterStatus && lead.status !== this.leadFilterStatus) {
      return false;
    }
    if (this.leadFilterSource && (lead.sourceCode || '') !== this.leadFilterSource) {
      return false;
    }
    if (this.leadFilterOwner && (lead.ownerUserId || '') !== this.leadFilterOwner) {
      return false;
    }
    if (this.leadFilterStageId != null && Number(lead.stageId) !== Number(this.leadFilterStageId)) {
      return false;
    }
    return true;
  }

  leadProfile(lead: Lead): LeadProfileFields {
    return readLeadProfile(lead.attributes);
  }

  followUpOverdue(lead: Lead): boolean {
    return isFollowUpOverdue(this.leadProfile(lead).nextFollowUpDate, this.todayIso());
  }

  private todayIso(): string {
    const now = new Date();
    const month = String(now.getMonth() + 1).padStart(2, '0');
    const day = String(now.getDate()).padStart(2, '0');
    return `${now.getFullYear()}-${month}-${day}`;
  }

  scoreBandClass(band: string | null | undefined): string {
    const b = (band || '').toUpperCase();
    if (b === 'HOT') {
      return 'badge band-hot';
    }
    if (b === 'WARM') {
      return 'badge band-warm';
    }
    if (b === 'COLD') {
      return 'badge band-cold';
    }
    return 'badge';
  }

  activeQualificationFields(): Array<Record<string, unknown>> {
    const schema =
      this.qualificationSchemas.find((s) => s['code'] === this.qualificationSchemaCode) ||
      this.qualificationSchemas[0];
    const fields = schema?.['fields'];
    return Array.isArray(fields) ? (fields as Array<Record<string, unknown>>) : [];
  }

  initQualificationFromLead(lead: Lead | null): void {
    this.qualificationAnswers = {};
    if (!lead) {
      return;
    }
    const qual = lead.attributes?.['qualification'];
    if (qual && typeof qual === 'object') {
      const q = qual as Record<string, unknown>;
      if (typeof q['schemaCode'] === 'string' && q['schemaCode']) {
        this.qualificationSchemaCode = String(q['schemaCode']);
      }
      const answers = q['answers'];
      if (answers && typeof answers === 'object') {
        const out: Record<string, string> = {};
        for (const [k, v] of Object.entries(answers as Record<string, unknown>)) {
          out[k] = v == null ? '' : String(v);
        }
        this.qualificationAnswers = out;
      }
    }
  }

  saveLeadQualification(): void {
    if (!this.selectedLead) {
      return;
    }
    const answers: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(this.qualificationAnswers)) {
      answers[k] = v;
    }
    this.busy = true;
    this.api
      .saveLeadQualification(this.selectedLead.id, {
        schemaCode: this.qualificationSchemaCode || 'BANT',
        answers,
      })
      .subscribe({
        next: (lead) => {
          this.busy = false;
          this.selectedLead = lead;
          this.initQualificationFromLead(lead);
          this.message = 'Qualification saved';
          this.loadTimeline(lead.id);
        },
        error: (err) => {
          this.busy = false;
          this.setError(err, 'Save qualification failed');
        },
      });
  }

  mergeDuplicateIntoSelected(dupId: number): void {
    if (!this.selectedLead || !dupId) {
      return;
    }
    if (!confirm(`Merge duplicate #${dupId} into #${this.selectedLead.id}?`)) {
      return;
    }
    this.busy = true;
    this.api.mergeLeads(this.selectedLead.id, dupId).subscribe({
      next: () => {
        this.busy = false;
        this.message = `Merged #${dupId} into #${this.selectedLead!.id}`;
        this.duplicateHits = [];
        this.loadLeads();
        this.loadTimeline(this.selectedLead!.id);
      },
      error: (err) => {
        this.busy = false;
        this.setError(err, 'Merge failed');
      },
    });
  }

  createAccount(): void {
    if (!this.accountForm.name.trim()) {
      this.error = 'Account name is required';
      return;
    }
    this.busy = true;
    const partnerOwnerUserId = (this.accountForm.partnerOwnerUserId || '').trim() || null;
    if (partnerOwnerUserId && /^\d{10}$/.test(partnerOwnerUserId)) {
      this.error =
        'Partner owner must be a team user id (not a phone). Pick a member from the list, or clear the field.';
      return;
    }
    const payload: Partial<CrmAccount> & { name: string } = {
      name: this.accountForm.name.trim(),
      entityType: this.accountForm.entityType || 'OTHER',
      clientStatus: this.accountForm.clientStatus || 'PROSPECT',
      pan: this.accountForm.pan || null,
      tan: this.accountForm.tan || null,
      cin: this.entityShowsCin() ? this.accountForm.cin || null : null,
      llpin: this.entityShowsLlpin() ? this.accountForm.llpin || null : null,
      tradeName: this.accountForm.tradeName || null,
      gstin: this.accountForm.gstin || null,
      phone: this.accountForm.phone || null,
      email: this.accountForm.email || null,
      stateCode: this.accountForm.stateCode || null,
      pincode: this.accountForm.pincode || null,
      partnerOwnerUserId,
    };
    // Only send branchId when set (or when editing so clear is explicit). Omit on create
    // when Branch is "—" — older crm-service rejected explicit null with "id required".
    if (this.accountForm.branchId != null || this.accountForm.id != null) {
      payload.branchId = this.accountForm.branchId;
    }
    if (this.accountForm.id != null) {
      payload.id = this.accountForm.id;
    }
    this.api.upsertAccount(payload).subscribe({
      next: (account) => {
        this.busy = false;
        this.message = `Client ${account.name} saved`;
        this.error = '';
        this.resetAccountForm();
        this.loadAccounts();
        this.selectAccount(account);
        void this.router.navigate(['/accounts', account.id]);
      },
      error: (err) => {
        this.busy = false;
        this.setError(err, 'Save client failed');
      },
    });
  }

  createContact(): void {
    if (!this.selectedAccount) {
      this.error = 'Select an account first';
      return;
    }
    if (!this.contactForm.displayName.trim()) {
      this.error = 'Contact name is required';
      return;
    }
    this.busy = true;
    const body: Partial<{ id: number; accountId: number; displayName: string; email: string | null; phone: string | null; title: string | null }> & {
      displayName: string;
    } = {
      accountId: this.selectedAccount.id,
      displayName: this.contactForm.displayName.trim(),
      email: this.contactForm.email || null,
      phone: this.contactForm.phone || null,
      title: this.contactForm.title || null,
    };
    if (this.contactEditingId != null) {
      body.id = this.contactEditingId;
    }
    this.api.upsertContact(body).subscribe({
      next: () => {
        this.busy = false;
        this.message = this.contactEditingId != null ? 'Contact updated' : 'Contact saved';
        this.error = '';
        this.cancelContactEditor();
        this.loadContactsForAccount(this.selectedAccount!.id);
      },
      error: (err) => {
        this.busy = false;
        this.setError(err, 'Save contact failed');
      },
    });
  }

  createOpportunity(fromLead?: Lead): void {
    const name =
      fromLead?.title?.trim() ||
      this.oppForm.name.trim() ||
      (fromLead ? `Deal: ${fromLead.title}` : '');
    if (!name) {
      this.error = 'Opportunity name is required';
      return;
    }
    const accountId =
      this.oppForm.accountId ?? fromLead?.accountId ?? null;
    this.busy = true;
    this.api
      .createOpportunity({
        name,
        leadId: fromLead?.id ?? this.oppForm.leadId,
        accountId,
        amount: this.oppForm.amount ?? fromLead?.amount ?? null,
        currency: this.oppForm.currency || fromLead?.currency || 'INR',
        attributes: mergeLeadProfile(null, {
          ...emptyLeadProfile(),
          nextFollowUpDate:
            this.oppForm.nextFollowUpDate || readLeadProfile(fromLead?.attributes).nextFollowUpDate,
        }),
      })
      .subscribe({
        next: (opp) => {
          this.busy = false;
          this.message = `Opportunity #${opp.id} created`;
          this.error = '';
          this.oppForm = {
            name: '',
            amount: null,
            currency: 'INR',
            leadId: null,
            accountId: null,
            nextFollowUpDate: '',
          };
          this.loadOpportunities();
          this.setModule('deals');
          this.openOpp(opp);
        },
        error: (err) => {
          this.busy = false;
          this.setError(err, 'Create opportunity failed');
        },
      });
  }

  onOppLeadChange(): void {
    const lead = this.leads.find((l) => l.id === this.oppForm.leadId);
    if (lead?.accountId && !this.oppForm.accountId) {
      this.oppForm.accountId = lead.accountId;
    }
  }

  createQuotation(): void {
    const oppId = this.quoteForm.opportunityId || this.selectedOpp?.id;
    if (!oppId) {
      this.error = 'Select an opportunity for the quotation';
      return;
    }
    if (!this.quoteForm.lineDescription.trim()) {
      this.error = 'Line description is required';
      return;
    }
    this.busy = true;
    this.api
      .createQuotation({
        opportunityId: oppId,
        customerName: this.quoteForm.customerName || null,
        customerGstin: this.quoteForm.customerGstin || null,
        placeOfSupply: this.quoteForm.placeOfSupply || null,
        sellerStateCode: this.quoteForm.sellerStateCode || null,
        buyerStateCode: this.quoteForm.buyerStateCode || null,
        currency: 'INR',
        discountAmount: Number(this.quoteForm.discountAmount) || 0,
        terms: this.quoteForm.terms || null,
        lines: [
          {
            description: this.quoteForm.lineDescription.trim(),
            hsn: this.quoteForm.hsn || null,
            qty: Number(this.quoteForm.qty) || 1,
            unitPrice: Number(this.quoteForm.unitPrice) || 0,
            gstRate: Number(this.quoteForm.gstRate) || 0,
            productId: this.quoteForm.productId != null ? Number(this.quoteForm.productId) : null,
          },
        ],
      })
      .subscribe({
        next: (q) => {
          this.busy = false;
          this.message = `Quote ${q.quoteNumber} · total ₹${q.totalAmount}`;
          this.error = '';
          this.selectedQuote = q;
          this.setModule('quotes');
          if (this.selectedOpp) {
            this.loadQuotesForOpp(this.selectedOpp.id);
          } else {
            this.quotations = [q];
          }
        },
        error: (err) => {
          this.busy = false;
          this.setError(err, 'Create quotation failed');
        },
      });
  }

  openLead(lead: Lead, fromRoute = false): void {
    this.selectedLead = lead;
    this.selectedOpp = null;
    this.selectedQuote = null;
    this.noteDraft = '';
    this.messageForm = {
      channel: 'WHATSAPP',
      recipient: lead.phone || lead.email || '',
      subject: '',
      body: '',
    };
    this.editingLead = false;
    this.duplicateHits = [];
    this.leadDrawerTab = 'overview';
    this.meetingWhen = '';
    this.convertStep = 1;
    this.showMoreLeadActions = false;
    this.lastIssuedPolicy = null;
    this.syncEditLeadForm(lead);
    this.resetPartyConvertForm(lead);
    this.initQualificationFromLead(lead);
    if (!this.qualificationSchemas.length) {
      this.loadQualificationSchemas();
    }
    this.loadTimeline(lead.id);
    this.loadLeadCalls(lead.id);
    this.loadLeadInsights();
    this.loadLeadHygiene(lead.id);
    this.findDuplicates(true);
    this.showOutcome = false;
    if (!fromRoute) {
      void this.router.navigate(['/leads', lead.id]);
    }
    this.loadOfflineNote(lead.id);
    this.refreshFfVisitUrl(lead);
    if (!this.accounts.length) {
      this.loadAccounts();
    }
    if (this.can('sequences')) {
      this.loadSequences();
    }
  }

  private syncEditLeadForm(lead: Lead): void {
    this.editLeadForm = {
      title: lead.title || '',
      displayName: lead.displayName || '',
      companyName: lead.companyName || '',
      email: lead.email || '',
      phone: lead.phone || '',
      sourceCode: lead.sourceCode || '',
      priority: lead.priority || 'MEDIUM',
      status: lead.status || 'OPEN',
      profile: readLeadProfile(lead.attributes),
    };
  }

  startEditLead(): void {
    if (!this.selectedLead) {
      return;
    }
    this.syncEditLeadForm(this.selectedLead);
    this.editingLead = true;
  }

  cancelEditLead(): void {
    this.editingLead = false;
    if (this.selectedLead) {
      this.syncEditLeadForm(this.selectedLead);
    }
  }

  saveLeadEdit(): void {
    if (!this.selectedLead) {
      return;
    }
    if (!this.editLeadForm.title.trim()) {
      this.error = 'Title is required';
      return;
    }
    this.busy = true;
    this.error = '';
    this.api
      .updateLead(this.selectedLead.id, {
        title: this.editLeadForm.title.trim(),
        displayName: this.editLeadForm.displayName || null,
        companyName: this.editLeadForm.companyName || null,
        email: this.editLeadForm.email || null,
        phone: this.editLeadForm.phone || null,
        sourceCode: this.editLeadForm.sourceCode || null,
        priority: this.editLeadForm.priority || null,
        status: this.editLeadForm.status || null,
        accountId: this.selectedLead.accountId ?? null,
        contactId: this.selectedLead.contactId ?? null,
        campaignId: this.selectedLead.campaignId ?? null,
        attributes: mergeLeadProfile(this.selectedLead.attributes, this.editLeadForm.profile),
      })
      .subscribe({
        next: (lead) => {
          this.busy = false;
          this.selectedLead = lead;
          this.editingLead = false;
          this.syncEditLeadForm(lead);
          this.message = `Lead #${lead.id} updated`;
          this.loadLeads();
          this.loadTimeline(lead.id);
        },
        error: (err) => {
          this.busy = false;
          this.setError(err, 'Update lead failed');
        },
      });
  }

  closeLead(): void {
    const wasOpen = this.selectedLead != null;
    this.selectedLead = null;
    this.editingLead = false;
    this.timeline = [];
    this.leadTags = [];
    this.leadAttachments = [];
    this.showFfEmbed = false;
    this.offlineNote = '';
    this.showOutcome = false;
    if (wasOpen && this.router.url.startsWith('/leads/')) {
      void this.router.navigate(['/leads']);
    }
  }

  openOpp(opp: Opportunity): void {
    this.selectedOpp = opp;
    this.oppFollowUpDate = readLeadProfile(opp.attributes).nextFollowUpDate;
    this.meetingWhen = '';
    this.callForm = { phone: '', outcome: 'CONNECTED', durationSec: 60 };
    this.oppNoteDraft = '';
    this.loadOppTimeline(opp.id);
    this.selectedLead = null;
    this.selectedQuote = null;
    this.quoteForm.opportunityId = opp.id;
    this.loadQuotesForOpp(opp.id);
  }

  closeOpp(): void {
    this.selectedOpp = null;
    this.oppFollowUpDate = '';
    this.quotations = [];
    this.oppTimeline = [];
    this.oppNoteDraft = '';
  }

  addDealNote(): void {
    if (!this.selectedOpp || !this.oppNoteDraft.trim()) {
      return;
    }
    this.busy = true;
    this.api.addOpportunityNote(this.selectedOpp.id, this.oppNoteDraft.trim()).subscribe({
      next: () => {
        this.busy = false;
        this.oppNoteDraft = '';
        this.message = 'Note added';
        this.error = '';
        this.loadOppTimeline(this.selectedOpp!.id);
      },
      error: (err) => {
        this.busy = false;
        this.setError(err, 'Could not add the note');
      },
    });
  }

  loadOppTimeline(opportunityId: number): void {
    this.api.opportunityTimeline(opportunityId).subscribe({
      next: (items) => (this.oppTimeline = items || []),
      error: () => (this.oppTimeline = []),
    });
  }

  logDealCall(): void {
    if (!this.selectedOpp) {
      return;
    }
    this.busy = true;
    this.api
      .logCall({
        opportunityId: this.selectedOpp.id,
        phone: this.callForm.phone,
        outcome: this.callForm.outcome,
        durationSec: this.callForm.durationSec,
        direction: 'OUTBOUND',
      })
      .subscribe({
        next: () => {
          this.busy = false;
          this.message = 'Call logged';
          this.error = '';
          this.loadOppTimeline(this.selectedOpp!.id);
        },
        error: (err) => {
          this.busy = false;
          this.setError(err, 'Call log failed');
        },
      });
  }

  dealFollowUp(opp: Opportunity): string {
    return readLeadProfile(opp.attributes).nextFollowUpDate;
  }

  oppFollowUpOverdue(opp: Opportunity): boolean {
    return isFollowUpOverdue(this.dealFollowUp(opp), this.todayIso());
  }

  saveOppFollowUp(): void {
    const opp = this.selectedOpp;
    if (!opp) {
      return;
    }
    const profile = emptyLeadProfile();
    profile.nextFollowUpDate = this.oppFollowUpDate;
    this.busy = true;
    this.api
      .updateOpportunity(opp.id, {
        name: opp.name,
        leadId: opp.leadId,
        accountId: opp.accountId,
        pipelineId: opp.pipelineId,
        stageId: opp.stageId,
        amount: opp.amount,
        currency: opp.currency,
        probability: opp.probability,
        expectedCloseDate: opp.expectedCloseDate,
        status: opp.status,
        ownerUserId: opp.ownerUserId,
        closeReasonCode: opp.closeReasonCode,
        closeReasonNote: opp.closeReasonNote,
        attributes: mergeLeadProfile(opp.attributes, profile),
      })
      .subscribe({
        next: (updated) => {
          this.busy = false;
          this.selectedOpp = updated;
          this.oppFollowUpDate = readLeadProfile(updated.attributes).nextFollowUpDate;
          this.message = `Follow-up saved for deal #${updated.id}`;
          this.loadOpportunities();
        },
        error: (err) => {
          this.busy = false;
          this.setError(err, 'Save deal follow-up failed');
        },
      });
  }

  loadQuotesForOpp(opportunityId: number): void {
    this.api.listQuotationsForOpportunity(opportunityId).subscribe({
      next: (list) => (this.quotations = list || []),
      error: () => (this.quotations = []),
    });
  }

  openQuote(q: Quotation): void {
    this.selectedQuote = q;
  }

  sendQuote(q: Quotation): void {
    const channel = this.sendForm.channel?.trim();
    const recipient = this.sendForm.recipient?.trim();
    if (channel && !recipient) {
      this.error = 'Recipient required when a channel is selected';
      return;
    }
    if (channel === 'WHATSAPP' || channel === 'SMS' || channel === 'EMAIL') {
      if (!this.canChannel(channel)) {
        this.error = this.upgradeHint(channel + ' messaging');
        return;
      }
    }
    this.busy = true;
    const payload = channel && recipient ? { channel, recipient } : {};
    this.api.sendQuotation(q.id, payload).subscribe({
      next: (updated) => {
        this.busy = false;
        this.selectedQuote = updated;
        const delivery = updated.sharePayload?.['lastDelivery'] as { status?: string } | undefined;
        this.message =
          `Quote ${updated.quoteNumber} SENT` +
          (delivery?.status ? ` · delivery ${delivery.status}` : '');
        this.loadQuotesForOpp(updated.opportunityId);
      },
      error: (err) => {
        this.busy = false;
        this.setError(err, 'Send failed');
        if (err?.status === 409) {
          this.message = 'Discount approval required — check Ops → Approvals, then send again';
          this.loadOps();
          this.api.listQuotationsForOpportunity(q.opportunityId).subscribe({
            next: (list) => {
              this.quotations = list || [];
              const refreshed = list?.find((x) => x.id === q.id);
              if (refreshed) {
                this.selectedQuote = refreshed;
              }
            },
          });
        }
      },
    });
  }

  reviseQuote(q: Quotation): void {
    this.busy = true;
    this.api.reviseQuotation(q.id).subscribe({
      next: (updated) => {
        this.busy = false;
        this.selectedQuote = updated;
        this.message = `Quote ${updated.quoteNumber} v${updated.versionNo} drafted`;
        this.loadQuotesForOpp(updated.opportunityId);
      },
      error: (err) => {
        this.busy = false;
        this.setError(err, 'Revise failed');
      },
    });
  }

  requestQuoteDiscountApproval(q: Quotation): void {
    if (!this.can('approvals')) {
      this.error = this.upgradeHint('Approvals');
      return;
    }
    this.busy = true;
    this.api.requestQuoteDiscountApproval(q.id).subscribe({
      next: (updated) => {
        this.busy = false;
        this.selectedQuote = updated;
        this.message = `Discount approval ${updated.approvalStatus} (#${updated.approvalId})`;
        this.loadQuotesForOpp(updated.opportunityId);
        this.loadOps();
      },
      error: (err) => {
        this.busy = false;
        this.setError(err, 'Discount approval request failed');
      },
    });
  }

  acceptQuote(q: Quotation): void {
    this.busy = true;
    this.api.acceptQuotation(q.id).subscribe({
      next: (updated) => {
        this.busy = false;
        this.selectedQuote = updated;
        const share = updated.sharePayload || {};
        const orderId = share['orderId'];
        const orderStatus =
          share['orderCreate'] && typeof share['orderCreate'] === 'object'
            ? String((share['orderCreate'] as Record<string, unknown>)['status'] || '')
            : '';
        this.message =
          `Quote ${updated.quoteNumber} accepted` +
          (orderId ? ` · order ${orderId}` : orderStatus ? ` · order ${orderStatus}` : '');
        this.loadQuotesForOpp(updated.opportunityId);
        this.loadOpportunities();
      },
      error: (err) => {
        this.busy = false;
        this.setError(err, 'Accept failed');
      },
    });
  }

  createPaymentLink(q: Quotation): void {
    this.busy = true;
    this.api.createPaymentLink(q.id).subscribe({
      next: (updated) => {
        this.busy = false;
        this.selectedQuote = updated;
        this.message = `Payment link: ${updated.paymentLinkUrl}`;
        this.loadQuotesForOpp(updated.opportunityId);
      },
      error: (err) => {
        this.busy = false;
        this.setError(err, 'Payment link failed');
      },
    });
  }

  markPaid(q: Quotation): void {
    this.busy = true;
    this.api.markQuotePaid(q.id).subscribe({
      next: (updated) => {
        this.busy = false;
        this.selectedQuote = updated;
        this.message = `Quote ${updated.quoteNumber} marked PAID`;
        this.loadQuotesForOpp(updated.opportunityId);
      },
      error: (err) => {
        this.busy = false;
        this.setError(err, 'Mark paid failed');
      },
    });
  }

  openPdf(q: Quotation): void {
    this.api.downloadQuotationPdf(q.id).subscribe({
      next: (blob) => {
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `${q.quoteNumber || 'quotation'}.pdf`;
        a.click();
        URL.revokeObjectURL(url);
      },
      error: (err) => this.setError(err, 'PDF download failed'),
    });
  }

  loadInsights(): void {
    this.api.analyticsDashboard().subscribe({
      next: (dash) => {
        const s =
          dash['summary'] && typeof dash['summary'] === 'object'
            ? (dash['summary'] as Record<string, unknown>)
            : dash;
        this.analytics = s;
        this.dashboardScope = String(dash['scope'] || s['scope'] || '');
        const pack = dash['rolePack'];
        this.dashboardRolePack = Array.isArray(pack) ? (pack as string[]) : [];
        this.leadFunnel = this.asRows(s, 'leadFunnel');
        this.leadSources = this.asRows(s, 'leadSources');
        this.campaignStats = this.asRows(s, 'campaigns');
        this.utmSources = this.asRows(s, 'utmSources');
        this.dealFunnel = this.asRows(s, 'dealFunnel');
        const kpis =
          dash['kpis'] && typeof dash['kpis'] === 'object'
            ? (dash['kpis'] as Record<string, unknown>)
            : {};
        this.dashboardKpis = {
          openDeals: Number(kpis['openDeals'] ?? s['openDeals'] ?? 0),
          wonDeals: Number(kpis['wonDeals'] ?? s['wonDeals'] ?? 0),
          lostDeals: Number(kpis['lostDeals'] ?? s['lostDeals'] ?? 0),
          overdueTasks: Number(kpis['overdueTasks'] ?? s['overdueTasks'] ?? 0),
          pipelineAmount: Number(kpis['pipelineAmount'] ?? 0),
          openLeads: Number(kpis['openLeads'] ?? s['openLeads'] ?? 0),
          hotLeads: Number(kpis['hotLeads'] ?? s['hotLeads'] ?? 0),
        };
        if (dash['pipeline'] && typeof dash['pipeline'] === 'object') {
          this.pipelineAnalytics = dash['pipeline'] as Record<string, unknown>;
        } else if (this.dashboardScope === 'OWN') {
          this.pipelineAnalytics = null;
        } else {
          this.api.pipelineAnalytics().subscribe({
            next: (p) => (this.pipelineAnalytics = p || null),
            error: () => (this.pipelineAnalytics = null),
          });
        }
      },
      error: (err) => this.setError(err, 'Analytics dashboard failed'),
    });
    this.api.listOpenTasks().subscribe({
      next: (t) => (this.openTasks = t || []),
      error: () => (this.openTasks = []),
    });
    this.loadReportSchedules();
    // Insurance KPIs only when FEATURE_CRM_INSURANCE modules are entitled (retail Insights unchanged otherwise).
    if (this.can('policies') || this.can('renewals') || this.can('commission')) {
      this.loadInsuranceSummary();
    } else {
      this.insuranceSummary = null;
    }
  }

  showDashboardWidget(key: string): boolean {
    if (!this.dashboardRolePack.length) {
      return true;
    }
    return this.dashboardRolePack.includes(key);
  }

  downloadAnalyticsExport(): void {
    this.api.exportAnalyticsCsv().subscribe({
      next: (blob) => {
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = 'crm-analytics.csv';
        a.click();
        URL.revokeObjectURL(url);
        this.message = 'Analytics CSV downloaded';
      },
      error: (err) => this.setError(err, 'Export failed'),
    });
  }

  loadReportSchedules(): void {
    this.api.listReportSchedules().subscribe({
      next: (rows) => (this.reportSchedules = rows || []),
      error: () => (this.reportSchedules = []),
    });
  }

  viewReportLastResult(code: string): void {
    if (!code) {
      return;
    }
    this.api.getReportLastResult(code).subscribe({
      next: (r) => {
        this.lastReportResult = r || null;
        this.message = `Loaded last result for ${code}`;
      },
      error: (err) => this.setError(err, 'Load report result failed'),
    });
  }

  pipelineRows(key: string): Array<Record<string, unknown>> {
    return this.asRows(this.pipelineAnalytics, key);
  }

  private asRows(source: Record<string, unknown> | null, key: string): Array<Record<string, unknown>> {
    const rows = source?.[key];
    return Array.isArray(rows) ? (rows as Array<Record<string, unknown>>) : [];
  }

  processSla(): void {
    this.api.processSlaAging().subscribe({
      next: (r) => {
        this.message = `SLA: created ${r.tasksCreated}, overdue open ${r.openOverdueTasks}`;
        this.loadInsights();
        if (this.module === 'home') {
          this.loadMyDay();
        }
      },
      error: (err) => this.setError(err, 'SLA process failed'),
    });
  }

  weekDays: Array<Record<string, unknown>> = [];
  weekLabel = '';
  calendarView: 'day' | 'week' | 'month' = 'week';
  closingTaskId: number | null = null;
  followUpNextDate = '';
  followUpNote = '';

  loadMyDay(): void {
    this.loadCalendar();
    this.api.myDay().subscribe({
      next: (snap) => {
        this.myDay = snap || null;
        const recent = snap?.['recentActivities'];
        this.myDayActivities = Array.isArray(recent) ? (recent as Array<Record<string, unknown>>) : [];
      },
      error: (err) => {
        this.myDay = null;
        this.myDayActivities = [];
        this.setError(err, 'Failed to load My Day');
      },
    });
  }

  loadCalendar(anchor?: string): void {
    this.api.myDayCalendar(this.calendarView, anchor).subscribe({
      next: (calendar) => {
        const days = calendar?.['days'];
        this.weekDays = Array.isArray(days) ? (days as Array<Record<string, unknown>>) : [];
        const start = String(calendar?.['rangeStart'] || '');
        const end = String(calendar?.['rangeEnd'] || '');
        this.weekLabel = start && end && start !== end ? `${start} – ${end}` : start;
      },
      error: () => {
        this.weekDays = [];
        this.weekLabel = '';
      },
    });
  }

  setCalendarView(view: 'day' | 'week' | 'month'): void {
    this.calendarView = view;
    const anchor = this.calendarAnchor();
    this.loadCalendar(anchor || undefined);
  }

  shiftCalendar(delta: number): void {
    const anchor = this.calendarAnchor();
    if (!anchor) {
      this.loadCalendar();
      return;
    }
    if (this.calendarView === 'month') {
      this.loadCalendar(this.addIsoMonths(anchor, delta));
      return;
    }
    const step = this.calendarView === 'day' ? 1 : 7;
    this.loadCalendar(this.addIsoDays(anchor, delta * step));
  }

  private calendarAnchor(): string {
    const inRange = this.weekDays.find((day) => day['inRange'] !== false);
    return String(inRange?.['date'] || this.weekDays[0]?.['date'] || '');
  }

  private addIsoDays(isoDate: string, days: number): string {
    const [year, month, day] = isoDate.split('-').map((part) => Number(part));
    const date = new Date(Date.UTC(year, month - 1, day));
    date.setUTCDate(date.getUTCDate() + days);
    return date.toISOString().slice(0, 10);
  }

  private addIsoMonths(isoDate: string, months: number): string {
    const [year, month, day] = isoDate.split('-').map((part) => Number(part));
    const date = new Date(Date.UTC(year, month - 1, 1));
    date.setUTCMonth(date.getUTCMonth() + months);
    const lastDay = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + 1, 0)).getUTCDate();
    date.setUTCDate(Math.min(day, lastDay));
    return date.toISOString().slice(0, 10);
  }

  dayItems(day: Record<string, unknown>, key: string): Array<Record<string, unknown>> {
    const rows = day[key];
    return Array.isArray(rows) ? (rows as Array<Record<string, unknown>>) : [];
  }

  myDayRows(key: string): Array<Record<string, unknown>> {
    return this.asRows(this.myDay, key);
  }

  myDayCount(key: string): number {
    const counts = this.myDay?.['counts'];
    if (counts && typeof counts === 'object') {
      return Number((counts as Record<string, unknown>)[key] ?? 0);
    }
    return 0;
  }

  isFollowUpTask(task: Record<string, unknown>): boolean {
    const source = String(task['sourceCode'] || '');
    return source === 'LEAD_FOLLOW_UP' || source === 'OPPORTUNITY_FOLLOW_UP';
  }

  beginFollowUpClose(task: Record<string, unknown>): void {
    const taskId = Number(task['id']);
    if (!taskId) {
      return;
    }
    this.closingTaskId = taskId;
    this.followUpNextDate = '';
    this.followUpNote = '';
  }

  completeMyDayTask(taskId: number): void {
    if (!taskId) {
      return;
    }
    const scheduling = this.closingTaskId === taskId;
    const nextFollowUpDate = scheduling ? this.followUpNextDate.trim() : '';
    const note = scheduling ? this.followUpNote.trim() : '';
    this.busy = true;
    this.api
      .completeTask(taskId, scheduling ? { nextFollowUpDate: nextFollowUpDate || undefined, note: note || undefined } : undefined)
      .subscribe({
        next: () => {
          this.busy = false;
          this.closingTaskId = null;
          this.followUpNextDate = '';
          this.followUpNote = '';
          this.message = nextFollowUpDate
            ? `Follow-up closed. Next one is ${nextFollowUpDate}.`
            : `Task #${taskId} done`;
          this.loadMyDay();
        },
        error: (err) => {
          this.busy = false;
          this.setError(err, 'Complete task failed');
        },
      });
  }

  openMyDayLead(leadId: number): void {
    if (!leadId) {
      return;
    }
    this.api.getLead(leadId).subscribe({
      next: (lead) => {
        void this.router.navigate(['/leads']);
        this.applyModule('leads', true);
        this.openLead(lead);
      },
      error: (err) => this.setError(err, 'Open lead failed'),
    });
  }

  openCalendarItem(item: Record<string, unknown>): void {
    const relatedId = Number(item['relatedId']);
    const relatedType = String(item['relatedType'] || '');
    if (!relatedId) {
      return;
    }
    if (relatedType === 'LEAD') {
      this.openMyDayLead(relatedId);
      return;
    }
    if (relatedType === 'OPPORTUNITY') {
      this.openMyDayDeal(relatedId);
    }
  }

  lastFollowUpOn(record: { attributes?: Record<string, unknown> | null } | null): string {
    const value = record?.attributes?.['lastFollowUpOn'];
    return typeof value === 'string' ? value : '';
  }

  private openMyDayDeal(opportunityId: number): void {
    this.api.getOpportunity(opportunityId).subscribe({
      next: (opp) => {
        void this.router.navigate(['/deals']);
        this.applyModule('deals', true);
        this.openOpp(opp);
      },
      error: (err) => this.setError(err, 'Open deal failed'),
    });
  }

  convertSelectedLead(): void {
    if (!this.selectedLead) {
      return;
    }
    if (this.convertTarget === 'SCHOOL_INQUIRY') {
      this.error = 'School convert stays here until the admission service accepts the enquiry.';
      return;
    }
    this.busy = true;
    this.error = '';
    this.api.convertLead(this.selectedLead.id, this.convertTarget).subscribe({
      next: (res) => {
        this.busy = false;
        this.lastConvert = res;
        const status = String(res['status'] || '');
        const mode = String(res['mode'] || '');
        const externalId = res['externalId'] ? String(res['externalId']) : '';
        const errMsg = res['errorMessage'] ? String(res['errorMessage']) : '';
        if (status === 'FAILED') {
          this.error =
            'Failed. Nothing was created in the other system.' + (errMsg ? ` ${errMsg}` : '');
          this.message = '';
        } else if (status === 'SKIPPED') {
          this.message = 'Skipped. The enquiry was kept here and was not sent.';
        } else if (status === 'ACKED' || res['alreadyConverted']) {
          this.message =
            `Already converted to ${this.convertTarget}` +
            (externalId ? ` · id ${externalId}` : '');
        } else {
          this.message =
            `Convert ${this.convertTarget}: ${status}` +
            (mode ? ` · ${mode}` : '') +
            (externalId ? ` · id ${externalId}` : '');
        }
        this.api.getLead(this.selectedLead!.id).subscribe({
          next: (lead) => {
            this.selectedLead = lead;
            const idx = this.leads.findIndex((l) => l.id === lead.id);
            if (idx >= 0) {
              this.leads = [...this.leads.slice(0, idx), lead, ...this.leads.slice(idx + 1)];
              this.rebuildLeadKanban();
            }
          },
        });
        this.loadTimeline(this.selectedLead!.id);
      },
      error: (err) => {
        this.busy = false;
        this.setError(err, 'Convert failed');
      },
    });
  }

  convertRef(target: string): { status?: string; externalId?: string } | null {
    const refs = this.selectedLead?.externalRefs;
    if (!refs || !refs[target] || typeof refs[target] !== 'object') {
      return null;
    }
    return refs[target] as { status?: string; externalId?: string };
  }

  funnelRows(key: string): Array<Record<string, unknown>> {
    return this.asRows(this.analytics, key);
  }

  loadCampaigns(): void {
    if (!this.can('campaigns')) {
      this.campaigns = [];
      return;
    }
    this.api.listCampaigns().subscribe({
      next: (list) => {
        this.campaigns = list || [];
        if (!this.captureDemo.publicKey && this.campaigns.length) {
          this.captureDemo.publicKey = this.campaigns[0].publicKey;
        }
      },
      error: (err) => {
        const status = err?.status;
        if (status === 403 || status === 402) {
          this.campaigns = [];
          return;
        }
        this.setError(err, 'Failed to load campaigns');
      },
    });
  }

  createCampaign(): void {
    if (!this.campaignForm.code.trim() || !this.campaignForm.name.trim()) {
      this.error = 'Campaign code and name required';
      return;
    }
    this.busy = true;
    this.api
      .upsertCampaign({
        code: this.campaignForm.code.trim(),
        name: this.campaignForm.name.trim(),
        status: 'ACTIVE',
        channel: this.campaignForm.channel || null,
        utmSource: this.campaignForm.utmSource || null,
        utmMedium: this.campaignForm.utmMedium || null,
        utmCampaign: this.campaignForm.utmCampaign || this.campaignForm.code.trim().toLowerCase(),
        landingUrl: this.campaignForm.landingUrl || null,
      })
      .subscribe({
        next: (c) => {
          this.busy = false;
          this.message = `Campaign ${c.code} · capture ${c.capturePath}`;
          this.captureDemo.publicKey = c.publicKey;
          this.campaignForm = {
            code: '',
            name: '',
            channel: 'PAID_SEARCH',
            utmSource: 'google',
            utmMedium: 'cpc',
            utmCampaign: '',
            landingUrl: '',
          };
          this.loadCampaigns();
        },
        error: (err) => {
          this.busy = false;
          this.setError(err, 'Create campaign failed');
        },
      });
  }

  runPublicCapture(): void {
    if (!this.captureDemo.publicKey.trim()) {
      this.error = 'Pick a campaign public key';
      return;
    }
    this.busy = true;
    this.api
      .publicCapture(this.captureDemo.publicKey.trim(), {
        title: this.captureDemo.title || 'Landing page lead',
        phone: this.captureDemo.phone || null,
        email: this.captureDemo.email || null,
      })
      .subscribe({
        next: (lead) => {
          this.busy = false;
          this.message = `Public capture → lead #${lead.id} · utm ${lead.utmSource || '—'}`;
          this.loadLeads();
          this.setModule('leads');
          this.openLead(lead);
        },
        error: (err) => {
          this.busy = false;
          this.setError(err, 'Public capture failed');
        },
      });
  }

  campaignName(id?: number | null): string {
    if (!id) {
      return '—';
    }
    return this.campaigns.find((c) => c.id === id)?.name || String(id);
  }

  loadOps(): void {
    this.api.forecast().subscribe({
      next: (f) => {
        this.forecast = f;
        const period = String(f['periodYm'] || '');
        if (period && !this.forecastCommitForm.periodYm) {
          this.forecastCommitForm.periodYm = period;
        }
      },
      error: (err) => this.setError(err, 'Forecast failed'),
    });
    this.api.listApprovals().subscribe({
      next: (a) => (this.approvals = a || []),
      error: () => (this.approvals = []),
    });
    this.api.listFieldAcl().subscribe({
      next: (a) => (this.fieldAcl = a || []),
      error: () => (this.fieldAcl = []),
    });
    this.api.adapterEvents().subscribe({
      next: (e) => (this.adapterEvents = e || []),
      error: () => (this.adapterEvents = []),
    });
    this.api.ensureScoreRules().subscribe({
      next: (r) => (this.scoreRules = r || []),
      error: () => (this.scoreRules = []),
    });
    this.loadScoreBands();
    this.loadQualificationSchemas();
    if (this.can('automation')) {
      this.api.listStageAutomationRules().subscribe({
        next: (r) => (this.stageAutomationRules = r || []),
        error: () => (this.stageAutomationRules = []),
      });
    } else {
      this.stageAutomationRules = [];
    }
    if (this.can('sequences')) {
      this.loadSequences();
      this.loadSequenceEnrollments();
    }
    this.loadOpsCalendar();
    this.api.meters().subscribe({
      next: (m) => {
        this.meters = m;
        const seats = m['seats'] as Record<string, unknown> | undefined;
        this.seatsDraft = Number(seats?.['used'] ?? 0);
      },
      error: () => (this.meters = null),
    });
  }

  loadOpsCalendar(): void {
    const from = this.opsCalendarFrom.trim();
    const fromIso = from ? new Date(`${from}T00:00:00`).toISOString() : undefined;
    this.api.listOpsCalendar(fromIso).subscribe({
      next: (rows) => (this.opsCalendarEvents = rows || []),
      error: () => (this.opsCalendarEvents = []),
    });
  }

  saveForecastCommit(): void {
    const period = (this.forecastCommitForm.periodYm || '').trim();
    if (!period) {
      this.error = 'Period YYYY-MM required';
      return;
    }
    this.busy = true;
    this.api
      .upsertForecastCommit({
        periodYm: period,
        amount: Number(this.forecastCommitForm.amount) || 0,
        note: this.forecastCommitForm.note || undefined,
      })
      .subscribe({
        next: () => {
          this.busy = false;
          this.message = `Forecast commit saved for ${period}`;
          this.error = '';
          this.loadOps();
        },
        error: (err) => {
          this.busy = false;
          this.setError(err, 'Forecast commit failed');
        },
      });
  }

  saveSeatsMeter(): void {
    this.busy = true;
    this.api.setSeatsUsed(Number(this.seatsDraft) || 0).subscribe({
      next: (m) => {
        this.busy = false;
        this.meters = m;
        this.message = 'Seats meter updated';
        this.error = '';
      },
      error: (err) => {
        this.busy = false;
        this.setError(err, 'Seats meter update failed');
      },
    });
  }

  loadCases(): void {
    this.api.listCases(this.caseFilterStatus || undefined).subscribe({
      next: (rows) => {
        this.cases = rows || [];
        for (const c of this.cases) {
          if (!this.csatDraft[c.id]) {
            this.csatDraft[c.id] = { score: 5, comment: '' };
          }
        }
      },
      error: (err) => this.setError(err, 'Cases failed to load'),
    });
  }

  createCase(): void {
    if (!this.caseForm.subject.trim()) {
      this.error = 'Case subject is required';
      return;
    }
    this.busy = true;
    this.error = '';
    const body: Record<string, unknown> = {
      subject: this.caseForm.subject.trim(),
      priority: this.caseForm.priority,
    };
    if (this.caseForm.assignedTo.trim()) {
      body['assignedTo'] = this.caseForm.assignedTo.trim();
    }
    if (this.caseForm.relatedLeadId) {
      body['relatedLeadId'] = this.caseForm.relatedLeadId;
    }
    if (this.caseForm.relatedOpportunityId) {
      body['relatedOpportunityId'] = this.caseForm.relatedOpportunityId;
    }
    this.api.createCase(body).subscribe({
      next: () => {
        this.busy = false;
        this.message = 'Case created';
        this.caseForm = {
          subject: '',
          priority: 'MEDIUM',
          assignedTo: '',
          relatedLeadId: null,
          relatedOpportunityId: null,
        };
        this.loadCases();
      },
      error: (err) => {
        this.busy = false;
        this.setError(err, 'Create case failed');
      },
    });
  }

  setCaseStatus(c: CrmCase, status: string): void {
    this.busy = true;
    this.api.updateCaseStatus(c.id, { status }).subscribe({
      next: () => {
        this.busy = false;
        this.message = `Case #${c.id} → ${status}`;
        this.loadCases();
      },
      error: (err) => {
        this.busy = false;
        this.setError(err, 'Update case status failed');
      },
    });
  }

  submitCsat(c: CrmCase): void {
    const draft = this.csatDraft[c.id] || { score: 5, comment: '' };
    this.busy = true;
    this.api.submitCaseCsat(c.id, { score: draft.score, comment: draft.comment || undefined }).subscribe({
      next: () => {
        this.busy = false;
        this.message = `CSAT ${draft.score}/5 saved for case #${c.id}`;
        this.loadCases();
      },
      error: (err) => {
        this.busy = false;
        this.setError(err, 'CSAT submit failed');
      },
    });
  }

  csatSurveyUrl(c: CrmCase): string {
    const token = c.csatPublicToken;
    if (!token) {
      return '';
    }
    return `${window.location.origin}/survey/${token}`;
  }

  copyCsatPublicLink(c: CrmCase): void {
    const text = this.csatSurveyUrl(c);
    if (!text) {
      return;
    }
    if (navigator.clipboard?.writeText) {
      navigator.clipboard.writeText(text).then(
        () => {
          this.message = `Copied CSAT link for case #${c.id}`;
        },
        () => {
          this.message = text;
        }
      );
    } else {
      this.message = text;
    }
  }

  loadAccountPolicies(accountId: number): void {
    if (!this.can('policies')) {
      this.accountPolicies = [];
      return;
    }
    this.api.listPolicies({ accountId }).subscribe({
      next: (rows) => {
        this.accountPolicies = rows || [];
        this.touchUi();
      },
      error: () => {
        this.accountPolicies = [];
      },
    });
  }

  loadPolicies(): void {
    this.api
      .listPolicies({
        status: this.policyFilterStatus || undefined,
        renewalWindow: this.policyFilterRenewalWindow || undefined,
        q: this.policyFilterQ || undefined,
      })
      .subscribe({
        next: (rows) => {
          this.policies = rows || [];
          this.touchUi();
        },
        error: (err) => this.setError(err, 'Policies failed to load'),
      });
  }

  createPolicy(): void {
    if (this.policyForm.accountId == null) {
      this.error = 'Account id is required';
      return;
    }
    this.busy = true;
    this.error = '';
    const body: Record<string, unknown> = {
      accountId: this.policyForm.accountId,
      premiumFrequency: this.policyForm.premiumFrequency || 'YEARLY',
    };
    if (this.policyForm.policyNumber.trim()) {
      body['policyNumber'] = this.policyForm.policyNumber.trim();
    }
    if (this.policyForm.productType.trim()) {
      body['productType'] = this.policyForm.productType.trim();
    }
    if (this.policyForm.insurerCode.trim()) {
      body['insurerCode'] = this.policyForm.insurerCode.trim();
    }
    if (this.policyForm.premiumAmount != null) {
      body['premiumAmount'] = this.policyForm.premiumAmount;
    }
    if (this.policyForm.startDate) {
      body['startDate'] = this.policyForm.startDate;
    }
    if (this.policyForm.endDate) {
      body['endDate'] = this.policyForm.endDate;
      body['nextRenewalDate'] = this.policyForm.endDate;
    }
    if (this.policyForm.ownerUserId.trim()) {
      body['ownerUserId'] = this.policyForm.ownerUserId.trim();
    }
    this.api.createPolicy(body).subscribe({
      next: () => {
        this.busy = false;
        this.message = 'Policy draft created';
        this.policyForm = {
          accountId: this.policyForm.accountId,
          policyNumber: '',
          productType: '',
          insurerCode: '',
          premiumAmount: null,
          premiumFrequency: 'YEARLY',
          startDate: '',
          endDate: '',
          ownerUserId: '',
        };
        this.loadPolicies();
      },
      error: (err) => {
        this.busy = false;
        this.setError(err, 'Create policy failed');
      },
    });
  }

  activatePolicy(p: CrmPolicy): void {
    this.busy = true;
    this.api.activatePolicy(p.id).subscribe({
      next: () => {
        this.busy = false;
        this.message = `Policy #${p.id} activated`;
        this.loadPolicies();
        this.loadInsuranceSummary();
      },
      error: (err) => {
        this.busy = false;
        this.setError(err, 'Activate policy failed');
      },
    });
  }

  ensureRenewalForPolicy(p: CrmPolicy): void {
    this.busy = true;
    this.api.ensurePolicyRenewal(p.id).subscribe({
      next: () => {
        this.busy = false;
        this.message = `Renewal ensured for policy #${p.id}`;
      },
      error: (err) => {
        this.busy = false;
        this.setError(err, 'Ensure renewal failed');
      },
    });
  }

  deletePolicy(p: CrmPolicy): void {
    this.busy = true;
    this.api.deletePolicy(p.id).subscribe({
      next: () => {
        this.busy = false;
        this.message = `Policy #${p.id} deleted`;
        this.loadPolicies();
      },
      error: (err) => {
        this.busy = false;
        this.setError(err, 'Delete policy failed');
      },
    });
  }

  loadRenewals(): void {
    this.api.renewalBoard().subscribe({
      next: (board) => {
        this.renewalBoard = board || null;
        this.renewalBuckets = [
          { label: 'Overdue', rows: board?.overdue || [] },
          { label: 'Due', rows: board?.due || [] },
          { label: 'Upcoming', rows: board?.upcoming || [] },
        ];
        this.touchUi();
      },
      error: (err) => this.setError(err, 'Renewals board failed to load'),
    });
  }

  createRenewal(): void {
    if (this.renewalForm.policyId == null || !this.renewalForm.dueDate) {
      this.error = 'Policy id and due date are required';
      return;
    }
    this.busy = true;
    const body: Record<string, unknown> = {
      policyId: this.renewalForm.policyId,
      dueDate: this.renewalForm.dueDate,
      createTask: this.renewalForm.createTask,
    };
    if (this.renewalForm.assignedTo.trim()) {
      body['assignedTo'] = this.renewalForm.assignedTo.trim();
    }
    this.api.createPolicyRenewal(body).subscribe({
      next: () => {
        this.busy = false;
        this.message = 'Renewal created';
        this.renewalForm = {
          policyId: this.renewalForm.policyId,
          dueDate: '',
          assignedTo: '',
          createTask: true,
        };
        this.loadRenewals();
      },
      error: (err) => {
        this.busy = false;
        this.setError(err, 'Create renewal failed');
      },
    });
  }

  completeRenewal(r: CrmPolicyRenewal, outcome: 'RENEWED' | 'LAPSED'): void {
    this.busy = true;
    this.api.completePolicyRenewal(r.id, { outcome }).subscribe({
      next: () => {
        this.busy = false;
        this.message = `Renewal #${r.id} → ${outcome}`;
        this.loadRenewals();
      },
      error: (err) => {
        this.busy = false;
        this.setError(err, 'Complete renewal failed');
      },
    });
  }

  loadCommissionRules(): void {
    this.api.listCommissionRules().subscribe({
      next: (rows) => {
        this.commissionRules = rows || [];
        this.touchUi();
      },
      error: (err) => this.setError(err, 'Commission rules failed to load'),
    });
  }

  createCommissionRule(): void {
    if (this.commissionRuleForm.agentPct == null) {
      this.error = 'Agent % is required';
      return;
    }
    this.busy = true;
    const body: Record<string, unknown> = {
      agentPct: this.commissionRuleForm.agentPct,
      adminPct: this.commissionRuleForm.adminPct ?? 0,
      priority: this.commissionRuleForm.priority ?? 100,
    };
    if (this.commissionRuleForm.productType.trim()) {
      body['productType'] = this.commissionRuleForm.productType.trim();
    }
    if (this.commissionRuleForm.insurerCode.trim()) {
      body['insurerCode'] = this.commissionRuleForm.insurerCode.trim();
    }
    this.api.createCommissionRule(body).subscribe({
      next: () => {
        this.busy = false;
        this.message = 'Commission rule saved';
        this.commissionRuleForm = {
          productType: '',
          insurerCode: '',
          agentPct: 10,
          adminPct: 0,
          priority: 100,
        };
        this.loadCommissionRules();
      },
      error: (err) => {
        this.busy = false;
        this.setError(err, 'Create commission rule failed');
      },
    });
  }

  deleteCommissionRule(r: CrmCommissionRule): void {
    this.busy = true;
    this.api.deleteCommissionRule(r.id).subscribe({
      next: () => {
        this.busy = false;
        this.message = `Rule #${r.id} deleted`;
        this.loadCommissionRules();
      },
      error: (err) => {
        this.busy = false;
        this.setError(err, 'Delete commission rule failed');
      },
    });
  }

  loadCommissionEntries(): void {
    this.api
      .listCommissionEntries({
        status: this.commissionEntryFilterStatus || undefined,
      })
      .subscribe({
        next: (rows) => {
          this.commissionEntries = rows || [];
          this.touchUi();
        },
        error: (err) => this.setError(err, 'Commission entries failed to load'),
      });
  }

  markCommissionPaid(e: CrmCommissionEntry): void {
    this.busy = true;
    this.api.markCommissionPaid(e.id).subscribe({
      next: () => {
        this.busy = false;
        this.message = `Commission #${e.id} marked paid`;
        this.loadCommissionEntries();
        this.loadInsuranceSummary();
      },
      error: (err) => {
        this.busy = false;
        this.setError(err, 'Mark commission paid failed');
      },
    });
  }

  loadInsuranceSummary(): void {
    if (!this.can('policies') && !this.can('commission') && !this.can('renewals')) {
      return;
    }
    this.api.insuranceSummary().subscribe({
      next: (sum) => {
        this.insuranceSummary = sum || null;
        this.touchUi();
      },
      error: () => {
        this.insuranceSummary = null;
      },
    });
  }

  /** Insurance KPI helpers for Insights (null-safe; number pipe–friendly). */
  insuranceKpi(section: 'policies' | 'renewals' | 'commission', key: string): number {
    const block = this.insuranceSummary?.[section];
    if (!block || typeof block !== 'object') {
      return 0;
    }
    const v = block[key];
    const n = typeof v === 'number' ? v : Number(v);
    return Number.isFinite(n) ? n : 0;
  }

  // —— Motor Insurance Phase 1 ——
  loadVehicles(): void {
    if (!this.can('vehicles')) {
      this.vehicles = [];
      return;
    }
    this.api
      .listVehicles({
        accountId: this.vehicleFilterAccountId ?? undefined,
        q: this.vehicleFilterQ || undefined,
      })
      .subscribe({
        next: (rows) => {
          this.vehicles = rows || [];
          this.touchUi();
        },
        error: (err) => this.setError(err, 'Vehicles failed to load'),
      });
  }

  onVehicleRegDraftChange(): void {
    this.vehicleRegWarning = '';
    this.touchUi();
  }

  checkVehicleRegistration(): void {
    const reg = (this.vehicleForm.registrationNumber || '').trim();
    if (!reg || !this.can('vehicles')) {
      this.vehicleRegWarning = '';
      return;
    }
    this.api.checkVehicleRegistration(reg).subscribe({
      next: (check) => {
        this.vehicleRegWarning = check?.exists ? check.warning || 'Registration already exists' : '';
        this.touchUi();
      },
      error: () => {
        this.vehicleRegWarning = '';
      },
    });
  }

  createVehicle(): void {
    if (!this.can('vehicles')) {
      this.error = this.upgradeHint('Motor vehicles');
      return;
    }
    if (!this.vehicleForm.registrationNumber.trim()) {
      this.error = 'Registration is required';
      return;
    }
    if (this.vehicleForm.accountId == null) {
      this.error = 'Customer account id is required';
      return;
    }
    if (this.vehicleRegWarning) {
      this.error = this.vehicleRegWarning;
      return;
    }
    this.busy = true;
    this.error = '';
    const body: Record<string, unknown> = {
      registrationNumber: this.vehicleForm.registrationNumber.trim(),
      accountId: this.vehicleForm.accountId,
      vehicleClass: this.vehicleForm.vehicleClass || 'PRIVATE_CAR',
    };
    if (this.vehicleForm.make.trim()) {
      body['make'] = this.vehicleForm.make.trim();
    }
    if (this.vehicleForm.model.trim()) {
      body['model'] = this.vehicleForm.model.trim();
    }
    if (this.vehicleForm.variant.trim()) {
      body['variant'] = this.vehicleForm.variant.trim();
    }
    if (this.vehicleForm.manufacturingYear != null) {
      body['manufacturingYear'] = this.vehicleForm.manufacturingYear;
    }
    if (this.vehicleForm.fuelType.trim()) {
      body['fuelType'] = this.vehicleForm.fuelType.trim();
    }
    if (this.vehicleForm.chassisNumber.trim()) {
      body['chassisNumber'] = this.vehicleForm.chassisNumber.trim();
    }
    if (this.vehicleForm.engineNumber.trim()) {
      body['engineNumber'] = this.vehicleForm.engineNumber.trim();
    }
    if (this.vehicleForm.rtoCode.trim()) {
      body['rtoCode'] = this.vehicleForm.rtoCode.trim();
    }
    this.api.createVehicle(body).subscribe({
      next: (created) => {
        this.busy = false;
        this.message = `Vehicle #${created.id} registered`;
        this.vehicleForm = {
          registrationNumber: '',
          accountId: this.vehicleForm.accountId,
          make: '',
          model: '',
          variant: '',
          manufacturingYear: null,
          vehicleClass: 'PRIVATE_CAR',
          fuelType: '',
          chassisNumber: '',
          engineNumber: '',
          rtoCode: '',
        };
        this.vehicleRegWarning = '';
        this.loadVehicles();
        if (created?.id) {
          this.selectVehicle(created);
        }
      },
      error: (err) => {
        this.busy = false;
        this.setError(err, 'Create vehicle failed');
      },
    });
  }

  selectVehicle(v: CrmVehicle): void {
    this.selectedVehicle = v;
    this.api.getVehicle(v.id).subscribe({
      next: (full) => {
        this.selectedVehicle = full;
        this.touchUi();
      },
      error: () => this.touchUi(),
    });
  }

  addVehicleOwner(): void {
    if (!this.selectedVehicle) {
      this.error = 'Select a vehicle first';
      return;
    }
    if (this.vehicleOwnerForm.accountId == null) {
      this.error = 'Account id is required';
      return;
    }
    this.busy = true;
    this.api
      .addVehicleOwner(this.selectedVehicle.id, {
        accountId: this.vehicleOwnerForm.accountId,
        ownershipRole: this.vehicleOwnerForm.ownershipRole || 'REGISTERED_OWNER',
        isPrimary: true,
      })
      .subscribe({
        next: () => {
          this.busy = false;
          this.message = 'Customer linked to vehicle';
          this.selectVehicle(this.selectedVehicle!);
          this.loadVehicles();
        },
        error: (err) => {
          this.busy = false;
          this.setError(err, 'Link customer failed');
        },
      });
  }

  endVehicleOwner(ownershipId: number): void {
    if (!this.selectedVehicle) {
      return;
    }
    this.api.endVehicleOwner(this.selectedVehicle.id, ownershipId).subscribe({
      next: () => {
        this.message = 'Ownership ended';
        this.selectVehicle(this.selectedVehicle!);
        this.loadVehicles();
      },
      error: (err) => this.setError(err, 'End ownership failed'),
    });
  }

  deleteVehicle(id: number): void {
    if (!confirm(`Soft-delete vehicle #${id}?`)) {
      return;
    }
    this.api.deleteVehicle(id).subscribe({
      next: () => {
        this.message = `Vehicle #${id} deleted`;
        if (this.selectedVehicle?.id === id) {
          this.selectedVehicle = null;
        }
        this.loadVehicles();
      },
      error: (err) => this.setError(err, 'Delete vehicle failed'),
    });
  }

  loadMotorPolicies(): void {
    if (!this.can('motorPolicies') && !this.can('policies')) {
      this.motorPolicies = [];
      return;
    }
    this.api
      .listPolicies({
        status: this.motorPolicyFilterStatus || undefined,
        accountId: this.motorPolicyFilterAccountId ?? undefined,
        q: this.motorPolicyFilterQ || undefined,
      })
      .subscribe({
        next: (rows) => {
          const all = rows || [];
          this.motorPolicies = all.filter((p) => {
            const t = (p.productType || '').toUpperCase();
            return t === 'MOTOR' || t === 'MOTOR_FLEET' || t.startsWith('MOTOR');
          });
          this.touchUi();
        },
        error: (err) => this.setError(err, 'Motor policies failed to load'),
      });
  }

  createMotorPolicy(): void {
    if (!this.can('motorPolicies') && !this.can('policies')) {
      this.error = this.upgradeHint('Motor policies');
      return;
    }
    if (this.motorPolicyForm.accountId == null) {
      this.error = 'Account id is required';
      return;
    }
    this.busy = true;
    this.error = '';
    const body: Record<string, unknown> = {
      accountId: this.motorPolicyForm.accountId,
      productType: this.motorPolicyForm.productType || 'MOTOR',
      premiumFrequency: this.motorPolicyForm.premiumFrequency || 'YEARLY',
    };
    if (this.motorPolicyForm.policyNumber.trim()) {
      body['policyNumber'] = this.motorPolicyForm.policyNumber.trim();
    }
    if (this.motorPolicyForm.insurerCode.trim()) {
      body['insurerCode'] = this.motorPolicyForm.insurerCode.trim();
    }
    if (this.motorPolicyForm.premiumAmount != null) {
      body['premiumAmount'] = this.motorPolicyForm.premiumAmount;
    }
    if (this.motorPolicyForm.startDate) {
      body['startDate'] = this.motorPolicyForm.startDate;
    }
    if (this.motorPolicyForm.endDate) {
      body['endDate'] = this.motorPolicyForm.endDate;
    }
    this.api.createPolicy(body).subscribe({
      next: (created) => {
        const vehicleId = this.motorPolicyForm.vehicleId;
        const finish = () => {
          this.busy = false;
          this.message = `Motor policy #${created.id} created`;
          this.motorPolicyForm = {
            accountId: this.motorPolicyForm.accountId,
            policyNumber: '',
            productType: 'MOTOR',
            insurerCode: '',
            premiumAmount: null,
            premiumFrequency: 'YEARLY',
            startDate: '',
            endDate: '',
            vehicleId: null,
            coverType: 'COMPREHENSIVE',
            idvAmount: null,
          };
          this.loadMotorPolicies();
          this.selectMotorPolicy(created);
        };
        if (vehicleId != null) {
          this.api
            .attachPolicyVehicle(created.id, {
              vehicleId,
              coverType: this.motorPolicyForm.coverType || 'COMPREHENSIVE',
              idvAmount: this.motorPolicyForm.idvAmount,
            })
            .subscribe({
              next: () => finish(),
              error: (err) => {
                this.busy = false;
                this.setError(err, 'Policy created but vehicle attach failed');
                this.loadMotorPolicies();
              },
            });
        } else {
          finish();
        }
      },
      error: (err) => {
        this.busy = false;
        this.setError(err, 'Create motor policy failed');
      },
    });
  }

  selectMotorPolicy(p: CrmPolicy): void {
    this.selectedMotorPolicy = p;
    this.loadPolicyVehicles(p.id);
  }

  activateMotorPolicy(p: CrmPolicy): void {
    this.busy = true;
    this.api.activatePolicy(p.id).subscribe({
      next: () => {
        this.busy = false;
        this.message = `Policy #${p.id} activated`;
        this.loadMotorPolicies();
      },
      error: (err) => {
        this.busy = false;
        this.setError(err, 'Activate policy failed');
      },
    });
  }

  deleteMotorPolicy(p: CrmPolicy): void {
    if (!confirm(`Soft-delete motor policy #${p.id}?`)) {
      return;
    }
    this.busy = true;
    this.api.deletePolicy(p.id).subscribe({
      next: () => {
        this.busy = false;
        this.message = `Policy #${p.id} deleted`;
        if (this.selectedMotorPolicy?.id === p.id) {
          this.selectedMotorPolicy = null;
          this.policyVehicles = [];
        }
        this.loadMotorPolicies();
      },
      error: (err) => {
        this.busy = false;
        this.setError(err, 'Delete policy failed');
      },
    });
  }

  loadPolicyVehicles(policyId: number): void {
    this.api.listPolicyVehicles(policyId).subscribe({
      next: (rows) => {
        this.policyVehicles = rows || [];
        this.touchUi();
      },
      error: (err) => this.setError(err, 'Policy schedule failed to load'),
    });
  }

  attachPolicyVehicle(): void {
    if (!this.selectedMotorPolicy) {
      this.error = 'Select a motor policy first';
      return;
    }
    if (this.policyVehicleForm.vehicleId == null) {
      this.error = 'Vehicle id is required';
      return;
    }
    this.busy = true;
    const body: Record<string, unknown> = {
      vehicleId: this.policyVehicleForm.vehicleId,
      coverType: this.policyVehicleForm.coverType || 'COMPREHENSIVE',
    };
    if (this.policyVehicleForm.idvAmount != null) {
      body['idvAmount'] = this.policyVehicleForm.idvAmount;
    }
    this.api.attachPolicyVehicle(this.selectedMotorPolicy.id, body).subscribe({
      next: () => {
        this.busy = false;
        this.message = 'Vehicle added to schedule';
        this.policyVehicleForm = {
          vehicleId: null,
          coverType: 'COMPREHENSIVE',
          idvAmount: null,
        };
        this.loadPolicyVehicles(this.selectedMotorPolicy!.id);
        this.loadMotorPolicies();
      },
      error: (err) => {
        this.busy = false;
        this.setError(err, 'Attach vehicle failed');
      },
    });
  }

  detachPolicyVehicle(linkId: number): void {
    if (!this.selectedMotorPolicy) {
      return;
    }
    this.api.detachPolicyVehicle(this.selectedMotorPolicy.id, linkId).subscribe({
      next: () => {
        this.message = 'Vehicle removed from schedule';
        this.loadPolicyVehicles(this.selectedMotorPolicy!.id);
      },
      error: (err) => this.setError(err, 'Detach vehicle failed'),
    });
  }

  openIssuePolicy(): void {
    if (!this.can('policies')) {
      this.error = this.upgradeHint('Insurance policies');
      return;
    }
    if (!this.selectedLead) {
      this.error = 'Select a lead first';
      return;
    }
    this.leadDrawerTab = 'policy';
    this.showMoreLeadActions = false;
    this.lastIssuedPolicy = null;
    const lead = this.selectedLead;
    const fromConvert =
      this.lastPartyConvert && typeof this.lastPartyConvert['accountId'] === 'number'
        ? (this.lastPartyConvert['accountId'] as number)
        : null;
    const contactFromConvert =
      this.lastPartyConvert && typeof this.lastPartyConvert['contactId'] === 'number'
        ? (this.lastPartyConvert['contactId'] as number)
        : null;
    this.issuePolicyForm = {
      accountId: lead.accountId ?? fromConvert,
      contactId: lead.contactId ?? contactFromConvert,
      policyNumber: '',
      productType: '',
      insurerCode: '',
      premiumAmount: lead.amount != null ? Number(lead.amount) : null,
      premiumFrequency: 'YEARLY',
      startDate: '',
      endDate: '',
      activateAfterCreate: false,
    };
    if (!this.accounts.length) {
      this.loadAccounts();
    }
    this.error = '';
  }

  issuePolicyFromLead(): void {
    if (!this.can('policies')) {
      this.error = this.upgradeHint('Insurance policies');
      return;
    }
    if (!this.selectedLead) {
      this.error = 'Select a lead first';
      return;
    }
    if (this.issuePolicyForm.accountId == null) {
      this.error = 'Account is required — Convert to CRM first, or pick an existing account';
      return;
    }
    this.busy = true;
    this.error = '';
    const body: Record<string, unknown> = {
      accountId: this.issuePolicyForm.accountId,
      leadId: this.selectedLead.id,
      premiumFrequency: this.issuePolicyForm.premiumFrequency || 'YEARLY',
    };
    if (this.issuePolicyForm.contactId != null) {
      body['contactId'] = this.issuePolicyForm.contactId;
    }
    if (this.issuePolicyForm.policyNumber.trim()) {
      body['policyNumber'] = this.issuePolicyForm.policyNumber.trim();
    }
    if (this.issuePolicyForm.productType.trim()) {
      body['productType'] = this.issuePolicyForm.productType.trim();
    }
    if (this.issuePolicyForm.insurerCode.trim()) {
      body['insurerCode'] = this.issuePolicyForm.insurerCode.trim();
    }
    if (this.issuePolicyForm.premiumAmount != null) {
      body['premiumAmount'] = this.issuePolicyForm.premiumAmount;
    }
    if (this.issuePolicyForm.startDate) {
      body['startDate'] = this.issuePolicyForm.startDate;
    }
    if (this.issuePolicyForm.endDate) {
      body['endDate'] = this.issuePolicyForm.endDate;
      body['nextRenewalDate'] = this.issuePolicyForm.endDate;
    }
    if (this.selectedLead.ownerUserId) {
      body['ownerUserId'] = this.selectedLead.ownerUserId;
    }
    const activate = this.issuePolicyForm.activateAfterCreate;
    this.api.createPolicy(body).subscribe({
      next: (created) => {
        const finish = (policy: CrmPolicy) => {
          this.busy = false;
          this.lastIssuedPolicy = policy;
          this.message = activate
            ? `Policy #${policy.id} issued and activated from lead #${this.selectedLead!.id}`
            : `Policy #${policy.id} draft issued from lead #${this.selectedLead!.id}`;
          this.loadInsuranceSummary();
          this.touchUi();
        };
        if (activate && created?.id != null) {
          this.api.activatePolicy(created.id).subscribe({
            next: (active) => finish(active),
            error: (err) => {
              this.busy = false;
              this.lastIssuedPolicy = created;
              this.setError(err, 'Policy created but activate failed');
            },
          });
        } else {
          finish(created);
        }
      },
      error: (err) => {
        this.busy = false;
        this.setError(err, 'Issue policy failed');
      },
    });
  }

  createStageRule(): void {
    if (!this.can('automation')) {
      this.error = this.upgradeHint('Automation');
      return;
    }
    const title = this.stageRuleForm.title.trim();
    if (!this.stageRuleForm.toStageCode.trim()) {
      this.error = 'Stage code is required';
      return;
    }
    if (this.stageRuleForm.actionType !== 'ENROLL_SEQUENCE' && !title) {
      this.error = 'Title/summary is required';
      return;
    }
    if (this.stageRuleForm.actionType === 'ENROLL_SEQUENCE' && this.stageRuleForm.sequenceId == null) {
      this.error = 'Pick a sequence for ENROLL_SEQUENCE';
      return;
    }
    this.busy = true;
    const actionConfig =
      this.stageRuleForm.actionType === 'CREATE_TASK'
        ? { title, dueHours: 24, priority: 'MEDIUM' }
        : this.stageRuleForm.actionType === 'TIMELINE_NOTE'
          ? { summary: title }
          : {
              sequenceId: this.stageRuleForm.sequenceId,
              recipientFrom: 'PHONE',
            };
    this.api
      .createStageAutomationRule({
        objectType: this.stageRuleForm.objectType,
        toStageCode: this.stageRuleForm.toStageCode.trim().toUpperCase(),
        actionType: this.stageRuleForm.actionType,
        actionConfig,
        active: true,
        sortOrder: 100,
      })
      .subscribe({
        next: () => {
          this.busy = false;
          this.message = 'Stage automation rule saved';
          this.loadOps();
        },
        error: (err) => {
          this.busy = false;
          this.setError(err, 'Stage rule failed');
        },
      });
  }

  toggleStageRule(rule: Record<string, unknown>): void {
    const id = Number(rule['id']);
    if (!id) {
      return;
    }
    this.busy = true;
    this.api.setStageAutomationActive(id, !rule['active']).subscribe({
      next: () => {
        this.busy = false;
        this.message = `Rule #${id} ${rule['active'] ? 'disabled' : 'enabled'}`;
        this.loadOps();
      },
      error: (err) => {
        this.busy = false;
        this.setError(err, 'Toggle rule failed');
      },
    });
  }

  loadSequenceEnrollments(): void {
    if (!this.can('sequences')) {
      return;
    }
    this.api.listSequenceEnrollments().subscribe({
      next: (rows) => (this.sequenceEnrollments = rows || []),
      error: () => (this.sequenceEnrollments = []),
    });
  }

  actOnEnrollment(id: number, action: 'pause' | 'resume' | 'cancel' | 'retry'): void {
    const call =
      action === 'pause'
        ? this.api.pauseSequenceEnrollment(id)
        : action === 'resume'
          ? this.api.resumeSequenceEnrollment(id)
          : action === 'cancel'
            ? this.api.cancelSequenceEnrollment(id)
            : this.api.retrySequenceEnrollment(id);
    this.busy = true;
    call.subscribe({
      next: () => {
        this.busy = false;
        this.message = `Enrollment #${id} ${action}`;
        this.loadSequenceEnrollments();
      },
      error: (err) => {
        this.busy = false;
        this.setError(err, `Enrollment ${action} failed`);
      },
    });
  }

  rescoreSelected(): void {
    if (!this.selectedLead) {
      return;
    }
    this.api.rescoreLead(this.selectedLead.id).subscribe({
      next: (lead) => {
        this.selectedLead = lead;
        this.message = `Lead score ${lead.score}`;
        this.loadLeads();
      },
      error: (err) => this.setError(err, 'Rescore failed'),
    });
  }

  logCallSelected(): void {
    if (!this.selectedLead) {
      return;
    }
    this.api
      .logCall({
        leadId: this.selectedLead.id,
        phone: this.callForm.phone || this.selectedLead.phone,
        outcome: this.callForm.outcome,
        durationSec: this.callForm.durationSec,
        direction: 'OUTBOUND',
      })
      .subscribe({
        next: () => {
          this.message = 'Call logged (+score if connected)';
          this.loadTimeline(this.selectedLead!.id);
          this.loadLeadCalls(this.selectedLead!.id);
          this.loadLeads();
        },
        error: (err) => this.setError(err, 'Call log failed'),
      });
  }

  loadLeadCalls(leadId: number): void {
    this.api.listCallsByLead(leadId).subscribe({
      next: (rows) => (this.leadCalls = rows || []),
      error: () => (this.leadCalls = []),
    });
  }

  deleteSelectedLead(): void {
    if (!this.selectedLead) {
      return;
    }
    const lead = this.selectedLead;
    const label = lead.title || lead.displayName || `#${lead.id}`;
    if (!confirm(`Delete lead "${label}"? This cannot be undone.`)) {
      return;
    }
    this.busy = true;
    this.api.deleteLead(lead.id).subscribe({
      next: () => {
        this.busy = false;
        this.closeLead();
        this.loadLeads();
        this.message = `Lead #${lead.id} deleted`;
        this.error = '';
      },
      error: (err) => {
        this.busy = false;
        this.setError(err, 'Delete lead failed');
      },
    });
  }

  clickToDialSelected(): void {
    if (!this.selectedLead || !this.ctiEnabled) {
      return;
    }
    const phone = (this.callForm.phone || this.selectedLead.phone || '').trim();
    if (!phone) {
      this.error = 'Phone required for click-to-dial';
      return;
    }
    this.busy = true;
    this.api.clickToDial({ phone, leadId: this.selectedLead.id }).subscribe({
      next: (res) => {
        this.busy = false;
        this.message = `CTI ${res['status'] || 'ok'} · call ${res['callId'] || ''}`;
        this.loadTimeline(this.selectedLead!.id);
      },
      error: (err) => {
        this.busy = false;
        this.setError(err, 'Click-to-dial failed');
      },
    });
  }

  bookMeetingSelected(): void {
    if (!this.selectedLead) {
      return;
    }
    this.bookMeeting('LEAD', this.selectedLead.id, () => {
      this.loadTimeline(this.selectedLead!.id);
      this.loadLeads();
    });
  }

  bookDealMeeting(): void {
    if (!this.selectedOpp) {
      return;
    }
    this.bookMeeting('OPPORTUNITY', this.selectedOpp.id, () => undefined);
  }

  private bookMeeting(relatedType: 'LEAD' | 'OPPORTUNITY', relatedId: number, afterSave: () => void): void {
    const startsAt = this.kolkataInstant(this.meetingWhen);
    if (!startsAt) {
      this.error = 'Choose the meeting date and time';
      return;
    }
    const endsAt = new Date(new Date(startsAt).getTime() + 30 * 60 * 1000).toISOString();
    this.busy = true;
    this.api
      .createCalendar({
        relatedType,
        relatedId,
        title: this.meetingTitle || 'Meeting',
        startsAt,
        endsAt,
      })
      .subscribe({
        next: () => {
          this.busy = false;
          this.message = `Meeting booked for ${this.meetingWhen.replace('T', ' ')}`;
          this.error = '';
          afterSave();
        },
        error: (err) => {
          this.busy = false;
          this.setError(err, 'Calendar failed');
        },
      });
  }

  beginMoveMeeting(meeting: Record<string, unknown>): void {
    this.movingMeetingId = Number(meeting['id']);
    this.meetingMoveWhen = this.kolkataLocal(String(meeting['startsAt'] || ''));
    this.error = '';
  }

  saveMovedMeeting(id: number): void {
    const startsAt = this.kolkataInstant(this.meetingMoveWhen);
    if (!startsAt) {
      this.error = 'Choose the meeting date and time';
      return;
    }
    this.busy = true;
    this.api.rescheduleCalendar(id, startsAt).subscribe({
      next: () => {
        this.busy = false;
        this.movingMeetingId = null;
        this.message = `Meeting moved to ${this.meetingMoveWhen.replace('T', ' ')}`;
        this.error = '';
        this.loadMyDay();
      },
      error: (err) => {
        this.busy = false;
        this.setError(err, 'Could not move the meeting');
      },
    });
  }

  cancelMeeting(id: number): void {
    this.busy = true;
    this.api.cancelCalendar(id).subscribe({
      next: () => {
        this.busy = false;
        if (this.movingMeetingId === id) {
          this.movingMeetingId = null;
        }
        this.message = 'Meeting cancelled';
        this.error = '';
        this.loadMyDay();
      },
      error: (err) => {
        this.busy = false;
        this.setError(err, 'Could not cancel the meeting');
      },
    });
  }

  /** Wall-clock time from the picker, read as Asia/Kolkata so My Day shows that same day. */
  private kolkataInstant(localDateTime: string): string {
    const match = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})/.exec((localDateTime || '').trim());
    if (!match) {
      return '';
    }
    const year = Number(match[1]);
    const month = Number(match[2]);
    const day = Number(match[3]);
    const hour = Number(match[4]);
    const minute = Number(match[5]);
    const utcMillis = Date.UTC(year, month - 1, day, hour, minute) - (5 * 60 + 30) * 60 * 1000;
    return new Date(utcMillis).toISOString();
  }

  private kolkataLocal(iso: string): string {
    const date = new Date(iso);
    if (Number.isNaN(date.getTime())) {
      return '';
    }
    const parts = new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Asia/Kolkata',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      hourCycle: 'h23',
    }).formatToParts(date);
    const value = (type: string) => parts.find((part) => part.type === type)?.value ?? '';
    return `${value('year')}-${value('month')}-${value('day')}T${value('hour')}:${value('minute')}`;
  }

  requestOppApproval(): void {
    if (!this.selectedOpp) {
      return;
    }
    this.api
      .requestApproval({
        objectType: 'OPPORTUNITY',
        objectId: this.selectedOpp.id,
        title: `Approve deal ${this.selectedOpp.name}`,
      })
      .subscribe({
        next: () => {
          this.message = 'Approval requested';
          this.loadOps();
        },
        error: (err) => this.setError(err, 'Approval failed'),
      });
  }

  decide(id: number, approve: boolean): void {
    this.api.decideApproval(id, approve).subscribe({
      next: () => {
        this.message = approve ? 'Approved' : 'Rejected';
        this.loadOps();
        if (this.module === 'home') {
          this.loadMyDay();
        }
        if (this.selectedQuote) {
          this.loadQuotesForOpp(this.selectedQuote.opportunityId);
          this.api.listQuotationsForOpportunity(this.selectedQuote.opportunityId).subscribe({
            next: (list) => {
              this.quotations = list || [];
              const refreshed = list?.find((x) => x.id === this.selectedQuote?.id);
              if (refreshed) {
                this.selectedQuote = refreshed;
              }
            },
          });
        }
      },
      error: (err) => this.setError(err, 'Decide failed'),
    });
  }

  ensureAcl(): void {
    this.api.ensureFieldAcl().subscribe({
      next: (rows) => {
        this.fieldAcl = rows || [];
        this.message = 'Default field ACL seeded';
      },
      error: (err) => this.setError(err, 'ACL failed'),
    });
  }

  scheduleReport(): void {
    this.api
      .upsertReportSchedule({
        code: this.reportCode || 'DAILY_FUNNEL',
        name: 'Daily funnel digest',
        reportType: 'FUNNEL',
        frequency: 'DAILY',
        recipients: ['ops@example.com'],
        active: true,
      })
      .subscribe({
        next: () => {
          this.message = 'Report schedule saved';
          this.loadReportSchedules();
        },
        error: (err) => this.setError(err, 'Schedule failed'),
      });
  }

  runReports(): void {
    this.api.runReports().subscribe({
      next: (r) => {
        this.message = `Reports ran: ${r['ran']} (skipped ${r['skipped'] ?? 0})`;
        this.loadReportSchedules();
      },
      error: (err) => this.setError(err, 'Run reports failed'),
    });
  }

  runAdapter(): void {
    const body: Record<string, unknown> = {
      name: this.adapterName || 'Adapter lead',
      phone: this.adapterPhone || '9876500000',
      externalId: `${this.adapterProvider}-${Date.now()}`,
    };
    if (this.captureDemo.publicKey && (this.adapterProvider === 'META' || this.adapterProvider === 'GOOGLE')) {
      body['publicKey'] = this.captureDemo.publicKey;
    }
    this.api.adapterIngest(this.adapterProvider, body).subscribe({
      next: (res) => {
        this.message = `${this.adapterProvider} → ${res['status']} lead ${res['leadId']}`;
        this.loadLeads();
        this.loadOps();
      },
      error: (err) => this.setError(err, 'Adapter ingest failed'),
    });
  }

  courseOf(lead: Lead | null): string {
    const value = lead?.attributes?.['course'];
    return typeof value === 'string' ? value : '';
  }

  waDigits(phone: string | null | undefined): string {
    const digits = (phone || '').replace(/\D/g, '');
    if (digits.length === 10) {
      return '91' + digits;
    }
    return digits;
  }

  leadChecked(id: number): boolean {
    return this.selectedLeadIds.includes(id);
  }

  toggleLeadChecked(id: number, checked: boolean): void {
    this.selectedLeadIds = checked
      ? Array.from(new Set([...this.selectedLeadIds, id]))
      : this.selectedLeadIds.filter((value) => value !== id);
  }

  bulkAssignSelected(): void {
    if (!this.selectedLeadIds.length) {
      this.error = 'Select at least one lead';
      return;
    }
    this.busy = true;
    this.api
      .bulkAssignLeads({
        leadIds: this.selectedLeadIds,
        mode: this.bulkOwner ? 'MANUAL' : 'ROUND_ROBIN',
        ownerUserId: this.bulkOwner || null,
      })
      .subscribe({
        next: (res) => {
          this.busy = false;
          this.message = `Assigned ${res.assigned} lead${res.assigned === 1 ? '' : 's'}`;
          this.selectedLeadIds = [];
          this.loadLeads();
        },
        error: (err) => {
          this.busy = false;
          this.setError(err, 'Bulk assign failed');
        },
      });
  }

  submitOutcome(): void {
    if (!this.selectedLead) {
      return;
    }
    this.busy = true;
    this.api
      .logOutcome(this.selectedLead.id, {
        outcome: this.outcomeForm.outcome,
        note: this.outcomeForm.note || undefined,
        nextFollowUpDate: this.outcomeForm.nextFollowUpDate || null,
        stageId: this.outcomeForm.stageId,
      })
      .subscribe({
        next: (lead) => {
          this.busy = false;
          this.error = '';
          this.message = 'Outcome saved';
          this.showOutcome = false;
          this.selectedLead = lead;
          this.loadTimeline(lead.id);
          this.loadLeads();
        },
        error: (err) => {
          this.busy = false;
          this.setError(err, 'Could not save the outcome');
        },
      });
  }

  findDuplicates(silent = false): void {
    if (!this.selectedLead) {
      return;
    }
    this.api.findDuplicates(this.selectedLead.id).subscribe({
      next: (rows) => {
        this.duplicateHits = rows || [];
        if (silent) {
          return;
        }
        if (!this.duplicateHits.length) {
          this.message = 'No duplicates for enabled rules (phone/email/GSTIN)';
          return;
        }
        this.message = `Found ${this.duplicateHits.length} duplicate(s) — pick one to merge`;
      },
      error: (err) => {
        if (silent) {
          this.duplicateHits = [];
          return;
        }
        this.setError(err, 'Duplicate search failed');
      },
    });
  }

  loadEnterprise(): void {
    this.api.enterpriseSettings().subscribe({
      next: (s) => {
        this.enterpriseSettings = s;
        this.enterpriseForm = {
          dataResidency: String(s['dataResidency'] || 'IN'),
          preferredLanguage: String(s['preferredLanguage'] || 'en'),
          aiEnabled: !!s['aiEnabled'],
          auditExportEnabled: !!s['auditExportEnabled'],
          ssoEnabled: !!s['ssoEnabled'],
          ssoProvider: String(s['ssoProvider'] || ''),
          ssoMetadataUrl: String(s['ssoMetadataUrl'] || ''),
        };
        this.aiLanguage = this.enterpriseForm.preferredLanguage;
      },
      error: (err) => this.setError(err, 'Enterprise settings failed'),
    });
    this.api.ssoStatus().subscribe({
      next: (s) => (this.ssoNote = String(s['note'] || '')),
      error: () => (this.ssoNote = ''),
    });
    this.api.ssoHandshakeStatus().subscribe({
      next: (s) => {
        this.ssoHandshake = s;
        this.ssoAuthorizeUrl = '';
      },
      error: () => (this.ssoHandshake = null),
    });
    this.api.meters().subscribe({
      next: (m) => {
        this.meters = m;
        const seats = m['seats'] as Record<string, unknown> | undefined;
        this.seatsDraft = Number(seats?.['used'] ?? 0);
      },
      error: () => (this.meters = null),
    });
    this.api.listAuditExports().subscribe({
      next: (rows) => (this.auditExports = rows || []),
      error: () => (this.auditExports = []),
    });
  }

  beginSsoHandshake(): void {
    this.busy = true;
    this.api.ssoAuthorize().subscribe({
      next: (res) => {
        this.busy = false;
        this.ssoAuthorizeUrl = String(res['authorizeUrl'] || '');
        this.message = `SSO handshake state ${res['state']} · ${res['provider']}`;
        this.error = '';
      },
      error: (err) => {
        this.busy = false;
        this.setError(err, 'SSO authorize failed (enable crm.sso + client-id)');
      },
    });
  }

  saveEnterprise(): void {
    this.busy = true;
    this.api.updateEnterpriseSettings({ ...this.enterpriseForm }).subscribe({
      next: (s) => {
        this.busy = false;
        this.enterpriseSettings = s;
        this.message = `Enterprise saved · residency ${s['dataResidency']}`;
        this.aiLanguage = String(s['preferredLanguage'] || 'en');
        this.loadEnterprise();
      },
      error: (err) => {
        this.busy = false;
        this.setError(err, 'Save enterprise failed');
      },
    });
  }

  runAuditExport(): void {
    this.busy = true;
    this.api.requestAuditExport({ format: 'JSON' }).subscribe({
      next: (job) => {
        this.busy = false;
        this.message = `Audit export #${job['id']} ${job['status']} (${job['rowCount']} rows)`;
        this.loadEnterprise();
      },
      error: (err) => {
        this.busy = false;
        this.setError(err, 'Audit export failed');
      },
    });
  }

  runAi(kind: 'summarize' | 'nba' | 'score' | 'churn' | 'draft'): void {
    if (!this.selectedLead) {
      this.error = 'Select a lead first';
      return;
    }
    const id = this.selectedLead.id;
    const lang = this.aiLanguage || this.enterpriseForm.preferredLanguage;
    const obs =
      kind === 'summarize'
        ? this.api.summarizeLead(id, lang)
        : kind === 'nba'
          ? this.api.nextBestAction(id, lang)
          : kind === 'score'
            ? this.api.explainScore(id, lang)
            : kind === 'churn'
              ? this.api.churnUpsell(id, lang)
              : this.api.draftMessage(id, 'WHATSAPP', lang);
    obs.subscribe({
      next: (ins) => {
        this.lastInsight = ins;
        this.message = String(ins['title'] || 'AI done');
        this.loadLeadInsights();
        this.loadTimeline(id);
      },
      error: (err) => this.setError(err, 'AI action failed'),
    });
  }

  runWinPredict(): void {
    if (!this.selectedOpp) {
      this.error = 'Select a deal first';
      return;
    }
    this.api.winPredict(this.selectedOpp.id, this.aiLanguage || this.enterpriseForm.preferredLanguage).subscribe({
      next: (ins) => {
        this.lastInsight = ins;
        this.message = String(ins['title'] || 'Win predict');
      },
      error: (err) => this.setError(err, 'Win predict failed'),
    });
  }

  runOcrDemo(): void {
    this.api
      .ocrCard(
        {
          text: 'Name: Priya Shah\nPhone: 9876543210\nEmail: priya@example.com\nCompany: Acme Retail',
          leadId: this.selectedLead?.id || 0,
        },
        this.aiLanguage
      )
      .subscribe({
        next: (ins) => {
          this.lastInsight = ins;
          this.message = 'OCR card parsed';
        },
        error: (err) => this.setError(err, 'OCR failed'),
      });
  }

  runCopilot(): void {
    if (!this.copilotQuestion.trim()) {
      this.error = 'Enter a copilot question';
      return;
    }
    this.api
      .copilot({
        question: this.copilotQuestion.trim(),
        leadId: this.selectedLead?.id ?? null,
        opportunityId: this.selectedOpp?.id ?? null,
        language: this.aiLanguage || this.enterpriseForm.preferredLanguage,
      })
      .subscribe({
        next: (ins) => {
          this.lastInsight = ins;
          this.message = 'Copilot replied';
        },
        error: (err) => this.setError(err, 'Copilot failed'),
      });
  }

  loadLeadInsights(): void {
    if (!this.selectedLead) {
      this.aiInsights = [];
      return;
    }
    this.api.listAiInsights('LEAD', this.selectedLead.id).subscribe({
      next: (rows) => (this.aiInsights = rows || []),
      error: () => (this.aiInsights = []),
    });
  }

  loadTimeline(leadId: number): void {
    this.api.timeline(leadId).subscribe({
      next: (items) => (this.timeline = items || []),
      error: () => (this.timeline = []),
    });
  }

  addNote(): void {
    if (!this.selectedLead || !this.noteDraft.trim()) {
      return;
    }
    this.busy = true;
    this.api.addNote(this.selectedLead.id, this.noteDraft.trim()).subscribe({
      next: () => {
        this.busy = false;
        this.noteDraft = '';
        this.message = 'Note added';
        this.loadTimeline(this.selectedLead!.id);
      },
      error: (err) => {
        this.busy = false;
        this.setError(err, 'Failed to add note');
      },
    });
  }

  onMessageChannelChange(): void {
    if (!this.selectedLead) {
      return;
    }
    if (this.messageForm.channel === 'EMAIL') {
      this.messageForm.recipient = this.selectedLead.email || this.messageForm.recipient;
    } else {
      this.messageForm.recipient = this.selectedLead.phone || this.selectedLead.email || this.messageForm.recipient;
    }
  }

  useAiDraftForMessage(): void {
    if (!this.selectedLead || !this.can('ai')) {
      this.error = this.can('ai') ? 'Select a lead' : this.upgradeHint('AI');
      return;
    }
    this.busy = true;
    this.api.draftMessage(this.selectedLead.id, this.messageForm.channel).subscribe({
      next: (ins) => {
        this.busy = false;
        this.messageForm.body = String(ins['body'] || ins['draft'] || this.messageForm.body);
        this.lastInsight = ins;
        this.message = 'AI draft loaded into compose';
      },
      error: (err) => {
        this.busy = false;
        this.setError(err, 'AI draft failed');
      },
    });
  }

  sendLeadMessage(): void {
    if (!this.selectedLead || !this.messageForm.body.trim()) {
      this.error = 'Message body required';
      return;
    }
    if (!this.canChannel(this.messageForm.channel)) {
      this.error = this.upgradeHint(this.messageForm.channel);
      return;
    }
    this.busy = true;
    this.error = '';
    this.api
      .sendMessage({
        leadId: this.selectedLead.id,
        channel: this.messageForm.channel,
        recipient: this.messageForm.recipient || null,
        subject: this.messageForm.subject || null,
        body: this.messageForm.body.trim(),
      })
      .subscribe({
        next: (res) => {
          this.busy = false;
          const del = res['delivery'] as Record<string, unknown> | undefined;
          this.message =
            `Message ${res['eventType'] || 'queued'}` +
            (del?.['status'] ? ` · ${del['status']}` : '');
          this.messageForm.body = '';
          this.loadTimeline(this.selectedLead!.id);
        },
        error: (err) => {
          this.busy = false;
          this.setError(err, 'Send message failed');
        },
      });
  }

  moveLead(lead: Lead, stageId: number): void {
    const nextId = Number(stageId);
    if (!Number.isFinite(nextId) || Number(lead.stageId) === nextId) {
      return;
    }
    this.busy = true;
    this.api.moveStage(lead.id, nextId).subscribe({
      next: (updated) => {
        this.busy = false;
        this.message = `Moved to stage ${nextId}`;
        this.loadLeads();
        if (this.selectedLead?.id === updated.id) {
          this.openLead(updated);
        }
      },
      error: (err) => {
        this.busy = false;
        this.setError(err, 'Move stage failed');
      },
    });
  }

  moveOpp(opp: Opportunity, stageId: number): void {
    const nextId = Number(stageId);
    if (!Number.isFinite(nextId) || Number(opp.stageId) === nextId) {
      return;
    }
    const stage = this.dealStages.find((s) => Number(s.id) === nextId);
    if (stage?.won || stage?.lost) {
      const outcome: 'WON' | 'LOST' = stage.won ? 'WON' : 'LOST';
      this.closePrompt = { opp, stageId: nextId, outcome };
      this.closeReasonCode = '';
      this.closeReasonNote = '';
      this.closeReasons = [];
      this.api.listCloseReasons(outcome).subscribe({
        next: (rows) => {
          this.closeReasons = rows ?? [];
          if (this.closeReasons.length) {
            this.closeReasonCode = this.closeReasons[0].code;
          }
        },
        error: (err) => this.setError(err, 'Failed to load close reasons'),
      });
      return;
    }
    this.executeMoveOpp(opp, nextId);
  }

  cancelClosePrompt(): void {
    this.closePrompt = null;
    this.closeReasonCode = '';
    this.closeReasonNote = '';
    this.closeReasons = [];
  }

  confirmClosePrompt(): void {
    if (!this.closePrompt) {
      return;
    }
    if (!this.closeReasonCode.trim()) {
      this.error = 'Select a close reason';
      return;
    }
    const { opp, stageId } = this.closePrompt;
    this.executeMoveOpp(opp, stageId, {
      closeReasonCode: this.closeReasonCode.trim(),
      closeReasonNote: this.closeReasonNote.trim() || null,
    });
  }

  private executeMoveOpp(
    opp: Opportunity,
    stageId: number,
    body?: { closeReasonCode?: string | null; closeReasonNote?: string | null }
  ): void {
    this.busy = true;
    this.api.moveOpportunityStage(opp.id, stageId, body).subscribe({
      next: (updated) => {
        this.busy = false;
        this.cancelClosePrompt();
        const reason = updated.closeReasonCode ? ` · ${updated.closeReasonCode}` : '';
        this.message = `Deal moved · ${updated.status}${reason}`;
        this.loadOpportunities();
        if (this.selectedOpp?.id === updated.id) {
          this.openOpp(updated);
        }
      },
      error: (err) => {
        this.busy = false;
        this.setError(err, 'Move deal stage failed');
      },
    });
  }

  closeReasonLabel(code?: string | null): string {
    if (!code) {
      return '—';
    }
    const hit = this.closeReasons.find((r) => r.code === code);
    return hit ? hit.name : code;
  }

  assignSelected(): void {
    if (!this.selectedLead) {
      return;
    }
    const body =
      this.assignMode === 'ROUND_ROBIN'
        ? { mode: 'ROUND_ROBIN', teamId: 'DEFAULT' }
        : { mode: 'MANUAL', ownerUserId: this.manualOwner, teamId: 'DEFAULT' };
    if (this.assignMode === 'MANUAL' && !this.manualOwner.trim()) {
      this.error = 'Enter owner user id for manual assign';
      return;
    }
    this.busy = true;
    this.api.assignLead(this.selectedLead.id, body).subscribe({
      next: (lead) => {
        this.busy = false;
        this.message = `Assigned to ${lead.ownerUserId}`;
        this.selectedLead = lead;
        this.loadLeads();
        this.loadTimeline(lead.id);
      },
      error: (err) => {
        this.busy = false;
        this.setError(err, 'Assign failed — add team members for round-robin');
      },
    });
  }

  addMember(): void {
    if (!this.memberForm.userId.trim()) {
      this.error = 'userId required';
      return;
    }
    this.api
      .upsertMember({
        teamId: 'DEFAULT',
        userId: this.memberForm.userId.trim(),
        displayName: this.memberForm.displayName || undefined,
        active: true,
      })
      .subscribe({
        next: () => {
          this.memberForm = { userId: '', displayName: '' };
          this.message = 'Team member saved';
          this.loadMembers();
        },
        error: (err) => this.setError(err, 'Failed to save member'),
      });
  }

  onFileSelected(event: Event): void {
    const input = event.target as HTMLInputElement;
    this.importFile = input.files && input.files.length ? input.files[0] : null;
    this.importResult = null;
  }

  loadIntegrations(): void {
    const meta = new URLSearchParams(window.location.search).get('meta');
    if (meta === 'connected') {
      this.selectedIntegration = 'META';
      this.message =
        'Facebook account linked. Select a page. A test lead has not arrived yet, and live pages stay off until Meta approves the app.';
    } else if (meta === 'error') {
      this.selectedIntegration = 'META';
      this.error = 'Facebook connection did not finish. Connect again.';
    }
    this.api.listIntegrations().subscribe({
      next: (cards) => (this.integrationCards = cards || []),
      error: (err) => this.setError(err, 'Could not load integrations'),
    });
    this.loadMetaDesk();
    this.api.listWebForms().subscribe({
      next: (forms) => (this.webForms = forms || []),
      error: (err) => this.setError(err, 'Could not load forms'),
    });
    this.api.adapterEvents().subscribe({
      next: (events) => (this.adapterEvents = events || []),
      error: () => (this.adapterEvents = []),
    });
  }

  loadMetaDesk(): void {
    this.api.metaDesk().subscribe({
      next: (desk) => {
        this.metaDesk = desk;
        if (desk.fields && desk.fields.length) {
          this.metaFields = desk.fields.map((field) => ({ ...field }));
        }
      },
      error: () => (this.metaDesk = null),
    });
  }

  connectFacebook(): void {
    this.busy = true;
    this.api.metaConnect().subscribe({
      next: (link) => {
        this.busy = false;
        const url = link && link.authorizeUrl ? link.authorizeUrl : '';
        if (!url || /access_token|ciphertext|app_secret/i.test(url)) {
          this.error = 'Facebook connect link is not usable';
          return;
        }
        window.location.assign(url);
      },
      error: (err) => {
        this.busy = false;
        this.setError(err, 'Could not start Facebook login');
      },
    });
  }

  saveMetaSelection(): void {
    if (!this.metaDesk) {
      return;
    }
    this.busy = true;
    const choice = (asset: { externalId: string; selected: boolean; branchId?: number | null }) => ({
      externalId: asset.externalId,
      selected: !!asset.selected,
      branchId: asset.branchId || null,
    });
    this.api
      .saveMetaSelection({
        pages: (this.metaDesk.pages || []).map(choice),
        forms: (this.metaDesk.forms || []).map(choice),
        fields: this.metaFields.filter((field) => field.externalKey.trim()),
      })
      .subscribe({
        next: (desk) => {
          this.busy = false;
          this.metaDesk = desk;
          this.message = desk.lastError
            ? desk.lastError
            : 'Page selection saved. A test lead from Meta can arrive. Live pages stay off until Meta approves the app.';
          this.loadIntegrations();
        },
        error: (err) => {
          this.busy = false;
          this.setError(err, 'Could not save the Facebook page');
        },
      });
  }

  createWebForm(): void {
    if (!this.formDraft.name.trim()) {
      this.error = 'Form name is required';
      return;
    }
    this.busy = true;
    this.api
      .createWebForm({
        name: this.formDraft.name.trim(),
        campaignId: this.formDraft.campaignId,
        defaultCourse: this.formDraft.defaultCourse.trim() || null,
        fields: this.formDraft.fields.filter((field) => field.externalKey.trim()),
      })
      .subscribe({
        next: (form) => {
          this.busy = false;
          this.message = `Form saved. It stays in test until you activate it. ${form.capturePath}`;
          this.formDraft.name = '';
          this.formDraft.defaultCourse = '';
          this.loadIntegrations();
        },
        error: (err) => {
          this.busy = false;
          this.setError(err, 'Could not save the form');
        },
      });
  }

  activateWebForm(form: WebForm): void {
    this.busy = true;
    this.api.activateWebForm(form.id).subscribe({
      next: () => {
        this.busy = false;
        this.message = `${form.name} is active`;
        this.loadIntegrations();
      },
      error: (err) => {
        this.busy = false;
        this.setError(err, 'Could not activate the form');
      },
    });
  }

  onWizardFile(event: Event): void {
    const input = event.target as HTMLInputElement;
    this.wizardFile = input.files && input.files.length ? input.files[0] : null;
    this.importPreview = null;
    this.wizardResult = null;
    this.importColumnMap = {};
  }

  previewWizard(): void {
    if (!this.wizardFile) {
      this.error = 'Choose a CSV file first';
      return;
    }
    this.busy = true;
    this.api.previewImport(this.wizardFile).subscribe({
      next: (preview) => {
        this.busy = false;
        this.importPreview = preview;
        this.importColumnMap = { ...(preview.suggestedMap || {}) };
      },
      error: (err) => {
        this.busy = false;
        this.setError(err, 'Could not preview the file');
      },
    });
  }

  commitWizard(): void {
    if (!this.wizardFile) {
      this.error = 'Choose a CSV file first';
      return;
    }
    this.busy = true;
    this.api.commitImport(this.wizardFile, this.importColumnMap, this.assignRoundRobin).subscribe({
      next: (result) => {
        this.busy = false;
        this.wizardResult = result;
        this.message = `Import: ${result.created} created, ${result.skipped} skipped`;
      },
      error: (err) => {
        this.busy = false;
        this.setError(err, 'Could not commit the file');
      },
    });
  }

  uploadImport(): void {
    if (!this.importFile) {
      this.error = 'Choose a CSV (or XLSX) file first';
      return;
    }
    this.busy = true;
    this.api.importLeads(this.importFile, this.assignRoundRobin).subscribe({
      next: (result) => {
        this.busy = false;
        this.importResult = result;
        this.message = `Import: ${result.created} created, ${result.skipped} skipped`;
        this.loadLeads();
      },
      error: (err) => {
        this.busy = false;
        this.setError(err, 'Import failed');
      },
    });
  }

  stageName(stageId?: number | null): string {
    return (
      this.stages.find((s) => s.id === stageId)?.name ||
      this.dealStages.find((s) => s.id === stageId)?.name ||
      String(stageId ?? '—')
    );
  }

  shareText(q: Quotation | null): string {
    const payload = q?.sharePayload;
    if (!payload) {
      return '';
    }
    return String(payload['whatsappText'] || payload['emailText'] || JSON.stringify(payload, null, 2));
  }

  ensureSequence(): void {
    this.api.ensureWelcomeSequence().subscribe({
      next: (seq) => {
        this.sequenceId = seq.id;
        this.selectSequence(seq);
        this.message = `Sequence ready: ${seq.code} (#${seq.id})`;
        this.loadSequences();
      },
      error: (err) => this.setError(err, 'Failed to ensure sequence'),
    });
  }

  loadSequences(): void {
    this.api.listSequences().subscribe({
      next: (list) => {
        this.sequences = list || [];
        if (this.sequenceId) {
          const hit = this.sequences.find((s) => s.id === this.sequenceId);
          if (hit) {
            this.selectSequence(hit);
          }
        } else if (this.sequences.length) {
          this.selectSequence(this.sequences[0]);
        }
      },
      error: () => (this.sequences = []),
    });
  }

  selectSequence(seq: Sequence): void {
    this.sequenceId = seq.id;
    this.sequenceDraft = {
      code: seq.code,
      name: seq.name,
      channelDefault: seq.channelDefault || 'WHATSAPP',
      steps: (seq.steps || []).map((s: SequenceStep) => ({
        delayHours: s.delayHours ?? 0,
        channel: s.channel || 'WHATSAPP',
        subjectTemplate: s.subjectTemplate || '',
        bodyTemplate: s.bodyTemplate || '',
      })),
    };
    if (!this.sequenceDraft.steps.length) {
      this.addSequenceStep();
    }
  }

  onSequencePicked(id: number | null): void {
    if (id == null) {
      return;
    }
    const hit = this.sequences.find((s) => s.id === id);
    if (hit) {
      this.selectSequence(hit);
    }
  }

  startNewSequence(): void {
    this.sequenceId = null;
    this.sequenceDraft = {
      code: 'CUSTOM_' + Date.now().toString(36).toUpperCase(),
      name: 'New sequence',
      channelDefault: 'WHATSAPP',
      steps: [
        {
          delayHours: 0,
          channel: 'WHATSAPP',
          subjectTemplate: '',
          bodyTemplate: 'Hi {{name}}, thanks for connecting.',
        },
      ],
    };
  }

  addSequenceStep(): void {
    this.sequenceDraft.steps.push({
      delayHours: this.sequenceDraft.steps.length ? 24 : 0,
      channel: this.sequenceDraft.channelDefault || 'WHATSAPP',
      subjectTemplate: '',
      bodyTemplate: '',
    });
  }

  removeSequenceStep(index: number): void {
    this.sequenceDraft.steps.splice(index, 1);
  }

  moveSequenceStep(index: number, delta: number): void {
    const next = index + delta;
    if (next < 0 || next >= this.sequenceDraft.steps.length) {
      return;
    }
    const rows = this.sequenceDraft.steps;
    const tmp = rows[index];
    rows[index] = rows[next];
    rows[next] = tmp;
  }

  saveSequenceBuilder(): void {
    if (!this.can('sequences')) {
      this.error = this.upgradeHint('Sequences');
      return;
    }
    const code = this.sequenceDraft.code.trim();
    const name = this.sequenceDraft.name.trim();
    if (!code || !name) {
      this.error = 'Sequence code and name are required';
      return;
    }
    if (!this.sequenceDraft.steps.length) {
      this.error = 'Add at least one step';
      return;
    }
    for (const step of this.sequenceDraft.steps) {
      if (!step.bodyTemplate.trim()) {
        this.error = 'Each step needs a body template';
        return;
      }
    }
    this.busy = true;
    this.api
      .upsertSequence({
        code,
        name,
        channelDefault: this.sequenceDraft.channelDefault,
        steps: this.sequenceDraft.steps.map((s, i) => ({
          sortOrder: (i + 1) * 10,
          delayHours: Number(s.delayHours) || 0,
          channel: s.channel,
          subjectTemplate: s.subjectTemplate.trim() || null,
          bodyTemplate: s.bodyTemplate.trim(),
        })),
      })
      .subscribe({
        next: (seq) => {
          this.busy = false;
          this.message = `Saved ${seq.code} · ${seq.steps?.length || 0} steps`;
          this.selectSequence(seq);
          this.loadSequences();
        },
        error: (err) => {
          this.busy = false;
          this.setError(err, 'Save sequence failed');
        },
      });
  }

  enrollSelectedLead(): void {
    if (!this.selectedLead) {
      return;
    }
    if (!this.sequenceId) {
      this.error = 'Select or save a sequence first';
      return;
    }
    const recipient = this.enrollRecipient.trim() || this.selectedLead.phone || this.selectedLead.email;
    if (!recipient) {
      this.error = 'Enter recipient phone/email';
      return;
    }
    this.busy = true;
    this.api
      .enrollSequence({
        sequenceId: this.sequenceId,
        leadId: this.selectedLead.id,
        recipient,
        channel: this.enrollChannel || 'WHATSAPP',
      })
      .subscribe({
        next: () => {
          this.busy = false;
          this.message = `Lead #${this.selectedLead!.id} enrolled`;
          this.loadTimeline(this.selectedLead!.id);
        },
        error: (err) => {
          this.busy = false;
          this.setError(err, 'Enroll failed');
        },
      });
  }

  processSequences(): void {
    this.api.processDueSequences().subscribe({
      next: (r) => {
        this.message = `Sequences: processed ${r.processed}, completed ${r.completed}, failed ${r.failed}`;
      },
      error: (err) => this.setError(err, 'process-due failed'),
    });
  }

  loadLeadHygiene(leadId: number): void {
    this.api.listTags().subscribe({
      next: (t) => (this.catalogTags = t || []),
      error: () => (this.catalogTags = []),
    });
    this.api.listObjectTags('LEAD', leadId).subscribe({
      next: (t) => (this.leadTags = t || []),
      error: () => (this.leadTags = []),
    });
    this.api.listAttachments('LEAD', leadId).subscribe({
      next: (a) => (this.leadAttachments = a || []),
      error: () => (this.leadAttachments = []),
    });
  }

  assignLeadTag(): void {
    if (!this.selectedLead || !this.tagToAssign) {
      return;
    }
    this.api.assignTag('LEAD', this.selectedLead.id, this.tagToAssign).subscribe({
      next: (tags) => {
        this.leadTags = tags || [];
        this.message = 'Tag assigned';
      },
      error: (err) => this.setError(err, 'Tag assign failed'),
    });
  }

  createCatalogTag(): void {
    const code = this.tagCreateForm.code.trim();
    const name = this.tagCreateForm.name.trim();
    if (!code || !name) {
      this.error = 'Tag code and name are required';
      return;
    }
    this.busy = true;
    this.api
      .createTag({
        code,
        name,
        color: this.tagCreateForm.color.trim() || undefined,
      })
      .subscribe({
        next: () => {
          this.busy = false;
          this.tagCreateForm = { code: '', name: '', color: this.tagCreateForm.color || '#2980b9' };
          this.message = 'Tag created';
          this.error = '';
          this.api.listTags().subscribe({
            next: (t) => (this.catalogTags = t || []),
            error: () => (this.catalogTags = []),
          });
        },
        error: (err) => {
          this.busy = false;
          this.setError(err, 'Create tag failed');
        },
      });
  }

  deleteCatalogTag(tag: CrmTag): void {
    if (!confirm(`Delete tag "${tag.name}" (${tag.code})? Existing assignments stay until removed.`)) {
      return;
    }
    this.api.deleteTag(tag.id).subscribe({
      next: () => {
        this.message = `Tag ${tag.code} deleted`;
        if (this.selectedLead) {
          this.loadLeadHygiene(this.selectedLead.id);
        } else {
          this.api.listTags().subscribe({
            next: (t) => (this.catalogTags = t || []),
            error: () => (this.catalogTags = []),
          });
        }
      },
      error: (err) => this.setError(err, 'Delete tag failed'),
    });
  }

  removeLeadTag(tagId: number): void {
    if (!this.selectedLead) {
      return;
    }
    this.api.removeTag('LEAD', this.selectedLead.id, tagId).subscribe({
      next: (tags) => (this.leadTags = tags || []),
      error: (err) => this.setError(err, 'Tag remove failed'),
    });
  }

  addLeadAttachment(): void {
    if (!this.selectedLead) {
      return;
    }
    const fileName = this.attachmentDraft.fileName.trim() || 'note.txt';
    this.api
      .createAttachment('LEAD', this.selectedLead.id, {
        fileName,
        storageUrl: this.attachmentDraft.storageUrl.trim() || undefined,
        note: this.attachmentDraft.note.trim() || undefined,
        contentType: this.attachmentDraft.note.trim() ? 'text/plain' : undefined,
      })
      .subscribe({
        next: () => {
          this.attachmentDraft = { fileName: '', storageUrl: '', note: '' };
          this.message = 'Attachment saved';
          this.loadLeadHygiene(this.selectedLead!.id);
        },
        error: (err) => this.setError(err, 'Attachment failed'),
      });
  }

  deleteLeadAttachment(id: number): void {
    this.api.deleteAttachment(id).subscribe({
      next: () => {
        if (this.selectedLead) {
          this.loadLeadHygiene(this.selectedLead.id);
        }
      },
      error: (err) => this.setError(err, 'Delete attachment failed'),
    });
  }

  loadFfEmbedConfig(): void {
    this.api.fieldForceEmbedConfig().subscribe({
      next: (cfg) => {
        this.ffEmbed = cfg;
        if (this.selectedLead) {
          this.refreshFfVisitUrl(this.selectedLead);
        }
      },
      error: () => (this.ffEmbed = null),
    });
  }

  refreshFfVisitUrl(lead: Lead): void {
    const tpl = this.ffEmbed?.visitUrlTemplate || '';
    this.ffVisitUrl = tpl
      .replace(/\{\{leadId\}\}/g, String(lead.id))
      .replace(/\{\{tenantId\}\}/g, this.tenant.tenantId || '')
      .replace(/\{\{phone\}\}/g, lead.phone || '');
  }

  openFfVisit(): void {
    if (!this.ffVisitUrl) {
      this.error = 'Field Force visit URL not configured';
      return;
    }
    if (this.ffEmbed?.openInNewTab) {
      window.open(this.ffVisitUrl, '_blank', 'noopener');
    } else {
      this.showFfEmbed = true;
    }
  }

  private offlineKey(leadId: number): string {
    return `crm-offline-note:${this.tenant.tenantId}:${leadId}`;
  }

  loadOfflineNote(leadId: number): void {
    try {
      this.offlineNote = localStorage.getItem(this.offlineKey(leadId)) || '';
    } catch {
      this.offlineNote = '';
    }
  }

  saveOfflineNote(): void {
    if (!this.selectedLead) {
      return;
    }
    try {
      localStorage.setItem(this.offlineKey(this.selectedLead.id), this.offlineNote);
      this.message = 'Offline note saved locally';
    } catch {
      this.error = 'Could not write offline note';
    }
  }

  syncOfflineNoteToServer(): void {
    if (!this.selectedLead || !this.offlineNote.trim()) {
      return;
    }
    this.noteDraft = this.offlineNote;
    this.addNote();
  }

  loadConsultancy(): void {
    this.api.consultancyDesk().subscribe({
      next: (desk) => {
        this.consultancy = desk;
      },
      error: (err) => this.setError(err, 'Could not load admissions'),
    });
  }

  openAdmissionsForLead(leadId: number): void {
    this.consultancyForms.placement.leadId = leadId;
    this.setModule('consultancy');
  }

  saveConsultancyInstitution(): void {
    this.postConsultancy(
      this.api.saveConsultancyInstitution(this.consultancyForms.institution),
      'Institution saved'
    );
  }

  saveConsultancyCourse(): void {
    this.postConsultancy(this.api.saveConsultancyCourse(this.consultancyForms.course), 'Course saved');
  }

  saveConsultancySession(): void {
    this.postConsultancy(this.api.saveConsultancySession(this.consultancyForms.session), 'Session saved');
  }

  saveConsultancyConsultant(): void {
    this.postConsultancy(this.api.saveConsultancyConsultant(this.consultancyForms.consultant), 'Consultant saved');
  }

  saveConsultancyOffer(): void {
    const form = this.consultancyForms.offer;
    if (!form.institutionId || !form.courseId || !form.sessionId) {
      this.error = 'Institution, course, and session are required';
      return;
    }
    this.postConsultancy(
      this.api.saveConsultancyOffer({
        institutionId: form.institutionId,
        courseId: form.courseId,
        sessionId: form.sessionId,
        feeAmount: form.feeAmount,
      }),
      'Offer saved'
    );
  }

  openConsultancyPlacement(): void {
    const form = this.consultancyForms.placement;
    if (!form.leadId || !form.institutionId || !form.courseId || !form.sessionId) {
      this.error = 'Lead, institution, course, and session are required';
      return;
    }
    this.postConsultancy(
      this.api.openConsultancyPlacement({
        leadId: form.leadId,
        institutionId: form.institutionId,
        courseId: form.courseId,
        sessionId: form.sessionId,
        consultantId: form.consultantId,
      }),
      'Application opened'
    );
  }

  confirmConsultancyPlacement(): void {
    const id = this.consultancyForms.txn.placementId;
    if (!id) {
      this.error = 'Choose an application';
      return;
    }
    this.postConsultancy(this.api.confirmConsultancyPlacement(id, this.consultancyForms.enrolmentNo), 'Application confirmed');
  }

  cancelConsultancyPlacement(): void {
    const id = this.consultancyForms.txn.placementId;
    if (!id || !this.consultancyForms.cancelReason.trim()) {
      this.error = 'Choose an application and enter a cancellation reason';
      return;
    }
    this.postConsultancy(
      this.api.cancelConsultancyPlacement(id, this.consultancyForms.cancelReason.trim()),
      'Application cancelled'
    );
  }

  addConsultancyTxn(): void {
    const form = this.consultancyForms.txn;
    if (!form.placementId || form.amount == null) {
      this.error = 'Application and amount are required';
      return;
    }
    this.postConsultancy(
      this.api.addConsultancyTxn(form.placementId, {
        ledger: form.ledger,
        txnKind: form.txnKind,
        amount: form.amount,
        referenceNo: form.referenceNo,
        note: form.note,
      }),
      'Ledger entry saved'
    );
  }

  saveConsultancyAgreement(): void {
    const form = this.consultancyForms.agreement;
    if (form.rate == null || !form.effectiveFrom) {
      this.error = 'Rate and effective date are required';
      return;
    }
    this.postConsultancy(
      this.api.saveConsultancyAgreement({
        party: form.party,
        method: form.method,
        rate: form.rate,
        baseKind: form.baseKind,
        triggerCode: form.triggerCode,
        effectiveFrom: form.effectiveFrom,
      }),
      'Agreement saved'
    );
  }

  saveConsultancyRule(): void {
    if (!this.consultancyForms.rule.ownerUserId.trim()) {
      this.error = 'An owner is required';
      return;
    }
    this.postConsultancy(this.api.saveConsultancyRule(this.consultancyForms.rule), 'Assignment rule saved');
  }

  consultancyName(rows: { id: number; name: string }[] | undefined, id: number | null | undefined): string {
    if (!rows || id == null) {
      return '—';
    }
    return rows.find((row) => row.id === id)?.name || '#' + id;
  }

  private postConsultancy(call: Observable<unknown>, done: string): void {
    this.busy = true;
    this.error = '';
    call.subscribe({
      next: () => {
        this.busy = false;
        this.message = done;
        this.loadConsultancy();
      },
      error: (err: unknown) => {
        this.busy = false;
        this.setError(err, done + ' failed');
      },
    });
  }

  private setError(err: unknown, fallback: string): void {
    const e = err as { error?: { message?: string; error?: string }; message?: string; status?: number };
    if (e?.status === 401) {
      this.hasAuthToken = false;
      this.showLogin = true;
      this.error =
        'Unauthorized (HTTP 401) — click Login and sign in with shopId / username / password, then retry';
      return;
    }
    const detail = e?.error?.message || e?.error?.error || e?.message || fallback;
    this.error = typeof detail === 'string' ? detail : fallback;
    if (e?.status) {
      this.error = `${this.error} (HTTP ${e.status})`;
    }
    this.touchUi();
  }
}
