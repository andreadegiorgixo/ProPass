import { AccountDto, PasswordDto } from '../core/api/models';

export const ACCOUNT: AccountDto = {
  id: 1,
  username: 'mario.rossi',
  email: 'mario.rossi@example.com',
  creazioneAccount: '2026-10-12',
  avatarColore: '#ffffff',
  avatarVersione: null,
  cifrato: true,
};

export function makePassword(
  id: number,
  nomePassword: string,
  extra: Partial<PasswordDto> = {},
): PasswordDto {
  return {
    id,
    nomePassword,
    password: `secret-${id}`,
    link: `https://${nomePassword.toLowerCase().replace(/\s+/g, '')}.example`,
    username: 'mario.rossi',
    note: null,
    creazionePassword: '2026-10-12',
    uid: `00000000-0000-4000-8000-${String(id).padStart(12, '0')}`,
    storico: [],
    passwordId: `password-${id}`,
    preferita: false,
    cartella: null,
    etichette: [],
    dueFattori: false,
    passwordCambiataIl: '2026-10-12',
    eliminataIl: null,
    versione: 0,
    violazioni: null,
    ...extra,
  };
}
