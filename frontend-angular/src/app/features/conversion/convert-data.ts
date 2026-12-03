import { ConversionInput, PlainDataDto, PlainEntryDto } from '../../core/api/models';
import { AAD, sealJson } from '../../core/crypto/crypto';
import { EntryContent, HISTORY_SIZE } from '../vault/entry-codec';

const PREFERENCES = ['impostazioni', 'regole'] as const;

/** Tutto ciò che il server conservava leggibile, cifrato con la nuova chiave del vault. */
export async function sealEverything(
  data: PlainDataDto,
  key: CryptoKey,
): Promise<Pick<ConversionInput, 'voci' | 'preferenze'>> {
  const voci = await Promise.all(
    data.voci.map(async (entry) => {
      const uid = crypto.randomUUID();
      return {
        id: entry.id,
        versione: entry.versione,
        uid,
        dati: await sealJson(key, contentFrom(entry), AAD.entry(uid)),
      };
    }),
  );
  const preferenze: ConversionInput['preferenze'] = {};
  for (const kind of PREFERENCES) {
    const value = data.preferenze[kind];
    if (value !== undefined) {
      preferenze[kind] = await sealJson(key, value, AAD.preference(kind));
    }
  }
  return { voci, preferenze };
}

function contentFrom(entry: PlainEntryDto): EntryContent {
  return {
    nomePassword: entry.nomePassword,
    password: entry.password,
    link: entry.link,
    username: entry.username,
    note: entry.note,
    preferita: entry.preferita,
    cartella: entry.cartella,
    etichette: entry.etichette,
    dueFattori: entry.dueFattori,
    passwordCambiataIl: entry.passwordCambiataIl ?? entry.creazionePassword,
    storico: entry.storico.slice(0, HISTORY_SIZE),
    passwordId: crypto.randomUUID(),
  };
}
