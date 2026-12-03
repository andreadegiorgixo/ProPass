import { ActivityKind } from '../../core/api/models';

export const ACTIVITY_LABELS: Record<ActivityKind, string> = {
  ACCESSO: 'Accesso',
  ACCESSO_FALLITO: 'Tentativo di accesso fallito',
  CODICE_RISERVA_USATO: 'Usato un codice di riserva',
  PASSWORD_CREATA: 'Password aggiunta',
  PASSWORD_MODIFICATA: 'Password modificata',
  PASSWORD_CESTINATA: 'Password spostata nel cestino',
  PASSWORD_RIPRISTINATA: 'Password ripristinata',
  PASSWORD_CANCELLATA: 'Password cancellata per sempre',
  CESTINO_SVUOTATO: 'Cestino svuotato',
  IMPORTAZIONE: 'Importazione',
  ESPORTAZIONE: 'Esportazione',
  PASSWORD_ACCOUNT_CAMBIATA: 'Password principale cambiata',
  EMAIL_CAMBIATA: "Email dell'account cambiata",
  DUE_FATTORI_ATTIVATI: 'Verifica in due passaggi attivata',
  DUE_FATTORI_DISATTIVATI: 'Verifica in due passaggi disattivata',
  SESSIONE_REVOCATA: 'Dispositivo scollegato',
  SBLOCCO_FALLITO: 'Tentativo di sblocco fallito',
  CHIAVE_RECUPERO_CAMBIATA: 'Nuova chiave di recupero',
  ACCESSO_RECUPERATO: 'Accesso recuperato con la chiave',
  CIFRATURA_ATTIVATA: 'Vault cifrato nel browser',
};

export type ActivityGroup = 'accessi' | 'password' | 'account';

export const ACTIVITY_GROUPS: readonly { value: ActivityGroup | ''; label: string }[] = [
  { value: '', label: 'Tutto' },
  { value: 'accessi', label: 'Accessi' },
  { value: 'password', label: 'Password' },
  { value: 'account', label: 'Account' },
];

/** Periodi selezionabili, in giorni; 0 = tutto ciò che si conserva. */
export const ACTIVITY_PERIODS: readonly { days: number; label: string }[] = [
  { days: 0, label: 'Sempre' },
  { days: 1, label: 'Ultime 24 ore' },
  { days: 7, label: 'Ultimi 7 giorni' },
  { days: 30, label: 'Ultimi 30 giorni' },
];

const SIGN_INS: ReadonlySet<ActivityKind> = new Set([
  'ACCESSO',
  'ACCESSO_FALLITO',
  'CODICE_RISERVA_USATO',
  'SESSIONE_REVOCATA',
  'SBLOCCO_FALLITO',
  'ACCESSO_RECUPERATO',
]);

const VAULT: ReadonlySet<ActivityKind> = new Set([
  'PASSWORD_CREATA',
  'PASSWORD_MODIFICATA',
  'PASSWORD_CESTINATA',
  'PASSWORD_RIPRISTINATA',
  'PASSWORD_CANCELLATA',
  'CESTINO_SVUOTATO',
  'IMPORTAZIONE',
  'ESPORTAZIONE',
]);

export function activityGroup(kind: ActivityKind): ActivityGroup {
  return SIGN_INS.has(kind) ? 'accessi' : VAULT.has(kind) ? 'password' : 'account';
}

/** Le voci che meritano di saltare all'occhio. */
export const WARNING_ACTIVITIES: ReadonlySet<ActivityKind> = new Set([
  'ACCESSO_FALLITO',
  'CODICE_RISERVA_USATO',
  'SBLOCCO_FALLITO',
  'ACCESSO_RECUPERATO',
]);
