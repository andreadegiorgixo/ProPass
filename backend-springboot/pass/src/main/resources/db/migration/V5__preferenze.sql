-- Preferenze dell'account: impostazioni dell'interfaccia e regole di generazione, in JSON.
-- Non modificare questo file dopo l'esecuzione: ogni cambio di schema va in un nuovo V6__...sql.

CREATE TABLE account_preferenza (
    id          BIGINT       NOT NULL AUTO_INCREMENT,
    account_id  BIGINT       NOT NULL,
    tipo        VARCHAR(20)  NOT NULL,
    valore      TEXT         NOT NULL,
    CONSTRAINT pk_account_preferenza PRIMARY KEY (id),
    CONSTRAINT uq_account_preferenza UNIQUE (account_id, tipo),
    CONSTRAINT fk_account_preferenza_account FOREIGN KEY (account_id) REFERENCES account (id) ON DELETE CASCADE
) ENGINE = InnoDB DEFAULT CHARSET = utf8mb4;
