import { ChangeDetectionStrategy, ChangeDetectorRef, Component, Inject, OnDestroy } from '@angular/core';
import { ActivatedRoute } from '@angular/router';
import { Subscription } from 'rxjs';
import { AppComponent } from '../../app.component';
import { CRM_UI } from '../../core/crm-ui.token';
import { CrmUiChangeService } from '../../core/crm-ui-change.service';
import { CrmNavService } from '../../core/crm-nav.service';
import { CrmDeskComponentBase } from './crm-desk.component';

@Component({
  selector: 'app-documents-detail-desk',
  templateUrl: './documents-detail-desk.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class DocumentsDetailDeskComponent extends CrmDeskComponentBase implements OnDestroy {
  private paramSub: Subscription | null = null;

  constructor(
    @Inject(CRM_UI) ui: AppComponent,
    changes: CrmUiChangeService,
    cdr: ChangeDetectorRef,
    private readonly activatedRoute: ActivatedRoute,
    nav: CrmNavService
  ) {
    super(ui, changes, cdr, activatedRoute, nav, 'documents');
  }

  override ngOnInit(): void {
    super.ngOnInit();
    if (!this.ui.accounts.length) {
      this.ui.loadAccounts();
    }
    this.paramSub = this.activatedRoute.paramMap.subscribe((params) => {
      const id = Number(params.get('requestId'));
      if (!Number.isFinite(id)) {
        this.ui.openDocsDirectory();
        return;
      }
      this.ui.loadPracticeDocumentRequestById(id, false);
    });
  }

  override ngOnDestroy(): void {
    this.paramSub?.unsubscribe();
    super.ngOnDestroy();
  }
}
