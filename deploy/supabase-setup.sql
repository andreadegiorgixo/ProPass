-- Da eseguire UNA volta nell'SQL Editor di Supabase, prima del primo avvio.
-- Crea un utente che possiede solo lo schema di YouPass: l'applicazione non usa "postgres".
--
-- Sostituisci SOSTITUISCI_CON_UNA_PASSWORD_LUNGA con una password generata (almeno 32 caratteri,
-- senza apici) e salvala nel tuo gestore di password. Non salvare questo file con la password dentro.

CREATE ROLE propass_app LOGIN PASSWORD 'SOSTITUISCI_CON_UNA_PASSWORD_LUNGA';

-- Serve a chi esegue lo script per poter creare lo schema a nome del nuovo utente.
GRANT propass_app TO CURRENT_USER;

CREATE SCHEMA propass AUTHORIZATION propass_app;

-- I ruoli dell'API pubblica di Supabase non devono nemmeno vedere lo schema.
REVOKE ALL ON SCHEMA propass FROM PUBLIC;
REVOKE ALL ON SCHEMA propass FROM anon, authenticated;
