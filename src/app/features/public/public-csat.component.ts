import { Component, OnInit } from '@angular/core';
import { ActivatedRoute } from '@angular/router';
import { CrmApiService } from '../../core/crm-api.service';

@Component({
  selector: 'app-public-csat',
  templateUrl: './public-csat.component.html',
})
export class PublicCsatComponent implements OnInit {
  token = '';
  loading = true;
  submitting = false;
  error = '';
  thanks = false;
  subject = '';
  alreadySubmitted = false;
  priorScore: number | null = null;
  score = 5;
  comment = '';

  constructor(
    private readonly route: ActivatedRoute,
    private readonly api: CrmApiService
  ) {}

  ngOnInit(): void {
    this.token = String(this.route.snapshot.paramMap.get('token') || '').trim();
    if (!this.token) {
      this.loading = false;
      this.error = 'Invalid survey link.';
      return;
    }
    this.api.getPublicCsatSurvey(this.token).subscribe({
      next: (preview) => {
        this.loading = false;
        this.subject = String(preview['subject'] || 'Support case');
        this.alreadySubmitted = !!preview['alreadySubmitted'];
        const s = preview['csatScore'];
        this.priorScore = typeof s === 'number' ? s : s != null ? Number(s) : null;
        this.thanks = this.alreadySubmitted;
      },
      error: (err) => {
        this.loading = false;
        const status = err?.status;
        this.error =
          status === 404
            ? 'This survey link is invalid or expired.'
            : 'Could not load the survey. Try again later.';
      },
    });
  }

  submit(): void {
    if (this.alreadySubmitted || this.submitting || !this.token) {
      return;
    }
    this.submitting = true;
    this.error = '';
    this.api
      .submitPublicCsat(this.token, { score: this.score, comment: this.comment.trim() || undefined })
      .subscribe({
        next: () => {
          this.submitting = false;
          this.thanks = true;
          this.alreadySubmitted = true;
        },
        error: (err) => {
          this.submitting = false;
          const status = err?.status;
          if (status === 409) {
            this.alreadySubmitted = true;
            this.thanks = true;
            this.error = 'Feedback was already submitted for this case.';
          } else {
            this.error = 'Could not submit feedback. Try again later.';
          }
        },
      });
  }
}