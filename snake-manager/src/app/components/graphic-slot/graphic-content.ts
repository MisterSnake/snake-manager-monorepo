import { Signal, computed, effect, inject, untracked } from '@angular/core';
import { editableUse } from '../../models/templateUse';
import { PublicTemplateService } from '../../services/public-template.service';
import { JsonObject, isRecord } from '../../utils';
import { TemplateContent } from '../../variables/template-registry';
import { SectionContext } from '../section-parameters/section-context';

/** What drawing the graphic of a place takes: its template's content with the use's parameters, or a definition. */
export interface DrawableGraphic extends TemplateContent {
  values: JsonObject;
}

/**
 * How to draw each of some graphics' values (a template use or a definition), with the templates the section can use; a
 * public one is loaded once. Undefined while it loads, null for one that cannot be drawn (a name, a template not
 * found). Call it while a component is created.
 */
export function injectGraphicContents(values: () => readonly unknown[], kind: () => string): Signal<(DrawableGraphic | null | undefined)[]> {
  const section = inject(SectionContext, { optional: true });
  const publicTemplates = inject(PublicTemplateService);
  const uses = computed(() => values().map(value => ({ value, use: editableUse(value) })));
  effect(() => {
    const ids = uses().flatMap(({ use }) => use?.source === 'public' && use.name !== null ? [use.name] : []);
    untracked(() => ids.forEach(id => publicTemplates.ensureGraphic(id)));
  });
  return computed(() => uses().map(({ value, use }) => {
    if (use === null) {
      return isRecord(value) && 'animation' in value ? { body: value, inner: [], info: [], values: {} } : null;
    }
    if (use.source === 'public') {
      const graphic = publicTemplates.graphics().get(use.name ?? '');
      return graphic && { body: graphic.template, inner: graphic.inner_templates, info: graphic.parameter_info, values: use.parameters };
    }
    const content = section?.templatesOfKind(kind()).find(({ name, source }) => name === use.name && (source ?? null) === use.source)?.content;
    return content === undefined ? null : { ...content, values: use.parameters };
  }));
}

/** The same for one value. */
export function injectGraphicContent(value: () => unknown, kind: () => string): Signal<DrawableGraphic | null | undefined> {
  const contents = injectGraphicContents(() => [value()], kind);
  return computed(() => contents()[0]);
}
