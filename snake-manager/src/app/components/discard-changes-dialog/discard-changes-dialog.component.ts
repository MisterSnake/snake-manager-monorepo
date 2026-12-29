import { ChangeDetectionStrategy, Component, computed, effect, inject, untracked, viewChild } from '@angular/core';
import { ModalDirective, ModalModule } from 'ngx-bootstrap/modal';
import { AdventureContext } from 'src/app/variables/adventure-context';

/** Asks before unsaved changes are discarded (see `AdventureContext.confirmDiscard`). Closing it keeps editing. */
@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ModalModule],
  selector: 'app-discard-changes-dialog',
  template: `
    <div bsModal #modal="bs-modal" class="modal fade" tabindex="-1" role="dialog" aria-labelledby="discard-changes-title"
      [config]="{ animated: false }" (onHidden)="answer(false)">
      <div class="modal-dialog">
        <div class="modal-content">
          <div class="modal-header">
            <h4 id="discard-changes-title" class="modal-title">Unsaved changes</h4>
            <button type="button" class="btn-close" aria-label="Close" (click)="answer(false)"></button>
          </div>
          <div class="modal-body">
            <p class="mb-0 discard-sections">The unsaved changes in {{sections()}} will be lost.</p>
          </div>
          <div class="modal-footer">
            <button type="button" class="sb-btn sb-btn--sm sb-btn--red discard-changes" (click)="answer(true)">Discard changes</button>
            <button type="button" class="sb-btn sb-btn--sm sb-btn--green keep-editing" (click)="answer(false)">Keep editing</button>
          </div>
        </div>
      </div>
    </div>
  `
})
export class DiscardChangesDialogComponent {
  private readonly adventure = inject(AdventureContext);
  private readonly modal = viewChild.required<ModalDirective>('modal');

  readonly sections = computed(() => this.adventure.discardRequest()?.sections.map(section => section.label).join(', ') ?? '');

  constructor() {
    effect(() => {
      const asking = this.adventure.discardRequest() !== null;
      const modal = this.modal();
      untracked(() => {
        if (asking) {
          modal.show();
        } else if (modal.isShown) {
          modal.hide();
        }
      });
    });
  }

  answer(discard: boolean): void {
    this.adventure.discardRequest()?.answer(discard);
  }
}
