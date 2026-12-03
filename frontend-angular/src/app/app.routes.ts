import { Routes } from '@angular/router';

import { authGuard, conversionGuard, guestGuard, lockGuard } from './core/guards/session.guards';

export const routes: Routes = [
  {
    // Sito di presentazione di YouPass, aperto a chiunque: la home e una pagina per voce del menu.
    path: '',
    loadComponent: () => import('./features/landing/landing-layout').then((m) => m.LandingLayout),
    children: [
      {
        path: '',
        pathMatch: 'full',
        title: 'Tutte le tue password, in un posto solo',
        loadComponent: () => import('./features/landing/home-page').then((m) => m.HomePage),
      },
      {
        path: 'chi-siamo',
        title: 'Chi siamo',
        loadComponent: () => import('./features/landing/about-page').then((m) => m.AboutPage),
      },
      {
        path: 'come-funziona',
        title: 'Come funziona',
        loadComponent: () => import('./features/landing/how-page').then((m) => m.HowPage),
      },
      {
        path: 'protezione',
        title: 'Sicurezza',
        loadComponent: () => import('./features/landing/trust-page').then((m) => m.TrustPage),
      },
      {
        path: 'faq',
        title: 'Domande frequenti',
        loadComponent: () => import('./features/landing/faq-page').then((m) => m.FaqPage),
      },
    ],
  },
  // Informativa e termini: leggibili da chiunque, con o senza account.
  {
    path: 'privacy',
    title: 'Informativa sulla privacy',
    loadComponent: () => import('./features/legal/privacy-page').then((m) => m.PrivacyPage),
  },
  {
    path: 'termini',
    title: 'Termini di servizio',
    loadComponent: () => import('./features/legal/terms-page').then((m) => m.TermsPage),
  },
  {
    // Link spedito al nuovo indirizzo: la pagina stessa dice cosa fare senza sessione.
    path: 'conferma-email',
    loadComponent: () => import('./features/auth/auth-layout').then((m) => m.AuthLayout),
    children: [
      {
        path: '',
        title: 'Nuovo indirizzo email',
        loadComponent: () =>
          import('./features/auth/confirm-email-page').then((m) => m.ConfirmEmailPage),
      },
    ],
  },
  {
    // Accesso e registrazione: pagina a due colonne, solo per chi non ha una sessione.
    path: '',
    canActivate: [guestGuard],
    loadComponent: () => import('./features/auth/auth-layout').then((m) => m.AuthLayout),
    children: [
      {
        path: 'login',
        title: 'Accedi',
        loadComponent: () => import('./features/auth/login-page').then((m) => m.LoginPage),
      },
      {
        path: 'verifica',
        title: 'Conferma la tua email',
        loadComponent: () => import('./features/auth/login-page').then((m) => m.LoginPage),
      },
      {
        path: 'registrazione',
        title: 'Crea il tuo account',
        loadComponent: () => import('./features/auth/register-page').then((m) => m.RegisterPage),
      },
      {
        path: 'recupero',
        title: 'Recupera l’accesso',
        loadComponent: () => import('./features/auth/recovery-page').then((m) => m.RecoveryPage),
      },
    ],
  },
  {
    // Sessione bloccata: fuori dalla cornice, così password e finestre in memoria spariscono.
    path: 'blocco',
    canActivate: [lockGuard],
    loadComponent: () => import('./features/auth/auth-layout').then((m) => m.AuthLayout),
    children: [
      {
        path: '',
        title: 'Bloccato',
        loadComponent: () => import('./features/lock/lock-page').then((m) => m.LockPage),
      },
    ],
  },
  {
    // Account da portare alla cifratura nel browser: fuori dalla cornice, il vault non c'è ancora.
    path: 'conversione',
    canActivate: [conversionGuard],
    loadComponent: () => import('./features/auth/auth-layout').then((m) => m.AuthLayout),
    children: [
      {
        path: '',
        title: 'Cifra il tuo vault',
        loadComponent: () =>
          import('./features/conversion/conversion-page').then((m) => m.ConversionPage),
      },
    ],
  },
  {
    // Area con sessione: barra superiore + vault e account.
    path: '',
    canActivate: [authGuard],
    loadComponent: () => import('./core/layout/app-shell').then((m) => m.AppShell),
    children: [
      {
        path: 'vault',
        title: 'Le tue password',
        loadComponent: () => import('./features/vault/vault-page').then((m) => m.VaultPage),
      },
      {
        path: 'panoramica',
        title: 'Panoramica',
        loadComponent: () =>
          import('./features/security/overview-page').then((m) => m.OverviewPage),
      },
      {
        path: 'sicurezza',
        title: 'Sicurezza',
        loadComponent: () =>
          import('./features/security/security-page').then((m) => m.SecurityPage),
      },
      {
        path: 'revisione',
        title: 'Revisione guidata',
        loadComponent: () => import('./features/security/review-page').then((m) => m.ReviewPage),
      },
      {
        path: 'generatore',
        title: 'Generatore',
        loadComponent: () =>
          import('./features/generator/generator-page').then((m) => m.GeneratorPage),
      },
      {
        path: 'regole',
        title: 'Regole',
        loadComponent: () => import('./features/rules/rules-page').then((m) => m.RulesPage),
      },
      {
        path: 'impostazioni',
        title: 'Impostazioni',
        loadComponent: () =>
          import('./features/settings/settings-page').then((m) => m.SettingsPage),
      },
      {
        path: 'attivita',
        title: 'Attività',
        loadComponent: () =>
          import('./features/activity/activity-page').then((m) => m.ActivityPage),
      },
      {
        path: 'cestino',
        title: 'Cestino',
        loadComponent: () => import('./features/trash/trash-page').then((m) => m.TrashPage),
      },
      {
        path: 'importa-esporta',
        title: 'Importa ed esporta',
        loadComponent: () =>
          import('./features/transfer/transfer-page').then((m) => m.TransferPage),
      },
      {
        path: 'account',
        title: 'Account',
        loadComponent: () => import('./features/account/account-page').then((m) => m.AccountPage),
      },
    ],
  },
  { path: '**', redirectTo: 'vault' },
];
