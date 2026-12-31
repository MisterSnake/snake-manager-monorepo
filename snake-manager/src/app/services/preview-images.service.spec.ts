import { TestBed } from '@angular/core/testing';
import { of, throwError } from 'rxjs';
import { AdventureService } from './adventure.service';
import { PreviewImagesService } from './preview-images.service';

describe('PreviewImagesService (spec: Images loaded in the lists)', () => {
  const adventures = { getPreviewImage: vi.fn() };
  let service: PreviewImagesService;

  beforeEach(() => {
    adventures.getPreviewImage.mockReset().mockReturnValue(of(new Blob(['x'], { type: 'image/webp' })));
    TestBed.configureTestingModule({ providers: [{ provide: AdventureService, useValue: adventures }] });
    service = TestBed.inject(PreviewImagesService);
  });

  it('gives a data: address and asks for each version once', async () => {
    await expect(service.load('a', 'v1')).resolves.toBe('data:image/webp;base64,eA==');
    await service.load('a', 'v1');
    expect(adventures.getPreviewImage).toHaveBeenCalledExactlyOnceWith('a', 'v1');
    await service.load('a', 'v2');
    expect(adventures.getPreviewImage).toHaveBeenLastCalledWith('a', 'v2');
  });

  it('asks again for one that failed', async () => {
    adventures.getPreviewImage.mockReturnValueOnce(throwError(() => new Error('no')));
    await expect(service.load('a', 'v1')).rejects.toThrow();
    await expect(service.load('a', 'v1')).resolves.toContain('data:');
  });

  it('does not ask for one that was just stored', async () => {
    service.keep('a', 'v1', 'data:mine');
    await expect(service.load('a', 'v1')).resolves.toBe('data:mine');
    expect(adventures.getPreviewImage).not.toHaveBeenCalled();
  });
});
