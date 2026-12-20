import { DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Router, RouterLink } from '@angular/router';
import { USER_TEMPLATE_TYPES, UserTemplateSummary, userTemplateTypeLabel } from '../../models/userTemplate';
import { UserTemplateService } from '../../services/user-template.service';

/** The signed-in user's template library, and the start of a new template. */
@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [DatePipe, RouterLink],
  selector: 'app-my-templates',
  templateUrl: './my-templates.component.html'
})
export class MyTemplatesComponent {
  private readonly router = inject(Router);

  /** Null until loaded. */
  readonly templates = signal<readonly UserTemplateSummary[] | null>(null);
  readonly failed = signal(false);
  /** True while the type of a new template is being chosen. */
  readonly choosingType = signal(false);
  readonly types = USER_TEMPLATE_TYPES;
  readonly typeLabel = userTemplateTypeLabel;

  constructor() {
    inject(UserTemplateService).list().pipe(takeUntilDestroyed()).subscribe({
      next: templates => this.templates.set(templates),
      error: () => this.failed.set(true)
    });
  }

  create(type: string): void {
    void this.router.navigate(['/templates/mine/new'], { queryParams: { type } });
  }
}
