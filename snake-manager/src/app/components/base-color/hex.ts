import { JsonObject, num } from 'src/app/utils';

const CHANNELS = ['red', 'green', 'blue'] as const;

/** `{red, green, blue}` as `#rrggbb`; a missing channel is 0, as the game reads it. */
export function toHex(color: JsonObject): string {
  return '#' + CHANNELS.map(channel => Math.round(Math.min(255, Math.max(0, num(color[channel]) ?? 0))).toString(16).padStart(2, '0')).join('');
}

/** The colour object with the channels of `#rrggbb`, keeping its other keys. */
export function fromHex(hex: string, color: JsonObject = {}): JsonObject {
  return { ...color, ...Object.fromEntries(CHANNELS.map((channel, i) => [channel, parseInt(hex.slice(1 + i * 2, 3 + i * 2), 16)])) };
}
