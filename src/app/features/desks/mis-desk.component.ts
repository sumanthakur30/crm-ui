import { ChangeDetectionStrategy, ChangeDetectorRef, Component, Inject } from '@angular/core';
import { ActivatedRoute } from '@angular/router';
import { AppComponent } from '../../app.component';
import { CRM_UI } from '../../core/crm-ui.token';
import { CrmUiChangeService } from '../../core/crm-ui-change.service';
import { CrmNavService } from '../../core/crm-nav.service';
import { CrmDeskComponentBase } from './crm-desk.component';

@Component({
  selector: 'app-mis-desk',
  templateUrl: './mis-desk.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class MisDeskComponent extends CrmDeskComponentBase {
  constructor(
    @Inject(CRM_UI) ui: AppComponent,
    changes: CrmUiChangeService,
    cdr: ChangeDetectorRef,
    route: ActivatedRoute,
    nav: CrmNavService
  ) {
    super(ui, changes, cdr, route, nav, 'mis');
  }

  override ngOnInit(): void {
    super.ngOnInit();
    this.ui.archiveConfirmEmployee = null;
    this.ui.selectedPracticeEmployee = null;
    if (!this.ui.accounts.length) {
      this.ui.loadAccounts();
    }
    this.ui.loadPracticeMisDesk();
  }

  setEmpStatus(status: string): void {
    this.ui.misEmployeeStatusFilter = status;
    this.ui.notifyUi();
  }
}
