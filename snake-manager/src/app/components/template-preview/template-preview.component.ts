import { ChangeDetectionStrategy, Component, effect, inject, input, signal, untracked } from '@angular/core';
import { ValuePlace, describeResolved, resolveAt } from 'src/app/engine/template-preview';
import { AdventureContext } from 'src/app/variables/adventure-context';
import { SectionContext } from '../section-parameters/section-context';

interface PreviewLine {
  device: string;
  text: string;
}

/**
 * What a template use resolves to, as the engine computes it with the templates saved in the adventure, for each device
 * that reads its section. Needs engine 1.3.0: without it, it says the preview is unavailable.
 */
@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  selector: 'app-template-preview',
  template: `
    <div class="template-preview small text-body-secondary">
      @if (lines(); as lines) {
        @if (lines.length === 1) {
          Resolves to: <span class="preview-value">{{lines[0].text}}</span>
        } @else {
          Resolves to:
          @for (line of lines; track line.device) {
            <span class="preview-line d-block"><span class="badge text-bg-light me-1">{{line.device}}</span><span class="preview-value">{{line.text}}</span></span>
          }
        }
      } @else {
        <span class="preview-unavailable">{{status()}}</span>
      }
    </div>
  `
})
export class TemplatePreviewComponent {
  /** The value holding the template use, as it would be saved. */
  readonly value = input.required<unknown>();
  /** Its template type, to describe the result in words. */
  readonly kind = input<string | null>(null);
  /** Where the value is; by default the section the component is in. */
  readonly place = input<ValuePlace | null>(null);

  private readonly adventure = inject(AdventureContext, { optional: true });
  private readonly section = inject(SectionContext, { optional: true });
  readonly lines = signal<PreviewLine[] | null>(null);
  readonly status = signal('Resolving…');
  private runs = 0;

  constructor() {
    effect(() => {
      const value = this.value();
      const kind = this.kind();
      const place = this.place() ?? this.section?.place() ?? { mapIndex: null, device: 'general' };
      // resolve again when the saved configuration or its expansion changes
      this.adventure?.configuration();
      this.adventure?.expanded();
      untracked(() => void this.resolve(value, kind, place));
    });
  }

  private async resolve(value: unknown, kind: string | null, place: ValuePlace): Promise<void> {
    const run = ++this.runs;
    if (this.adventure === null) {
      this.lines.set(null);
      this.status.set('Previews are shown inside an adventure.');
      return;
    }
    const tools = await this.adventure.tools();
    if (run !== this.runs) {
      return;
    }
    if (tools === null) {
      this.lines.set(null);
      this.status.set('Preview unavailable: it needs game engine 1.3.0 or later.');
      return;
    }
    const source = await this.adventure.resolvable(value);
    if (run !== this.runs) {
      return;
    }
    if (source === null) {
      this.lines.set(null);
      this.status.set('Preview not available.');
      return;
    }
    try {
      const resolved = resolveAt(source.configuration, source.value, place, tools)
        .map(result => ({ device: result.device, text: describeResolved(kind, result.value) }));
      const same = resolved.every(line => line.text === resolved[0]?.text);
      this.lines.set(same && resolved.length > 0 ? [{ device: 'both', text: resolved[0].text }] : resolved);
    } catch {
      this.lines.set(null);
      this.status.set('The engine could not resolve this value (is the template saved?).');
    }
  }
}
