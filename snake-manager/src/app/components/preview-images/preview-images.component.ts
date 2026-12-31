import { HttpErrorResponse } from '@angular/common/http';
import { ChangeDetectionStrategy, Component, computed, effect, inject, input, linkedSignal, output, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ToastrService } from 'ngx-toastr';
import { Observable, firstValueFrom } from 'rxjs';
import { EngineLoaderService, MAP_PICTURES_MINOR } from '../../engine/engine-loader.service';
import { drawMap, pictureFile } from '../../engine/map-picture';
import { Framing, MAX_ZOOM, WHOLE_MAP, startFraming, zoomed } from '../../engine/picture-framing';
import { MAX_PREVIEW_IMAGES, PreviewImageInfo } from '../../models/adventureDto';
import { MapChoice, PreviewedMap, choiceOf, mapChoices, mapFingerprint } from '../../models/previewedMap';
import { AdventureService } from '../../services/adventure.service';
import { PreviewImagesService, toDataUrl } from '../../services/preview-images.service';
import { asRecord } from '../../utils';
import { AdventureContext } from '../../variables/adventure-context';
import { injectVisible } from '../graphic-preview/visible';
import { PictureFramingComponent } from '../picture-framing/picture-framing.component';

/** A drawn map that the author has not accepted yet; `framing` says what the image shows of it. */
interface Proposal {
  board: HTMLCanvasElement;
  /** The key of its map. */
  map: string;
  info: PreviewedMap & { fingerprint: string };
}

/** Until the browser has shown the last changes: drawing a map stops the page. */
const painted = () => new Promise<void>(resolve => requestAnimationFrame(() => setTimeout(resolve)));

/**
 * The preview images of the adventure being edited, up to 5, the cover first: one is shown large, with its map and
 * what can be done with it, or the place of a new one. A picture is generated here and stored only with "Use this
 * image", apart from the other fields of the panel, showing the whole map or the area chosen meanwhile. It is drawn
 * from what is saved.
 */
@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [FormsModule, PictureFramingComponent],
  selector: 'app-preview-images',
  templateUrl: './preview-images.component.html',
  styleUrls: ['./preview-images.component.css']
})
export class PreviewImagesComponent {
  private context = inject(AdventureContext);
  private loader = inject(EngineLoaderService);
  private adventures = inject(AdventureService);
  private images = inject(PreviewImagesService);
  private toastr = inject(ToastrService);

  readonly adventureId = input.required<string>();
  /** The stored images, the cover first. */
  readonly previews = input.required<readonly PreviewImageInfo[]>();
  /** The server has the adventure published, so it keeps at least one. */
  readonly published = input.required<boolean>();
  /** The stored images changed. */
  readonly changed = output<PreviewImageInfo[]>();

  readonly max = MAX_PREVIEW_IMAGES;
  /** A number for each empty place of the strip, after the one that adds an image (without images the frame does). */
  readonly free = computed(() => Array.from({ length: Math.max(0, MAX_PREVIEW_IMAGES - this.previews().length - (this.previews().length > 0 ? 1 : 0)) }, (_, place) => place));
  private readonly visible = injectVisible();
  /** The panel has been opened: what it needs is not asked for before. */
  private readonly opened = linkedSignal<boolean, boolean>({
    source: this.visible, computation: (visible, previous) => visible || previous?.value === true });

  /** What is going on, for the adventure on screen. */
  readonly busy = linkedSignal<string, 'drawing' | 'saving' | null>({ source: this.adventureId, computation: () => null });
  readonly proposal = linkedSignal<string, Proposal | null>({ source: this.adventureId, computation: () => null });

  readonly framing = signal<Framing>(WHOLE_MAP);
  readonly maxZoom = MAX_ZOOM;

  /** The version of the image shown large, or null for the place of a new one. */
  readonly selected = linkedSignal<{ previews: readonly PreviewImageInfo[]; id: string }, string | null>({
    source: () => ({ previews: this.previews(), id: this.adventureId() }),
    computation: ({ previews, id }, previous) => {
      const value = previous?.source.id === id ? previous.value : undefined;
      const stays = value === null ? previews.length < MAX_PREVIEW_IMAGES : previews.some(({ version }) => version === value);
      return stays && value !== undefined ? value : previews[0]?.version ?? null;
    }
  });
  readonly current = computed(() => this.previews().find(({ version }) => version === this.selected()) ?? null);
  /** Deleting the image shown is being asked. */
  readonly confirming = linkedSignal<string | null, boolean>({ source: this.selected, computation: () => false });

  readonly choices = computed(() => mapChoices(this.context.saved(), this.context.stored()));
  /** The key of the chosen map: the one of the image shown, until the author chooses; the first one once it is deleted. */
  readonly chosen = linkedSignal<{ choices: MapChoice[]; image: PreviewImageInfo | null; id: string }, string>({
    source: () => ({ choices: this.choices(), image: this.current(), id: this.adventureId() }),
    computation: ({ choices, image, id }, previous) => {
      if (previous === undefined || previous.source.id !== id || previous.source.image !== image) {
        return choiceOf(choices, image ?? {}).key;
      }
      return choices.some(({ key }) => key === previous.value) ? previous.value : '';
    }
  });

  /** Why an image cannot be generated with the installed game, or null. */
  readonly unavailable = signal<string | null>(null);
  readonly unsaved = computed(() => this.context.unsavedSections().length > 0 || this.context.modelUnsaved());

  /** The address of each stored image, once read; null for one that cannot be. */
  readonly loaded = signal<ReadonlyMap<string, string | null>>(new Map());
  readonly url = computed(() => this.loaded().get(this.selected() ?? '') ?? null);

  /** The images, and the proposal, of a map that has changed since. */
  readonly outdated = signal<ReadonlySet<object>>(new Set());
  readonly shownOutdated = computed(() => this.outdated().has(this.proposal()?.info ?? this.current() ?? {}));

  constructor() {
    effect(() => {
      if (this.opened()) {
        void this.checkEngine();
      }
    });
    effect(() => {
      const id = this.adventureId();
      if (this.opened()) {
        for (const { version } of this.previews()) {
          this.images.load(id, version).catch(() => null)
            .then(url => this.loaded.update(loaded => new Map(loaded).set(version, url)));
        }
      }
    });
    effect(onCleanup => {
      const proposal = this.proposal();
      const images = [...this.previews(), ...(proposal === null ? [] : [proposal.info])];
      const choices = this.choices();
      if (!this.opened() || images.length === 0) {
        this.outdated.set(new Set());
        return;
      }
      let current = true;
      onCleanup(() => current = false);
      this.findOutdated(images, choices, this.context.expandSaved()).catch(() => []).then(outdated => {
        if (current) {
          this.outdated.set(new Set(outdated));
        }
      });
    });
  }

  async draw(): Promise<void> {
    const id = this.adventureId();
    this.busy.set('drawing');
    try {
      const drawOnCanvas = await this.loader.loadMapPictures();
      if (drawOnCanvas === null) {
        await this.checkEngine();
        return;
      }
      // of the same configuration that is drawn: a save may have ended while the game loaded
      const choice = this.choices().find(({ key }) => key === this.chosen()) ?? this.choices()[0];
      const configuration = await this.context.expandSaved();
      const fingerprint = await this.fingerprint(configuration, choice.index);
      if (configuration === null || fingerprint === null) {
        throw new Error(this.context.expansionError() ?? 'The templates of the adventure could not be read.');
      }
      await painted();
      const board = drawMap(drawOnCanvas, configuration, choice.index + 1);
      const columns = await this.columns(configuration, choice.index);
      if (id === this.adventureId()) {
        const previous = this.proposal();
        // the same area in another version of the map
        if (previous?.map !== choice.key || previous.board.width !== board.width || previous.board.height !== board.height) {
          this.framing.set(startFraming(board, columns));
        }
        this.proposal.set({ board, map: choice.key, info: { ...choice.map, fingerprint } });
      }
    } catch (error) {
      console.error(error);
      if (id === this.adventureId()) {
        this.toastr.error('The map could not be drawn. Please try again.', 'Preview image');
      }
    } finally {
      if (id === this.adventureId()) {
        this.busy.set(null);
      }
    }
  }

  /** Stores the proposal in the place of the image shown, or as another one. */
  async accept(): Promise<void> {
    const proposal = this.proposal();
    if (proposal === null) {
      return;
    }
    const id = this.adventureId();
    let file: Blob;
    let url: string;
    this.busy.set('saving');
    try {
      file = await pictureFile(proposal.board, this.framing());
      url = await toDataUrl(file);
    } catch (error) {
      console.error(error);
      if (id === this.adventureId()) {
        this.busy.set(null);
        this.toastr.error('The image could not be made. Please try again.', 'Preview image');
      }
      return;
    }
    if (id !== this.adventureId()) {
      return;
    }
    const known = new Set(this.previews().map(({ version }) => version));
    const replaced = this.current()?.version;
    await this.change(this.adventures.storePreviewImage(id, file, proposal.info, replaced), previews => {
      // another window may have changed the others meanwhile
      const stored = replaced === undefined ? previews.at(-1)
        : previews.find(({ version, fingerprint }) => !known.has(version) && fingerprint === proposal.info.fingerprint);
      if (stored !== undefined) {
        this.images.keep(id, stored.version, url);
        this.loaded.update(loaded => new Map(loaded).set(stored.version, url));
        this.selected.set(stored.version);
      }
      this.proposal.set(null);
    });
  }

  async useAsCover({ version }: PreviewImageInfo): Promise<void> {
    await this.change(this.adventures.useAsCover(this.adventureId(), version));
  }

  async remove({ version }: PreviewImageInfo): Promise<void> {
    await this.change(this.adventures.deletePreviewImage(this.adventureId(), version));
    this.confirming.set(false);
  }

  /** From the slider. */
  zoom(zoom: number): void {
    const board = this.proposal()?.board;
    if (board !== undefined) {
      this.framing.update(framing => zoomed(board, framing, zoom));
    }
  }

  showWhole(): void {
    this.framing.set(WHOLE_MAP);
  }

  cancel(): void {
    this.proposal.set(null);
  }

  /** Asks the server for a change of the stored images and tells it. */
  private async change(request: Observable<{ previews: PreviewImageInfo[] }>, done?: (previews: PreviewImageInfo[]) => void): Promise<void> {
    const id = this.adventureId();
    this.busy.set('saving');
    try {
      const { previews } = await firstValueFrom(request);
      if (id === this.adventureId()) {
        done?.(previews);
        this.changed.emit(previews);
      }
    } catch (error) {
      if (id === this.adventureId()) {
        const code = error instanceof HttpErrorResponse ? asRecord(error.error)['code'] : undefined;
        this.toastr.error(code === 'preview_images_full' ? `An adventure can have up to ${this.max} images. Reload the page to see them.`
          : code === 'preview_image_required' ? 'A published adventure needs an image, so this one cannot be deleted.'
          : 'The images could not be saved. Please try again.', 'Save failed');
      }
    } finally {
      if (id === this.adventureId()) {
        this.busy.set(null);
      }
    }
  }

  private async checkEngine(): Promise<void> {
    const supported = await this.loader.supports('mapPictures');
    this.unavailable.set(supported ? null
      : this.loader.apiVersion === null ? 'The game could not be loaded, so images cannot be generated.'
      : `The installed game cannot draw the image: it needs version 1.${MAP_PICTURES_MINOR}.0 or later (this one is ${this.loader.apiVersion}).`);
  }

  private async findOutdated(images: readonly Proposal['info'][], choices: MapChoice[], expanded: Promise<object | null>): Promise<object[]> {
    const configuration = await expanded;
    const now = new Map<number, Promise<string | null>>();
    const outdated = await Promise.all(images.map(async image => {
      const { index } = choiceOf(choices, image);
      now.set(index, now.get(index) ?? this.fingerprint(configuration, index));
      const fingerprint = await now.get(index)!;
      return fingerprint !== null && fingerprint !== image.fingerprint;
    }));
    return images.filter((_, i) => outdated[i]);
  }

  /** How many columns the board of the map in that place has; 0 when it cannot be known. */
  private async columns(configuration: object, index: number): Promise<number> {
    const tools = await this.loader.loadGraphicsTools();
    return tools?.variablesIniciales(configuration, { mapa: index + 1, dispositivo: 'desktop' }).map_x_dimension ?? 0;
  }

  /** What the map in that place is like; null when it cannot be known. */
  private async fingerprint(configuration: object | null, index: number): Promise<string | null> {
    const tools = await this.loader.loadGraphicsTools();
    return tools === null || configuration === null ? null : mapFingerprint(tools.resolverConfiguracion, configuration, index);
  }
}
