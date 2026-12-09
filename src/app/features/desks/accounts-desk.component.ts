import { ChangeDetectionStrategy, ChangeDetectorRef, Component, Inject } from '@angular/core';
import { ActivatedRoute } from '@angular/router';
import { AppComponent } from '../../app.component';
import { CRM_UI } from '../../core/crm-ui.token';
import { CrmUiChangeService } from '../../core/crm-ui-change.service';
import { CrmNavService } from '../../core/crm-nav.service';
import { CrmDeskComponentBase } from './crm-desk.component';

@Component({
  selector: 'app-accounts-desk',
  templateUrl: './accounts-desk.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AccountsDeskComponent extends CrmDeskComponentBase {
  constructor(
    @Inject(CRM_UI) ui: AppComponent,
    changes: CrmUiChangeService,
    cdr: ChangeDetectorRef,
    route: ActivatedRoute,
    nav: CrmNavService
  ) {
    super(ui, changes, cdr, route, nav, 'accounts');
  }

  override ngOnInit(): void {
    super.ngOnInit();
    this.ui.closeAccount();
    // Always reload when the Clients desk mounts (OnPush can miss a prior notify).
    this.ui.loadAccounts();
  }

  setStatus(status: string): void {
    this.ui.accountStatusFilter = status;
    this.ui.notifyUi();
  }
}
