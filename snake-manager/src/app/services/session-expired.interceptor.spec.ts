import { HttpClient, provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { ToastrService } from 'ngx-toastr';
import { of } from 'rxjs';
import { environment } from '../../environments/environment';
import { AuthService } from './auth.service';
import { GamePlayerService } from './game-player.service';
import { sessionExpiredInterceptor } from './session-expired.interceptor';

describe('sessionExpiredInterceptor', () => {
  function setup(authenticated: boolean) {
    const auth = { isAuthenticated$: of(authenticated), clearSession: vi.fn() };
    const toastr = { warning: vi.fn() };
    const player = { close: vi.fn() };
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        provideHttpClient(withInterceptors([sessionExpiredInterceptor])),
        provideHttpClientTesting(),
        { provide: AuthService, useValue: auth },
        { provide: ToastrService, useValue: toastr },
        { provide: GamePlayerService, useValue: player },
      ],
    });
    const navigate = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
    const request = (status: number) => {
      const failed = vi.fn();
      TestBed.inject(HttpClient).get(`${environment.baseUrl}/adventures/mine`).subscribe({ error: failed });
      TestBed.inject(HttpTestingController).expectOne(() => true).flush(null, { status, statusText: 'x' });
      return failed;
    };
    return { auth, toastr, player, navigate, request };
  }

  it('drops the session and goes home on a 401, and still reports the error', () => {
    const { auth, toastr, player, navigate, request } = setup(true);
    expect(request(401)).toHaveBeenCalled();
    expect(auth.clearSession).toHaveBeenCalled();
    expect(player.close).toHaveBeenCalled();
    expect(navigate).toHaveBeenCalledWith(['/Home']);
    expect(toastr.warning).toHaveBeenCalled();
  });

  it('leaves other errors alone', () => {
    const { auth, request } = setup(true);
    request(500);
    expect(auth.clearSession).not.toHaveBeenCalled();
  });

  it('leaves signed-out users alone', () => {
    const { auth, request } = setup(false);
    request(401);
    expect(auth.clearSession).not.toHaveBeenCalled();
  });
});
