import { PasswordDto } from '../../core/api/models';

export type CommandAction = 'new' | 'generate' | 'theme' | 'lock' | 'logout';

export interface Command {
  label: string;
  /** Parole in più con cui trovarlo. */
  keywords: string;
  result: { type: CommandAction } | { type: 'go'; path: string };
  group: 'Azioni' | 'Vai a';
}

export const COMMANDS: readonly Command[] = [
  { group: 'Azioni', label: 'Nuova password', keywords: 'aggiungi crea', result: { type: 'new' } },
  {
    group: 'Azioni',
    label: 'Genera e copia una password',
    keywords: 'generatore casuale',
    result: { type: 'generate' },
  },
  {
    group: 'Azioni',
    label: 'Avvia la revisione guidata',
    keywords: 'sicurezza controlla',
    result: { type: 'go', path: '/revisione' },
  },
  { group: 'Azioni', label: 'Blocca ora', keywords: 'chiudi lucchetto', result: { type: 'lock' } },
  {
    group: 'Azioni',
    label: 'Cambia tema chiaro/scuro',
    keywords: 'notte aspetto',
    result: { type: 'theme' },
  },
  { group: 'Azioni', label: 'Esci', keywords: 'logout disconnetti', result: { type: 'logout' } },
  ...[
    ['/panoramica', 'Panoramica', 'riepilogo'],
    ['/vault', 'Password', 'vault elenco'],
    ['/generatore', 'Generatore', 'passphrase pin'],
    ['/sicurezza', 'Sicurezza', 'deboli riusate violazioni'],
    ['/cestino', 'Cestino', 'eliminate ripristina'],
    ['/account', 'Account', 'profilo email due passaggi dispositivi'],
    ['/attivita', 'Attività', 'registro accessi'],
    ['/impostazioni', 'Impostazioni', 'aspetto tema blocco appunti'],
    ['/regole', 'Regole di generazione', 'profili domini'],
    ['/importa-esporta', 'Importa ed esporta', 'excel csv fogli google'],
  ].map(([path, label, keywords]): Command => ({
    group: 'Vai a',
    label,
    keywords,
    result: { type: 'go', path },
  })),
];

/** Quante password mostrare: poche senza ricerca, di più quando si sta cercando. */
const SUGGESTED = 5;
const FOUND = 20;

const simplify = (text: string) =>
  text.normalize('NFD').replace(/\p{M}/gu, '').toLocaleLowerCase('it');

/** Ogni parola scritta deve comparire da qualche parte nel testo, in qualsiasi ordine. */
function matcher(query: string): (text: string) => boolean {
  const words = simplify(query).split(/\s+/).filter(Boolean);
  return (text) => {
    const target = simplify(text);
    return words.every((word) => target.includes(word));
  };
}

export function searchCommands(query: string): Command[] {
  const matches = matcher(query);
  return COMMANDS.filter((command) => matches(`${command.label} ${command.keywords}`));
}

/** La password non entra mai nel testo in cui si cerca. */
export function searchPasswords(items: readonly PasswordDto[], query: string): PasswordDto[] {
  if (query.trim() === '') {
    return [...items].sort((a, b) => Number(b.preferita) - Number(a.preferita)).slice(0, SUGGESTED);
  }
  const matches = matcher(query);
  return items
    .filter((item) =>
      matches(
        [item.nomePassword, item.username, item.link, item.cartella ?? '', ...item.etichette].join(
          ' ',
        ),
      ),
    )
    .slice(0, FOUND);
}
