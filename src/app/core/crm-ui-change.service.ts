import { Injectable } from '@angular/core';
import { Observable, Subject } from 'rxjs';

/** Notifies OnPush shell/desk views after AppComponent mutates shared state. */
@Injectable()
export class CrmUiChangeService {
  private readonly changes = new Subject<void>();
  readonly changes$: Observable<void> = this.changes.asObservable();

  notify(): void {
    this.changes.next();
  }
}