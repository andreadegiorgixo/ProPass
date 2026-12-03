import { randomBytes } from '../../core/crypto/bytes';
import { AAD, importAesKey, openJson } from '../../core/crypto/crypto';
import { sealEverything } from './convert-data';

describe('conversione dei dati esistenti', () => {
  it('cifra voci e preferenze, senza lasciare nulla leggibile', async () => {
    const key = await importAesKey(randomBytes(32));

    const result = await sealEverything(
      {
        voci: [
          {
            id: 4,
            versione: 2,
            nomePassword: 'GitHub',
            password: 'parola-riservata',
            link: 'github.com',
            username: 'anna',
            note: null,
            creazionePassword: '2025-03-04',
            preferita: true,
            cartella: null,
            etichette: [],
            dueFattori: false,
            passwordCambiataIl: null,
            eliminataIl: null,
            storico: [],
          },
        ],
        preferenze: { regole: { lunghezza: 'riservata' } },
      },
      key,
    );

    expect(JSON.stringify(result)).not.toContain('riservata');
    const [voce] = result.voci;
    expect(voce).toMatchObject({ id: 4, versione: 2 });
    await expect(openJson(key, voce!.dati, AAD.entry(voce!.uid))).resolves.toMatchObject({
      password: 'parola-riservata',
      passwordCambiataIl: '2025-03-04',
      preferita: true,
    });
    await expect(
      openJson(key, result.preferenze['regole']!, AAD.preference('regole')),
    ).resolves.toEqual({ lunghezza: 'riservata' });
  });
});
