import { DestroyRef, computed, effect, inject, signal, untracked } from '@angular/core';
import { FormGroup, PristineChangeEvent } from '@angular/forms';
import { eEmitEvent } from 'src/app/enums/eEmitEvent';
import { EmitEvent } from 'src/app/models/EmitEvent';
import { EventBusService } from 'src/app/services/event-bus.service';
import { AdventureContext } from 'src/app/variables/adventure-context';

export interface SectionActionsOptions {
  /** The host's form: dirty while the section holds edits that are not saved. */
  form: FormGroup;
  key: () => string;
  label: () => string;
  /** True for a map's section. */
  map: boolean;
  /** Has the section editor write its values (true) or load them again (false). */
  apply: (save: boolean) => void;
}

/** What the two hosts of the section editor share: the state of their action bar, and Save and Cancel. */
export function injectSectionActions({ form, key, label, map, apply }: SectionActionsOptions) {
  const events = inject(EventBusService);
  const adventure = inject(AdventureContext, { optional: true });

  // a form's state is not a signal
  const dirty = signal(form.dirty);
  // only these: other events also come while a template renders, when a signal cannot be written
  const subscription = form.events.subscribe(event => {
    if (event instanceof PristineChangeEvent) {
      dirty.set(form.dirty);
    }
  });

  /** The model holds something the server does not: a failed save, or template versions changed. */
  const pending = () => (adventure?.saveFailed() ?? false) || (adventure?.replaced().length ?? 0) > 0;

  const revert = () => {
    apply(false);
    form.reset(form.value);
  };

  // registered while it has edits
  let registered: string | null = null;
  const unregister = () => {
    if (registered !== null) {
      adventure?.setUnsaved(registered, null);
      registered = null;
    }
  };
  effect(() => {
    const entry = dirty() ? { key: key(), label: label(), map, revert } : null;
    untracked(() => {
      if (entry === null) {
        unregister();
      } else {
        registered = entry.key;
        adventure?.setUnsaved(entry.key, entry);
      }
    });
  });
  inject(DestroyRef).onDestroy(() => {
    subscription.unsubscribe();
    unregister();
  });

  const discard = () => {
    revert();
    events.emit(new EmitEvent(eEmitEvent.discardReplacements, null));
  };

  return {
    changed: computed(() => dirty() || pending()),
    saving: computed(() => adventure?.saving() ?? false),
    testBlocked: computed(() => adventure?.testBlocked() ?? null),
    save(): void {
      apply(true);
      form.reset(form.value);
      events.emit(new EmitEvent(eEmitEvent.updateJson, null));
    },
    cancel(): void {
      // undoing what is in the model reloads every editor, which drops the other sections' edits
      const others = adventure?.unsavedSections().filter(section => section.key !== key()) ?? [];
      if (adventure !== null && pending() && others.length > 0) {
        void adventure.confirmDiscard(others).then(confirmed => { if (confirmed) { discard(); } });
      } else {
        discard();
      }
    }
  };
}
