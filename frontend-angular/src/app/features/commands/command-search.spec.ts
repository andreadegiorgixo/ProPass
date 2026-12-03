import { makePassword } from '../../testing/fixtures';
import { searchCommands, searchPasswords } from './command-search';

describe('ricerca comandi', () => {
  const items = [
    makePassword(1, 'Banca', { cartella: 'Finanza' }),
    makePassword(2, 'Posta', { etichette: ['università'] }),
    makePassword(3, 'Negozio', { preferita: true }),
  ];
  const names = (query: string) => searchPasswords(items, query).map((item) => item.nomePassword);

  it('senza testo propone prima le preferite', () => {
    expect(names('')[0]).toBe('Negozio');
  });

  it('cerca in cartelle ed etichette, senza badare agli accenti', () => {
    expect(names('finanza')).toEqual(['Banca']);
    expect(names('universita post')).toEqual(['Posta']);
  });

  it('non cerca dentro le password', () => {
    expect(names('secret-1')).toEqual([]);
  });

  it('trova i comandi anche dalle parole chiave', () => {
    expect(searchCommands('logout').map((command) => command.label)).toEqual(['Esci']);
  });
});
