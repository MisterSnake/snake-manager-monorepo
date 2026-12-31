import { HttpErrorResponse } from '@angular/common/http';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { ToastrService } from 'ngx-toastr';
import { of, throwError } from 'rxjs';
import { testImports, testProviders } from '../../../testing/test-setup';
import { Adventure } from '../../models/adventure';
import { AdventureService } from '../../services/adventure.service';
import { AdventureContext } from '../../variables/adventure-context';
import { PreviewImagesComponent } from '../preview-images/preview-images.component';
import { AdventurePreviewComponent } from './adventure-preview.component';

const IMAGE = { version: 'v1', fingerprint: '' };

describe('AdventurePreviewComponent', () => {
  let fixture: ComponentFixture<AdventurePreviewComponent>;
  let element: HTMLElement;
  let adventure: Adventure;
  const service = { updateAdventure: vi.fn() };
  const toastr = { error: vi.fn(), warning: vi.fn() };

  async function open(ready: boolean, image: typeof IMAGE | null) {
    vi.resetAllMocks();
    service.updateAdventure.mockReturnValue(of({}));
    TestBed.configureTestingModule({
      imports: [AdventurePreviewComponent, ...testImports],
      providers: [...testProviders, AdventureContext, { provide: AdventureService, useValue: service }, { provide: ToastrService, useValue: toastr }]
    });
    adventure = new Adventure(1, 'Test adventure', null, false, 'About', 'abc', null, ready);
    adventure.previews = image === null ? [] : [image];
    fixture = TestBed.createComponent(AdventurePreviewComponent);
    element = fixture.nativeElement;
    fixture.componentRef.setInput('adventure', adventure);
    await settle();
  }
  async function settle() {
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
  }
  const publish = () => element.querySelector<HTMLInputElement>('#published')!;
  const reason = () => element.querySelector('#publishReason');
  const description = () => element.querySelector<HTMLTextAreaElement>('textarea')!;
  async function type(text: string) {
    description().value = text;
    description().dispatchEvent(new Event('input'));
    await settle();
  }
  async function save() {
    Array.from(element.querySelectorAll('button')).find(button => button.textContent === 'Save Changes')!.click();
    await settle();
  }
  async function toggle() {
    publish().click();
    await settle();
  }
  async function imagesChange(...images: typeof IMAGE[]) {
    fixture.debugElement.query(By.directive(PreviewImagesComponent)).componentInstance.changed.emit(images);
    await settle();
  }

  it('does not let a draft without an image be published, and says why (spec: Draft without an image)', async () => {
    await open(false, null);
    expect(publish().disabled).toBe(true);
    expect(reason()?.textContent).toContain('generate a preview image');
    expect(publish().getAttribute('aria-describedby')).toBe('publishReason');
  });

  it('lets it once an image is accepted, and saves nothing else (spec: Draft with an image, Accepting)', async () => {
    await open(false, null);
    await type('New text');
    await imagesChange(IMAGE);
    expect([publish().disabled, reason()]).toEqual([false, null]);
    expect(adventure.previews).toEqual([IMAGE]);
    expect(description().value).toBe('New text');
    expect(service.updateAdventure).not.toHaveBeenCalled();
    await toggle();
    await save();
    expect(service.updateAdventure).toHaveBeenCalledWith('abc', 'Test adventure', 'New text', null, true);
  });

  it('keeps one published before there were images, until it is unpublished (spec: Published before images existed, Unpublished and published again)', async () => {
    await open(true, null);
    expect(publish().disabled).toBe(false);
    await type('New text');
    await save();
    expect(service.updateAdventure).toHaveBeenCalledWith('abc', 'Test adventure', 'New text', null, true);

    // it can be put back while it is not saved
    await toggle();
    expect(publish().disabled).toBe(false);
    await save();
    expect(publish().disabled).toBe(true);
    expect(reason()).not.toBeNull();
  });

  it('does not keep the switch on when the last image of a draft is deleted', async () => {
    await open(false, IMAGE);
    await toggle();
    expect(publish().checked).toBe(true);
    await imagesChange();
    expect([publish().checked, publish().disabled]).toEqual([false, true]);
  });

  it('says that an image is needed when the server refuses to publish', async () => {
    await open(false, IMAGE);
    await toggle();
    service.updateAdventure.mockReturnValue(throwError(() => new HttpErrorResponse({ status: 409, error: { code: 'preview_image_required' } })));
    await save();
    expect(toastr.error.mock.calls[0][0]).toContain('A preview image is needed');
    expect(adventure.ready).toBe(false);
  });
});
