import { TestBed } from '@angular/core/testing';
import { ToastrService } from 'ngx-toastr';
import { environment } from '../../environments/environment';
import { ENGINE_IMPORTER, EngineLoaderService } from './engine-loader.service';

describe('EngineLoaderService', () => {
  const engine = { VERSION_API: '1.2.0' };
  const importer = vi.fn<(url: string) => Promise<unknown>>();
  const toastr = { warning: vi.fn() };
  let service: EngineLoaderService;

  beforeEach(() => {
    importer.mockReset();
    toastr.warning.mockReset();
    TestBed.configureTestingModule({
      providers: [
        { provide: ENGINE_IMPORTER, useValue: importer },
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
});
