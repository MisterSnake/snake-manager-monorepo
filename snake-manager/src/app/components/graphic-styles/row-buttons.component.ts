import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';

/** The buttons of a row of a list: move it earlier or later, and remove it. */
@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  selector: 'app-row-buttons',
  template: `
    <span class="d-flex gap-1">
      <button type="button" class="btn btn-outline-secondary btn-sm" id="{{key()}}_up" [disabled]="first()" (click)="moved.emit(-1)"
        [attr.aria-label]="'Move ' + name() + ' earlier'" title="Move earlier"><i class="fas fa-arrow-up"></i></button>
      <button type="button" class="btn btn-outline-secondary btn-sm" id="{{key()}}_down" [disabled]="last()" (click)="moved.emit(1)"
        [attr.aria-label]="'Move ' + name() + ' later'" title="Move later"><i class="fas fa-arrow-down"></i></button>
      <button type="button" class="btn btn-outline-danger btn-sm" id="{{key()}}_remove" [disabled]="!removable()" (click)="removed.emit()"
        [attr.aria-label]="'Remove ' + name()" title="Remove"><i class="fas fa-trash"></i></button>
    </span>`
})
export class RowButtonsComponent {
  /** Prefix of the element ids. */
  readonly key = input.required<string>();
  /** What the row is, for the accessible names. */
  readonly name = input.required<string>();
  readonly first = input(false);
  readonly last = input(false);
  /** False for the last one of a list that cannot be empty. */
  readonly removable = input(true);
  readonly moved = output<-1 | 1>();
  readonly removed = output<void>();
}
