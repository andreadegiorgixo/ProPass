import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';

import { errorMessage } from '../../core/api/api-error';
import { PreferencesService } from '../../core/preferences/preferences-service';
import { Button } from '../../shared/ui/button';
import { ConfirmService } from '../../shared/ui/confirm';
import { Icon } from '../../shared/ui/icon';
import { IconButton } from '../../shared/ui/icon-button';
import { PageHero } from '../../shared/ui/page-hero';
import { ToastService } from '../../shared/ui/toast';
import { Rule } from '../generator/generator';
import { PasswordGenerator } from '../generator/password-generator';
import { MAX_DOMAINS, MAX_PROFILES, Rules, domainOf } from '../generator/rules';

const TYPE_LABELS = { password: 'Password', passphrase: 'Passphrase', pin: 'PIN' } as const;

@Component({
  selector: 'pp-rules-page',
  imports: [Button, Icon, IconButton, PageHero, PasswordGenerator],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './rules-page.css',
  template: `
    <pp-page-hero title="Regole" subtitle="Come nascono le tue password nuove." />

    <div class="pp-wrap body">
      <section class="pp-card" aria-labelledby="profiles-title">
        <h2 id="profiles-title" class="title">Profili</h2>
        <ul>
          @for (profile of preferences.rules().profiles; track profile.id) {
            <li class="entry">
              <label class="info">
                <input
                  type="radio"
                  name="default-profile"
                  [checked]="preferences.rules().defaultId === profile.id"
                  (change)="makeDefault(profile)"
                />
                <span>
                  <span class="name">{{ profile.name }}</span>
                  <span class="muted">
                    {{ describe(profile) }}
                    @if (preferences.rules().defaultId === profile.id) {
                      · predefinito
                    }
                  </span>
                </span>
              </label>
              <button
                ppIconButton
                type="button"
                [label]="'Modifica ' + profile.name"
                (click)="edit(profile)"
              >
                <pp-icon name="pencil" />
              </button>
              <button
                ppIconButton
                type="button"
                [label]="'Elimina ' + profile.name"
                [disabled]="preferences.rules().profiles.length === 1"
                (click)="removeProfile(profile)"
              >
                <pp-icon name="trash" />
              </button>
            </li>
          }
        </ul>
        @if (!draft()) {
          <button ppButton variant="secondary" type="button" (click)="create()">
            <pp-icon name="plus" />
            Nuovo profilo
          </button>
        }
      </section>

      @if (draft(); as current) {
        <section class="pp-card editor" aria-labelledby="editor-title">
          <h2 id="editor-title" class="title">
            {{ editingId() ? 'Modifica profilo' : 'Nuovo profilo' }}
          </h2>
          <label class="field">
            <span>Nome del profilo</span>
            <input
              class="pp-input"
              #name
              maxlength="40"
              [value]="draftName()"
              (input)="draftName.set(name.value)"
            />
          </label>
          @for (key of [editorKey()]; track key) {
            <pp-generator [initial]="seed()" (ruleChange)="draft.set($event)" />
          }
          <div class="actions">
            <button
              ppButton
              type="button"
              [disabled]="draftName().trim() === ''"
              (click)="saveDraft()"
            >
              Salva profilo
            </button>
            <button ppButton variant="secondary" type="button" (click)="draft.set(null)">
              Annulla
            </button>
          </div>
        </section>
      }

      <section class="pp-card" aria-labelledby="domains-title">
        <h2 id="domains-title" class="title">Siti con un profilo proprio</h2>
        <p class="muted">Quando generi una password per quel sito si parte dal profilo scelto.</p>
        <ul>
          @for (entry of preferences.rules().domains; track entry.domain) {
            <li class="entry">
              <span class="info">
                <span>
                  <span class="name">{{ entry.domain }}</span>
                  <span class="muted">{{ profileName(entry.profileId) }}</span>
                </span>
              </span>
              <button
                ppIconButton
                type="button"
                [label]="'Rimuovi ' + entry.domain"
                (click)="removeDomain(entry.domain)"
              >
                <pp-icon name="trash" />
              </button>
            </li>
          }
        </ul>
        <form class="add" (submit)="addDomain($event, site, profile)">
          <label class="field">
            <span>Sito</span>
            <input
              #site
              class="pp-input"
              placeholder="banca.example"
              autocapitalize="off"
              spellcheck="false"
            />
          </label>
          <label class="field">
            <span>Profilo</span>
            <select #profile class="pp-input">
              @for (option of preferences.rules().profiles; track option.id) {
                <option [value]="option.id">{{ option.name }}</option>
              }
            </select>
          </label>
          <button ppButton type="submit">Aggiungi</button>
        </form>
        @if (domainError(); as message) {
          <p class="error" role="alert">{{ message }}</p>
        }
      </section>
    </div>
  `,
})
export class RulesPage {
  protected readonly preferences = inject(PreferencesService);
  private readonly toast = inject(ToastService);
  private readonly confirm = inject(ConfirmService);

  /** Profilo in modifica; null = editor chiuso. */
  protected readonly draft = signal<Rule | null>(null);
  protected readonly draftName = signal('');
  protected readonly editingId = signal<string | null>(null);
  /** Il valore di partenza del generatore, e una chiave per ricrearlo quando cambia. */
  protected readonly seed = signal<Rule | null>(null);
  protected readonly editorKey = signal(0);
  protected readonly domainError = signal('');

  protected describe(rule: Rule): string {
    const size = rule.type === 'passphrase' ? `${rule.words} parole` : `${rule.length} caratteri`;
    return `${TYPE_LABELS[rule.type]}, ${size}`;
  }

  protected profileName(id: string): string {
    return this.preferences.rules().profiles.find((profile) => profile.id === id)?.name ?? '';
  }

  protected create(): void {
    const rules = this.preferences.rules();
    if (rules.profiles.length >= MAX_PROFILES) {
      this.toast.error(`Puoi avere al massimo ${MAX_PROFILES} profili.`);
      return;
    }
    this.openEditor(
      rules.profiles.find((p) => p.id === rules.defaultId) ?? rules.profiles[0],
      null,
    );
  }

  protected edit(profile: Rule): void {
    this.openEditor(profile, profile.id);
  }

  protected saveDraft(): void {
    const rules = this.preferences.rules();
    const id = this.editingId() ?? crypto.randomUUID();
    const profile: Rule = { ...this.draft()!, id, name: this.draftName().trim() };
    const profiles = this.editingId()
      ? rules.profiles.map((existing) => (existing.id === id ? profile : existing))
      : [...rules.profiles, profile];
    this.store({ ...rules, profiles }, 'Profilo salvato');
    this.draft.set(null);
  }

  protected makeDefault(profile: Rule): void {
    this.store(
      { ...this.preferences.rules(), defaultId: profile.id },
      'Profilo predefinito aggiornato',
    );
  }

  protected async removeProfile(profile: Rule): Promise<void> {
    const confirmed = await this.confirm.confirm({
      title: `Eliminare il profilo ${profile.name}?`,
      message: 'Spariscono anche gli abbinamenti ai siti che lo usano.',
      confirmLabel: 'Elimina',
      destructive: true,
    });
    if (!confirmed) {
      return;
    }
    const rules = this.preferences.rules();
    const profiles = rules.profiles.filter((existing) => existing.id !== profile.id);
    this.draft.set(null);
    this.store(
      {
        profiles,
        defaultId: rules.defaultId === profile.id ? profiles[0].id : rules.defaultId,
        domains: rules.domains.filter((entry) => entry.profileId !== profile.id),
      },
      'Profilo eliminato',
    );
  }

  protected addDomain(event: Event, site: HTMLInputElement, profile: HTMLSelectElement): void {
    event.preventDefault();
    const domain = domainOf(site.value);
    const rules = this.preferences.rules();
    if (!domain) {
      this.domainError.set('Scrivi un indirizzo come banca.example.');
      return;
    }
    if (rules.domains.length >= MAX_DOMAINS) {
      this.domainError.set(`Puoi abbinare al massimo ${MAX_DOMAINS} siti.`);
      return;
    }
    this.domainError.set('');
    const others = rules.domains.filter((entry) => entry.domain !== domain);
    this.store(
      { ...rules, domains: [...others, { domain, profileId: profile.value }] },
      'Sito abbinato',
    );
    site.value = '';
  }

  protected async removeDomain(domain: string): Promise<void> {
    const confirmed = await this.confirm.confirm({
      title: `Rimuovere ${domain}?`,
      confirmLabel: 'Rimuovi',
      destructive: true,
    });
    if (confirmed) {
      const rules = this.preferences.rules();
      this.store(
        { ...rules, domains: rules.domains.filter((entry) => entry.domain !== domain) },
        'Sito rimosso',
      );
    }
  }

  private openEditor(from: Rule, id: string | null): void {
    this.editingId.set(id);
    this.draftName.set(id ? from.name : '');
    this.seed.set(from);
    this.draft.set(from);
    this.editorKey.update((key) => key + 1);
  }

  private store(rules: Rules, done: string): void {
    this.preferences.saveRules(rules).subscribe({
      next: () => this.toast.success(done),
      error: (error: unknown) =>
        this.toast.error(errorMessage(error, 'Non è stato possibile salvare le regole.')),
    });
  }
}
