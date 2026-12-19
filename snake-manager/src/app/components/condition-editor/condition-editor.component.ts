import { ChangeDetectionStrategy, Component, computed, input, linkedSignal, output, signal } from '@angular/core';
import { Condition } from 'src/app/models/condition';
import { VariableSuggestion } from '../action-list/action-list.component';
import { ConditionNodeComponent } from './condition-node.component';

/**
 * A condition tree: a one-line summary when collapsed, the recursive builder when open. It edits the condition it is
 * given in place (the host passes a working copy) and emits `changed` after every edit; the host saves it only while
 * it is valid (`condition.invalid` is false).
 */
@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ConditionNodeComponent],
  selector: 'app-condition-editor',
  templateUrl: './condition-editor.component.html'
})
export class ConditionEditorComponent {
  readonly condition = input.required<Condition>();
  /** The prefix of element ids. */
  readonly key = input.required<string>();
  readonly suggestions = input<readonly VariableSuggestion[]>([]);
  /** Whether it starts showing only its summary. */
  readonly startCollapsed = input(false);
  readonly changed = output<void>();

  /** Bumped on every edit: the nodes re-render on it, since the model objects are mutable. */
  readonly revision = signal(0);
  readonly collapsed = linkedSignal(() => {
    this.condition();
    return this.startCollapsed();
  });

  readonly summary = computed(() => {
    this.revision();
    return this.condition().describe();
  });
  readonly invalid = computed(() => {
    this.revision();
    return this.condition().invalid;
  });

  edited(): void {
    this.revision.update(revision => revision + 1);
    this.changed.emit();
  }

  toggle(): void {
    this.collapsed.update(collapsed => !collapsed);
  }
}
