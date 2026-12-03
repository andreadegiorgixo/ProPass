import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';

import { SessionService } from '../../../core/session/session-service';
import { ACCOUNT } from '../../../testing/fixtures';
import { AvatarSettings } from './avatar-settings';

const URL = '/api/account/me/avatar/colore';

describe('AvatarSettings', () => {
  let http: HttpTestingController;
  let session: SessionService;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
    });
    http = TestBed.inject(HttpTestingController);
    session = TestBed.inject(SessionService);
  });

  afterEach(() => http.verify());

  async function render() {
    const boot = session.bootstrap();
    http.expectOne('/api/account/me').flush(ACCOUNT);
    await boot;
    const fixture = TestBed.createComponent(AvatarSettings);
    await fixture.whenStable();
    const host = fixture.nativeElement as HTMLElement;
    const radio = (color: string) =>
      host.querySelector<HTMLInputElement>(`input[value="${color}"]`)!;
    return { fixture, host, radio };
  }

  it('parte dal bianco, senza il bottone "Rimuovi"', async () => {
    const { host, radio } = await render();

    expect(radio('#ffffff').checked).toBe(true);
    expect(host.textContent).toContain('Carica foto');
    expect(host.textContent).not.toContain('Rimuovi');
  });

  it("salva i colori uno alla volta e mostra subito l'ultimo scelto", async () => {
    const { fixture, radio } = await render();

    radio('#e4f45e').click();
    radio('#141414').click();
    await fixture.whenStable();
    expect(radio('#141414').checked).toBe(true);

    const first = http.expectOne(URL);
    expect(first.request.body).toEqual({ colore: '#e4f45e' });
    first.flush({ ...ACCOUNT, avatarColore: '#e4f45e' });
    await fixture.whenStable();
    expect(radio('#141414').checked).toBe(true);

    const second = http.expectOne(URL);
    expect(second.request.body).toEqual({ colore: '#141414' });
    second.flush({ ...ACCOUNT, avatarColore: '#141414' });
    expect(session.account()?.avatarColore).toBe('#141414');
  });

  it('se il salvataggio fallisce torna al colore salvato', async () => {
    const { fixture, radio } = await render();

    radio('#e4f45e').click();
    await fixture.whenStable();
    expect(radio('#ffffff').checked).toBe(false);

    http.expectOne(URL).flush('', { status: 500, statusText: 'Server Error' });
    await fixture.whenStable();

    expect(radio('#ffffff').checked).toBe(true);
  });

  it("un file che non è un'immagine viene rifiutato con un messaggio", async () => {
    const { fixture, host } = await render();

    await fixture.componentInstance.openCrop(
      new File(['<svg/>'], 'a.svg', { type: 'image/svg+xml' }),
    );
    await fixture.whenStable();

    expect(host.textContent).toContain('PNG, JPG o WebP.');
    expect(host.querySelector('pp-notice')?.textContent).toContain('Scegli');
  });
});
