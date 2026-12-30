import { HttpTestingController } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { sampleGraphic, stubGraphics } from '../../../testing/graphics';
import { testImports, testProviders } from '../../../testing/test-setup';
import { environment } from '../../../environments/environment';
import { EngineLoaderService } from '../../engine/engine-loader.service';
import { PublicGraphicViewComponent } from './public-graphic-view.component';
import { PublicGraphicComponent } from './public-graphic.component';

const wall = sampleGraphic('graphic_wall');
const content = { template: wall.template, inner_templates: [], parameter_info: wall.parameter_info };
const url = `${environment.baseUrl}/public-templates/p1/graphic`;

describe('PublicGraphicComponent (spec: public-templates, Preview of a public graphic)', () => {
  let see: (visible: boolean) => void;
  const disconnect = vi.fn();
  beforeEach(() => {
    vi.stubGlobal('IntersectionObserver', class {
      constructor(callback: (entries: { isIntersecting: boolean }[]) => void) { see = visible => callback([{ isIntersecting: visible }]); }
      observe() { /* told by the spec */ }
      disconnect = disconnect;
    });
  });
  afterEach(() => vi.unstubAllGlobals());

  function render(compact: boolean) {
    const stub = stubGraphics();
    TestBed.configureTestingModule({ imports: [...testImports], providers: [...testProviders, { provide: EngineLoaderService, useValue: stub.loader }] });
    const fixture = TestBed.createComponent<PublicGraphicComponent | PublicGraphicViewComponent>(compact ? PublicGraphicComponent : PublicGraphicViewComponent);
    fixture.componentRef.setInput('id', 'p1');
    fixture.componentRef.setInput('kind', 'graphic_wall');
    fixture.detectChanges();
    const settle = async () => {
      for (let i = 0; i < 2; i++) {
        await new Promise(resolve => setTimeout(resolve));
        fixture.detectChanges();
      }
    };
    return { stub, fixture, settle, element: fixture.nativeElement as HTMLElement, http: TestBed.inject(HttpTestingController) };
  }

  it('in a list, is asked for and drawn only while its row is visible', async () => {
    const { stub, fixture, settle, http } = render(true);
    await settle();
    http.expectNone(url);
    see(true);
    fixture.detectChanges();
    http.expectOne(url).flush(content);
    await settle();
    expect(stub.previews).toHaveLength(1);
    see(false);
    fixture.detectChanges();
    expect(stub.previews[0].destroyed).toBe(true);
    // seen again: drawn from what was loaded
    see(true);
    fixture.detectChanges();
    await settle();
    http.expectNone(url);
    expect(stub.previews).toHaveLength(2);
    fixture.destroy();
    expect(disconnect).toHaveBeenCalled();
  });

  it('in the detail, lets the user try its parameters and saves nothing (Trying before using)', async () => {
    const { stub, fixture, settle, element, http } = render(false);
    http.expectOne(url).flush(content);
    await settle();
    const light = element.querySelector<HTMLInputElement>('[data-name="light"] input')!;
    light.value = '60';
    light.dispatchEvent(new Event('input'));
    fixture.detectChanges();
    expect(JSON.stringify(stub.previews[0].definition)).toContain('"quantity":60');
    http.verify();
  });

  it('says when it could not be loaded', () => {
    const { fixture, element, http } = render(false);
    http.expectOne(url).flush({ message: 'cannot find public template' }, { status: 404, statusText: 'Not Found' });
    fixture.detectChanges();
    expect(element.textContent).toContain('The preview could not be loaded.');
  });
});
