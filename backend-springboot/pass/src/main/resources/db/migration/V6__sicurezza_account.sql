-- Verifica in due passaggi (TOTP), codici di riserva e registro delle attivita'.
-- Non modificare questo file dopo l'esecuzione: ogni cambio di schema va in un nuovo V7__...sql.

-- Il segreto TOTP e' cifrato con la chiave del server. Finche' totp_attivo e' falso e' solo "in preparazione".
-- totp_ultimo_passo impedisce di riusare un codice gia' accettato.
ALTER TABLE account
    ADD COLUMN totp_segreto       VARCHAR(255)  NULL,
    ADD COLUMN totp_attivo        BIT(1)        NOT NULL DEFAULT b'0',
    ADD COLUMN totp_ultimo_passo  BIGINT        NULL;

CREATE TABLE codice_riserva (
    id          BIGINT       NOT NULL AUTO_INCREMENT,
    account_id  BIGINT       NOT NULL,
    impronta    VARCHAR(64)  NOT NULL,
    CONSTRAINT pk_codice_riserva PRIMARY KEY (id),
    CONSTRAINT fk_codice_riserva_account FOREIGN KEY (account_id) REFERENCES account (id) ON DELETE CASCADE,
    INDEX idx_codice_riserva_account (account_id)
) ENGINE = InnoDB DEFAULT CHARSET = utf8mb4;

CREATE TABLE attivita (
    id           BIGINT        NOT NULL AUTO_INCREMENT,
    account_id   BIGINT        NOT NULL,
    tipo         VARCHAR(40)   NOT NULL,
    riferimento  BIGINT        NULL,
    quando       DATETIME(6)   NOT NULL,
    browser      VARCHAR(100)  NOT NULL,
    ip           VARCHAR(64)   NOT NULL,
    CONSTRAINT pk_attivita PRIMARY KEY (id),
    CONSTRAINT fk_attivita_account FOREIGN KEY (account_id) REFERENCES account (id) ON DELETE CASCADE,
    INDEX idx_attivita_account_quando (account_id, quando)
) ENGINE = InnoDB DEFAULT CHARSET = utf8mb4;
