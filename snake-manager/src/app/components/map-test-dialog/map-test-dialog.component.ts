import { ChangeDetectionStrategy, Component, inject, signal, viewChild } from '@angular/core';
import { ModalDirective, ModalModule } from 'ngx-bootstrap/modal';
import { buildMapTestConfiguration } from '../../map-test/build-map-test-configuration';
import { GlobalVariable, findGlobalVariables } from '../../map-test/find-global-variables';
import { GlobalAdventure } from '../../models/globalAdventure';
import { GlobalMap } from '../../models/globalMap';
import { GamePlayerService } from '../../services/game-player.service';

interface MapTest {
  /** Which open() this is: the template renders new fields for each, so none keeps what was typed before. */
  opening: number;
  adventure: object;
  mapIndex: number;
  mapName: string;
  levels: number[];
  level: number;
  variables: (GlobalVariable & { value: number | boolean })[];
}

/** Asks how to test one map (the level, and test-only values for its global variables) and starts the test. */
@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ModalModule],
  selector: 'app-map-test-dialog',
  templateUrl: './map-test-dialog.component.html',
})
export class MapTestDialogComponent {
  private player = inject(GamePlayerService);

  private readonly modal = viewChild.required(ModalDirective);
  /** Built anew by every open(), so nothing typed here outlives the dialog. */
  protected readonly test = signal<MapTest | null>(null);
  private openings = 0;

  open(adventure: GlobalAdventure, map: GlobalMap) {
    const maps = adventure.mapList ?? [];
    const mapIndex = maps.indexOf(map);
    if (mapIndex < 0) {
      return;
    }
    const json = adventure.getSnakeParams();
    this.test.set({
      opening: ++this.openings,
      adventure: json,
      mapIndex,
      mapName: map.mapName ?? '',
      levels: maps.map((_, index) => index + 1),
      level: mapIndex + 1,
      variables: findGlobalVariables(json, mapIndex)
        .map(variable => ({ ...variable, value: variable.type === 'number' ? 0 : false })),
    });
    this.modal().show();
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
    if (test === null) {
      return;
    }
    const { configuration, options } = buildMapTestConfiguration(test.adventure, test.mapIndex, test.level);
    const globalVariables = Object.fromEntries(test.variables.map(variable => [variable.name, variable.value]));
    void this.player.play(async () => configuration, { ...options, globalVariables });
    this.close();
  }

  protected close() {
    this.modal().hide();
  }
}
