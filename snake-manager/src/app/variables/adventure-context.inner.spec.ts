import { TestBed } from '@angular/core/testing';
import { ToastrService } from 'ngx-toastr';
import { of } from 'rxjs';
import { ENGINE_IMPORTER, SCHEMA_FETCHER } from '../engine/engine-loader.service';
import { AdventureService } from '../services/adventure.service';
import { AdventureContext } from './adventure-context';

/** Inner templates are expanded by the API, like library references (spec: template-references). */
describe('AdventureContext with inner templates', () => {
  const golden = {
    template_name: 'golden', _editor: { kind: 'fruit_item' }, template_value: { on_eat: { inner_template: 'bonus' } },
    inner_templates: [{ template_name: 'bonus', _editor: { kind: 'action_list' }, template_value: [{ add_score: 5 }] }]
  };
  const configuration = {
    general_configurations: { general: { define_templates: [golden] } },
    custom_maps: [{ general: { fruit_list: [{ template: 'golden' }] } }]
  };
  // what the API answers: the inner template as a local one, and no inner list
  const expanded = {
    general_configurations: {
      general: {
        define_templates: [
          { template_name: 'golden', template_value: { on_eat: { template: '__it_1_bonus' } } },
          { template_name: '__it_1_bonus', template_value: [{ add_score: 5 }] }
        ]
      }
    },
    custom_maps: [{ general: { fruit_list: [{ template: 'golden' }] } }]
  };
  const expand = vi.fn();
  let context: AdventureContext;

  beforeEach(() => {
    expand.mockReset().mockReturnValue(of({ configuration: expanded }));
    TestBed.configureTestingModule({
      providers: [
        AdventureContext,
        { provide: AdventureService, useValue: { expandConfiguration: expand } },
        { provide: ENGINE_IMPORTER, useValue: () => Promise.reject(new Error('no engine')) },
        { provide: SCHEMA_FETCHER, useValue: () => Promise.reject(new Error('HTTP 404')) },
        { provide: ToastrService, useValue: { warning: vi.fn() } }
      ]
    });
    context = TestBed.inject(AdventureContext);
    context.adventureId = 'a1';
  });

  it('asks the API to expand a configuration whose only templates to expand are inner ones (Preview of a map template with an inner template)', async () => {
    await context.refresh(configuration);
    expect(expand).toHaveBeenCalledWith('a1', configuration);
    expect(context.expanded()).toEqual(expanded);

    // the item's preview resolves "golden" against what the API expanded, where "bonus" is a local template
    const resolvable = await context.resolvable({ template: 'golden' });
    expect(resolvable).toEqual({ configuration: expanded, value: { template: 'golden' } });
  });

  it('does not resolve a use of an inner template on its own, outside its container', async () => {
    await context.refresh(configuration);
    expect(await context.resolvable({ inner_template: 'bonus' })).toBeNull();
  });

  it('does not ask the API for a configuration with no template to expand', async () => {
    const plain = { general_configurations: { general: { define_templates: [{ template_name: 'x', template_value: 1 }] } } };
    await context.refresh(plain);
    expect(expand).not.toHaveBeenCalled();
    expect(context.expanded()).toEqual(plain);
  });
});
