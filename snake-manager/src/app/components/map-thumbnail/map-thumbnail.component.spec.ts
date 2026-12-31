import { TestBed } from '@angular/core/testing';
import '../../../testing/test-setup';
import { stubVisibility } from '../../../testing/visibility';
import { PreviewImagesService } from '../../services/preview-images.service';
import { MapThumbnailComponent } from './map-thumbnail.component';

describe('MapThumbnailComponent', () => {
  beforeEach(() => TestBed.configureTestingModule({ providers: [{ provide: PreviewImagesService, useValue: {} }] }));

  function render(variant: 'green' | 'purple', pattern: number) {
    const fixture = TestBed.createComponent(MapThumbnailComponent);
    fixture.componentRef.setInput('variant', variant);
    fixture.componentRef.setInput('pattern', pattern);
    fixture.detectChanges();
    return fixture.nativeElement as HTMLElement;
  }

  it('sets the green class', () => {
    const element = render('green', 0);
    expect(element.querySelector('.thumb--green')).not.toBeNull();
    expect(element.querySelector('.thumb--purple')).toBeNull();
  });

  it('sets the purple class', () => {
    const element = render('purple', 1);
    expect(element.querySelector('.thumb--purple')).not.toBeNull();
    expect(element.querySelector('.thumb--green')).toBeNull();
  });

  it('cycles through the generic pictures, negative indexes included', () => {
    const src = (pattern: number) => render('green', pattern).querySelector('img')?.getAttribute('src');
    expect(src(0)).toBe('assets/placeholder-map1.webp');
    expect(src(3)).toBe('assets/placeholder-map4.webp');
    expect(src(4)).toBe('assets/placeholder-map1.webp');
    expect(src(-1)).toBe('assets/placeholder-map4.webp');
  });
});

describe('MapThumbnailComponent with a preview image (spec: Images loaded in the lists)', () => {
  const images = { load: vi.fn<(id: string, version: string) => Promise<string>>() };
  let visibility: ReturnType<typeof stubVisibility>;

  beforeEach(() => {
    visibility = stubVisibility();
    images.load.mockReset().mockImplementation((id, version) => Promise.resolve(`data:${id}/${version}`));
    TestBed.configureTestingModule({ providers: [{ provide: PreviewImagesService, useValue: images }] });
  });
  afterEach(() => visibility.restore());

  function render(version: string | null) {
    const fixture = TestBed.createComponent(MapThumbnailComponent);
    fixture.componentRef.setInput('adventureId', 'a');
    fixture.componentRef.setInput('previewVersion', version);
    fixture.detectChanges();
    const element = fixture.nativeElement as HTMLElement;
    const settle = async () => {
      fixture.detectChanges();
      await fixture.whenStable();
      fixture.detectChanges();
    };
    return { fixture, settle, src: () => element.querySelector('img')?.getAttribute('src'), show: () => { visibility.show(element); return settle(); } };
  }

  it('asks for the image only once in view, and shows the generic board until then', async () => {
    const card = render('v1');
    await card.settle();
    expect(images.load).not.toHaveBeenCalled();
    expect(card.src()).toBe('assets/placeholder-map1.webp');

    await card.show();
    expect(images.load).toHaveBeenCalledExactlyOnceWith('a', 'v1');
    expect(card.src()).toBe('data:a/v1');
  });

  it('asks for nothing without an image', async () => {
    const card = render(null);
    await card.show();
    expect(images.load).not.toHaveBeenCalled();
    expect(card.src()).toBe('assets/placeholder-map1.webp');
  });

  it('keeps the generic board when the image cannot be loaded', async () => {
    images.load.mockRejectedValue(new Error('no'));
    const card = render('v1');
    await card.show();
    expect(card.src()).toBe('assets/placeholder-map1.webp');
  });

  it('shows a new version', async () => {
    const card = render('v1');
    await card.show();
    card.fixture.componentRef.setInput('previewVersion', 'v2');
    await card.settle();
    expect(card.src()).toBe('data:a/v2');
  });
});
