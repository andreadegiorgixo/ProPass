-- Preferite, cartella, etichette, verifica in due passaggi, data dell'ultimo cambio password,
-- cestino, versione per i conflitti di modifica e cronologia delle password sostituite.
-- Non modificare questo file dopo l'esecuzione: ogni cambio di schema va in un nuovo V4__...sql.

-- La password si salva cifrata e in base64: 255 caratteri bastavano solo fino a 161 byte in chiaro.
ALTER TABLE password
    MODIFY COLUMN password          VARCHAR(2000) NOT NULL,
    ADD COLUMN preferita            BIT(1)        NOT NULL DEFAULT b'0',
    ADD COLUMN cartella             VARCHAR(100)  NULL,
    ADD COLUMN etichette            VARCHAR(2000) NULL,
    ADD COLUMN due_fattori          BIT(1)        NOT NULL DEFAULT b'0',
    -- NULL = mai cambiata: vale la data di creazione.
    ADD COLUMN password_cambiata_il DATE          NULL,
    -- NULL = non e' nel cestino.
    ADD COLUMN eliminata_il         DATETIME(6)   NULL,
    ADD COLUMN versione             BIGINT        NOT NULL DEFAULT 0;

CREATE TABLE password_storico (
    id             BIGINT        NOT NULL AUTO_INCREMENT,
    password_id    BIGINT        NOT NULL,
    password       VARCHAR(2000) NOT NULL,
    sostituita_il  DATETIME(6)   NOT NULL,
    CONSTRAINT pk_password_storico PRIMARY KEY (id),
    CONSTRAINT fk_password_storico_password FOREIGN KEY (password_id) REFERENCES password (id) ON DELETE CASCADE,
    INDEX idx_password_storico_password_id (password_id)
) ENGINE = InnoDB DEFAULT CHARSET = utf8mb4;
