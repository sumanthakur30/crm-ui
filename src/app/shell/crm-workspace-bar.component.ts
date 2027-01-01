import { ChangeDetectionStrategy, ChangeDetectorRef, Component, Inject, OnDestroy, OnInit } from '@angular/core';
import { Subscription } from 'rxjs';
import { AppComponent } from '../app.component';
import { CrmModuleId, CrmNavService } from '../core/crm-nav.service';
import { CRM_UI } from '../core/crm-ui.token';
import { CrmUiChangeService } from '../core/crm-ui-change.service';

type SidebarGroup = 'work' | 'growth' | 'motor';

@Component({
  selector: 'app-crm-workspace-bar',
  templateUrl: './crm-workspace-bar.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CrmWorkspaceBarComponent implements OnInit, OnDestroy {
  openGroups: Record<SidebarGroup, boolean> = {
    work: true,
    growth: false,
    motor: false,
  };

  private sub: Subscription | null = null;
  private navSub: Subscription | null = null;

  constructor(
    @Inject(CRM_UI) public readonly ui: AppComponent,
    private readonly nav: CrmNavService,
    private readonly changes: CrmUiChangeService,
    private readonly cdr: ChangeDetectorRef
  ) {}

  ngOnInit(): void {
    this.syncGroupsFromModule(this.nav.module);
    this.sub = this.changes.changes$.subscribe(() => this.cdr.markForCheck());
    this.navSub = this.nav.module$.subscribe((module) => {
      this.syncGroupsFromModule(module);
      this.cdr.markForCheck();
    });
  }

  ngOnDestroy(): void {
    this.sub?.unsubscribe();
    this.navSub?.unsubscribe();
  }

  toggleGroup(group: SidebarGroup): void {
    this.openGroups[group] = !this.openGroups[group];
    this.cdr.markForCheck();
  }

  isGroupOpen(group: SidebarGroup): boolean {
    return !!this.openGroups[group];
  }

  isGroupActive(modules: CrmModuleId[]): boolean {
    return modules.includes(this.ui.module);
  }

  onNavClick(): void {
    this.ui.closeMobileSidebar();
  }

  private syncGroupsFromModule(module: CrmModuleId): void {
    if (['work', 'catalogue', 'proposals', 'documents', 'portal'].includes(module)) {
      this.openGroups.work = true;
    }
    if (['campaigns', 'policies', 'renewals', 'commission', 'enterprise'].includes(module)) {
      this.openGroups.growth = true;
    }
    if (
      ['motorDashboard', 'vehicles', 'motorPolicies', 'motorQuotes', 'motorClaims'].includes(module)
    ) {
      this.openGroups.motor = true;
    }
  }
}
