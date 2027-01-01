import { NgModule } from '@angular/core';
import { RouterModule, Routes } from '@angular/router';
import { AccountsDeskComponent } from './features/desks/accounts-desk.component';
import { Client360DeskComponent } from './features/desks/client-360-desk.component';
import { ClientFormDeskComponent } from './features/desks/client-form-desk.component';
import { CampaignsDeskComponent } from './features/desks/campaigns-desk.component';
import { CasesDeskComponent } from './features/desks/cases-desk.component';
import { CatalogueDeskComponent } from './features/desks/catalogue-desk.component';
import { CatalogueDetailDeskComponent } from './features/desks/catalogue-detail-desk.component';
import { CatalogueFormDeskComponent } from './features/desks/catalogue-form-desk.component';
import { CommissionDeskComponent } from './features/desks/commission-desk.component';
import { ComplianceDeskComponent } from './features/desks/compliance-desk.component';
import { ComplianceDetailDeskComponent } from './features/desks/compliance-detail-desk.component';
import { ComplianceFormDeskComponent } from './features/desks/compliance-form-desk.component';
import { ConsultancyDeskComponent } from './features/desks/consultancy-desk.component';
import { DealsDeskComponent } from './features/desks/deals-desk.component';
import { EnterpriseDeskComponent } from './features/desks/enterprise-desk.component';
import { HomeDeskComponent } from './features/desks/home-desk.component';
import { InsightsDeskComponent } from './features/desks/insights-desk.component';
import { IntegrationsDeskComponent } from './features/desks/integrations-desk.component';
import { LeadsDeskComponent } from './features/desks/leads-desk.component';
import { OpsDeskComponent } from './features/desks/ops-desk.component';
import { PoliciesDeskComponent } from './features/desks/policies-desk.component';
import { ProposalsDeskComponent } from './features/desks/proposals-desk.component';
import { QuotesDeskComponent } from './features/desks/quotes-desk.component';
import { RenewalsDeskComponent } from './features/desks/renewals-desk.component';
import { WorkDeskComponent } from './features/desks/work-desk.component';
import { WorkDetailDeskComponent } from './features/desks/work-detail-desk.component';
import { WorkFormDeskComponent } from './features/desks/work-form-desk.component';
import { DocumentsDeskComponent } from './features/desks/documents-desk.component';
import { DocumentsDetailDeskComponent } from './features/desks/documents-detail-desk.component';
import { DocumentsFormDeskComponent } from './features/desks/documents-form-desk.component';
import { FinanceDeskComponent } from './features/desks/finance-desk.component';
import { FinanceDetailDeskComponent } from './features/desks/finance-detail-desk.component';
import { FinanceFormDeskComponent } from './features/desks/finance-form-desk.component';
import { ExpenseFormDeskComponent } from './features/desks/expense-form-desk.component';
import { MisDeskComponent } from './features/desks/mis-desk.component';
import { MisEmployeeDetailDeskComponent } from './features/desks/mis-employee-detail-desk.component';
import { MisEmployeeFormDeskComponent } from './features/desks/mis-employee-form-desk.component';
import { MisTimesheetFormDeskComponent } from './features/desks/mis-timesheet-form-desk.component';
import { PortalDeskComponent } from './features/desks/portal-desk.component';
import { AdvancedDeskComponent } from './features/desks/advanced-desk.component';
import { PublicCsatComponent } from './features/public/public-csat.component';

const routes: Routes = [
  { path: 'survey/:token', component: PublicCsatComponent },
  { path: '', pathMatch: 'full', redirectTo: 'home' },
  { path: 'home', component: HomeDeskComponent },
  { path: 'leads/:leadId', component: LeadsDeskComponent },
  { path: 'leads', component: LeadsDeskComponent },
  { path: 'deals', component: DealsDeskComponent },
  { path: 'quotes', component: QuotesDeskComponent },
  { path: 'insights', component: InsightsDeskComponent },
  { path: 'accounts/new', component: ClientFormDeskComponent },
  { path: 'accounts/:accountId/edit', component: ClientFormDeskComponent },
  { path: 'accounts/:accountId', component: Client360DeskComponent },
  { path: 'accounts', component: AccountsDeskComponent },
  { path: 'catalogue/new', component: CatalogueFormDeskComponent },
  { path: 'catalogue/:serviceId/edit', component: CatalogueFormDeskComponent },
  { path: 'catalogue/:serviceId', component: CatalogueDetailDeskComponent },
  { path: 'catalogue', component: CatalogueDeskComponent },
  { path: 'proposals', component: ProposalsDeskComponent },
  { path: 'work/new', component: WorkFormDeskComponent },
  { path: 'work/:assignmentId/edit', component: WorkFormDeskComponent },
  { path: 'work/:assignmentId', component: WorkDetailDeskComponent },
  { path: 'work', component: WorkDeskComponent },
  { path: 'compliance/new', component: ComplianceFormDeskComponent },
  { path: 'compliance/:itemId/edit', component: ComplianceFormDeskComponent },
  { path: 'compliance/:itemId', component: ComplianceDetailDeskComponent },
  { path: 'compliance', component: ComplianceDeskComponent },
  { path: 'documents/new', component: DocumentsFormDeskComponent },
  { path: 'documents/:requestId/edit', component: DocumentsFormDeskComponent },
  { path: 'documents/:requestId', component: DocumentsDetailDeskComponent },
  { path: 'documents', component: DocumentsDeskComponent },
  { path: 'finance/new', component: FinanceFormDeskComponent },
  { path: 'finance/expenses/new', component: ExpenseFormDeskComponent },
  { path: 'finance/:invoiceId/edit', component: FinanceFormDeskComponent },
  { path: 'finance/:invoiceId', component: FinanceDetailDeskComponent },
  { path: 'finance', component: FinanceDeskComponent },
  { path: 'mis/employees/new', component: MisEmployeeFormDeskComponent },
  { path: 'mis/timesheets/new', component: MisTimesheetFormDeskComponent },
  { path: 'mis/employees/:employeeId/edit', component: MisEmployeeFormDeskComponent },
  { path: 'mis/employees/:employeeId', component: MisEmployeeDetailDeskComponent },
  { path: 'mis', component: MisDeskComponent },
  { path: 'portal', component: PortalDeskComponent },
  { path: 'advanced', component: AdvancedDeskComponent },
  { path: 'consultancy', component: ConsultancyDeskComponent },
  { path: 'integrations', component: IntegrationsDeskComponent },
  { path: 'campaigns', component: CampaignsDeskComponent },
  { path: 'cases', component: CasesDeskComponent },
  { path: 'policies', component: PoliciesDeskComponent },
  { path: 'renewals', component: RenewalsDeskComponent },
  { path: 'commission', component: CommissionDeskComponent },
  { path: 'ops', component: OpsDeskComponent },
  { path: 'enterprise', component: EnterpriseDeskComponent },
  { path: '**', redirectTo: 'home' },
];

@NgModule({
  imports: [RouterModule.forRoot(routes, { useHash: false })],
  exports: [RouterModule],
})
export class AppRoutingModule {}
