import { TestBed } from '@angular/core/testing';
import { ToastrService } from 'ngx-toastr';
import { ENGINE_IMPORTER, SCHEMA_FETCHER } from '../engine/engine-loader.service';
import { AdventureContext } from './adventure-context';

describe('AdventureContext with the operations of engine 1.6.0', () => {
  const toastr = { warning: vi.fn() };
  let context: AdventureContext;

  beforeEach(() => {
    toastr.warning.mockReset();
    TestBed.configureTestingModule({
      providers: [
        AdventureContext,
        { provide: ENGINE_IMPORTER, useValue: () => Promise.resolve({ VERSION_API: '1.5.0', resolverConfiguracion: vi.fn() }) },
        { provide: SCHEMA_FETCHER, useValue: () => Promise.reject(new Error('HTTP 404')) },
        { provide: ToastrService, useValue: toastr }
      ]
    });
    context = TestBed.inject(AdventureContext);
  });

  const warnings = () => toastr.warning.mock.calls.filter(([message]) => String(message).includes('game engine 1.6.0'));
  const adventure = (fruitRequired: unknown) => ({ general_configurations: { general: { fruit_required: fruitRequired } } });

  it('warns once with an engine older than 1.6.0 and leaves the calculation unchanged (spec: Older engine)', async () => {
    const configuration = adventure({ clamp: { value: { multiply: ['{{map_current_level}}', 2] }, min: 3, max: 12 } });
    const saved = structuredClone(configuration);

    await context.refresh(configuration);
    await context.refresh(configuration);
    await new Promise(resolve => setTimeout(resolve));

    expect(warnings()).toHaveLength(1);
    expect(context.configuration()).toEqual(saved);
  });

  it('says nothing about the new operations when only the previous ones are used (spec: Only the previous operations)', async () => {
    await context.refresh(adventure({ multiply: ['{{map_current_level}}', 3] }));
    await new Promise(resolve => setTimeout(resolve));

    expect(warnings()).toHaveLength(0);
  });

  it('finds an operation deep inside the adventure', async () => {
    await context.refresh({ custom_maps: [{ general: { fruit_list: [{ x: { if: { when: true, then: 1, else: 2 } }, y: 1 }] } }] });
    await new Promise(resolve => setTimeout(resolve));
    expect(warnings()).toHaveLength(1);
  });
});
