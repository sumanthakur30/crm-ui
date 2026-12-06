import { InjectionToken } from '@angular/core';
import type { AppComponent } from '../app.component';

/** AppComponent is the CRM UI host until desks own their own state. */
export const CRM_UI = new InjectionToken<AppComponent>('CRM_UI');