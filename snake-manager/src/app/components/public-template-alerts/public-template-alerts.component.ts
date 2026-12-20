import { ChangeDetectionStrategy, Component, computed, inject, input, signal } from '@angular/core';
import { ToastrService } from 'ngx-toastr';
import { eEmitEvent } from '../../enums/eEmitEvent';
import { EmitEvent } from '../../models/EmitEvent';
import { KnownPublicTemplate, PublicTemplate, publicTemplateLabel } from '../../models/publicTemplate';
import { EventBusService } from '../../services/event-bus.service';
import { PublicTemplateService, apiMessage } from '../../services/public-template.service';
import { AdventureContext } from '../../variables/adventure-context';
import { SectionContext } from '../section-parameters/section-context';

/**
 * Warns about the public templates a section uses that are disabled (it may keep them, and another version is offered)
 * or removed (the map is invalid until their uses go).
 */
@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  selector: 'app-public-template-alerts',
  templateUrl: './public-template-alerts.component.html'
})
export class PublicTemplateAlertsComponent {
  private readonly service = inject(PublicTemplateService);
  private readonly events = inject(EventBusService);
  private readonly toastr = inject(ToastrService);
  private readonly adventure = inject(AdventureContext, { optional: true });
  private readonly section = inject(SectionContext, { optional: true });

  /** The public templates the section used when last saved. */
  readonly ids = input.required<ReadonlySet<string>>();
  /** The section's map; null for the general configuration. */
  readonly mapIndex = input.required<number | null>();

  readonly label = publicTemplateLabel;
  readonly templates = computed((): KnownPublicTemplate[] => [...this.ids()].flatMap(id => {
    const template = this.service.known().get(id);
    return template === undefined || template.state === 'available' ? [] : [template];
  }));
  /** The versions offered for each template looked up. */
  readonly offers = signal<Readonly<Record<string, readonly PublicTemplate[]>>>({});

  get place(): string {
    return this.mapIndex() === null ? 'general configuration' : 'map';
  }

  lookForUpdate(id: string): void {
    this.service.alternatives(id).subscribe({
      next: versions => this.offers.update(offers => ({ ...offers, [id]: versions })),
      error: (error: unknown) => this.toastr.error(apiMessage(error) ?? 'The other versions could not be loaded.')
    });
  }

  /** The version that the uses of a template point to since the last save, if they were changed. */
  replacementOf(id: string): KnownPublicTemplate | null {
    const change = this.adventure?.replaced().find(r => r.mapIndex === this.mapIndex() && r.from === id);
    return change === undefined ? null : this.service.known().get(change.to) ?? null;
  }

  /** Points the map's uses at the version. The user saves or cancels, as with any other change. */
  use(from: string, version: PublicTemplate): void {
    if (this.section?.hasUnsavedChanges()) {
      this.toastr.info('Save or cancel the changes of this section first.');
      return;
    }
    this.service.keep(version);
    this.events.emit(new EmitEvent(eEmitEvent.replacePublicTemplate, { mapIndex: this.mapIndex(), from, to: version._id }));
  }
}
