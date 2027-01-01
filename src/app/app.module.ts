import { NgModule } from '@angular/core';
import { BrowserModule } from '@angular/platform-browser';
import { HttpClientModule, HTTP_INTERCEPTORS } from '@angular/common/http';
import { FormsModule } from '@angular/forms';

import { AppRoutingModule } from './app-routing.module';
import { AppComponent } from './app.component';
import { TenantInterceptor } from './core/tenant.interceptor';
import { AuthTokenInterceptor } from './core/auth-token.interceptor';
import { CrmChromeComponent } from './shell/crm-chrome.component';
import { CrmWorkspaceBarComponent } from './shell/crm-workspace-bar.component';
import { CrmDrawersComponent } from './shell/crm-drawers.component';
import { HomeDeskComponent } from './features/desks/home-desk.component';
import { LeadsDeskComponent } from './features/desks/leads-desk.component';
import { DealsDeskComponent } from './features/desks/deals-desk.component';
import { QuotesDeskComponent } from './features/desks/quotes-desk.component';
import { InsightsDeskComponent } from './features/desks/insights-desk.component';
import { AccountsDeskComponent } from './features/desks/accounts-desk.component';
import { Client360DeskComponent } from './features/desks/client-360-desk.component';
import { ClientFormDeskComponent } from './features/desks/client-form-desk.component';
import { CampaignsDeskComponent } from './features/desks/campaigns-desk.component';
import { ConsultancyDeskComponent } from './features/desks/consultancy-desk.component';
import { IntegrationsDeskComponent } from './features/desks/integrations-desk.component';
import { CasesDeskComponent } from './features/desks/cases-desk.component';
import { CommissionDeskComponent } from './features/desks/commission-desk.component';
import { OpsDeskComponent } from './features/desks/ops-desk.component';
import { PoliciesDeskComponent } from './features/desks/policies-desk.component';
import { RenewalsDeskComponent } from './features/desks/renewals-desk.component';
import { CatalogueDeskComponent } from './features/desks/catalogue-desk.component';
import { CatalogueDetailDeskComponent } from './features/desks/catalogue-detail-desk.component';
import { CatalogueFormDeskComponent } from './features/desks/catalogue-form-desk.component';
import { ComplianceDeskComponent } from './features/desks/compliance-desk.component';
import { ComplianceDetailDeskComponent } from './features/desks/compliance-detail-desk.component';
import { ComplianceFormDeskComponent } from './features/desks/compliance-form-desk.component';
import { ProposalsDeskComponent } from './features/desks/proposals-desk.component';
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
import { EnterpriseDeskComponent } from './features/desks/enterprise-desk.component';
import { MotorDashboardDeskComponent } from './features/desks/motor-dashboard-desk.component';
import { VehiclesDeskComponent } from './features/desks/vehicles-desk.component';
import { MotorPoliciesDeskComponent } from './features/desks/motor-policies-desk.component';
import { MotorStubDeskComponent } from './features/desks/motor-stub-desk.component';
import { PublicCsatComponent } from './features/public/public-csat.component';

@NgModule({
  declarations: [
    AppComponent,
    CrmChromeComponent,
    CrmWorkspaceBarComponent,
    CrmDrawersComponent,
    HomeDeskComponent,
    LeadsDeskComponent,
    DealsDeskComponent,
    QuotesDeskComponent,
    InsightsDeskComponent,
    AccountsDeskComponent,
    ClientFormDeskComponent,
    Client360DeskComponent,
    CatalogueDeskComponent,
    CatalogueFormDeskComponent,
    CatalogueDetailDeskComponent,
    ProposalsDeskComponent,
    WorkDeskComponent,
    WorkFormDeskComponent,
    WorkDetailDeskComponent,
    ComplianceDeskComponent,
    ComplianceFormDeskComponent,
    ComplianceDetailDeskComponent,
    DocumentsDeskComponent,
    DocumentsFormDeskComponent,
    DocumentsDetailDeskComponent,
    FinanceDeskComponent,
    FinanceFormDeskComponent,
    FinanceDetailDeskComponent,
    ExpenseFormDeskComponent,
    MisDeskComponent,
    MisEmployeeFormDeskComponent,
    MisEmployeeDetailDeskComponent,
    MisTimesheetFormDeskComponent,
    PortalDeskComponent,
    AdvancedDeskComponent,
    CampaignsDeskComponent,
    ConsultancyDeskComponent,
    IntegrationsDeskComponent,
    CasesDeskComponent,
    PoliciesDeskComponent,
    RenewalsDeskComponent,
    CommissionDeskComponent,
    MotorDashboardDeskComponent,
    VehiclesDeskComponent,
    MotorPoliciesDeskComponent,
    MotorStubDeskComponent,
    OpsDeskComponent,
    EnterpriseDeskComponent,
    PublicCsatComponent,
  ],
  imports: [BrowserModule, AppRoutingModule, HttpClientModule, FormsModule],
  providers: [
    { provide: HTTP_INTERCEPTORS, useClass: TenantInterceptor, multi: true },
    { provide: HTTP_INTERCEPTORS, useClass: AuthTokenInterceptor, multi: true },
  ],
  bootstrap: [AppComponent],
})
export class AppModule {}
