import { HttpErrorResponse } from '@angular/common/http';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { of, throwError } from 'rxjs';

import { AccountApi } from '../../core/api/account-api';
import { SessionService } from '../../core/session/session-service';
import { fastDerivation } from '../../testing/crypto';
import { makePassword } from '../../testing/fixtures';
import { ConfirmService } from '../../shared/ui/confirm';
import { VaultService } from '../vault/vault-service';
import { ExportSection } from './export-section';

describe('ExportSection', () => {
  const accountApi = { confirmExport: vi.fn() };
  const vault = { listAll: vi.fn() };
  const confirms = { confirm: vi.fn() };
  let fixture: ComponentFixture<ExportSection>;
  let saved: Blob[];
  let click: ReturnType<typeof vi.spyOn>;

  beforeEach(() => {
    vi.resetAllMocks();
    saved = [];
    click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => undefined);
    URL.createObjectURL = vi.fn((blob: Blob | MediaSource) => {
      saved.push(blob as Blob);
      return 'blob:x';
    });
    URL.revokeObjectURL = vi.fn();
    accountApi.confirmExport.mockReturnValue(of(undefined));
    vault.listAll.mockReturnValue(
      of([makePassword(1, 'GitHub', { password: 'parola-riservata' })]),
    );
    TestBed.configureTestingModule({
      providers: [
        fastDerivation,
        { provide: AccountApi, useValue: accountApi },
        { provide: VaultService, useValue: vault },
        { provide: ConfirmService, useValue: confirms },
        { provide: SessionService, useValue: { accessKey: async (p: string) => `chiave ${p}` } },
      ],
    });
    fixture = TestBed.createComponent(ExportSection);
    fixture.detectChanges();
  });

  afterEach(() => click.mockRestore());

  const element = () => fixture.nativeElement as HTMLElement;
  const inputs = () => [...element().querySelectorAll<HTMLInputElement>('pp-password-input input')];

  async function choose(format: string) {
    element().querySelector<HTMLInputElement>(`input[value="${format}"]`)!.click();
    await fixture.whenStable();
  }

  async function submit(...values: string[]) {
    inputs().forEach((input, index) => {
      input.value = values[index] ?? '';
      input.dispatchEvent(new Event('input'));
    });
    // Come nel browser: tra la digitazione e l'invio la pagina si ridisegna.
    await fixture.whenStable();
    element().querySelector('form')!.dispatchEvent(new Event('submit'));
    await fixture.whenStable();
  }

  it('offre solo Excel, CSV e backup cifrato, con Excel già scelto', () => {
    const radios = [...element().querySelectorAll<HTMLInputElement>('input[name="export-format"]')];
    expect(radios.map((radio) => radio.value)).toEqual(['excel', 'csv', 'backup']);
    expect(radios.find((radio) => radio.checked)?.value).toBe('excel');
  });

  it('senza le password richieste non esporta', async () => {
    await choose('backup');
    await submit('', 'corta', 'altra');

    expect(accountApi.confirmExport).not.toHaveBeenCalled();
    expect(element().textContent).toContain('Inserisci la password principale.');
    expect(element().textContent).toContain('Almeno 12 caratteri.');
  });

  it('password sbagliata: il messaggio del server compare sul campo e non si scarica nulla', async () => {
    accountApi.confirmExport.mockReturnValue(
      throwError(
        () => new HttpErrorResponse({ status: 403, error: { detail: 'Password errata' } }),
      ),
    );

    await submit('sbagliata');

    await vi.waitFor(() =>
      expect(element().querySelector('.message--error')?.textContent).toContain('Password errata'),
    );
    expect(vault.listAll).not.toHaveBeenCalled();
    expect(saved).toHaveLength(0);
  });

  it('il file Excel si scarica dopo la password principale', async () => {
    await submit('giusta');

    await vi.waitFor(() => expect(saved).toHaveLength(1));
    expect(accountApi.confirmExport).toHaveBeenCalledWith('chiave giusta');
  });

  it('il backup si scarica cifrato e i campi si svuotano', async () => {
    await choose('backup');
    await submit('giusta', 'password del backup', 'password del backup');

    await vi.waitFor(() => expect(saved).toHaveLength(1));
    expect(accountApi.confirmExport).toHaveBeenCalledWith('chiave giusta');
    expect(await saved[0]!.text()).not.toContain('riservata');
    await fixture.whenStable();
    expect(inputs().map((input) => input.value)).toEqual(['', '', '']);
  });

  it('il CSV in chiaro chiede una spunta e poi una conferma', async () => {
    await choose('csv');
    const button = () => element().querySelector<HTMLButtonElement>('button[type=submit]')!;
    expect(button().disabled).toBe(true);
    element().querySelector<HTMLInputElement>('.check input')!.click();
    await fixture.whenStable();

    confirms.confirm.mockResolvedValueOnce(false);
    await submit('giusta');
    expect(accountApi.confirmExport).not.toHaveBeenCalled();

    confirms.confirm.mockResolvedValueOnce(true);
    await submit('giusta');
    await vi.waitFor(() => expect(saved).toHaveLength(1));
    expect(await saved[0]!.text()).toContain(
      'GitHub,https://github.example,mario.rossi,parola-riservata',
    );
  });
});
