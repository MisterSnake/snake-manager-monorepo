import { Condition } from '../models/condition';
import { FailStrategyList } from '../models/failStrategy';
import { JsonObject, asRecord, isRecord } from '../utils';
import { SectionDevice } from './configuration-check';
import { ConfigurationTools } from './engine-loader.service';

/** Where a value is: the map whose section holds it (null for a global section) and the section's device. */
export interface ValuePlace {
  mapIndex: number | null;
  device: SectionDevice;
}

export interface ResolvedValue {
  device: 'desktop' | 'mobile';
  value: unknown;
}

const PREVIEW_KEY = '_editor_preview';

/**
 * What a value written in a section resolves to, as the engine computes it: the value is put into a copy of the
 * configuration (under a key the game does not read) and resolved with the templates visible from its section. A value
 * in a general section is resolved for both devices, a device section's for its own.
 */
export function resolveAt(configuration: unknown, value: unknown, place: ValuePlace, tools: ConfigurationTools): ResolvedValue[] {
  const copy: JsonObject = structuredClone(asRecord(configuration));
  let level: JsonObject;
  if (place.mapIndex === null) {
    level = copy.general_configurations = asRecord(copy.general_configurations);
  } else {
    const maps = Array.isArray(copy.custom_maps) ? copy.custom_maps : [];
    while (maps.length <= place.mapIndex) {
      maps.push({});
    }
    copy.custom_maps = maps;
    level = maps[place.mapIndex] = asRecord(maps[place.mapIndex]);
  }
  level[place.device] = { ...asRecord(level[place.device]), [PREVIEW_KEY]: structuredClone(value) };

  const devices: ('desktop' | 'mobile')[] = place.device === 'general' ? ['desktop', 'mobile'] : [place.device];
  return devices.map(device => {
    const resolved = tools.resolve(copy, { mapa: (place.mapIndex ?? 0) + 1, dispositivo: device });
    const sections = place.mapIndex === null ? resolved.general_configurations : resolved.custom_map ?? {};
    return { device, value: asRecord(sections[place.device])[PREVIEW_KEY] };
  });
}

/** A resolved value in words, for its type when the editor knows it. */
export function describeResolved(kind: string | null, value: unknown): string {
  if (value === undefined) {
    return 'nothing';
  }
  switch (kind) {
    case 'condition':
      return Condition.load(value).describe();
    case 'fail_strategy':
    case 'fail_strategy_list':
      return FailStrategyList.from(value).strategies.map(strategy => strategy.describe()).join(', then ');
    case 'fruit_item':
      return describeItem(value);
    default:
      return JSON.stringify(value);
  }
}

function describeAxis(axis: string, value: unknown): string {
  if (typeof value === 'number') {
    return `${axis} ${value}`;
  }
  if (isRecord(value)) {
    return `${axis} ${typeof value.from === 'number' ? value.from : 0}–${typeof value.to === 'number' ? value.to : 'edge'}`;
  }
  return `${axis} anywhere`;
}

function describeItem(value: unknown): string {
  const item = asRecord(value);
  const parts = [describeAxis('x', item.x), describeAxis('y', item.y)];
  const score = asRecord(item.on_eat).add_score;
  if (typeof score === 'number') {
    parts.push(`score ${score}`);
  }
  const others = Object.keys(item).filter(key => !['x', 'y'].includes(key));
  if (others.length > 0 && typeof score !== 'number') {
    parts.push(others.join(', '));
  }
  return parts.join(', ');
}
