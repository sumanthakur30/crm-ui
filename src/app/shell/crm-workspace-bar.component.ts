import { ChangeDetectionStrategy, ChangeDetectorRef, Component, Inject, OnDestroy, OnInit } from '@angular/core';
import { Subscription } from 'rxjs';
import { AppComponent } from '../app.component';
import {
  CRM_PRIMARY_TAB_STORAGE_KEY,
  CrmModuleId,
  CrmNavService,
  CrmPrimaryNavTab,
} from '../core/crm-nav.service';
import { CRM_UI } from '../core/crm-ui.token';
import { CrmUiChangeService } from '../core/crm-ui-change.service';

@Component({
  selector: 'app-crm-workspace-bar',
  templateUrl: './crm-workspace-bar.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CrmWorkspaceBarComponent implements OnInit, OnDestroy {
  primaryTab: CrmPrimaryNavTab = 'workspace';

  private sub: Subscription | null = null;
  private navSub: Subscription | null = null;

  constructor(
    @Inject(CRM_UI) public readonly ui: AppComponent,
    private readonly nav: CrmNavService,
    private readonly changes: CrmUiChangeService,
    private readonly cdr: ChangeDetectorRef
  ) {}

  ngOnInit(): void {
    this.primaryTab = this.readStoredPrimaryTab() ?? 'workspace';
    this.syncPrimaryTabFromModule(this.nav.module, false);
    this.sub = this.changes.changes$.subscribe(() => this.cdr.markForCheck());
    this.navSub = this.nav.module$.subscribe((module) => {
      this.syncPrimaryTabFromModule(module, true);
      this.cdr.markForCheck();
    });
  }

  ngOnDestroy(): void {
    this.sub?.unsubscribe();
    this.navSub?.unsubscribe();
  }

  selectPrimaryTab(tab: CrmPrimaryNavTab): void {
    if (this.primaryTab === tab) {
      return;
    }
    this.primaryTab = tab;
    this.persistPrimaryTab(tab);
    this.cdr.markForCheck();
  }

  isPrimaryTab(tab: CrmPrimaryNavTab): boolean {
    return this.primaryTab === tab;
  }

  private syncPrimaryTabFromModule(module: CrmModuleId, persist: boolean): void {
    const tab = CrmNavService.primaryTabForModule(module);
    if (!tab || tab === this.primaryTab) {
      return;
    }
    this.primaryTab = tab;
    if (persist) {
      this.persistPrimaryTab(tab);
    }
  }

  private readStoredPrimaryTab(): CrmPrimaryNavTab | null {
    try {
      const raw = localStorage.getItem(CRM_PRIMARY_TAB_STORAGE_KEY);
      return CrmNavService.isPrimaryNavTab(raw) ? raw : null;
    } catch {
      return null;
    }
  }

  private persistPrimaryTab(tab: CrmPrimaryNavTab): void {
    try {
      localStorage.setItem(CRM_PRIMARY_TAB_STORAGE_KEY, tab);
    } catch {
      /* ignore quota / private mode */
    }
  }
}
