import { ChangeDetectionStrategy, ChangeDetectorRef, Component, Inject } from '@angular/core';
import { ActivatedRoute } from '@angular/router';
import { AppComponent } from '../../app.component';
import { CRM_UI } from '../../core/crm-ui.token';
import { CrmUiChangeService } from '../../core/crm-ui-change.service';
import { CrmNavService } from '../../core/crm-nav.service';
import { CrmDeskComponentBase } from './crm-desk.component';

@Component({
  selector: 'app-compliance-desk',
  templateUrl: './compliance-desk.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ComplianceDeskComponent extends CrmDeskComponentBase {
  constructor(
    @Inject(CRM_UI) ui: AppComponent,
    changes: CrmUiChangeService,
    cdr: ChangeDetectorRef,
    route: ActivatedRoute,
    nav: CrmNavService
  ) {
    super(ui, changes, cdr, route, nav, 'compliance');
  }

  override ngOnInit(): void {
    super.ngOnInit();
    this.ui.archiveConfirmComplianceItem = null;
    this.ui.selectedPracticeComplianceItem = null;
    if (!this.ui.accounts.length) {
      this.ui.loadAccounts();
    }
    this.refresh();
  }

  refresh(): void {
    this.ui.loadPracticeComplianceItems();
    this.ui.loadPracticeComplianceCalendar();
    this.ui.loadPracticeReminders();
  }

  setStatus(status: string): void {
    this.ui.complianceStatusFilter = status;
    this.ui.notifyUi();
  }
}
