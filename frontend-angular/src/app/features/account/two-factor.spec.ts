import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';

import { SessionService } from '../../core/session/session-service';
import { qrDataUrl } from './qr';
import { TwoFactor } from './two-factor';

describe('TwoFactor', () => {
  let fixture: ComponentFixture<TwoFactor>;
  let http: HttpTestingController;
  let element: HTMLElement;

  beforeEach(async () => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        {
          provide: SessionService,
          useValue: { accessKey: async (password: string) => `chiave di ${password}` },
        },
      ],
    });
    http = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(TwoFactor);
    element = fixture.nativeElement;
    http.expectOne('/api/account/me/sicurezza').flush({ dueFattori: false, codiciRimasti: 0 });
    await fixture.whenStable();
  });

  afterEach(() => http.verify());

  async function click(label: string): Promise<void> {
    const button = [...element.querySelectorAll('button')].find(
      (candidate) => candidate.textContent?.trim() === label,
    )!;
    button.click();
    await fixture.whenStable();
  }

  async function submit(selector: string, value: string): Promise<void> {
    const input = element.querySelector<HTMLInputElement>(selector)!;
    input.value = value;
    input.dispatchEvent(new Event('input'));
    element.querySelector('form')!.dispatchEvent(new Event('submit'));
    await fixture.whenStable();
  }

  it('password, QR, codice e infine i codici di riserva una volta sola', async () => {
    await click('Attiva');
    await submit('input[type=password]', 'una-password-1');
    const prepare = await vi.waitFor(() => http.expectOne('/api/account/me/2fa/prepara'));
    expect(prepare.request.body).toEqual({ password: 'chiave di una-password-1' });
    prepare.flush({ segreto: 'GEZDGNBV', uri: 'otpauth://totp/ProPass:a?secret=GEZDGNBV' });
    await fixture.whenStable();
    expect(element.textContent).toContain('GEZDGNBV');

    await submit('input[inputmode=numeric]', '123456');
    http.expectOne('/api/account/me/2fa/attiva').flush({ codici: ['AAAAA-BBBBB'] });
    http.expectOne('/api/account/me/sicurezza').flush({ dueFattori: true, codiciRimasti: 1 });
    await fixture.whenStable();
    expect(element.textContent).toContain('AAAAA-BBBBB');

    await click('Li ho salvati');
    expect(element.textContent).not.toContain('AAAAA-BBBBB');
    expect(element.textContent).toContain('Codici di riserva rimasti: 1');
  });

  it('il QR è un disegno creato nel browser, senza servizi esterni', async () => {
    const source = await qrDataUrl('otpauth://totp/ProPass:a?secret=GEZDGNBV');

    expect(source.startsWith('data:image/svg+xml')).toBe(true);
    expect(decodeURIComponent(source)).toContain('<svg');
  });
});
