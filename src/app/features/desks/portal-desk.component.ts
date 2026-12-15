import { ChangeDetectionStrategy, ChangeDetectorRef, Component, Inject } from '@angular/core';
import { ActivatedRoute } from '@angular/router';
import { AppComponent } from '../../app.component';
import { CRM_UI } from '../../core/crm-ui.token';
import { CrmUiChangeService } from '../../core/crm-ui-change.service';
import { CrmNavService } from '../../core/crm-nav.service';
import { CrmDeskComponentBase } from './crm-desk.component';

@Component({
  selector: 'app-portal-desk',
  templateUrl: './portal-desk.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PortalDeskComponent extends CrmDeskComponentBase {
  showUpload = false;

  constructor(
    @Inject(CRM_UI) ui: AppComponent,
    changes: CrmUiChangeService,
    cdr: ChangeDetectorRef,
    route: ActivatedRoute,
    nav: CrmNavService
  ) {
    super(ui, changes, cdr, route, nav, 'portal');
  }

  override ngOnInit(): void {
    super.ngOnInit();
    this.showUpload = false;
    this.ui.portalRequestStatusFilter = '';
    this.ui.portalRequestListQuery = '';
    this.ui.loadPracticePortalDesk();
  }

  toggleUpload(): void {
    this.showUpload = !this.showUpload;
    if (!this.showUpload) {
      this.ui.resetPortalUploadForm();
    }
    this.ui.notifyUi();
  }

  setRequestStatus(status: string): void {
    this.ui.portalRequestStatusFilter = status;
    this.ui.notifyUi();
  }
}
