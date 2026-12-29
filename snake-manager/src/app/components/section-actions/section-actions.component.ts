import { ChangeDetectionStrategy, Component, DestroyRef, ElementRef, inject, input, output } from '@angular/core';

/** The height of the bar, set on the element around it: the menus that stick to the bottom stay above it. */
const HEIGHT = '--section-actions-height';

/** A section's action bar, kept in view at the bottom of the editor. */
@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  selector: 'app-section-actions',
  styles: `
    :host { display: block; position: sticky; bottom: 0; z-index: 9; }
    .bar { border: 2px solid var(--ed-line-strong); border-radius: 1rem 1rem 0 0; background: #fff; box-shadow: 0 -0.3rem 1rem rgba(31, 26, 51, 0.15); }
    .test-blocked { flex: 1 1 0; }
    /* on a phone the reason goes below, so the buttons stay on one line */
    @media (max-width: 575px) { .test-blocked { order: 1; flex-basis: 100%; } }
  `,
  template: `
    <div class="d-flex flex-wrap align-items-center gap-2 bar p-2">
      @if (testable()) {
        <button type="button" class="sb-btn sb-btn--sm sb-btn--navy test-tab-button" title="Test this map" [disabled]="testBlocked() !== null" (click)="test.emit()">
          <span class="fas fa-play" aria-hidden="true"></span> Test
        </button>
        @if (testBlocked(); as reason) {
          <span class="small text-body-secondary test-blocked" role="status">{{reason}}</span>
        }
      }
      <div class="d-flex gap-2 ms-auto">
        <button type="button" class="sb-btn sb-btn--sm sb-btn--red cancel-section" [disabled]="!changed() || saving()" (click)="cancelled.emit()">Cancel</button>
        <button type="button" class="sb-btn sb-btn--sm sb-btn--green save-section" [disabled]="!changed() || saving() || !valid()" (click)="save.emit()">Save Changes</button>
      </div>
    </div>
  `
})
export class SectionActionsComponent {
  /** There is something to save or to cancel. */
  readonly changed = input.required<boolean>();
  readonly valid = input.required<boolean>();
  readonly saving = input.required<boolean>();
  readonly testable = input(false);
  readonly testBlocked = input<string | null>(null);

  readonly save = output<void>();
  readonly cancelled = output<void>();
  readonly test = output<void>();

  constructor() {
    const host: HTMLElement = inject(ElementRef).nativeElement;
    let around: HTMLElement | null = null;
    // measured, as the bar can wrap
    const observer = new ResizeObserver(() => {
      around = host.parentElement;
      around?.style.setProperty(HEIGHT, `${host.offsetHeight}px`);
    });
    observer.observe(host);
    inject(DestroyRef).onDestroy(() => {
      observer.disconnect();
      around?.style.removeProperty(HEIGHT);
    });
  }
}
