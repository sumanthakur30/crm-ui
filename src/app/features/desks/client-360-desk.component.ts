import { ChangeDetectionStrategy, ChangeDetectorRef, Component, Inject, OnDestroy } from '@angular/core';
import { ActivatedRoute } from '@angular/router';
import { Subscription } from 'rxjs';
import { AppComponent } from '../../app.component';
import { CRM_UI } from '../../core/crm-ui.token';
import { CrmUiChangeService } from '../../core/crm-ui-change.service';
import { CrmNavService } from '../../core/crm-nav.service';
import { CrmDeskComponentBase } from './crm-desk.component';

@Component({
  selector: 'app-client-360-desk',
  templateUrl: './client-360-desk.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Client360DeskComponent extends CrmDeskComponentBase implements OnDestroy {
  private paramSub: Subscription | null = null;

  constructor(
    @Inject(CRM_UI) ui: AppComponent,
    changes: CrmUiChangeService,
    cdr: ChangeDetectorRef,
    private readonly activatedRoute: ActivatedRoute,
    nav: CrmNavService
  ) {
    super(ui, changes, cdr, activatedRoute, nav, 'accounts');
  }

  override ngOnInit(): void {
    super.ngOnInit();
    this.paramSub = this.activatedRoute.paramMap.subscribe((params) => {
      const id = Number(params.get('accountId'));
      if (!Number.isFinite(id)) {
        this.ui.openClientDirectory();
        return;
      }
      if (this.ui.selectedAccount?.id === id) {
        this.ui.selectAccount(this.ui.selectedAccount);
        return;
      }
      this.ui.loadAccountById(id);
    });
  }

  override ngOnDestroy(): void {
    this.paramSub?.unsubscribe();
    super.ngOnDestroy();
  }
}
