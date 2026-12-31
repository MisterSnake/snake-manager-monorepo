import { TestBed } from '@angular/core/testing';
import { ToastrService } from 'ngx-toastr';
import { environment } from '../../environments/environment';
import { ENGINE_IMPORTER, EngineLoaderService, SCHEMA_FETCHER, schemaUrl } from './engine-loader.service';
import { PreviewPlayback } from './preview-playback';

describe('EngineLoaderService', () => {
  const engine = { VERSION_API: '1.2.0' };
  const importer = vi.fn<(url: string) => Promise<unknown>>();
  const toastr = { warning: vi.fn() };
  const fetchSchema = vi.fn<(url: string) => Promise<unknown>>();
  let service: EngineLoaderService;

  beforeEach(() => {
    importer.mockReset();
    toastr.warning.mockReset();
    fetchSchema.mockReset();
    TestBed.configureTestingModule({
      providers: [
        { provide: ENGINE_IMPORTER, useValue: importer },
        { provide: SCHEMA_FETCHER, useValue: fetchSchema },
        { provide: ToastrService, useValue: toastr },
      ],
    });
    service = TestBed.inject(EngineLoaderService);
  });

  it('imports the engine once and returns the same promise', async () => {
    importer.mockResolvedValue(engine);
    const first = service.load();
    expect(service.load()).toBe(first);
    await expect(first).resolves.toBe(engine);
    expect(service.apiVersion).toBe('1.2.0');
    expect(importer).toHaveBeenCalledExactlyOnceWith(environment.engineUrl);
  });

  it('rejects another major version and warns', async () => {
    importer.mockResolvedValue({ VERSION_API: '2.0.0' });
    expect(service.apiVersion).toBeNull();
    await expect(service.load()).rejects.toMatchObject({ name: 'EngineLoadError', reason: 'incompatible' });
    expect(toastr.warning).toHaveBeenCalled();
  });

  it('reports a failed download and retries on the next call', async () => {
    importer.mockRejectedValueOnce(new TypeError('Failed to fetch')).mockResolvedValue(engine);
    await expect(service.load()).rejects.toMatchObject({ reason: 'unavailable' });
    expect(toastr.warning).toHaveBeenCalled();
    await expect(service.load()).resolves.toBe(engine);
  });

  describe('variables and calculations', () => {
    it('warns once with an engine older than 1.5.0 (spec: Older engine)', async () => {
      importer.mockResolvedValue({ VERSION_API: '1.4.0' });

      await service.warnIfUnsupported('variables');
      await service.warnIfUnsupported('variables');

      expect(toastr.warning).toHaveBeenCalledOnce();
      expect(toastr.warning.mock.calls[0][0]).toContain('need game engine 1.5.0 or later (this one is 1.4.0)');
    });

    it('warns without an engine', async () => {
      importer.mockRejectedValue(new TypeError('Failed to fetch'));

      await service.warnIfUnsupported('variables');

      expect(toastr.warning.mock.calls[0][0]).toContain('it could not be loaded');
    });

    it('says nothing with engine 1.5.0', async () => {
      importer.mockResolvedValue({ VERSION_API: '1.5.0' });

      await service.warnIfUnsupported('variables');

      expect(toastr.warning).not.toHaveBeenCalled();
    });
  });

  describe('new calculation operations', () => {
    it('warns once with an engine older than 1.6.0 (spec: Older engine)', async () => {
      importer.mockResolvedValue({ VERSION_API: '1.5.0' });

      await service.warnIfUnsupported('operations');
      await service.warnIfUnsupported('operations');

      expect(toastr.warning).toHaveBeenCalledOnce();
      expect(toastr.warning.mock.calls[0][0]).toContain('need game engine 1.6.0 or later (this one is 1.5.0)');
    });

    it('keeps one warning per feature', async () => {
      importer.mockResolvedValue({ VERSION_API: '1.4.0' });

      await service.warnIfUnsupported('variables');
      await service.warnIfUnsupported('operations');

      expect(toastr.warning).toHaveBeenCalledTimes(2);
    });

    it('says nothing with engine 1.6.0', async () => {
      importer.mockResolvedValue({ VERSION_API: '1.6.0' });

      await service.warnIfUnsupported('operations');

      expect(toastr.warning).not.toHaveBeenCalled();
    });
  });

  describe('configuration tools', () => {
    const schema = { $defs: { number_node: { type: 'number', minimum: 0 } } };
    const resolver = vi.fn();

    it('gives the resolver and a validator with engine 1.3.0', async () => {
      importer.mockResolvedValue({ VERSION_API: '1.3.0', resolverConfiguracion: resolver });
      fetchSchema.mockResolvedValue(schema);

      const tools = await service.loadConfigurationTools();

      expect(tools?.resolve).toBe(resolver);
      expect(tools?.validator.validate('number_node', -1)).toEqual([{ path: '', message: 'must be at least 0' }]);
      expect(fetchSchema).toHaveBeenCalledExactlyOnceWith(schemaUrl(environment.engineUrl));
      expect(toastr.warning).not.toHaveBeenCalled();
      expect(service.loadConfigurationTools()).toBe(service.loadConfigurationTools());
    });

    it('is unavailable with engine 1.2.0, warning once (spec: Engine unavailable)', async () => {
      importer.mockResolvedValue(engine);

      expect(await service.loadConfigurationTools()).toBeNull();
      expect(await service.loadConfigurationTools()).toBeNull();

      expect(fetchSchema).not.toHaveBeenCalled();
      expect(toastr.warning).toHaveBeenCalledOnce();
      expect(toastr.warning.mock.calls[0][0]).toContain('need game engine 1.3.0 or later (this one is 1.2.0)');
      // the game itself still loads
      await expect(service.load()).resolves.toBe(engine);
    });

    it('is unavailable without an engine or a schema, warning once each session (spec: Engine unavailable)', async () => {
      importer.mockRejectedValue(new TypeError('Failed to fetch'));
      expect(await service.loadConfigurationTools()).toBeNull();
      expect(toastr.warning).toHaveBeenCalledOnce();
      expect(toastr.warning.mock.calls[0][0]).toContain('The game engine could not be loaded.');

      TestBed.resetTestingModule();
      TestBed.configureTestingModule({
        providers: [
          { provide: ENGINE_IMPORTER, useValue: () => Promise.resolve({ VERSION_API: '1.3.0', resolverConfiguracion: resolver }) },
          { provide: SCHEMA_FETCHER, useValue: () => Promise.reject(new Error('HTTP 404')) },
          { provide: ToastrService, useValue: toastr },
        ],
      });
      toastr.warning.mockReset();
      expect(await TestBed.inject(EngineLoaderService).loadConfigurationTools()).toBeNull();
      expect(toastr.warning.mock.calls[0][0]).toContain('The configuration schema could not be loaded.');
    });

    it('finds the schema next to the engine', () => {
      expect(schemaUrl('/play/engine/snake-engine.js')).toBe('/play/engine/snake-engine.schema.json');
      expect(schemaUrl('/play/src/motor/index.js')).toBe('/play/src/motor/snake-engine.schema.json');
    });
  });

  describe('graphics', () => {
    it('gives the graphics functions of engine 1.8.0, always the same object', async () => {
      const revisarGrafica = vi.fn();
      importer.mockResolvedValue({ VERSION_API: '1.8.0', revisarGrafica });
      const tools = await service.loadGraphicsTools();
      expect(tools?.revisarGrafica).toBe(revisarGrafica);
      expect(await service.loadGraphicsTools()).toBe(tools);
    });

    it('gives previews that stop while a game is open (spec: Testing a map with the graphics open)', async () => {
      const preview = { problemas: [], reproducir: vi.fn(), pausar: vi.fn(), actualizar: vi.fn(), destruir: vi.fn() };
      importer.mockResolvedValue({ VERSION_API: '1.8.0', crearPreview: () => preview });
      const tools = await service.loadGraphicsTools();
      tools!.crearPreview(document.createElement('canvas'), {});

      const playback = TestBed.inject(PreviewPlayback);
      playback.pause();
      expect(preview.pausar).toHaveBeenCalledOnce();
      playback.resume();
      expect(preview.reproducir).toHaveBeenCalledOnce();
    });

    it('gives none, without a warning, with an older engine or no engine (spec: Older engine)', async () => {
      importer.mockResolvedValueOnce({ VERSION_API: '1.7.0' });
      await expect(service.loadGraphicsTools()).resolves.toBeNull();
      expect(toastr.warning).not.toHaveBeenCalled();
      await service.warnIfUnsupported('graphics');
      expect(toastr.warning.mock.calls[0][0]).toContain('need game engine 1.8.0 or later (this one is 1.7.0)');
    });

    it('says once that engine 1.8.0 does not use styles (spec: Engine without styles)', async () => {
      importer.mockResolvedValue({ VERSION_API: '1.8.0' });
      await expect(service.supports('styles')).resolves.toBe(false);
      await expect(service.supports('graphics')).resolves.toBe(true);
      expect(toastr.warning).not.toHaveBeenCalled();
      await service.warnIfUnsupported('styles');
      await service.warnIfUnsupported('styles');
      expect(toastr.warning).toHaveBeenCalledOnce();
      expect(toastr.warning.mock.calls[0][0]).toContain('need game engine 1.9.0 or later (this one is 1.8.0)');
    });

    it('gives the colour of a formula from engine 1.10.0, and says once that an older one does not use them (spec: Engine without colour formulas)', async () => {
      const resolverColor = vi.fn();
      importer.mockResolvedValue({ VERSION_API: '1.10.0', resolverColor });
      expect((await service.loadGraphicsTools())?.resolverColor).toBe(resolverColor);
      await service.warnIfUnsupported('colorFormulas');
      expect(toastr.warning).not.toHaveBeenCalled();
    });

    it('draws graphics without calculating colours with engine 1.9.0', async () => {
      importer.mockResolvedValue({ VERSION_API: '1.9.0' });
      const tools = await service.loadGraphicsTools();
      expect(tools).not.toBeNull();
      expect(tools?.resolverColor).toBeUndefined();
      await service.warnIfUnsupported('colorFormulas');
      await service.warnIfUnsupported('colorFormulas');
      expect(toastr.warning).toHaveBeenCalledOnce();
      expect(toastr.warning.mock.calls[0][0]).toContain('need game engine 1.10.0 or later (this one is 1.9.0)');
    });

    it('draws maps from engine 1.11.0 only, without a warning (spec: Engine without pictures of maps)', async () => {
      const dibujarMapa = vi.fn();
      importer.mockRejectedValueOnce(new TypeError('Failed to fetch')).mockResolvedValue({ VERSION_API: '1.11.0', dibujarMapa });
      await expect(service.loadMapPictures()).resolves.toBeNull();
      await expect(service.loadMapPictures()).resolves.toBe(dibujarMapa);
      expect(toastr.warning).not.toHaveBeenCalled();
    });

    it('does not draw maps with engine 1.10.0', async () => {
      importer.mockResolvedValue({ VERSION_API: '1.10.0' });
      await expect(service.loadMapPictures()).resolves.toBeNull();
      expect(toastr.warning).not.toHaveBeenCalled();
    });

    it('supports nothing without an engine', async () => {
      importer.mockRejectedValue(new TypeError('Failed to fetch'));
      await expect(service.supports('styles')).resolves.toBe(false);
      await service.warnIfUnsupported('colorFormulas');
      expect(toastr.warning.mock.calls[0][0]).toContain('it could not be loaded');
    });

    it('tries again after a failed download', async () => {
      importer.mockRejectedValueOnce(new TypeError('Failed to fetch')).mockResolvedValue({ VERSION_API: '1.8.0' });
      await expect(service.loadGraphicsTools()).resolves.toBeNull();
      await expect(service.loadGraphicsTools()).resolves.not.toBeNull();
      expect(toastr.warning).not.toHaveBeenCalled();
    });
  });
});
