import { DIALOG_DATA, DialogRef } from '@angular/cdk/dialog';
import { TestBed } from '@angular/core/testing';
import { EMPTY, of } from 'rxjs';
import { describe, expect, it } from 'vitest';

import { PasswordPanel, PasswordPanelData } from './password-panel';

describe('PasswordPanel', () => {
  it('apre il generatore e mette nel campo la password scelta', async () => {
    const data: PasswordPanelData = { mode: 'create', save: () => of(null) };
    // Solo ciò che la finestra stessa fornisce: il pannello non vive dentro la cornice.
    TestBed.configureTestingModule({
      providers: [
        { provide: DIALOG_DATA, useValue: data },
        { provide: DialogRef, useValue: { keydownEvents: EMPTY, backdropClick: EMPTY } },
      ],
    });
    const fixture = TestBed.createComponent(PasswordPanel);
    await fixture.whenStable();
    const root: HTMLElement = fixture.nativeElement;
    const button = (text: string) =>
      [...root.querySelectorAll('button')].find((b) => b.textContent!.trim() === text)!;

    button('Genera una password').click();
    await fixture.whenStable();
    const generated = root.querySelector('pp-generator .value')!.textContent!.trim();
    button('Usa questa password').click();
    await fixture.whenStable();

    const field = root.querySelector<HTMLInputElement>('input[autocomplete="new-password"]')!;
    expect(generated).toHaveLength(20);
    expect(field.value).toBe(generated);
    expect(root.querySelector('pp-generator')).toBeNull();
  });
});
