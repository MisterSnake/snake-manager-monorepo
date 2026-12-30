import { ChangeDetectionStrategy, Component, computed, effect, inject, signal, untracked, viewChild } from '@angular/core';
import { ModalDirective, ModalModule } from 'ngx-bootstrap/modal';
import { WarningLine, describeWarning } from '../../map-test/describe-warning';
import { buildMapTestConfiguration } from '../../map-test/build-map-test-configuration';
import { GlobalVariable, findGlobalVariables } from '../../map-test/find-global-variables';
import { GlobalAdventure } from '../../models/globalAdventure';
import { GlobalMap } from '../../models/globalMap';
import { GamePlayerService } from '../../services/game-player.service';
import { AdventureContext } from '../../variables/adventure-context';
import { needsExpansion } from '../../utils';

/** The device a test reads the configuration as; 'auto' is the author's own. */
export type TestDevice = 'auto' | 'desktop' | 'mobile';

const DEVICE_NAMES: Record<TestDevice, string> = { auto: 'this device', desktop: 'desktop', mobile: 'mobile' };

interface MapTest {
  /** Which open() this is: the template renders new fields for each, so none keeps what was typed before. */
  opening: number;
  adventure: object;
  mapIndex: number;
  mapName: string;
  device: TestDevice;
  levels: number[];
  level: number;
  variables: (GlobalVariable & { value: number | boolean })[];
  /** 'invalid' when a section holds values that cannot be saved; 'loading' while the API expands the library templates. The test cannot start unless 'ready'. */
  state: 'ready' | 'loading' | 'failed' | 'invalid';
  /** The sections with unsaved changes it includes; when it is invalid, those whose values cannot be saved. */
  sections: string;
  /** It includes changes of no section in particular: those of a failed save, or a new template version. */
  modelUnsaved: boolean;
  /** Why it failed, when the API said. */
  reason?: string | null;
}

function testVariables(adventure: object, mapIndex: number): MapTest['variables'] {
  return findGlobalVariables(adventure, mapIndex)
    .map(variable => ({ ...variable, value: variable.type === 'number' ? 0 : false }));
}

/** Asks how to test one map (the level, and test-only values for its global variables) and starts the test. */
@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ModalModule],
  selector: 'app-map-test-dialog',
  templateUrl: './map-test-dialog.component.html',
})
export class MapTestDialogComponent {
  protected readonly player = inject(GamePlayerService);
  private readonly context = inject(AdventureContext, { optional: true });

  private readonly modal = viewChild.required('testModal', { read: ModalDirective });
  private readonly warningsModal = viewChild.required('warningsModal', { read: ModalDirective });
  /** The map being tested, kept for the list of warnings once the player closes. */
  private readonly testedMap = signal('');
  /** The game's warnings about numeric values, listed when the player of a map test closes. */
  protected readonly warnings = computed((): WarningLine[] =>
    this.player.testWarnings().map(warning => describeWarning(warning, this.testedMap())));
  /** Built anew by every open(), so nothing typed here outlives the dialog. */
  protected readonly test = signal<MapTest | null>(null);
  private openings = 0;

  constructor() {
    effect(() => {
      const listed = this.warnings().length > 0;
      untracked(() => listed ? this.warningsModal().show() : this.warningsModal().hide());
    });
  }

  /**
   * Tests the map as it is in the editor, with what is not saved. `selected` says whether it is the map being edited:
   * the unsaved sections of a map are of that one.
   */
  open(adventure: GlobalAdventure, map: GlobalMap, device: TestDevice, selected: boolean) {
    const maps = adventure.mapList ?? [];
    const mapIndex = maps.indexOf(map);
    if (mapIndex < 0) {
      return;
    }
    const unsaved = this.context?.unsavedSections().filter(section => !section.map || selected) ?? [];
    const invalid = unsaved.filter(section => !section.valid());
    const blocked = invalid.length > 0;
    const json = blocked ? {} : this.context?.draft(adventure, unsaved) ?? adventure.getSnakeParams();
    const opening = ++this.openings;
    const expands = needsExpansion(json);
    this.test.set({
      opening,
      sections: (blocked ? invalid : unsaved).map(section => section.label).join(', '),
      modelUnsaved: this.context?.modelUnsaved() ?? false,
      adventure: json,
      mapIndex,
      mapName: map.mapName ?? '',
      device,
      levels: maps.map((_, index) => index + 1),
      level: mapIndex + 1,
      variables: expands ? [] : testVariables(json, mapIndex),
      state: blocked ? 'invalid' : expands ? 'loading' : 'ready',
    });
    this.modal().show();
    if (expands) {
      void this.expand(json, mapIndex, opening);
    }
  }

  /** Library templates are expanded now, so that starting the test can happen within the click. */
  private async expand(json: object, mapIndex: number, opening: number): Promise<void> {
    const expanded = await this.context?.expand(json) ?? null;
    this.test.update(test => test === null || test.opening !== opening ? test : expanded === null
      ? { ...test, state: 'failed', reason: this.context?.expansionError() }
      : { ...test, state: 'ready', adventure: expanded, variables: testVariables(expanded, mapIndex) });
  }

  protected deviceName(device: TestDevice): string {
    return DEVICE_NAMES[device];
  }

  protected setLevel(level: string) {
    this.test.update(test => test && { ...test, level: Number(level) });
  }

  protected setValue(name: string, value: number | boolean) {
    this.test.update(test => test && {
      ...test,
      variables: test.variables.map(variable => variable.name === name ? { ...variable, value } : variable),
    });
  }

  /** An empty or half-typed number counts as 0, the game's own initial value. */
  protected toNumber(text: string): number {
    return Number(text) || 0;
  }

  /** Must run within the click: the player needs it to go full screen. */
  protected accept() {
    const test = this.test();
    if (test === null || test.state !== 'ready') {
      return;
    }
    const { configuration, options } = buildMapTestConfiguration(test.adventure, test.mapIndex, test.level);
    const globalVariables = Object.fromEntries(test.variables.map(variable => [variable.name, variable.value]));
    this.testedMap.set(test.mapName);
    const device = test.device === 'auto' ? {} : { dispositivo: test.device };
    void this.player.play(async () => configuration, { ...options, globalVariables, ...device });
    this.close();
  }

  protected close() {
    this.modal().hide();
  }
}
