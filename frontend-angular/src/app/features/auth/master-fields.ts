import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  OnInit,
  inject,
  input,
  signal,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ReactiveFormsModule } from '@angular/forms';

import { visibleError } from '../../shared/forms/form-helpers';
import { Field } from '../../shared/ui/field';
import { Notice } from '../../shared/ui/notice';
import { PasswordInput } from '../../shared/ui/password-input';
import { StrengthBar } from '../../shared/ui/strength-bar';
import { Score } from '../generator/generator';
import { Scorer, loadScorer } from '../security/strength';
import { MASTER_MIN_LENGTH, MasterPasswordForm, MasterPasswordGate } from './master-password';

/** I due campi di una password principale nuova, con la robustezza e l'esito del controllo. */
@Component({
  selector: 'pp-master-fields',
  imports: [ReactiveFormsModule, Field, Notice, PasswordInput, StrengthBar],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: `
    :host,
    .group {
      display: flex;
      flex-direction: column;
      gap: var(--space-5);
    }

    .strength {
      margin-top: calc(-1 * var(--space-2));
    }

    .skip {
      display: flex;
      align-items: center;
      gap: var(--space-3);
      min-height: var(--icon-button-size);
      cursor: pointer;
    }

    .skip input {
      width: 1.25rem;
      height: 1.25rem;
      accent-color: var(--color-primary);
    }
  `,
  template: `
    <div class="group" [formGroup]="form()">
      <pp-field [label]="label()" [error]="passwordError()" [hint]="hint">
        <pp-password-input formControlName="password" autocomplete="new-password" />
      </pp-field>
      @if (score() !== null) {
        <pp-strength-bar class="strength" [score]="score()!" />
      }
      <pp-field label="Conferma password" [error]="confirmError()">
        <pp-password-input formControlName="confirm" autocomplete="new-password" />
      </pp-field>
    </div>

    @if (gate.problem() === 'compromised') {
      <pp-notice tone="error">
        Questa password compare in violazioni di dati note: chiunque può provarla. Scegline
        un'altra.
      </pp-notice>
    } @else if (gate.problem() === 'unchecked') {
      <pp-notice>
        Non riusciamo a controllare se questa password compare in violazioni note.
      </pp-notice>
      <label class="skip">
        <input
          type="checkbox"
          [checked]="gate.skip()"
          (change)="gate.skip.set($any($event.target).checked)"
        />
        Continua anche senza questo controllo
      </label>
    }
  `,
})
export class MasterFields implements OnInit {
  readonly form = input.required<MasterPasswordForm>();
  readonly label = input('Password principale');

  protected readonly gate = inject(MasterPasswordGate);
  private readonly destroyRef = inject(DestroyRef);

  protected readonly hint = `Almeno ${MASTER_MIN_LENGTH} caratteri: una frase lunga va benissimo.`;
  protected readonly score = signal<Score | null>(null);
  /** I moduli non sono segnali: a ogni loro evento il componente si ridisegna. */
  private readonly changes = signal(0);
  private scorer: Scorer | null = null;

  ngOnInit(): void {
    this.form()
      .events.pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe(() => this.changes.update((count) => count + 1));
    this.form()
      .controls.password.valueChanges.pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((password) => {
        this.gate.reset();
        this.rate(password);
      });
    void loadScorer().then(
      (scorer) => {
        this.scorer = scorer;
        this.rate(this.form().controls.password.value);
      },
      // Senza il valutatore manca solo l'indicatore.
      () => undefined,
    );
  }

  protected passwordError(): string | null {
    this.changes();
    return visibleError(this.form().controls.password, {
      required: 'Scegli una password.',
      minlength: `La password deve avere almeno ${MASTER_MIN_LENGTH} caratteri.`,
    });
  }

  protected confirmError(): string | null {
    this.changes();
    const confirm = this.form().controls.confirm;
    if (!confirm.touched) {
      return null;
    }
    if (confirm.hasError('required')) {
      return 'Ripeti la password.';
    }
    return this.form().hasError('mismatch') ? 'Le password non coincidono.' : null;
  }

  private rate(password: string): void {
    this.score.set(this.scorer && password !== '' ? this.scorer(password) : null);
  }
}
