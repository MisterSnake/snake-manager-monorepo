import { Directive, ElementRef, Injector, afterNextRender, computed, inject, input, output } from '@angular/core';

/** What the editors of a short ordered list share: adding, moving and removing its rows, keeping the keyboard's place. */
@Directive()
export abstract class EntryList {
  /** The entries, as saved. */
  readonly entries = input.required<readonly unknown[]>();
  /** Prefix of the element ids. */
  readonly key = input.required<string>();
  /** A new one reloads the calculations (the host cancelled). */
  readonly revision = input<unknown>(null);
  readonly entriesChange = output<readonly unknown[]>();
  /** The most entries that can be added. */
  abstract readonly limit: number;
  readonly full = computed(() => this.entries().length >= this.limit);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly injector = inject(Injector);

  protected replace(index: number, entry: unknown): void {
    this.entriesChange.emit(this.entries().map((old, i) => i === index ? entry : old));
  }

  protected append(entry: unknown): void {
    const index = this.entries().length;
    this.entriesChange.emit([...this.entries(), entry]);
    this.focus(`:is(input, select)[id^="${this.key()}_${index}_"]`);
  }

  move(index: number, step: -1 | 1): void {
    const entries = [...this.entries()];
    const [entry] = entries.splice(index, 1);
    entries.splice(index + step, 0, entry);
    this.entriesChange.emit(entries);
    const button = (name: string) => `[id="${this.key()}_${index + step}_${name}"]:not(:disabled)`;
    // at an end, the button just used is no longer available
    this.focus(...step < 0 ? [button('up'), button('down')] : [button('down'), button('up')]);
  }

  remove(index: number): void {
    const left = this.entries().length - 1;
    this.entriesChange.emit(this.entries().filter((_, i) => i !== index));
    this.focus(`[id="${this.key()}_${Math.min(index, left - 1)}_remove"]`, `[id="${this.key()}_add"]`);
  }

  /** Focuses the first of these that is there, once the list is drawn again. */
  private focus(...selectors: string[]): void {
    afterNextRender(() => selectors.map(selector => this.host.nativeElement.querySelector<HTMLElement>(selector)).find(found => found !== null)?.focus(),
      { injector: this.injector });
  }
}
