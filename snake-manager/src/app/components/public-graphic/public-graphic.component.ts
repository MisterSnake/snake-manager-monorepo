import { ChangeDetectionStrategy, Component, DestroyRef, ElementRef, effect, inject, input, signal, untracked } from '@angular/core';
import { Subscription } from 'rxjs';
import { PublicGraphic } from '../../models/publicTemplate';
import { PublicTemplateService } from '../../services/public-template.service';
import { GraphicPreviewComponent } from '../graphic-preview/graphic-preview.component';
import { GraphicViewComponent } from '../graphic-view/graphic-view.component';

/**
 * A public graphic: its preview and parameters, or only a small preview for a list (`compact`), which is asked for and
 * drawn only while its row can be seen.
 */
@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [GraphicPreviewComponent, GraphicViewComponent],
  selector: 'app-public-graphic',
  styles: ':host { display: block; min-height: 44px; }',
  template: `
    @if (failed()) {
      <span class="small text-body-secondary graphic-not-loaded">{{compact() ? '—' : 'The preview could not be loaded.'}}</span>
    } @else if (content(); as graphic) {
      @if (!compact()) {
        <app-graphic-view [kind]="kind()" [body]="graphic.template" [inner]="graphic.inner_templates" [info]="graphic.parameter_info"></app-graphic-view>
      } @else if (visible()) {
        <app-graphic-preview [kind]="kind()" [body]="graphic.template" [inner]="graphic.inner_templates" [compact]="true"></app-graphic-preview>
      }
    }`
})
export class PublicGraphicComponent {
  /** The public template's id. */
  readonly id = input.required<string>();
  readonly kind = input.required<string>();
  readonly compact = input(false);

  readonly visible = signal(false);
  readonly content = signal<PublicGraphic | null>(null);
  readonly failed = signal(false);
  private readonly service = inject(PublicTemplateService);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private asked: string | null = null;
  private request: Subscription | null = null;

  constructor() {
    effect(onCleanup => {
      if (!this.compact()) {
        this.visible.set(true);
        return;
      }
      const observer = new IntersectionObserver(entries => this.visible.set(entries[entries.length - 1].isIntersecting));
      observer.observe(this.host.nativeElement);
      onCleanup(() => observer.disconnect());
    });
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
