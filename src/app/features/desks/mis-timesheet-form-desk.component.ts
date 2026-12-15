import { ChangeDetectionStrategy, ChangeDetectorRef, Component, Inject } from '@angular/core';
import { ActivatedRoute } from '@angular/router';
import { AppComponent } from '../../app.component';
import { CRM_UI } from '../../core/crm-ui.token';
import { CrmUiChangeService } from '../../core/crm-ui-change.service';
import { CrmNavService } from '../../core/crm-nav.service';
import { CrmDeskComponentBase } from './crm-desk.component';

@Component({
  selector: 'app-mis-timesheet-form-desk',
  templateUrl: './mis-timesheet-form-desk.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class MisTimesheetFormDeskComponent extends CrmDeskComponentBase {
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
    if (!this.ui.accounts.length) {
      this.ui.loadAccounts();
    }
    if (!this.ui.practiceEmployees.length) {
      this.ui.loadPracticeMisDesk();
    }
  }
}
