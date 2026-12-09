import { ChangeDetectionStrategy, ChangeDetectorRef, Component, Inject } from '@angular/core';
import { ActivatedRoute } from '@angular/router';
import { AppComponent } from '../../app.component';
import { CRM_UI } from '../../core/crm-ui.token';
import { CrmUiChangeService } from '../../core/crm-ui-change.service';
import { CrmNavService } from '../../core/crm-nav.service';
import { CrmDeskComponentBase } from './crm-desk.component';

@Component({
  selector: 'app-vehicles-desk',
  templateUrl: './vehicles-desk.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class VehiclesDeskComponent extends CrmDeskComponentBase {
  constructor(
    @Inject(CRM_UI) ui: AppComponent,
    changes: CrmUiChangeService,
    cdr: ChangeDetectorRef,
    route: ActivatedRoute,
    nav: CrmNavService
  ) {
    super(ui, changes, cdr, route, nav, 'vehicles');
  }

  override ngOnInit(): void {
    super.ngOnInit();
    this.ui.loadVehicles();
    if (!this.ui.accounts.length) {
      this.ui.loadAccounts();
    }
  }
}
