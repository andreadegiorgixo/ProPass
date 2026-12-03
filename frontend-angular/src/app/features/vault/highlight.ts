import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';

export interface Segment {
  text: string;
  hit: boolean;
}

/**
 * Spezza il testo nei pezzi che contengono `term` (senza distinguere maiuscole e minuscole)
 * e in quelli che non lo contengono. Senza termine restituisce un solo pezzo.
 */
export function splitMatches(text: string, term: string): Segment[] {
  const needle = term.trim();
  if (needle === '' || text === '') {
    return [{ text, hit: false }];
  }

  const pattern = new RegExp(needle.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'giu');
  const segments: Segment[] = [];
  let last = 0;
  for (const match of text.matchAll(pattern)) {
    if (match.index > last) {
      segments.push({ text: text.slice(last, match.index), hit: false });
    }
    segments.push({ text: match[0], hit: true });
    last = match.index + match[0].length;
  }
  if (last < text.length) {
    segments.push({ text: text.slice(last), hit: false });
  }
  return segments.length > 0 ? segments : [{ text, hit: false }];
}

/** Testo con le occorrenze del termine cercato evidenziate in limone. */
@Component({
  selector: 'pp-highlight',
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: `
    mark {
      padding: 0 0.125em;
      margin: 0 -0.125em;
      background: var(--color-accent);
      border-radius: 0.25em;
      color: var(--color-on-accent);
    }
  `,
  template: `@for (part of parts(); track $index) {
    @if (part.hit) {
      <mark>{{ part.text }}</mark>
    } @else {
      <span>{{ part.text }}</span>
    }
  }`,
})
export class Highlight {
  readonly text = input.required<string>();
  readonly term = input('');

  protected readonly parts = computed(() => splitMatches(this.text(), this.term()));
}
