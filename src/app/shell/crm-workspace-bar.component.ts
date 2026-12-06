import { ChangeDetectionStrategy, ChangeDetectorRef, Component, Inject, OnDestroy, OnInit } from '@angular/core';
import { Subscription } from 'rxjs';
import { AppComponent } from '../app.component';
import { CRM_UI } from '../core/crm-ui.token';
import { CrmUiChangeService } from '../core/crm-ui-change.service';

@Component({
  selector: 'app-crm-workspace-bar',
  templateUrl: './crm-workspace-bar.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CrmWorkspaceBarComponent implements OnInit, OnDestroy {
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
}