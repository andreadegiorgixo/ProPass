import { Injectable, InjectionToken, inject, signal } from '@angular/core';
import { NonNullableFormBuilder, Validators } from '@angular/forms';

import { passwordsMatch } from '../../shared/forms/form-helpers';
import { pwnedCount } from '../security/breach-check';

/** La password principale protegge tutto il vault: lunga, senza obblighi di composizione. */
export const MASTER_MIN_LENGTH = 14;

export const PWNED_LOOKUP = new InjectionToken<(password: string) => Promise<number>>(
  'controllo violazioni',
  { providedIn: 'root', factory: () => (password) => pwnedCount(password) },
);

export function masterPasswordForm(builder: NonNullableFormBuilder) {
  return builder.group(
    {
      password: ['', [Validators.required, Validators.minLength(MASTER_MIN_LENGTH)]],
      confirm: ['', Validators.required],
    },
    { validators: passwordsMatch },
  );
}

export type MasterPasswordForm = ReturnType<typeof masterPasswordForm>;

/**
 * Una password principale nuova non deve comparire in violazioni note. Se il servizio non
 * risponde si può andare avanti, ma solo dicendolo esplicitamente.
 */
@Injectable()
export class MasterPasswordGate {
  private readonly lookup = inject(PWNED_LOOKUP);

  readonly checking = signal(false);
  readonly problem = signal<'compromised' | 'unchecked' | null>(null);
  readonly skip = signal(false);

  async allows(password: string): Promise<boolean> {
    if (this.problem() === 'unchecked' && this.skip()) {
      return true;
    }
    this.checking.set(true);
    try {
      const found = await this.lookup(password);
      this.problem.set(found > 0 ? 'compromised' : null);
      return found === 0;
    } catch {
      this.problem.set('unchecked');
      return false;
    } finally {
      this.checking.set(false);
    }
  }

  reset(): void {
    this.problem.set(null);
    this.skip.set(false);
  }
}
