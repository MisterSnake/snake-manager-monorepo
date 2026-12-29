import { ChangeDetectionStrategy, Component, computed, inject, input, output, signal } from '@angular/core';
import { PublicTemplate } from '../../models/publicTemplate';
import { isGraphicKind } from '../../models/templateLibrary';
import { UserTemplateType } from '../../models/userTemplate';
import { PublicTemplateService } from '../../services/public-template.service';
import { TemplateOption, publicOption } from '../../variables/template-registry';
import { PublicGraphicComponent } from '../public-graphic/public-graphic.component';
import { PublicTemplateParametersComponent } from '../public-template-parameters/public-template-parameters.component';
import { SectionContext } from '../section-parameters/section-context';

/**
 * The template picker's search over the available public templates of one type, by creator, name and version. A result
 * can be inspected (description and parameters) before it is used, and a graphic is shown drawn.
 */
@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [PublicGraphicComponent, PublicTemplateParametersComponent],
  selector: 'app-public-template-search',
  templateUrl: './public-template-search.component.html'
})
export class PublicTemplateSearchComponent {
  private readonly service = inject(PublicTemplateService);
  private readonly context = inject(SectionContext, { optional: true });

  readonly type = input.required<UserTemplateType>();
  readonly graphic = computed(() => isGraphicKind(this.type()));
  /** Prefix of the element ids. */
  readonly key = input.required<string>();
  readonly picked = output<TemplateOption>();

  readonly open = signal(false);
  readonly results = signal<readonly PublicTemplate[] | null>(null);
  readonly total = signal(0);
  readonly failed = signal(false);
  /** The result being inspected. */
  readonly inspected = signal<string | null>(null);
  private searches = 0;

  toggle(): void {
    this.open.update(open => !open);
    if (this.open() && this.results() === null) {
      this.search('', '', '');
    }
  }

  /** Versions start at 1: any other number is cleared, since the search leaves it out. */
  checkVersion(input: HTMLInputElement): void {
    if (!(Number.isInteger(input.valueAsNumber) && input.valueAsNumber > 0)) {
      input.value = '';
    }
  }

  search(creator: string, name: string, version: string): void {
    const run = ++this.searches;
    this.failed.set(false);
    const number = Number(version);
    this.service.list({
      type: this.type(), creator: creator.trim(), q: name.trim(),
      version: Number.isInteger(number) && number > 0 ? number : undefined
    }).subscribe({
      next: page => {
        if (run === this.searches) {
          this.results.set(page.items);
          this.total.set(page.total);
        }
      },
      error: () => this.failed.set(true)
    });
  }

  inspect(id: string): void {
    this.inspected.update(current => current === id ? null : id);
  }

  use(template: PublicTemplate): void {
    this.service.keep(template);
    this.context?.pickPublic(template._id);
    this.open.set(false);
    this.picked.emit(publicOption(template));
  }
}
