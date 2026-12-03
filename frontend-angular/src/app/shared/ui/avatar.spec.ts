import { TestBed } from '@angular/core/testing';

import { Avatar } from './avatar';

async function render(inputs: Record<string, unknown>) {
  const fixture = TestBed.createComponent(Avatar);
  for (const [name, value] of Object.entries(inputs)) {
    fixture.componentRef.setInput(name, value);
  }
  await fixture.whenStable();
  return { fixture, host: fixture.nativeElement as HTMLElement };
}

describe('Avatar', () => {
  it("senza foto mostra l'iniziale, viola su bianco", async () => {
    const { host } = await render({ name: 'mario' });

    expect(host.textContent?.trim()).toBe('M');
    expect(host.dataset['letter']).toBe('brand');
    expect(host.style.backgroundColor).toBe('rgb(255, 255, 255)');
  });

  it("con la foto mostra l'immagine", async () => {
    const { host } = await render({ name: 'mario', src: '/api/account/me/avatar/immagine?v=1' });

    expect(host.querySelector('img')?.getAttribute('src')).toBe(
      '/api/account/me/avatar/immagine?v=1',
    );
    expect(host.textContent?.trim()).toBe('');
  });

  it("se la foto non si carica torna all'iniziale, e riprova con una foto nuova", async () => {
    const { fixture, host } = await render({ name: 'mario', src: '/foto?v=1' });

    host.querySelector('img')!.dispatchEvent(new Event('error'));
    await fixture.whenStable();
    expect(host.querySelector('img')).toBeNull();
    expect(host.textContent?.trim()).toBe('M');

    fixture.componentRef.setInput('src', '/foto?v=2');
    await fixture.whenStable();
    expect(host.querySelector('img')).not.toBeNull();
  });
});
