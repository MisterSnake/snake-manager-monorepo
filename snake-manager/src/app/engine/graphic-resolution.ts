import { JsonObject, asRecord, isRecord } from '../utils';
import { GraphicsTools } from './engine-loader.service';

/** A reserved name, so no inner template can have it. */
const GRAPHIC = '__ut_graphic';
const PREVIEW_KEY = '_editor_preview';

/** A copy of the value with its uses of inner templates written as uses of local ones. */
function withLocalUses(value: unknown): unknown {
  if (Array.isArray(value)) {
    return value.map(withLocalUses);
  }
  if (!isRecord(value)) {
    return value;
  }
  return Object.fromEntries(Object.entries(value).map(([key, item]) => [key === 'inner_template' ? 'template' : key, withLocalUses(item)]));
}

/**
 * A graphic template as the game would draw it: its inner templates applied, and its parameters with the given values
 * or their defaults. A graphic uses only its own inner templates, so a configuration with nothing else resolves it,
 * without the API.
 */
export function resolveGraphic(
  body: unknown, inner: readonly unknown[], values: Readonly<Record<string, unknown>>, resolve: GraphicsTools['resolverConfiguracion']
): unknown {
  const definitions = [
    ...inner.map((entry): JsonObject => {
      const { template_name, template_value } = asRecord(entry);
      return { template_name, template_value: withLocalUses(template_value) };
    }),
    { template_name: GRAPHIC, template_value: withLocalUses(body) }
  ];
  const resolved = resolve({
    general_configurations: {
      general: { define_templates: definitions, [PREVIEW_KEY]: { template: { ...structuredClone(values), template_name: GRAPHIC } } }
    }
  });
  return asRecord(resolved.general_configurations.general)[PREVIEW_KEY];
}
