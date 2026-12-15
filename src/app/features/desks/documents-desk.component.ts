import { ChangeDetectionStrategy, ChangeDetectorRef, Component, Inject } from '@angular/core';
import { ActivatedRoute } from '@angular/router';
import { AppComponent } from '../../app.component';
import { CRM_UI } from '../../core/crm-ui.token';
import { CrmUiChangeService } from '../../core/crm-ui-change.service';
import { CrmNavService } from '../../core/crm-nav.service';
import { CrmDeskComponentBase } from './crm-desk.component';

@Component({
  selector: 'app-documents-desk',
  templateUrl: './documents-desk.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class DocumentsDeskComponent extends CrmDeskComponentBase {
  constructor(
    @Inject(CRM_UI) ui: AppComponent,
    changes: CrmUiChangeService,
    cdr: ChangeDetectorRef,
    route: ActivatedRoute,
    nav: CrmNavService
  ) {
    super(ui, changes, cdr, route, nav, 'documents');
  }

  override ngOnInit(): void {
    super.ngOnInit();
    this.ui.archiveConfirmDocumentRequest = null;
    this.ui.selectedPracticeDocumentRequest = null;
    if (!this.ui.accounts.length) {
      this.ui.loadAccounts();
    }
    this.refresh();
  }

  refresh(): void {
    this.ui.documentRequestFilterStatus = '';
    this.ui.loadPracticeDocumentRequests();
    this.ui.loadPracticeNotifications();
    this.ui.loadPracticeDocumentCategories();
  }

  setStatus(status: string): void {
    this.ui.docsStatusFilter = status;
    this.ui.notifyUi();
  }
}
