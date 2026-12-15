import { ChangeDetectionStrategy, ChangeDetectorRef, Component, Inject, OnDestroy } from '@angular/core';
import { ActivatedRoute } from '@angular/router';
import { Subscription } from 'rxjs';
import { AppComponent } from '../../app.component';
import { CRM_UI } from '../../core/crm-ui.token';
import { CrmUiChangeService } from '../../core/crm-ui-change.service';
import { CrmNavService } from '../../core/crm-nav.service';
import { CrmDeskComponentBase } from './crm-desk.component';

@Component({
  selector: 'app-catalogue-detail-desk',
  templateUrl: './catalogue-detail-desk.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CatalogueDetailDeskComponent extends CrmDeskComponentBase implements OnDestroy {
  private paramSub: Subscription | null = null;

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
    this.paramSub = this.activatedRoute.paramMap.subscribe((params) => {
      const id = Number(params.get('serviceId'));
      if (!Number.isFinite(id)) {
        this.ui.openCatalogueDirectory();
        return;
      }
      this.ui.loadPracticeServiceById(id, false);
    });
  }

  override ngOnDestroy(): void {
    this.paramSub?.unsubscribe();
    super.ngOnDestroy();
  }
}
