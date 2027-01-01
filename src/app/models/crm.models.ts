export interface LeadUpsert {
  title: string;
  displayName?: string | null;
  companyName?: string | null;
  email?: string | null;
  phone?: string | null;
  sourceCode?: string | null;
  status?: string | null;
  priority?: string | null;
  score?: number | null;
  ownerUserId?: string | null;
  teamId?: string | null;
  amount?: number | null;
  currency?: string | null;
  pipelineId?: number | null;
  stageId?: number | null;
  attributes?: Record<string, unknown>;
  externalRefs?: Record<string, unknown>;
  formKey?: string | null;
  campaignId?: number | null;
  utmSource?: string | null;
  utmMedium?: string | null;
  utmCampaign?: string | null;
  utmContent?: string | null;
  utmTerm?: string | null;
  accountId?: number | null;
  contactId?: number | null;
}

export interface Lead {
  id: number;
  tenantId: string;
  pipelineId?: number | null;
  stageId?: number | null;
  title: string;
  displayName?: string | null;
  companyName?: string | null;
  email?: string | null;
  phone?: string | null;
  sourceCode?: string | null;
  status?: string | null;
  priority?: string | null;
  score: number;
  scoreBand?: string | null;
  ownerUserId?: string | null;
  teamId?: string | null;
  amount?: number | null;
  currency?: string | null;
  campaignId?: number | null;
  utmSource?: string | null;
  utmMedium?: string | null;
  utmCampaign?: string | null;
  utmContent?: string | null;
  utmTerm?: string | null;
  attributes?: Record<string, unknown>;
  externalRefs?: Record<string, unknown>;
  accountId?: number | null;
  contactId?: number | null;
  createdAt?: string;
  updatedAt?: string;
  branchId?: number | null;
  firstResponseAt?: string | null;
  enquiryNo?: string | null;
}

export interface CrmAccount {
  id: number;
  name: string;
  entityType?: string | null;
  clientStatus?: string | null;
  pan?: string | null;
  tan?: string | null;
  cin?: string | null;
  llpin?: string | null;
  tradeName?: string | null;
  partnerOwnerUserId?: string | null;
  branchId?: number | null;
  gstin?: string | null;
  phone?: string | null;
  email?: string | null;
  stateCode?: string | null;
  pincode?: string | null;
  attributes?: Record<string, unknown>;
  createdAt?: string;
  updatedAt?: string;
}

/** Firm dashboard five health sections (Phase 1). */
export interface PracticeDashboard {
  asOf?: string;
  templateCode?: string | null;
  practiceEnabled?: boolean;
  business?: Record<string, unknown>;
  client?: Record<string, unknown>;
  work?: Record<string, unknown>;
  compliance?: Record<string, unknown>;
  financial?: Record<string, unknown>;
}

export interface CrmContact {
  id: number;
  accountId?: number | null;
  displayName: string;
  email?: string | null;
  phone?: string | null;
  title?: string | null;
  attributes?: Record<string, unknown>;
  createdAt?: string;
  updatedAt?: string;
}

export interface Campaign {
  id: number;
  code: string;
  name: string;
  status: string;
  channel?: string | null;
  utmSource?: string | null;
  utmMedium?: string | null;
  utmCampaign?: string | null;
  utmContent?: string | null;
  utmTerm?: string | null;
  landingUrl?: string | null;
  publicKey: string;
  capturePath: string;
  createdAt?: string;
}

export interface CampaignUpsert {
  code: string;
  name: string;
  status?: string | null;
  channel?: string | null;
  utmSource?: string | null;
  utmMedium?: string | null;
  utmCampaign?: string | null;
  utmContent?: string | null;
  utmTerm?: string | null;
  landingUrl?: string | null;
}

export interface Page<T> {
  content: T[];
  totalElements: number;
  totalPages: number;
  number: number;
  size: number;
}

export interface WorkspaceBootstrapRequest {
  name?: string | null;
  templateCode?: string | null;
}

export interface Workspace {
  id: number;
  tenantId: string;
  name: string;
  templateCode?: string | null;
  timezone?: string | null;
  currency?: string | null;
  defaultPipelineId?: number | null;
}

export interface ImportResult {
  totalRows: number;
  created: number;
  skipped: number;
  errors: string[];
}

export interface ImportPreview {
  headers: string[];
  suggestedMap: Record<string, string>;
  totalRows: number;
  sampleRows: Array<Record<string, string>>;
  errors: string[];
}

export interface WebFormField {
  id?: number;
  externalKey: string;
  target: string;
  required?: boolean;
}

export interface WebForm {
  id: number;
  name: string;
  publicKey: string;
  status: string;
  branchId?: number | null;
  campaignId?: number | null;
  defaultCourse?: string | null;
  honeypotField?: string;
  capturePath: string;
  fields: WebFormField[];
  createdAt?: string;
}

export interface IntegrationCard {
  provider: string;
  status: string;
  displayName: string;
  summary: string;
  selectedAssets: number;
  assetNames: string[];
  lastSuccessAt?: string | null;
  leadsLast7Days: number;
  failedCount: number;
  lastError?: string | null;
  reconnect?: string;
}

export interface MetaAsset {
  id: number;
  externalId: string;
  name: string;
  selected: boolean;
  branchId?: number | null;
  parentExternalId?: string | null;
}

export interface MetaField {
  externalKey: string;
  target: string;
}

export interface MetaDesk {
  status: string;
  healthy: boolean;
  productionReady: boolean;
  notice: string;
  lastError?: string | null;
  businesses: MetaAsset[];
  pages: MetaAsset[];
  forms: MetaAsset[];
  fields: MetaField[];
}

export interface StatusResponse {
  service: string;
  phase: string;
  entitlementCheckEnabled: boolean;
  convertEnabled?: boolean;
  ctiEnabled?: boolean;
  inboundSigningEnabled?: boolean;
  orderEnabled?: boolean;
  orderProductMapped?: boolean;
  aiProvider?: string;
  ctiProvider?: string;
}

/** Snapshot from GET /api/v1/crm/entitlements — drives tab gating. */
export interface EntitlementsSnapshot {
  checksEnabled: boolean;
  features: Record<string, boolean>;
  modules: {
    home?: boolean;
    leads?: boolean;
    deals?: boolean;
    accounts?: boolean;
    insights?: boolean;
    quotes?: boolean;
    campaigns?: boolean;
    ai?: boolean;
    sequences?: boolean;
    approvals?: boolean;
    automation?: boolean;
    ops?: boolean;
    cases?: boolean;
    policies?: boolean;
    renewals?: boolean;
    commission?: boolean;
    motorDashboard?: boolean;
    vehicles?: boolean;
    motorPolicies?: boolean;
  };
}

/** Minimal support case (FEATURE_CRM_CASES) — CSAT on resolve. */
export interface CrmCase {
  id: number;
  subject: string;
  status: 'OPEN' | 'PENDING' | 'RESOLVED' | 'CLOSED' | string;
  priority: 'LOW' | 'MEDIUM' | 'HIGH' | 'URGENT' | string;
  relatedLeadId?: number | null;
  relatedOpportunityId?: number | null;
  assignedTo?: string | null;
  csatScore?: number | null;
  csatComment?: string | null;
  csatSubmittedAt?: string | null;
  csatPublicToken?: string | null;
  csatPublicPath?: string | null;
  createdAt?: string | null;
  updatedAt?: string | null;
}

export interface Pipeline {
  id: number;
  code: string;
  name: string;
  objectType: string;
  isDefault: boolean;
}

export interface Stage {
  id: number;
  pipelineId: number;
  code: string;
  name: string;
  sortOrder: number;
  probability: number;
  won: boolean;
  lost: boolean;
}

export interface TeamMember {
  id: number;
  teamId: string;
  userId: string;
  displayName?: string | null;
  active: boolean;
  sortOrder: number;
}

export interface TimelineItem {
  kind: string;
  id: number;
  eventType: string;
  summary: string;
  actorUserId?: string | null;
  occurredAt: string;
  payload?: Record<string, unknown>;
}

export interface OpportunityUpsert {
  name: string;
  leadId?: number | null;
  accountId?: number | null;
  pipelineId?: number | null;
  stageId?: number | null;
  amount?: number | null;
  currency?: string | null;
  probability?: number | null;
  expectedCloseDate?: string | null;
  status?: string | null;
  ownerUserId?: string | null;
  teamId?: string | null;
  attributes?: Record<string, unknown>;
  closeReasonCode?: string | null;
  closeReasonNote?: string | null;
}

export interface OpportunityStageMove {
  closeReasonCode?: string | null;
  closeReasonNote?: string | null;
}

export interface CloseReason {
  id: number;
  code: string;
  name: string;
  outcome: string;
  sortOrder: number;
  active: boolean;
}

export interface Opportunity {
  id: number;
  tenantId: string;
  pipelineId?: number | null;
  stageId?: number | null;
  leadId?: number | null;
  accountId?: number | null;
  name: string;
  amount?: number | null;
  currency?: string | null;
  probability: number;
  expectedCloseDate?: string | null;
  status?: string | null;
  ownerUserId?: string | null;
  teamId?: string | null;
  attributes?: Record<string, unknown>;
  closeReasonCode?: string | null;
  closeReasonNote?: string | null;
  createdAt?: string;
  updatedAt?: string;
}

export interface QuoteLine {
  description: string;
  hsn?: string | null;
  qty: number;
  unitPrice: number;
  gstRate: number;
  discount?: number | null;
  productId?: number | null;
}

export interface QuotationUpsert {
  opportunityId: number;
  customerName?: string | null;
  customerGstin?: string | null;
  placeOfSupply?: string | null;
  sellerStateCode?: string | null;
  buyerStateCode?: string | null;
  currency?: string | null;
  discountAmount?: number | null;
  terms?: string | null;
  validUntil?: string | null;
  lines: QuoteLine[];
}

export interface Quotation {
  id: number;
  opportunityId: number;
  quoteNumber: string;
  versionNo: number;
  parentQuotationId?: number | null;
  status: string;
  approvalStatus?: string | null;
  approvalId?: number | null;
  customerName?: string | null;
  customerGstin?: string | null;
  placeOfSupply?: string | null;
  sellerStateCode?: string | null;
  buyerStateCode?: string | null;
  currency?: string | null;
  taxableAmount?: number | null;
  cgstAmount?: number | null;
  sgstAmount?: number | null;
  igstAmount?: number | null;
  totalAmount?: number | null;
  discountAmount?: number | null;
  terms?: string | null;
  lines?: Record<string, unknown>[];
  sharePayload?: Record<string, unknown>;
  validUntil?: string | null;
  acceptedAt?: string | null;
  createdAt?: string;
  paymentLinkUrl?: string | null;
  paymentStatus?: string | null;
  paymentProvider?: string | null;
  paymentRef?: string | null;
  paymentAmount?: number | null;
  paidAt?: string | null;
}

export interface SequenceStep {
  id?: number;
  sortOrder: number;
  delayHours: number;
  channel: 'WHATSAPP' | 'EMAIL' | 'SMS' | string;
  subjectTemplate?: string | null;
  bodyTemplate: string;
}

export interface Sequence {
  id: number;
  code: string;
  name: string;
  channelDefault: string;
  active: boolean;
  steps: SequenceStep[];
}

export interface SequenceUpsert {
  code: string;
  name: string;
  channelDefault?: string | null;
  steps?: SequenceStep[] | null;
}

export interface CrmTag {
  id: number;
  code: string;
  name: string;
  color?: string | null;
}

export interface CrmAttachment {
  id: number;
  objectType: string;
  objectId: number;
  fileName: string;
  contentType?: string | null;
  storageUrl?: string | null;
  sizeBytes?: number | null;
  note?: string | null;
  createdAt?: string;
}

export interface FieldForceEmbedConfig {
  enabled: boolean;
  visitUrlTemplate: string;
  openInNewTab: boolean;
}

/** Insurance policy book (FEATURE_CRM_INSURANCE). */
export interface CrmPolicy {
  id: number;
  accountId: number;
  contactId?: number | null;
  leadId?: number | null;
  opportunityId?: number | null;
  policyNumber?: string | null;
  insurerCode?: string | null;
  productType?: string | null;
  status: string;
  premiumAmount?: number | null;
  sumInsured?: number | null;
  currency?: string;
  premiumFrequency?: string;
  startDate?: string | null;
  endDate?: string | null;
  nextRenewalDate?: string | null;
  ownerUserId?: string | null;
  attributes?: Record<string, unknown>;
  externalRefs?: Record<string, unknown>;
  createdAt?: string | null;
  updatedAt?: string | null;
}

/** Motor vehicle register (FEATURE_CRM_INSURANCE / Motor Insurance Phase 1). */
export interface CrmVehicleOwner {
  id: number;
  vehicleId: number;
  accountId: number;
  ownershipRole?: string;
  isPrimary?: boolean;
  effectiveFrom?: string | null;
  effectiveTo?: string | null;
  attributes?: Record<string, unknown>;
  createdAt?: string | null;
  updatedAt?: string | null;
}

export interface CrmVehicle {
  id: number;
  registrationNumber: string;
  registrationDisplay?: string | null;
  make?: string | null;
  model?: string | null;
  variant?: string | null;
  manufacturingYear?: number | null;
  fuelType?: string | null;
  vehicleClass?: string | null;
  chassisNumber?: string | null;
  engineNumber?: string | null;
  seatingCapacity?: number | null;
  cubicCapacity?: number | null;
  rtoCode?: string | null;
  attributes?: Record<string, unknown>;
  currentOwners?: CrmVehicleOwner[];
  ownerHistory?: CrmVehicleOwner[];
  primaryAccountId?: number | null;
  createdAt?: string | null;
  updatedAt?: string | null;
  deleted?: boolean;
}

export interface CrmPolicyVehicle {
  id: number;
  policyId: number;
  vehicleId: number;
  scheduleNo: number;
  coverType?: string | null;
  idvAmount?: number | null;
  premiumAmount?: number | null;
  attributes?: Record<string, unknown>;
  vehicle?: Partial<CrmVehicle> | null;
  createdAt?: string | null;
  updatedAt?: string | null;
  deleted?: boolean;
}

export interface RegistrationCheck {
  registrationNumber?: string | null;
  exists: boolean;
  vehicleId?: number;
  registrationDisplay?: string | null;
  warning?: string;
}

export interface CrmPolicyRenewal {
  id: number;
  policyId: number;
  dueDate: string;
  status: string;
  reminderOffsets?: number[];
  assignedTo?: string | null;
  renewedPolicyId?: number | null;
  attributes?: Record<string, unknown>;
  completedAt?: string | null;
  createdAt?: string | null;
  updatedAt?: string | null;
}

export interface CrmRenewalBoard {
  asOf?: string;
  counts?: {
    overdue?: number;
    due?: number;
    upcoming?: number;
    open?: number;
  };
  overdue?: CrmPolicyRenewal[];
  due?: CrmPolicyRenewal[];
  upcoming?: CrmPolicyRenewal[];
}

export interface CrmCommissionRule {
  id: number;
  productType?: string | null;
  insurerCode?: string | null;
  agentPct: number;
  adminPct?: number;
  priority?: number;
  active?: boolean;
  attributes?: Record<string, unknown>;
  createdAt?: string | null;
  updatedAt?: string | null;
}

export interface CrmCommissionEntry {
  id: number;
  policyId: number;
  agentUserId?: string | null;
  ruleId?: number | null;
  basePremium: number;
  agentAmount: number;
  adminAmount: number;
  currency?: string;
  status: string;
  paidAt?: string | null;
  attributes?: Record<string, unknown>;
  createdAt?: string | null;
  updatedAt?: string | null;
}

export interface InsuranceSummary {
  policies?: Record<string, unknown>;
  renewals?: Record<string, unknown>;
  commission?: Record<string, unknown>;
}

export interface ConsultancyNamed {
  id: number;
  code: string;
  name: string;
  active: boolean;
}

export interface ConsultancyConsultant {
  id: number;
  code: string;
  name: string;
  phone?: string | null;
  city?: string | null;
  active: boolean;
}

export interface ConsultancyOffer {
  id: number;
  institutionId: number;
  courseId: number;
  sessionId: number;
  feeAmount: number;
}

export interface ConsultancyPlacement {
  id: number;
  applicationNo: string;
  leadId: number;
  institutionId: number;
  courseId: number;
  sessionId: number;
  consultantId?: number | null;
  status: string;
  enrolmentNo?: string | null;
  cancelReason?: string | null;
}

export interface ConsultancyAgreement {
  id: number;
  party: string;
  method: string;
  rate: number;
  baseKind: string;
  triggerCode: string;
  institutionId?: number | null;
  consultantId?: number | null;
}

export interface ConsultancySummary {
  feePayable: number;
  feeReceived: number;
  feeOutstanding: number;
  commissionExpected: number;
  commissionReceived: number;
  commissionOutstanding: number;
  consultantEntitled: number;
  consultantPaid: number;
  consultantOutstanding: number;
  expenses: number;
  realizedContribution: number;
}

export interface ConsultancyDesk {
  enabled: boolean;
  institutions: ConsultancyNamed[];
  courses: ConsultancyNamed[];
  sessions: ConsultancyNamed[];
  consultants: ConsultancyConsultant[];
  offers: ConsultancyOffer[];
  placements: ConsultancyPlacement[];
  agreements: ConsultancyAgreement[];
  contribution: ConsultancySummary;
  importBatches: number;
}

