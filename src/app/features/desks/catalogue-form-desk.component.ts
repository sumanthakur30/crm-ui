import { ChangeDetectionStrategy, ChangeDetectorRef, Component, Inject } from '@angular/core';
import { ActivatedRoute } from '@angular/router';
import { AppComponent } from '../../app.component';
import { CRM_UI } from '../../core/crm-ui.token';
import { CrmUiChangeService } from '../../core/crm-ui-change.service';
import { CrmNavService } from '../../core/crm-nav.service';
import { CrmDeskComponentBase } from './crm-desk.component';

@Component({
  selector: 'app-catalogue-form-desk',
  templateUrl: './catalogue-form-desk.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CatalogueFormDeskComponent extends CrmDeskComponentBase {
  constructor(
    @Inject(CRM_UI) ui: AppComponent,
    changes: CrmUiChangeService,
    cdr: ChangeDetectorRef,
    private readonly activatedRoute: ActivatedRoute,
    nav: CrmNavService
  ) {
    super(ui, changes, cdr, activatedRoute, nav, 'catalogue');
  }

  override ngOnInit(): void {
    super.ngOnInit();
    if (!this.ui.practiceCategories.length) {
      this.ui.loadPracticeCatalogue();
    }
    const rawId = this.activatedRoute.snapshot.paramMap.get('serviceId');
    if (rawId) {
      const id = Number(rawId);
      if (!Number.isFinite(id)) {
        this.ui.openCatalogueDirectory();
        return;
      }
      this.ui.loadPracticeServiceById(id, true);
    } else {
      this.ui.resetPracticeServiceForm();
    }
  }

  get isEdit(): boolean {
    return this.ui.practiceServiceForm.id != null;
  }
}
