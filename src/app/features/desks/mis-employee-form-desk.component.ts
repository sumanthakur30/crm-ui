import { ChangeDetectionStrategy, ChangeDetectorRef, Component, Inject } from '@angular/core';
import { ActivatedRoute } from '@angular/router';
import { AppComponent } from '../../app.component';
import { CRM_UI } from '../../core/crm-ui.token';
import { CrmUiChangeService } from '../../core/crm-ui-change.service';
import { CrmNavService } from '../../core/crm-nav.service';
import { CrmDeskComponentBase } from './crm-desk.component';

@Component({
  selector: 'app-mis-employee-form-desk',
  templateUrl: './mis-employee-form-desk.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class MisEmployeeFormDeskComponent extends CrmDeskComponentBase {
  constructor(
    @Inject(CRM_UI) ui: AppComponent,
    changes: CrmUiChangeService,
    cdr: ChangeDetectorRef,
    private readonly activatedRoute: ActivatedRoute,
    nav: CrmNavService
  ) {
    super(ui, changes, cdr, activatedRoute, nav, 'mis');
  }

  override ngOnInit(): void {
    super.ngOnInit();
    const rawId = this.activatedRoute.snapshot.paramMap.get('employeeId');
    if (rawId) {
      const id = Number(rawId);
      if (!Number.isFinite(id)) {
        this.ui.openMisDirectory();
        return;
      }
      this.ui.loadPracticeEmployeeById(id, true);
    } else {
      this.ui.resetEmployeeForm();
    }
  }

  get isEdit(): boolean {
    return this.ui.employeeForm.id != null;
  }
}
