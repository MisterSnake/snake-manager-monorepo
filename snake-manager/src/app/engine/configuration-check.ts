import { ALL_ZERO, effectiveAppearance } from '../models/appearance';
import { usesCellColor } from '../models/colorFormula';
import { isGraphicKind } from '../models/templateLibrary';
import { asRecord, isRecord, str } from '../utils';
import { ConfigurationTools } from './engine-loader.service';

/** The sections of a configuration, by device. */
export type SectionDevice = 'general' | 'desktop' | 'mobile';

/** A problem the game would find, in one section: `general_configurations.general`, `custom_maps[0].desktop`, ... */
export interface ConfigurationProblem {
  section: string;
  /** A JSON pointer inside the section (or inside a template body), such as `/default_strategy_item_fail/margin`. */
  path: string;
  message: string;
  /** For a template body: the template's name. */
  template?: string;
}

/** The path of a section, as `ConfigurationProblem.section` names it. */
export function sectionPath(mapIndex: number | null, device: SectionDevice): string {
  return mapIndex === null ? `general_configurations.${device}` : `custom_maps[${mapIndex}].${device}`;
}

const DEVICES: readonly ('desktop' | 'mobile')[] = ['desktop', 'mobile'];

/** A graphic's place in a section, before a path inside its content (not the settings of the game's own graphic, which the author sees). */
const GRAPHIC_PLACE = /^.*?\/(?:graphic_defaults\/(?:walls\/regions\/\d+|\w+)|graphic)(?:\/(?:head|body|entity|on_eat|on_player_crash)(?=\/(?!default_graphic(?:\/|$)))|(?=\/animation(?:\/|$)))/;

/** The problem without what a graphic is made of, which the author never sees: only where the graphic is used. */
function hidingGraphic(problem: { path: string; message: string }): { path: string; message: string } {
  const place = GRAPHIC_PLACE.exec(problem.path)?.[0];
  return place === undefined ? problem : { path: place, message: 'the game cannot draw this graphic' };
}

/** The place of a graphic that is not a wall's, where the colour generated for each wall has no value. */
const OTHER_GRAPHIC = /\/(?:graphic_defaults\/(?!walls\b)\w+|graphic)(?:\/(?:head|body|entity|on_eat|on_player_crash))?$|\/walls\/(?:regions\/\d+\/)?on_player_crash$/;

/** Where a section uses the colour of each wall in the graphic of something else: every graphic has the same schema, so that does not tell. */
function misplacedCellColors(value: unknown, path = ''): { path: string; message: string }[] {
  if (!usesCellColor(value) || typeof value !== 'object' || value === null) {
    return [];
  }
  const inside = Object.entries(value).flatMap(([key, child]) => misplacedCellColors(child, `${path}/${key}`));
  // the settings of the game's own graphic have a schema of their own
  return inside.length > 0 || !OTHER_GRAPHIC.test(path) || 'default_graphic' in value ? inside
    : [{ path, message: 'only the graphics of walls can use the map\'s colour varied per wall' }];
}

/**
 * Checks a configuration against the engine's schema: every map resolved by the engine for both devices (each section
 * against `global_section` or `map_section`, and the appearance percentages in effect, which a schema cannot express
 * because they come from several sections), and the body of every template whose `_editor.kind` names a schema node
 * type, as a partial value. Problems never block saving: the editor shows them next to the fields.
 */
export function checkConfiguration(configuration: unknown, tools: ConfigurationTools): ConfigurationProblem[] {
  const problems = new Map<string, ConfigurationProblem>();
  const add = (problem: ConfigurationProblem) => problems.set(`${problem.section}|${problem.template ?? ''}|${problem.path}|${problem.message}`, problem);
  const root = asRecord(configuration);
  const maps = Array.isArray(root['custom_maps']) ? root['custom_maps'].length : 0;

  for (let map = 1; map <= Math.max(1, maps); map++) {
    for (const device of DEVICES) {
      const resolved = tools.resolve(configuration, { mapa: map, dispositivo: device });
      for (const [key, section] of Object.entries(resolved.general_configurations)) {
        for (const problem of [...tools.validator.validate('global_section', section).map(hidingGraphic), ...misplacedCellColors(section)]) {
          add({ section: `general_configurations.${key}`, ...problem });
        }
      }
      for (const [key, section] of Object.entries(resolved.custom_map ?? {})) {
        for (const problem of [...tools.validator.validate('map_section', section).map(hidingGraphic), ...misplacedCellColors(section)]) {
          add({ section: `custom_maps[${map - 1}].${key}`, ...problem });
        }
      }
      if (map <= maps) {
        // in the game's order
        const sections = [resolved.custom_map?.[device], resolved.custom_map?.general,
          resolved.general_configurations[device], resolved.general_configurations.general];
        if (effectiveAppearance(sections.map(asRecord)) === 0) {
          add({ section: sectionPath(map - 1, 'general'), path: '', message: `On ${device}, map ${map}: ${ALL_ZERO}` });
        }
      }
    }
  }

  const sections: [string, unknown][] = [
    ...(['general', 'desktop', 'mobile'] as const).map((device): [string, unknown] => [sectionPath(null, device), asRecord(root['general_configurations'])[device]]),
    ...(Array.isArray(root['custom_maps']) ? root['custom_maps'] : []).flatMap((map: unknown, index: number) =>
      (['general', 'desktop', 'mobile'] as const).map((device): [string, unknown] => [sectionPath(index, device), asRecord(map)[device]]))
  ];
  for (const [section, value] of sections) {
    const definitions = asRecord(value)['define_templates'];
    for (const definition of Array.isArray(definitions) ? definitions : [definitions]) {
      const record = asRecord(definition);
      const kind = str(asRecord(record['_editor'])['kind']);
      const name = str(record['template_name']);
      if (kind !== null && name !== null && isRecord(definition) && tools.validator.hasDefinition(kind)) {
        const found = tools.validator.validate(kind, record['template_value'], { partial: true });
        if (isGraphicKind(kind) && (found.length > 0 || kind !== 'graphic_wall' && usesCellColor(record['template_value']))) {
          // the author never sees what a graphic is made of
          add({ section, template: name, path: '', message: 'the game cannot draw this graphic' });
          continue;
        }
        for (const problem of found) {
          add({ section, template: name, ...hidingGraphic(problem) });
        }
      }
    }
  }
  return [...problems.values()];
}
