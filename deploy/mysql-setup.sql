-- Da eseguire UNA volta sul MySQL di produzione, come amministratore, prima del primo avvio.
-- L'applicazione non usa l'amministratore: ha un utente che vede solo il database di YouPass.
--
-- Sostituisci SOSTITUISCI_CON_UNA_PASSWORD_LUNGA con una password generata (almeno 32 caratteri,
-- senza apici) e salvala nel tuo gestore di password. Non salvare questo file con la password dentro.
-- Se il fornitore crea database e utenti dal suo pannello, usa quello con gli stessi permessi.

CREATE DATABASE IF NOT EXISTS propass CHARACTER SET utf8mb4;

-- REQUIRE SSL: senza connessione cifrata il server rifiuta l'accesso.
CREATE USER 'propass_app'@'%' IDENTIFIED BY 'SOSTITUISCI_CON_UNA_PASSWORD_LUNGA' REQUIRE SSL;

GRANT SELECT, INSERT, UPDATE, DELETE, CREATE, ALTER, DROP, INDEX, REFERENCES
    ON propass.* TO 'propass_app'@'%';
