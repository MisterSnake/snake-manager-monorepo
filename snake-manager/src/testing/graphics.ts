import type { ColorMapa, ConfiguracionResuelta, LugarGrafica, ManejadorPreview, OpcionesColor, OpcionesPreview, OpcionesResolucion, OpcionesVariables, ProblemaGrafica, VariablesMotor } from '../app/engine/snake-engine';
import { ConfigurationTools, GraphicsTools } from '../app/engine/engine-loader.service';
import { JsonObject, asRecord, isRecord, str } from '../app/utils';
import schema from '../app/engine/snake-engine.schema.json';
import samples from '../../../snake-api/scripts/sample-graphics.json';

/** The API's sample graphics, one of each type. */
export function sampleGraphic(type: string) {
  const sample = samples.find(item => item.template_type === type);
  if (sample === undefined) {
    throw new Error(`No sample of ${type}`);
  }
  return structuredClone(sample) as {
    name: string; description: string; template_type: string; template: unknown; inner_templates: JsonObject[];
    parameter_info: { name: string; label: string; type: 'number' | 'color'; min?: number; max?: number; step?: number }[];
  };
}

export interface StubPreview {
  canvas: HTMLCanvasElement;
  /** What is shown now. */
  definition: JsonObject;
  options: OpcionesPreview;
  destroyed: boolean;
}

/** Applies local templates and their parameters, as the engine does for the plain uses a graphic has. */
function resolveUses(value: unknown, templates: ReadonlyMap<string, unknown>, parameters: JsonObject | null): unknown {
  if (Array.isArray(value)) {
    return value.map(item => resolveUses(item, templates, parameters));
  }
  if (!isRecord(value)) {
    return value;
  }
  const parameter = str(value['template_parameter']);
  if (parameter !== null) {
    return structuredClone(parameters !== null && parameter in parameters ? parameters[parameter] : value['default_value']);
  }
  if ('template' in value) {
    const { template, ...overrides } = value;
    const { template_name, ...given } = isRecord(template) ? template : { template_name: template };
    if (typeof template_name !== 'string' || !templates.has(template_name)) {
      throw new Error(`Unknown template ${String(template_name)}`);
    }
    const passed = asRecord(resolveUses(given, templates, parameters));
    const result = resolveUses(templates.get(template_name), templates, passed);
    return isRecord(result) ? { ...result, ...asRecord(resolveUses(overrides, templates, parameters)) } : result;
  }
  return Object.fromEntries(Object.entries(value).map(([key, item]) => [key, resolveUses(item, templates, parameters)]));
}

/** Resolves plain local templates in each section of a map, with those the section sees (map before global, device before general). */
function resolveSections(configuration: unknown, options: OpcionesResolucion = {}): ConfiguracionResuelta {
  const { mapa = 1, dispositivo = 'desktop' } = options;
  const root = asRecord(configuration);
  const global = asRecord(root['general_configurations']);
  const map = (root['custom_maps'] as unknown[] | undefined)?.[mapa - 1];
  const definitions = (section: unknown) => ((asRecord(section)['define_templates'] ?? []) as JsonObject[])
    .map((entry): [string, unknown] => [String(entry['template_name']), entry['template_value']]);
  const globalTemplates = [...definitions(global['general']), ...definitions(global[dispositivo])];
  const mapTemplates = [...definitions(asRecord(map)['general']), ...definitions(asRecord(map)[dispositivo])];
  const sections = (level: JsonObject, templates: [string, unknown][]) => Object.fromEntries(['general', dispositivo].flatMap(key => {
    if (!isRecord(level[key])) {
      return [];
    }
    const { define_templates, ...section } = level[key];
    void define_templates;
    return [[key, asRecord(resolveUses(section, new Map(templates), null))]];
  }));
  return {
    general_configurations: sections(global, globalTemplates),
    custom_map: isRecord(map) ? sections(map, [...globalTemplates, ...mapTemplates]) : null
  };
}

/** A number, a variable of the map or a product of them. */
function stubNumber(value: unknown, variables: OpcionesColor['variables']): number {
  if (isRecord(value)) {
    return ((value['multiply'] ?? value['add']) as unknown[]).map(term => stubNumber(term, variables)).reduce((a, b) => 'add' in value ? a + b : a * b);
  }
  return typeof value === 'string' ? Number(asRecord(variables)[value.replace(/[{}]/g, '')] ?? 1) : Number(value ?? 0);
}

/** What a stand-in engine makes of a colour: darken, light and offset_channels are calculated, the other operations leave their colour. */
function stubColor(color: unknown, { variables = {}, muro = false }: OpcionesColor = {}): ColorMapa | null {
  if (typeof color === 'string') {
    const map = { red: 0, green: 200, blue: 0, ...asRecord(variables.map_base_color) };
    return color === '{{cell_generated_color}}' && !muro ? null : color === '{{map_background_base_color}}' ? { red: 0, green: 0, blue: 100, ...asRecord(variables.map_background_base_color) } : map;
  }
  const [name, operand] = Object.entries(asRecord(color))[0];
  if (['red', 'green', 'blue'].includes(name)) {
    const channel = (key: string) => stubNumber(asRecord(color)[key], variables);
    return { red: channel('red'), green: channel('green'), blue: channel('blue') };
  }
  if (!isRecord(operand)) {
    return null;
  }
  const base = stubColor(operand['color'] ?? operand['color1'], { variables, muro });
  const share = stubNumber(operand['quantity'] ?? 10, variables) / 100;
  const mix = (channel: number) => name === 'darken' ? channel * (1 - share) : name === 'light' ? channel + (255 - channel) * share : name === 'offset_channels' ? channel + share * 100 : channel;
  return base === null ? null : { red: mix(base.red), green: mix(base.green), blue: mix(base.blue) };
}

/** A stand-in for the engine's graphics functions: records each preview, and says `problems` of every graphic. One with a `duration` counts as animated. */
export function stubGraphics(problems: (definition: unknown) => ProblemaGrafica[] = () => []) {
  const previews: StubPreview[] = [];
  const defaults: { canvas: HTMLCanvasElement; place: LugarGrafica; options: OpcionesPreview; destroyed: boolean }[] = [];
  const variables = vi.fn<(configuration: unknown, options?: OpcionesVariables) => Partial<VariablesMotor>>(() => ({ map_base_color: { red: 0, green: 200, blue: 0 } }));
  const tools: GraphicsTools = {
    resolverConfiguracion: resolveSections,
    crearPreview: (canvas, definition, options = {}): ManejadorPreview => {
      const preview: StubPreview = { canvas, definition: asRecord(definition), options, destroyed: false };
      previews.push(preview);
      return {
        get problemas() { return problems(preview.definition); },
        reproducir: () => undefined,
        pausar: () => undefined,
        actualizar: (next, changes = {}) => { preview.definition = asRecord(next); preview.options = { ...preview.options, ...changes }; },
        destruir: () => { preview.destroyed = true; }
      };
    },
    crearPreviewPorDefecto: (canvas, place, options = {}) => {
      const preview = { canvas, place, options, destroyed: false };
      defaults.push(preview);
      return { reproducir: () => undefined, pausar: () => undefined, destruir: () => { preview.destroyed = true; } };
    },
    revisarGrafica: definition => ({ valida: true, animada: 'duration' in asRecord(definition), problemas: problems(definition) }),
    variablesIniciales: variables,
    resolverColor: stubColor
  };
  return { tools, previews, defaults, variables, loader: { supports: () => Promise.resolve(true), loadGraphicsTools: () => Promise.resolve(tools), loadConfigurationTools: () => Promise.resolve(null) } };
}

/** The same engine, resolving configurations too (it finds nothing wrong in them). */
export function stubEngine() {
  const stub = stubGraphics();
  const tools = { resolve: stub.tools.resolverConfiguracion, validator: { schema, hasDefinition: () => false, validate: () => [] } } as unknown as ConfigurationTools;
  return { ...stub, loader: { ...stub.loader, loadConfigurationTools: () => Promise.resolve(tools), warnIfUnsupported: vi.fn(() => Promise.resolve()) } };
}

/** An engine without graphics (older than 1.8.0, or none). */
export const noGraphics = { supports: () => Promise.resolve(false), loadGraphicsTools: () => Promise.resolve(null), loadConfigurationTools: () => Promise.resolve(null) };
