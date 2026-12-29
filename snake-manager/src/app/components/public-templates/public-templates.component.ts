import { DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { Subject, catchError, of, switchMap } from 'rxjs';
import { PublicTemplateFilters, PublicTemplatePage } from '../../models/publicTemplate';
import { ALL_USER_TEMPLATE_TYPES, userTemplateTypeLabel } from '../../models/userTemplate';
import { isGraphicKind } from '../../models/templateLibrary';
import { PublicTemplateService } from '../../services/public-template.service';
import { PublicGraphicComponent } from '../public-graphic/public-graphic.component';
import { MenuArtComponent } from '../menu-art/menu-art.component';

/** The available public templates (and, on request, the user's disabled ones), filtered by creator (or the user's own), type and version. */
@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [MenuArtComponent, DatePipe, PublicGraphicComponent, RouterLink],
  selector: 'app-public-templates',
  templateUrl: './public-templates.component.html'
})
export class PublicTemplatesComponent {
  private readonly service = inject(PublicTemplateService);
  private readonly requests = new Subject<PublicTemplateFilters>();

  /** Null until the first page arrives. */
  readonly page = signal<PublicTemplatePage | null>(null);
  readonly failed = signal(false);
  readonly filters = signal<PublicTemplateFilters>({ latest: true, mine: true });
  readonly types = ALL_USER_TEMPLATE_TYPES;
  readonly isGraphic = isGraphicKind;
  readonly typeLabel = userTemplateTypeLabel;

  constructor() {
    // a later filter drops the answer to an earlier one
    this.requests.pipe(
      switchMap(filters => this.service.list(filters).pipe(catchError(() => of(null)))),
      takeUntilDestroyed()
    ).subscribe(page => {
      this.failed.set(page === null);
      this.page.set(page);
    });
    this.load();
  }

  private load(): void {
    this.requests.next(this.filters());
  }

  /** Changes filters, from the first page. */
  filter(changes: PublicTemplateFilters): void {
    this.filters.update(filters => ({ ...filters, page: undefined, ...changes }));
    this.load();
  }

  setType(value: string): void {
    this.filter({ type: ALL_USER_TEMPLATE_TYPES.find(t => t.type === value)?.type });
  }

  /** "Latest", or the version number typed. */
  setVersion(input: HTMLInputElement): void {
    const version = Number(input.value);
    const valid = Number.isInteger(version) && version > 0;
    if (!valid) {
      input.value = '';
    }
    this.filter({ latest: !valid, version: valid ? version : undefined });
  }

  go(page: number): void {
    this.filters.update(filters => ({ ...filters, page }));
    this.load();
  }
}
