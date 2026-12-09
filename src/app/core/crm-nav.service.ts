import { Injectable } from '@angular/core';
import { BehaviorSubject } from 'rxjs';

export type CrmModuleId =
  | 'home'
  | 'leads'
  | 'deals'
  | 'quotes'
  | 'insights'
  | 'campaigns'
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
  | 'ops'
  | 'cases'
  | 'policies'
  | 'renewals'
  | 'commission'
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
  'campaigns',
  'ops',
  'cases',
  'policies',
  'renewals',
  'commission',
  'enterprise',
];

@Injectable({ providedIn: 'root' })
export class CrmNavService {
  private readonly moduleSubject = new BehaviorSubject<CrmModuleId>('home');
  readonly module$ = this.moduleSubject.asObservable();

  get module(): CrmModuleId {
    return this.moduleSubject.value;
  }

  setModule(m: CrmModuleId): void {
    if (this.moduleSubject.value !== m) {
      this.moduleSubject.next(m);
    }
  }

  static isModule(raw: string | null | undefined): raw is CrmModuleId {
    return !!raw && (CRM_MODULES as string[]).includes(raw);
  }
}
