import { Component, ChangeDetectionStrategy, computed, inject, input, output } from '@angular/core';
import { TemplateUse } from 'src/app/models/templateUse';
import { UserTemplateService } from 'src/app/services/user-template.service';
import { PublicTemplateService } from 'src/app/services/public-template.service';
import { publicTemplateLabel } from 'src/app/models/publicTemplate';
import { FruitData } from 'src/app/models/FruitData';
import { ItemPreviewComponent } from '../item-graphics/item-preview.component';
import { DndDropEvent, DndModule } from 'ngx-drag-drop';


@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [DndModule, ItemPreviewComponent],
  selector: 'app-fruit-list-element',
  templateUrl: './fruit-list-element.component.html',
  styleUrls: ['./fruit-list-element.component.css']
})
export class FruitListElementComponent {

  readonly fruit = input.required<FruitData>();
  readonly isSelected = input.required<boolean>();
  /** The item's name and position, passed in because the item is edited in place (so this row sees the changes). */
  readonly name = input<string | null>(null);
  readonly position = input('');
  /** Changes when the item's templates or copies do: the item is edited in place, which the row cannot see. */
  readonly badges = input('');
  /** Its own graphic (`{graphic}` in JSON) and the one its templates give it, for the preview. */
  readonly ownGraphic = input('{}');
  readonly templateGraphic = input<unknown>(undefined);
  /** False for a calculated position the board does not draw. */
  readonly drawn = input(true);
  readonly templates = computed(() => { this.badges(); return [...this.fruit().bases]; });
  readonly repeat = computed(() => { this.badges(); return this.fruit().repeat; });
  readonly enableSort = input.required<boolean>();
  readonly eventReorderFruit = output<{
    origin: string;
    destination: string;
}>();
  readonly eventSelectFruit = output<FruitData>();
  readonly eventDeleteFruit = output<FruitData>();
  /** The author asked to edit the item's settings (in the list's edit dialog). */
  readonly eventEditFruit = output<FruitData>();

  readonly draggable_data = computed(() => ({ originFruitId: this.fruit().id }));



  private readonly library = inject(UserTemplateService);

  private readonly publicTemplates = inject(PublicTemplateService);

  /** The name of a template the item is based on (a library template is referred to by id). */
  baseName(base: TemplateUse): string {
    if(base.source === null || base.source === 'inner'){
      return base.name ?? '';
    }
    if(base.source === 'public'){
      const known = this.publicTemplates.known().get(base.name ?? '');
      return known === undefined ? '…' : publicTemplateLabel(known);
    }
    const template = this.library.templates().find(t => t._id === base.name);
    return template?.name ?? (this.library.loaded() ? 'Missing template' : '…');
  }

  onDrop(evt: DndDropEvent){
    const fruit = this.fruit();
    if(evt.data.originFruitId !== fruit.id){
      this.eventReorderFruit.emit({origin: evt.data.originFruitId, destination: fruit.id });
    }
  }

  // Keyboard access for the row: Enter or Space selects it, unless the key was pressed on a button inside it.
  selectWithKey(event: Event){
    if(event.target !== event.currentTarget){
      return;
    }
    event.preventDefault();
    this.selectFruit();
  }

  selectFruit(){
    this.eventSelectFruit.emit(this.fruit());
  }

  editFruit(){
    this.eventEditFruit.emit(this.fruit());
  }

  deleteFruit(){

    this.eventDeleteFruit.emit(this.fruit());
  }

}
