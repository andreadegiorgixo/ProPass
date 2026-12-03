import { PasswordDto } from '../../core/api/models';
import { Score } from '../generator/generator';
import { Scorer } from './strength';

export const OLD_PASSWORD_DAYS = 365;

/** In ordine di gravità. */
export const ISSUES = ['compromised', 'weak', 'reused', 'old', 'no2fa'] as const;
export type Issue = (typeof ISSUES)[number];

export const ISSUE_INFO: Record<Issue, { label: string; plural: string; help: string }> = {
  compromised: { label: 'Compromessa', plural: 'Compromesse', help: 'Trovate in violazioni note.' },
  weak: { label: 'Debole', plural: 'Deboli', help: 'Facili da indovinare.' },
  reused: {
    label: 'Riutilizzata',
    plural: 'Riutilizzate',
    help: 'La stessa password su più voci.',
  },
  old: {
    label: 'Vecchia',
    plural: 'Vecchie',
    help: `Non cambiate da oltre ${OLD_PASSWORD_DAYS} giorni.`,
  },
  no2fa: {
    label: 'Senza 2FA',
    plural: 'Senza verifica in due passaggi',
    help: 'Siti per cui non risulta la verifica in due passaggi.',
  },
};

const PENALTY: Record<Issue, number> = {
  compromised: 1,
  weak: 0.7,
  reused: 0.5,
  old: 0.2,
  no2fa: 0.1,
};

export interface Analysis {
  byId: Map<number, { score: Score; issues: Issue[] }>;
  /** Voci che condividono la stessa password. */
  reusedGroups: number[][];
  counts: Record<Issue, number> & { total: number };
  /** Quante password per ogni punteggio, da 0 a 4. */
  distribution: [number, number, number, number, number];
  /** Da 0 a 100. */
  health: number;
}

export function analyze(items: readonly PasswordDto[], scorer: Scorer, now = Date.now()): Analysis {
  const groups = new Map<string, number[]>();
  for (const item of items) {
    groups.set(item.password, [...(groups.get(item.password) ?? []), item.id]);
  }
  const reusedGroups = [...groups.values()].filter((ids) => ids.length > 1);
  const reused = new Set(reusedGroups.flat());

  const result: Analysis = {
    byId: new Map(),
    reusedGroups,
    counts: { total: items.length, compromised: 0, weak: 0, reused: 0, old: 0, no2fa: 0 },
    distribution: [0, 0, 0, 0, 0],
    health: 100,
  };
  let penalty = 0;
  for (const item of items) {
    const score = scorer(item.password, [item.nomePassword, item.username].filter(Boolean));
    const flags: Record<Issue, boolean> = {
      compromised: (item.violazioni ?? 0) > 0,
      weak: score < 3,
      reused: reused.has(item.id),
      old: now - Date.parse(item.passwordCambiataIl) > OLD_PASSWORD_DAYS * 86_400_000,
      no2fa: !!item.link && !item.dueFattori,
    };
    const issues = ISSUES.filter((issue) => flags[issue]);
    for (const issue of issues) {
      result.counts[issue] += 1;
    }
    result.distribution[score] += 1;
    result.byId.set(item.id, { score, issues });
    penalty += Math.min(
      1,
      issues.reduce((sum, issue) => sum + PENALTY[issue], 0),
    );
  }
  if (items.length > 0) {
    result.health = Math.round(100 * (1 - penalty / items.length));
  }
  return result;
}

/** Voci da sistemare nella revisione guidata, le più gravi per prime. La sola 2FA non basta. */
export function reviewQueue(items: readonly PasswordDto[], analysis: Analysis): number[] {
  const rank = (id: number) =>
    ISSUES.findIndex((issue) => analysis.byId.get(id)?.issues.includes(issue));
  return items
    .filter((item) => analysis.byId.get(item.id)?.issues.some((issue) => issue !== 'no2fa'))
    .map((item) => item.id)
    .sort((a, b) => rank(a) - rank(b));
}
