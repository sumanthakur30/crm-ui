import { ChangeDetectionStrategy, ChangeDetectorRef, Component, Inject } from '@angular/core';
import { ActivatedRoute } from '@angular/router';
import { AppComponent } from '../../app.component';
import { CRM_UI } from '../../core/crm-ui.token';
import { CrmUiChangeService } from '../../core/crm-ui-change.service';
import { CrmNavService } from '../../core/crm-nav.service';
import { CrmDeskComponentBase } from './crm-desk.component';

@Component({
  selector: 'app-work-form-desk',
  templateUrl: './work-form-desk.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class WorkFormDeskComponent extends CrmDeskComponentBase {
  constructor(
    @Inject(CRM_UI) ui: AppComponent,
    changes: CrmUiChangeService,
    cdr: ChangeDetectorRef,
    private readonly activatedRoute: ActivatedRoute,
    nav: CrmNavService
  ) {
    super(ui, changes, cdr, activatedRoute, nav, 'work');
  }

  override ngOnInit(): void {
    super.ngOnInit();
    if (!this.ui.accounts.length) {
      this.ui.loadAccounts();
    }
    const rawId = this.activatedRoute.snapshot.paramMap.get('assignmentId');
    if (rawId) {
      const id = Number(rawId);
      if (!Number.isFinite(id)) {
        this.ui.openWorkDirectory();
        return;
      }
      this.ui.loadPracticeAssignmentById(id, true);
    } else {
      this.ui.resetAssignmentForm();
    }
  }

  get isEdit(): boolean {
    return this.ui.assignmentForm.id != null;
  }
}
