import { Injectable } from '@angular/core';
import { BehaviorSubject } from 'rxjs';

export type CrmModuleId =
  | 'home'
  | 'leads'
  | 'deals'
  | 'quotes'
  | 'insights'
  | 'campaigns'
  | 'integrations'
  | 'accounts'
  | 'catalogue'
  | 'proposals'
  | 'work'
  | 'compliance'
  | 'documents'
  | 'finance'
  | 'mis'
  | 'portal'
  | 'advanced'
  | 'consultancy'
  | 'ops'
  | 'cases'
  | 'policies'
  | 'renewals'
  | 'commission'
  | 'motorDashboard'
  | 'vehicles'
  | 'motorPolicies'
  | 'motorQuotes'
  | 'motorClaims'
  | 'enterprise';

export const CRM_MODULES: CrmModuleId[] = [
  'home',
  'leads',
  'deals',
  'quotes',
  'insights',
  'accounts',
  'catalogue',
  'proposals',
  'work',
  'compliance',
  'documents',
  'finance',
  'mis',
  'portal',
  'advanced',
  'consultancy',
  'campaigns',
  'integrations',
  'ops',
  'cases',
  'policies',
  'renewals',
  'commission',
  'motorDashboard',
  'vehicles',
  'motorPolicies',
  'motorQuotes',
  'motorClaims',
  'enterprise',
];

/** Primary nav tabs — only one tab’s modules are shown at a time. */
export type CrmPrimaryNavTab = 'workspace' | 'practice' | 'growth';

export const CRM_PRIMARY_NAV_TABS: CrmPrimaryNavTab[] = ['workspace', 'practice', 'growth'];

export const CRM_PRIMARY_TAB_STORAGE_KEY = 'sf.crm.primaryNavTab';

const WORKSPACE_MODULES: readonly CrmModuleId[] = ['home', 'leads', 'deals', 'quotes', 'insights'];
/** Clients/Cases live under Practice so every existing route stays reachable. */
const PRACTICE_MODULES: readonly CrmModuleId[] = [
  'accounts',
  'cases',
  'catalogue',
  'proposals',
  'work',
  'compliance',
  'documents',
  'portal',
];
const GROWTH_MODULES: readonly CrmModuleId[] = [
  'campaigns',
  'policies',
  'renewals',
  'commission',
  'motorDashboard',
  'vehicles',
  'motorPolicies',
  'motorQuotes',
  'motorClaims',
  'enterprise',
];
/** Always-visible secondary groups — not primary tabs. */
const SECONDARY_MODULES: readonly CrmModuleId[] = ['finance', 'mis', 'ops', 'advanced'];

const PRIMARY_TAB_MODULES: Record<CrmPrimaryNavTab, readonly CrmModuleId[]> = {
  workspace: WORKSPACE_MODULES,
  practice: PRACTICE_MODULES,
  growth: GROWTH_MODULES,
};

@Injectable({ providedIn: 'root' })
export class CrmNavService {
  private readonly moduleSubject = new BehaviorSubject<CrmModuleId>('home');
  readonly module$ = this.moduleSubject.asObservable();
  private readonly leadIdSubject = new BehaviorSubject<number | null>(null);
  readonly leadId$ = this.leadIdSubject.asObservable();

  get module(): CrmModuleId {
    return this.moduleSubject.value;
  }

  setModule(m: CrmModuleId): void {
    if (this.moduleSubject.value !== m) {
      this.moduleSubject.next(m);
    }
  }

  selectLead(id: number | null): void {
    if (this.leadIdSubject.value !== id) {
      this.leadIdSubject.next(id);
    }
  }

  static isModule(raw: string | null | undefined): raw is CrmModuleId {
    return !!raw && (CRM_MODULES as string[]).includes(raw);
  }

  static isPrimaryNavTab(raw: string | null | undefined): raw is CrmPrimaryNavTab {
    return !!raw && (CRM_PRIMARY_NAV_TABS as string[]).includes(raw);
  }

  /** Map a module to its primary tab, or null for secondary (Finance/Admin) modules. */
  static primaryTabForModule(module: CrmModuleId): CrmPrimaryNavTab | null {
    if ((WORKSPACE_MODULES as readonly string[]).includes(module)) {
      return 'workspace';
    }
    if ((PRACTICE_MODULES as readonly string[]).includes(module)) {
      return 'practice';
    }
    if ((GROWTH_MODULES as readonly string[]).includes(module)) {
      return 'growth';
    }
    if ((SECONDARY_MODULES as readonly string[]).includes(module)) {
      return null;
    }
    return 'workspace';
  }

  static modulesForPrimaryTab(tab: CrmPrimaryNavTab): readonly CrmModuleId[] {
    return PRIMARY_TAB_MODULES[tab];
  }
}
