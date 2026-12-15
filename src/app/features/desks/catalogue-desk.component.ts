import { ChangeDetectionStrategy, ChangeDetectorRef, Component, Inject } from '@angular/core';
import { ActivatedRoute } from '@angular/router';
import { AppComponent } from '../../app.component';
import { CRM_UI } from '../../core/crm-ui.token';
import { CrmUiChangeService } from '../../core/crm-ui-change.service';
import { CrmNavService } from '../../core/crm-nav.service';
import { CrmDeskComponentBase } from './crm-desk.component';

@Component({
  selector: 'app-catalogue-desk',
  templateUrl: './catalogue-desk.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CatalogueDeskComponent extends CrmDeskComponentBase {
  constructor(
    @Inject(CRM_UI) ui: AppComponent,
    changes: CrmUiChangeService,
    cdr: ChangeDetectorRef,
    route: ActivatedRoute,
    nav: CrmNavService
  ) {
    super(ui, changes, cdr, route, nav, 'catalogue');
  }

  override ngOnInit(): void {
    super.ngOnInit();
    this.ui.archiveConfirmService = null;
    this.ui.selectedPracticeService = null;
    this.ui.loadPracticeCatalogue();
  }

  setStatus(status: string): void {
    this.ui.catalogueStatusFilter = status;
    this.ui.notifyUi();
  }
}
