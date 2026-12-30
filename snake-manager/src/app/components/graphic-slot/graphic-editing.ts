import { Injectable, computed, signal } from '@angular/core';
import { FormControl } from '@angular/forms';

/** The control of a place, while its graphic is chosen, adjusted or previewed. */
export interface GraphicEdit {
  /** False once it is closed, or its place holds another graphic object: it then blocks nothing. */
  editing(): boolean;
  /** How the others name it. */
  editingLabel(): string;
  /** Closes it and keeps what was changed, as Ok. */
  finish(): void;
}

/**
 * Lets one graphic be edited at a time. Each section provides its own, and so does each item: the controls inside them
 * share it. It also tells the changes of an open adjustment, which can still be undone, from the other edits.
 */
@Injectable()
export class GraphicEditing {
  private readonly last = signal<GraphicEdit | null>(null);
  /** The one being edited; null: none. */
  readonly current = computed(() => { const edit = this.last(); return edit?.editing() === true ? edit : null; });
  /** Why the others are disabled; null: they are not. */
  readonly reason = computed(() => { const edit = this.current(); return edit === null ? null : `Finish editing ${edit.editingLabel()} first`; });

  /**
   * A control for the section's form, never saved: dirty while the open adjustment has changes. Undoing them makes it
   * pristine, and the form with it unless something else was edited.
   */
  readonly adjustment = new FormControl(null);
  /** The changes of an adjustment are now like any other edit. Set by the section editor. */
  accepted: () => void = () => undefined;

  /** True while a change of the open adjustment is being told. */
  adjusting = false;
  private changed = false;

  start(edit: GraphicEdit): void {
    this.changed = false;
    this.last.set(edit);
  }

  /** Forgets the edit without a word: the section was loaded again, or another one is shown. */
  drop(): void {
    this.changed = false;
    this.last.set(null);
  }

  /** Tells, through `emit`, a change made by the open adjustment. */
  change(emit: () => void): void {
    this.changed = true;
    this.adjusting = true;
    try {
      emit();
    } finally {
      this.adjusting = false;
    }
  }

  /** The adjustment is accepted. */
  keep(): void {
    if (this.changed) {
      this.changed = false;
      this.accepted();
      this.adjustment.markAsPristine();
    }
  }

  /** The adjustment is undone: `restore` puts back what there was, and `emit` tells it. Neither runs if nothing changed. */
  undo(restore: () => void, emit: () => void): void {
    if (this.changed) {
      restore();
      this.change(emit);
      this.changed = false;
      this.adjustment.markAsPristine();
    }
  }
}
