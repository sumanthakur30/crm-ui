import { ChangeDetectionStrategy, ChangeDetectorRef, Component, Inject, OnDestroy, OnInit } from '@angular/core';
import { ActivatedRoute } from '@angular/router';
import { Subscription } from 'rxjs';
import { AppComponent } from '../../app.component';
import { CRM_UI } from '../../core/crm-ui.token';
import { CrmUiChangeService } from '../../core/crm-ui-change.service';
import { CrmNavService } from '../../core/crm-nav.service';
import { CrmDeskComponentBase } from './crm-desk.component';

@Component({
  selector: 'app-leads-desk',
  templateUrl: './leads-desk.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class LeadsDeskComponent extends CrmDeskComponentBase implements OnInit, OnDestroy {
  private leadParamSub: Subscription | null = null;

  constructor(
    @Inject(CRM_UI) ui: AppComponent,
    changes: CrmUiChangeService,
    cdr: ChangeDetectorRef,
    private readonly leadRoute: ActivatedRoute,
    private readonly leadNav: CrmNavService
  ) {
    super(ui, changes, cdr, leadRoute, leadNav, 'leads');
  }

  override ngOnInit(): void {
    super.ngOnInit();
    this.leadParamSub = this.leadRoute.paramMap.subscribe((params) => {
      const raw = params.get('leadId');
      if (!raw) {
        return;
      }
      const id = Number(raw);
      this.leadNav.selectLead(Number.isFinite(id) ? id : null);
    });
  }

  override ngOnDestroy(): void {
    this.leadParamSub?.unsubscribe();
    super.ngOnDestroy();
  }
}
