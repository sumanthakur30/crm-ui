import { ChangeDetectionStrategy, ChangeDetectorRef, Component, Inject } from '@angular/core';
import { ActivatedRoute } from '@angular/router';
import { AppComponent } from '../../app.component';
import { CRM_UI } from '../../core/crm-ui.token';
import { CrmUiChangeService } from '../../core/crm-ui-change.service';
import { CrmNavService } from '../../core/crm-nav.service';
import { CrmDeskComponentBase } from './crm-desk.component';

@Component({
  selector: 'app-finance-desk',
  templateUrl: './finance-desk.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class FinanceDeskComponent extends CrmDeskComponentBase {
  constructor(
    @Inject(CRM_UI) ui: AppComponent,
    changes: CrmUiChangeService,
    cdr: ChangeDetectorRef,
    route: ActivatedRoute,
    nav: CrmNavService
  ) {
    super(ui, changes, cdr, route, nav, 'finance');
  }

  override ngOnInit(): void {
    super.ngOnInit();
    this.ui.archiveConfirmInvoice = null;
    this.ui.selectedPracticeInvoice = null;
    if (!this.ui.accounts.length) {
      this.ui.loadAccounts();
    }
    this.ui.loadPracticeFinanceDesk();
  }

  setStatus(status: string): void {
    this.ui.financeStatusFilter = status;
    this.ui.notifyUi();
  }
}
