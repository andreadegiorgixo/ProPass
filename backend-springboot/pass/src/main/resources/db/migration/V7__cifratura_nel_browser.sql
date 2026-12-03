-- Cifratura nel browser: il server conserva solo blocchi cifrati e chiavi avvolte che non sa aprire.
-- Gli account gia' esistenti restano com'erano finche' il proprietario non completa la conversione.
-- Non modificare questo file dopo l'esecuzione: ogni cambio di schema va in un nuovo V8__...sql.

-- kdf_sale NULL = account non ancora convertito. La colonna password contiene l'hash della
-- chiave di accesso (account convertiti) o della password (account da convertire).
ALTER TABLE account
    ADD COLUMN kdf_sale               VARCHAR(32)   NULL,
    ADD COLUMN kdf_memoria            INT           NULL,
    ADD COLUMN kdf_iterazioni         INT           NULL,
    ADD COLUMN kdf_parallelismo       INT           NULL,
    ADD COLUMN chiave_vault           VARCHAR(255)  NULL,
    ADD COLUMN recupero_impronta      VARCHAR(255)  NULL,
    ADD COLUMN chiave_vault_recupero  VARCHAR(255)  NULL;

-- Una voce convertita ha uid e dati; tutti i campi in chiaro diventano NULL.
ALTER TABLE password
    ADD COLUMN uid   VARCHAR(36)  NULL,
    ADD COLUMN dati  MEDIUMTEXT   NULL,
    MODIFY COLUMN nome_password  VARCHAR(255)   NULL,
    MODIFY COLUMN password       VARCHAR(2000)  NULL,
    MODIFY COLUMN link           VARCHAR(1000)  NULL,
    MODIFY COLUMN username       VARCHAR(255)   NULL,
    ADD CONSTRAINT uq_password_uid UNIQUE (account_id, uid);

ALTER TABLE account_preferenza
    MODIFY COLUMN valore MEDIUMTEXT NOT NULL;
