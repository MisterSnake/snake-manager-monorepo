import { asRecord, isRecord } from '../app/utils';

/** A saved configuration without the section ids the editor gives (`_editor.id`), for comparing the rest. */
export function withoutSectionIds<T>(configuration: T): T {
  const copy = structuredClone(configuration);
  if (!isRecord(copy)) {
    return copy;
  }
  const strip = (section: unknown) => {
    const editor = asRecord(section)['_editor'];
    if (isRecord(editor)) {
      delete editor['id'];
      if (Object.keys(editor).length === 0) {
        delete asRecord(section)['_editor'];
      }
    }
  };
  const global = copy['general_configurations'];
  strip(global);
  if (isRecord(global) && Object.keys(global).length === 0) {
    delete copy['general_configurations'];
  }
  if (Array.isArray(copy['custom_maps'])) {
    copy['custom_maps'].forEach(strip);
  }
  return copy;
}
