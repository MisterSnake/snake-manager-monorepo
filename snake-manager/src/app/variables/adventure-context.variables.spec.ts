import { TestBed } from '@angular/core/testing';
import { ToastrService } from 'ngx-toastr';
import { ENGINE_IMPORTER, SCHEMA_FETCHER } from '../engine/engine-loader.service';
import { AdventureContext } from './adventure-context';

describe('AdventureContext with variables', () => {
  const toastr = { warning: vi.fn() };
  let context: AdventureContext;

  beforeEach(() => {
    toastr.warning.mockReset();
    TestBed.configureTestingModule({
      providers: [
        AdventureContext,
        { provide: ENGINE_IMPORTER, useValue: () => Promise.resolve({ VERSION_API: '1.4.0', resolverConfiguracion: vi.fn() }) },
        { provide: SCHEMA_FETCHER, useValue: () => Promise.reject(new Error('HTTP 404')) },
        { provide: ToastrService, useValue: toastr }
      ]
    });
    context = TestBed.inject(AdventureContext);
  });

  const warnings = () => toastr.warning.mock.calls.filter(([message]) => String(message).includes('game values or calculations'));

  it('warns once on an older engine and leaves the configuration unchanged (spec: Older engine)', async () => {
    const configuration = { general_configurations: { general: { fruit_required: { multiply: ['{{map_current_level}}', 3] } } } };
    const saved = structuredClone(configuration);

    await context.refresh(configuration);
    await context.refresh(configuration);
    await new Promise(resolve => setTimeout(resolve));

    expect(warnings()).toHaveLength(1);
    expect(context.configuration()).toEqual(saved);
  });

  it('says nothing about an adventure without them', async () => {
    await context.refresh({ general_configurations: { general: { lives: 2 } } });
    await new Promise(resolve => setTimeout(resolve));

    expect(warnings()).toHaveLength(0);
  });
});
