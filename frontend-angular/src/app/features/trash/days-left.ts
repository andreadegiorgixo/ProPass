export const TRASH_DAYS = 30;

/** Giorni che mancano alla cancellazione definitiva di una voce eliminata in quell'istante. */
export function daysLeft(deletedAt: string, now = Date.now()): number {
  const end = Date.parse(deletedAt) + TRASH_DAYS * 86_400_000;
  return Math.max(0, Math.ceil((end - now) / 86_400_000));
}
