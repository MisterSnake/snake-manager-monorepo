import { DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { ToastrService } from 'ngx-toastr';
import { EMPTY, catchError, switchMap } from 'rxjs';
import { PublicTemplate } from '../../models/publicTemplate';
import { userTemplateTypeLabel } from '../../models/userTemplate';
import { isGraphicKind, kindLabel } from '../../models/templateLibrary';
import { PublicTemplateService, apiMessage } from '../../services/public-template.service';
import { PublicGraphicViewComponent } from '../public-graphic/public-graphic-view.component';
import { PublicTemplateParametersComponent } from '../public-template-parameters/public-template-parameters.component';
import { MenuArtComponent } from '../menu-art/menu-art.component';

/** One public template: what it is and what it asks for, never its body (a graphic is drawn). Its creator can disable and enable it. */
@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [MenuArtComponent, DatePipe, PublicGraphicViewComponent, PublicTemplateParametersComponent, RouterLink],
  selector: 'app-public-template-detail',
  templateUrl: './public-template-detail.component.html'
})
export class PublicTemplateDetailComponent {
  private readonly service = inject(PublicTemplateService);
  private readonly toastr = inject(ToastrService);

  readonly template = signal<PublicTemplate | null>(null);
  /** Why it cannot be shown. */
  readonly failed = signal<string | null>(null);
  readonly typeLabel = userTemplateTypeLabel;
  readonly kindLabel = kindLabel;
  readonly isGraphic = isGraphicKind;

  constructor() {
    inject(ActivatedRoute).paramMap.pipe(
      switchMap(params => {
        this.template.set(null);
        this.failed.set(null);
        return this.service.get(params.get('id') ?? '').pipe(catchError((error: unknown) => {
          this.failed.set(apiMessage(error) ?? 'The template could not be loaded.');
          return EMPTY;
        }));
      }),
      takeUntilDestroyed()
    ).subscribe(template => this.template.set(template));
  }

  setState(state: 'available' | 'disabled'): void {
    const template = this.template();
    if (template === null) {
      return;
    }
    this.service.setState(template._id, state).subscribe({
      next: updated => this.template.set(updated),
      error: (error: unknown) => this.toastr.error(apiMessage(error) ?? 'The state could not be changed.')
    });
  }
}
