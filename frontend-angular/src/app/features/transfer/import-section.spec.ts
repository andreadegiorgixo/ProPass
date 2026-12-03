import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { of, throwError } from 'rxjs';

import { fastDerivation } from '../../testing/crypto';
import { makePassword } from '../../testing/fixtures';
import { VaultService } from '../vault/vault-service';
import { ImportSection, MAX_FILE_BYTES } from './import-section';

const CSV = [
  'Nome,Link,Username,Password,Cartella',
  'Nuova,nuova.example,anna,segreto-2,x',
  'GitHub,https://github.example,mario.rossi,segreto-3,x',
  'Gmail,https://gmail.example,mario.rossi,secret-2,x',
  'Rotta,,anna,segreto-5,x',
].join('\n');

describe('ImportSection', () => {
  const vault = { listAll: vi.fn(), importEntries: vi.fn() };
  let fixture: ComponentFixture<ImportSection>;

  beforeEach(() => {
    vi.resetAllMocks();
    vault.listAll.mockReturnValue(of([makePassword(1, 'GitHub'), makePassword(2, 'Gmail')]));
    vault.importEntries.mockReturnValue(of({ aggiunte: 1, aggiornate: 1 }));
    TestBed.configureTestingModule({
      providers: [provideRouter([]), fastDerivation, { provide: VaultService, useValue: vault }],
    });
    fixture = TestBed.createComponent(ImportSection);
    fixture.detectChanges();
  });

  const element = () => fixture.nativeElement as HTMLElement;
  const text = () => element().textContent!.replace(/\s+/g, ' ');
  const confirmButton = () => element().querySelector<HTMLButtonElement>('.confirm')!;

  async function choose(file = new File([CSV], 'password.csv')) {
    await fixture.componentInstance.readFile(file);
    await fixture.whenStable();
  }

  it('rifiuta formati, dimensioni non ammesse e file vuoti', async () => {
    for (const name of ['vecchio.xls', 'tabella.tsv', 'appunti.txt']) {
      await choose(new File(['x'], name));
      expect(text()).toContain('Formato non supportato');
    }

    await choose(new File([new Uint8Array(MAX_FILE_BYTES + 1)], 'grande.csv'));
    expect(text()).toContain('supera i 5 MB');

    await choose(new File([], 'vuoto.csv'));
    expect(text()).toContain('Il file è vuoto');
    expect(vault.listAll).not.toHaveBeenCalled();
  });

  it("mostra l'anteprima senza le password", async () => {
    await choose();

    expect(text()).toContain('password.csv, 4 righe');
    expect(text()).toContain('Manca il link');
    expect(text()).toContain('Colonne non importate: Cartella');
    expect(text()).not.toContain('segreto-');
    expect(confirmButton().textContent).toContain('Importa 1 password');
  });

  it('importa le righe valide con la scelta fatta sui duplicati', async () => {
    await choose();
    element().querySelector<HTMLInputElement>('input[value="AGGIORNA"]')!.click();
    await fixture.whenStable();
    expect(confirmButton().textContent).toContain('Importa 2 password');

    confirmButton().click();
    await fixture.whenStable();

    const [plan] = vault.importEntries.mock.calls[0]!;
    expect(plan.nuove).toMatchObject([{ nomePassword: 'Nuova', password: 'segreto-2' }]);
    expect(plan.aggiornate).toMatchObject([{ id: 1, input: { password: 'segreto-3' } }]);
    expect(text()).toContain('1 password aggiunta, 1 aggiornata, 1 saltata');
    expect(text()).toContain('1 riga scartata');
  });

  it("se l'importazione fallisce l'anteprima resta", async () => {
    vault.importEntries.mockReturnValue(throwError(() => new Error('boom')));
    await choose();

    confirmButton().click();
    await fixture.whenStable();

    expect(text()).toContain('Non è stato possibile importare');
    expect(confirmButton()).toBeTruthy();
  });

  it('il report delle righe scartate non contiene password', async () => {
    const saved: Blob[] = [];
    const click = vi
      .spyOn(HTMLAnchorElement.prototype, 'click')
      .mockImplementation(() => undefined);
    URL.createObjectURL = vi.fn((blob: Blob | MediaSource) => {
      saved.push(blob as Blob);
      return 'blob:x';
    });
    URL.revokeObjectURL = vi.fn();
    await choose();

    element().querySelector<HTMLButtonElement>('.report')!.click();

    const report = await saved[0]!.text();
    expect(report).toContain('5,Rotta,Manca il link');
    expect(report).not.toContain('segreto');
    click.mockRestore();
  });

  it('colonne sconosciute: si abbinano a mano', async () => {
    await choose(new File(['Sito,Chiave,Chi,Come\na.example,xyz,anna,Prova'], 'altro.csv'));
    expect(text()).toContain('Abbina le colonne');

    const selects = [...element().querySelectorAll('select')];
    // Ogni menu è legato alla sua etichetta.
    expect(selects.map((select) => select.labels?.[0]?.textContent?.trim())).toEqual([
      'Nome',
      'Link',
      'Username',
      'Password',
      'Note',
    ]);
    // Ordine dei campi: Nome, Link, Username, Password, Note.
    [
      [0, '3'],
      [2, '2'],
      [3, '1'],
    ].forEach(([field, value]) => {
      selects[field as number]!.value = value as string;
      selects[field as number]!.dispatchEvent(new Event('change'));
    });
    element().querySelector('form')!.dispatchEvent(new Event('submit'));
    await fixture.whenStable();

    expect(text()).toContain('altro.csv, 1 riga');
    expect(confirmButton().textContent).toContain('Importa 1 password');
  });
});
