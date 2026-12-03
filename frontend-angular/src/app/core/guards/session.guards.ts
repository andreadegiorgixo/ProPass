import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';

import { SessionService } from '../session/session-service';

/** Vault e account: solo con sessione attiva, altrimenti accesso. */
export const authGuard: CanActivateFn = () => {
  const session = inject(SessionService);
  const router = inject(Router);
  if (!session.isAuthenticated()) {
    return router.createUrlTree(['/login']);
  }
  if (session.locked()) {
    return router.createUrlTree(['/blocco']);
  }
  // Un account nato prima della cifratura nel browser va convertito prima di usare il vault.
  return session.account()?.cifrato === false ? router.createUrlTree(['/conversione']) : true;
};

export const conversionGuard: CanActivateFn = () => {
  const session = inject(SessionService);
  const router = inject(Router);
  if (!session.isAuthenticated()) {
    return router.createUrlTree(['/login']);
  }
  if (session.locked()) {
    return router.createUrlTree(['/blocco']);
  }
  return session.account()?.cifrato === false ? true : router.createUrlTree(['/vault']);
};

/** La schermata di blocco ha senso solo con una sessione bloccata. */
export const lockGuard: CanActivateFn = () => {
  const session = inject(SessionService);
  const router = inject(Router);
  if (!session.isAuthenticated()) {
    return router.createUrlTree(['/login']);
  }
  return session.locked() ? true : router.createUrlTree(['/vault']);
};

/** Accesso e registrazione: solo senza sessione, altrimenti vault. */
export const guestGuard: CanActivateFn = () => {
  const session = inject(SessionService);
  return session.isAuthenticated() ? inject(Router).createUrlTree(['/vault']) : true;
};
