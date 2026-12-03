import { Clipboard } from '@angular/cdk/clipboard';
import { TestBed } from '@angular/core/testing';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { SecureClipboard } from './secure-clipboard';
import { ToastService } from './ui/toast';

describe('SecureClipboard', () => {
  const copy = vi.fn(() => true);
  const writeText = vi.fn(() => Promise.resolve());

  beforeEach(() => {
    vi.useFakeTimers();
    copy.mockClear();
    writeText.mockReset().mockImplementation(() => Promise.resolve());
    Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true });
    TestBed.configureTestingModule({ providers: [{ provide: Clipboard, useValue: { copy } }] });
  });

  afterEach(() => vi.useRealTimers());

  it('svuota gli appunti dopo 30 secondi', async () => {
    const service = TestBed.inject(SecureClipboard);
    expect(service.copy('segreto-di-prova')).toBe(true);
    await vi.advanceTimersByTimeAsync(29_000);
    expect(writeText).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(1_000);
    expect(writeText).toHaveBeenCalledWith('');
  });

  it('se il browser rifiuta, riprova quando torna il focus', async () => {
    writeText.mockImplementationOnce(() => Promise.reject(new Error('senza focus')));
    const service = TestBed.inject(SecureClipboard);
    service.copy('segreto-di-prova');
    await vi.advanceTimersByTimeAsync(30_000);
    window.dispatchEvent(new Event('focus'));
    await vi.advanceTimersByTimeAsync(0);
    expect(writeText).toHaveBeenCalledTimes(2);
  });

  it("flush svuota subito, e solo se c'è qualcosa da svuotare", async () => {
    const service = TestBed.inject(SecureClipboard);
    service.flush();
    expect(writeText).not.toHaveBeenCalled();
    service.copy('segreto-di-prova');
    service.flush();
    await vi.advanceTimersByTimeAsync(0);
    expect(writeText).toHaveBeenCalledTimes(1);
  });

  it('se la copia fallisce avvisa e non programma nulla', async () => {
    copy.mockReturnValueOnce(false);
    const service = TestBed.inject(SecureClipboard);
    const error = vi.spyOn(TestBed.inject(ToastService), 'error');
    expect(service.copy('segreto-di-prova')).toBe(false);
    await vi.advanceTimersByTimeAsync(60_000);
    expect(error).toHaveBeenCalled();
    expect(writeText).not.toHaveBeenCalled();
  });
});
