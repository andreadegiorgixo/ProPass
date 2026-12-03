// Stessi nomi dei DTO del backend (com.pro.pass.dto). Le date arrivano come "yyyy-MM-dd".
import type { KdfParams } from '../crypto/argon2';
import type { Sealed } from '../crypto/crypto';
import type { Credentials } from '../crypto/key-service';

export interface AccountDto {
  id: number;
  username: string;
  email: string;
  creazioneAccount: string;
  /** Sfondo dell'avatar, "#rrggbb". */
  avatarColore: string;
  /** null = nessuna foto. Cambia a ogni caricamento. */
  avatarVersione: number | null;
  /** false = account nato prima della cifratura nel browser, da convertire. */
  cifrato: boolean;
  /** Nuovo indirizzo ancora da confermare col link spedito per email. */
  emailInAttesa?: string | null;
}

/** Ciò che si scrive nel modulo di registrazione. La password non lascia il browser. */
export interface AccountInput {
  username: string;
  email: string;
  password: string;
}

/** Ciò che parte davvero: la chiave di accesso al posto della password, e le chiavi avvolte. */
export interface RegisterInput extends Credentials {
  username: string;
  email: string;
  chiaveRecupero: string;
  chiaveVaultRecupero: Sealed;
  accettaTermini: boolean;
}

export interface RegistrationDto {
  /** true = prima di accedere va aperto il link spedito per email. */
  daVerificare: boolean;
}

/** Ciò che serve sapere prima dell'accesso, compreso chi gestisce il servizio. */
export interface InfoDto {
  registrazioniAperte: boolean;
  verificaEmail: boolean;
  titolare: string;
  contatto: string;
  indirizzo: string;
  versioneTermini: string;
}

/** Si inviano solo i campi cambiati. Per l'email serve anche la password attuale. */
export type AccountUpdate = Partial<Pick<AccountInput, 'username' | 'email'>> & {
  passwordAttuale?: string;
};

export interface KeyParamsDto {
  cifrato: boolean;
  sale: string | null;
  kdf: KdfParams | null;
}

export interface VaultKeyDto {
  sale: string;
  kdf: KdfParams;
  chiaveVault: Sealed;
}

export type CredentialsInput = Credentials & { passwordAttuale: string };

export interface RecoveryInput {
  passwordAttuale: string;
  chiaveRecupero: string;
  chiaveVaultRecupero: Sealed;
}

export interface CompleteRecoveryInput extends Credentials {
  email: string;
  chiaveRecupero: string;
  codice?: string;
  nuovaChiaveRecupero: string;
  chiaveVaultRecupero: Sealed;
}

export interface LoginInput {
  email: string;
  password: string;
  /** Solo con la verifica in due passaggi: codice dell'app o di riserva. */
  codice?: string;
  /** Solo al primo accesso: il token del link spedito per confermare l'email. */
  tokenVerifica?: string;
}

export interface DeleteAccountInput {
  password: string;
  /** Va scritto "ELIMINA". */
  conferma: string;
}

export interface SecurityStatusDto {
  dueFattori: boolean;
  codiciRimasti: number;
}

export interface TotpSetupDto {
  segreto: string;
  uri: string;
}

export interface BackupCodesDto {
  codici: string[];
}

export interface SessionDto {
  id: string;
  creata: string;
  ultimoUso: string;
  browser: string;
  ip: string;
  corrente: boolean;
}

export type ActivityKind =
  | 'ACCESSO'
  | 'ACCESSO_FALLITO'
  | 'CODICE_RISERVA_USATO'
  | 'PASSWORD_CREATA'
  | 'PASSWORD_MODIFICATA'
  | 'PASSWORD_CESTINATA'
  | 'PASSWORD_RIPRISTINATA'
  | 'PASSWORD_CANCELLATA'
  | 'CESTINO_SVUOTATO'
  | 'IMPORTAZIONE'
  | 'ESPORTAZIONE'
  | 'PASSWORD_ACCOUNT_CAMBIATA'
  | 'EMAIL_CAMBIATA'
  | 'DUE_FATTORI_ATTIVATI'
  | 'DUE_FATTORI_DISATTIVATI'
  | 'SESSIONE_REVOCATA'
  | 'SBLOCCO_FALLITO'
  | 'CHIAVE_RECUPERO_CAMBIATA'
  | 'ACCESSO_RECUPERATO'
  | 'CIFRATURA_ATTIVATA';

export interface ActivityDto {
  id: number;
  tipo: ActivityKind;
  /** Id della password interessata, se c'è. */
  riferimento: number | null;
  quando: string;
  browser: string;
  ip: string;
}

/** Una voce come la conosce il server: un blocco cifrato e poche informazioni di servizio. */
export interface VoceDto {
  id: number;
  uid: string;
  dati: Sealed;
  creazionePassword: string;
  /** Valorizzata solo per le voci nel cestino (istante ISO). */
  eliminataIl: string | null;
  versione: number;
}

export interface NewEntryInput {
  uid: string;
  dati: Sealed;
}

export interface EntryUpdateInput {
  dati: Sealed;
  /** La versione da cui si è partiti: se è superata il server risponde 409. */
  versione: number;
}

export interface BatchImportInput {
  nuove: NewEntryInput[];
  aggiornate: (EntryUpdateInput & { id: number })[];
}

/** Una voce decifrata: esiste solo nella memoria del browser. */
export interface PasswordDto {
  id: number;
  uid: string;
  nomePassword: string;
  password: string;
  link: string;
  username: string;
  note: string | null;
  creazionePassword: string;
  preferita: boolean;
  cartella: string | null;
  etichette: string[];
  /** L'utente ha attivato la verifica in due passaggi su quel sito. */
  dueFattori: boolean;
  /** Se non è mai stata cambiata coincide con la creazione. */
  passwordCambiataIl: string;
  /** Le password sostituite, dalla più recente. */
  storico: PasswordStoricoDto[];
  /** Cambia insieme alla password: l'esito del controllo violazioni vale solo per quella controllata. */
  passwordId: string;
  eliminataIl: string | null;
  versione: number;
  /** Occorrenze nelle violazioni note; null = non controllata dopo l'ultimo cambio. */
  violazioni: number | null;
}

export interface EsitoViolazioniInput {
  id: number;
  violazioni: number;
  versione: number;
}

export interface PasswordStoricoDto {
  password: string;
  sostituitaIl: string;
}

/** Ciò che si scrive nel pannello di una password. */
export interface PasswordInput {
  nomePassword: string;
  password: string;
  link: string;
  username: string;
  note: string | null;
  // In modifica, un campo non indicato resta com'è.
  preferita?: boolean;
  /** Stringa vuota = nessuna cartella. */
  cartella?: string;
  etichette?: string[];
  dueFattori?: boolean;
  /** La versione da cui si è partiti: se è superata il server risponde 409. */
  versione?: number;
}

// ---- Conversione degli account nati prima della cifratura nel browser ----

export interface PlainEntryDto {
  id: number;
  versione: number;
  nomePassword: string;
  password: string;
  link: string;
  username: string;
  note: string | null;
  creazionePassword: string;
  eliminataIl: string | null;
  preferita: boolean;
  cartella: string | null;
  etichette: string[];
  dueFattori: boolean;
  passwordCambiataIl: string | null;
  storico: PasswordStoricoDto[];
}

export interface PlainDataDto {
  voci: PlainEntryDto[];
  preferenze: Record<string, unknown>;
}

export interface ConversionInput extends Credentials {
  passwordAttuale: string;
  chiaveRecupero: string;
  chiaveVaultRecupero: Sealed;
  voci: { id: number; versione: number; uid: string; dati: Sealed }[];
  preferenze: Record<string, Sealed>;
}
