import { ChangeDetectorRef, Directive, OnDestroy, OnInit } from '@angular/core';
import { ActivatedRoute } from '@angular/router';
import { Subscription } from 'rxjs';
import { AppComponent } from '../../app.component';
import { CRM_UI } from '../../core/crm-ui.token';
import { CrmUiChangeService } from '../../core/crm-ui-change.service';
import { CrmModuleId, CrmNavService } from '../../core/crm-nav.service';

/** Shared OnPush + route sync for extracted desk templates. */
@Directive()
export abstract class CrmDeskComponentBase implements OnInit, OnDestroy {
  private sub: Subscription | null = null;

  protected constructor(
    public readonly ui: AppComponent,
    private readonly changes: CrmUiChangeService,
    private readonly cdr: ChangeDetectorRef,
    private readonly route: ActivatedRoute,
    private readonly nav: CrmNavService,
    private readonly moduleId: CrmModuleId
  ) {}

  ngOnInit(): void {
    const mod = CrmNavService.isModule(this.route.snapshot.routeConfig?.path)
      ? (this.route.snapshot.routeConfig!.path as CrmModuleId)
      : this.moduleId;
    this.nav.setModule(mod);
    this.sub = this.changes.changes$.subscribe(() => this.cdr.markForCheck());
  }

  ngOnDestroy(): void {
    this.sub?.unsubscribe();
  }
}