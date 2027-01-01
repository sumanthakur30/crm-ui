import { ChangeDetectionStrategy, ChangeDetectorRef, Component, Inject } from '@angular/core';
import { ActivatedRoute } from '@angular/router';
import { AppComponent } from '../../app.component';
import { CRM_UI } from '../../core/crm-ui.token';
import { CrmUiChangeService } from '../../core/crm-ui-change.service';
import { CrmModuleId, CrmNavService } from '../../core/crm-nav.service';
import { CrmDeskComponentBase } from './crm-desk.component';

@Component({
  selector: 'app-motor-stub-desk',
  templateUrl: './motor-stub-desk.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class MotorStubDeskComponent extends CrmDeskComponentBase {
  readonly kind: 'quotes' | 'claims';

  constructor(
    @Inject(CRM_UI) ui: AppComponent,
    changes: CrmUiChangeService,
    cdr: ChangeDetectorRef,
    route: ActivatedRoute,
    nav: CrmNavService
  ) {
    const path = route.snapshot.routeConfig?.path || '';
    const moduleId: CrmModuleId = path.includes('claims') ? 'motorClaims' : 'motorQuotes';
    super(ui, changes, cdr, route, nav, moduleId);
    this.kind = moduleId === 'motorClaims' ? 'claims' : 'quotes';
  }
}
