import { DestroyRef, computed, effect, inject, signal, untracked } from '@angular/core';
import { FormGroup, PristineChangeEvent } from '@angular/forms';
import { eEmitEvent } from 'src/app/enums/eEmitEvent';
import { EmitEvent } from 'src/app/models/EmitEvent';
import { EventBusService } from 'src/app/services/event-bus.service';
import { AdventureContext, UnsavedSection } from 'src/app/variables/adventure-context';
import { SectionCommand } from '../section-parameters/section-context';

export interface SectionActionsOptions {
  /** The host's form: dirty while the section holds edits that are not saved. */
  form: FormGroup;
  key: () => string;
  label: () => string;
  /** True for a map's section. */
  map: boolean;
  /** Sends a command to the section editor. */
  apply: (command: SectionCommand) => void;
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

  const pending = () => adventure?.modelUnsaved() ?? false;

  const revert = () => {
    apply('cancel');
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
    const entry: UnsavedSection | null = dirty() ? { key: key(), label: label(), map, revert, valid: () => form.valid, write: apply } : null;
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
      apply('save');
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
