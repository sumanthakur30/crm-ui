import { ChangeDetectionStrategy, ChangeDetectorRef, Component, Inject } from '@angular/core';
import { ActivatedRoute } from '@angular/router';
import { AppComponent } from '../../app.component';
import { CRM_UI } from '../../core/crm-ui.token';
import { CrmUiChangeService } from '../../core/crm-ui-change.service';
import { CrmNavService } from '../../core/crm-nav.service';
import { CrmDeskComponentBase } from './crm-desk.component';

@Component({
  selector: 'app-expense-form-desk',
  templateUrl: './expense-form-desk.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ExpenseFormDeskComponent extends CrmDeskComponentBase {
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
    if (!this.ui.practiceExpenseCategories.length) {
      this.ui.loadPracticeFinanceDesk();
    }
  }
}
