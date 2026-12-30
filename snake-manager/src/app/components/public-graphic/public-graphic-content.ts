import { DestroyRef, Directive, effect, inject, input, signal, untracked } from '@angular/core';
import { Subscription } from 'rxjs';
import { PublicGraphic } from '../../models/publicTemplate';
import { PublicTemplateService } from '../../services/public-template.service';
import { injectVisible } from '../graphic-preview/visible';

/** What the components that show a public graphic share: its content, asked for once it is needed. */
@Directive()
export abstract class PublicGraphicContent {
  /** The public template's id. */
  readonly id = input.required<string>();
  readonly kind = input.required<string>();
  /** Whether it waits until it can be seen. */
  protected abstract readonly onlyInView: boolean;

  readonly visible = injectVisible(() => this.onlyInView);
  readonly content = signal<PublicGraphic | null>(null);
  readonly failed = signal(false);
  private readonly service = inject(PublicTemplateService);
  private asked: string | null = null;
  private request: Subscription | null = null;

  constructor() {
    effect(() => {
      const id = this.id();
      if (this.visible() && id !== this.asked) {
        untracked(() => this.load(id));
      }
    });
    inject(DestroyRef).onDestroy(() => this.request?.unsubscribe());
  }

  private load(id: string): void {
    this.asked = id;
    this.request?.unsubscribe();
    this.content.set(null);
    this.failed.set(false);
    this.request = this.service.graphic(id).subscribe({
      next: graphic => this.content.set(graphic),
      error: () => this.failed.set(true)
    });
  }
}
