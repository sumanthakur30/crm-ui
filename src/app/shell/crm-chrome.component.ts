import { ChangeDetectionStrategy, ChangeDetectorRef, Component, Inject, OnDestroy, OnInit } from '@angular/core';
import { Subscription } from 'rxjs';
import { AppComponent } from '../app.component';
import { CRM_UI } from '../core/crm-ui.token';
import { CrmUiChangeService } from '../core/crm-ui-change.service';

@Component({
  selector: 'app-crm-chrome',
  templateUrl: './crm-chrome.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CrmChromeComponent implements OnInit, OnDestroy {
  profileOpen = false;
  notifOpen = false;

  private sub: Subscription | null = null;

  constructor(
    @Inject(CRM_UI) public readonly ui: AppComponent,
    private readonly changes: CrmUiChangeService,
    private readonly cdr: ChangeDetectorRef
  ) {}

  ngOnInit(): void {
    this.sub = this.changes.changes$.subscribe(() => this.cdr.markForCheck());
  }

  ngOnDestroy(): void {
    this.sub?.unsubscribe();
  }

  toggleProfile(): void {
    this.profileOpen = !this.profileOpen;
    if (this.profileOpen) {
      this.notifOpen = false;
    }
    this.cdr.markForCheck();
  }

  toggleNotif(): void {
    this.notifOpen = !this.notifOpen;
    if (this.notifOpen) {
      this.profileOpen = false;
      if (this.ui.isPracticeFirm()) {
        this.ui.loadPracticeNotifications();
      }
    }
    this.cdr.markForCheck();
  }

  goAdvanced(): void {
    this.ui.setModule('advanced');
  }
}
