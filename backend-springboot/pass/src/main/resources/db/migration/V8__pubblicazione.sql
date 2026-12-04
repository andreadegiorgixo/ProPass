-- Verifica dell'email, accettazione dei termini e cancellazioni a cascata.
ALTER TABLE account
    ADD COLUMN email_verificata      BIT(1)      NOT NULL DEFAULT b'0',
    ADD COLUMN termini_versione      VARCHAR(20) NULL,
    ADD COLUMN termini_accettati_il  DATETIME(6) NULL;

-- Chi era già registrato resta valido: senza questo verrebbe eliminato come account mai confermato.
UPDATE account SET email_verificata = b'1', email = LOWER(TRIM(email));

-- Link spediti per email (verifica dell'indirizzo, cambio email). Si conserva solo l'impronta.
CREATE TABLE token_email (
    id           BIGINT        NOT NULL AUTO_INCREMENT,
    account_id   BIGINT        NOT NULL,
    tipo         VARCHAR(20)   NOT NULL,
    impronta     VARCHAR(64)   NOT NULL,
    nuova_email  VARCHAR(254)  NULL,
    scade_il     DATETIME(6)   NOT NULL,
    CONSTRAINT pk_token_email PRIMARY KEY (id),
    CONSTRAINT uq_token_email_impronta UNIQUE (impronta),
    CONSTRAINT uq_token_email_account_tipo UNIQUE (account_id, tipo),
    CONSTRAINT fk_token_email_account FOREIGN KEY (account_id) REFERENCES account (id) ON DELETE CASCADE
) ENGINE = InnoDB DEFAULT CHARSET = utf8mb4;

-- Eliminando un account spariscono anche password e foto. Due passaggi: MySQL non riusa il nome nello stesso ALTER.
ALTER TABLE password DROP FOREIGN KEY fk_password_account;
ALTER TABLE password
    ADD CONSTRAINT fk_password_account FOREIGN KEY (account_id) REFERENCES account (id) ON DELETE CASCADE;
ALTER TABLE avatar DROP FOREIGN KEY fk_avatar_account;
ALTER TABLE avatar
    ADD CONSTRAINT fk_avatar_account FOREIGN KEY (account_id) REFERENCES account (id) ON DELETE CASCADE;

CREATE INDEX idx_password_eliminata_il ON password (eliminata_il);
CREATE INDEX idx_attivita_quando ON attivita (quando);
