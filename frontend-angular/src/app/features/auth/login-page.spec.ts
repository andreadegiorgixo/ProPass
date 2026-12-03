import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';

import { ACCOUNT } from '../../testing/fixtures';
import { LoginPage } from './login-page';

describe('LoginPage', () => {
  let fixture: ComponentFixture<LoginPage>;
  let http: HttpTestingController;
  let element: HTMLElement;

  beforeEach(async () => {
    TestBed.configureTestingModule({
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
    });
    vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
    http = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(LoginPage);
    element = fixture.nativeElement;
    await fixture.whenStable();
  });

  afterEach(() => http.verify());

  function type(selector: string, value: string): void {
    const input = element.querySelector<HTMLInputElement>(selector)!;
    input.value = value;
    input.dispatchEvent(new Event('input'));
  }

  async function submit(): Promise<void> {
    element.querySelector('form')!.dispatchEvent(new Event('submit'));
    await fixture.whenStable();
  }

  /** Account nato prima della cifratura nel browser: la password parte così com'è. */
  async function login() {
    http.expectOne('/api/auth/prelogin').flush({ cifrato: false, sale: null, kdf: null });
    return vi.waitFor(() => http.expectOne('/api/auth/login'));
  }

  const settle = () => new Promise((resolve) => setTimeout(resolve));

  const secondFactor = { detail: 'Inserisci il codice di verifica', richiedeCodice: true };
  const unauthorized = { status: 401, statusText: 'Unauthorized' };

  it('chiede il codice solo quando il server lo richiede, poi lo invia', async () => {
    type('input[type=email]', ACCOUNT.email);
    type('input[type=password]', 'una-password-1');
    expect(element.querySelector('.code')).toBeNull();

    await submit();
    const first = await login();
    expect(first.request.body).toEqual({ email: ACCOUNT.email, password: 'una-password-1' });
    first.flush(secondFactor, unauthorized);
    await settle();
    await fixture.whenStable();

    // Alla prima richiesta compare il campo, senza gridare all'errore.
    expect(element.querySelector('.code')).not.toBeNull();
    expect(element.querySelector('[role=alert]')).toBeNull();

    type('.code', ' 123456 ');
    await submit();
    const second = await login();
    expect(second.request.body.codice).toBe('123456');
    second.flush(ACCOUNT);
  });

  it('cambiando password il campo del codice sparisce', async () => {
    type('input[type=email]', ACCOUNT.email);
    type('input[type=password]', 'una-password-1');
    await submit();
    (await login()).flush(secondFactor, unauthorized);
    await settle();
    await fixture.whenStable();

    type('input[type=password]', 'altra-password-2');
    await fixture.whenStable();

    expect(element.querySelector('.code')).toBeNull();
  });
});
