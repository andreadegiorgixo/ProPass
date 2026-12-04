-- Immagine del profilo: colore dell'avatar e, facoltativa, una foto caricata dall'utente.
-- Non modificare questo file dopo l'esecuzione: ogni cambio di schema va in un nuovo V3__...sql.

-- avatar_versione e' NULL finche' non c'e' una foto; cambia a ogni caricamento (aggira la cache del browser).
ALTER TABLE account
    ADD COLUMN avatar_colore    VARCHAR(7) NOT NULL DEFAULT '#ffffff',
    ADD COLUMN avatar_versione  BIGINT     NULL;

-- La foto sta in una tabella a parte: cosi' i byte non vengono letti ogni volta che si carica l'account.
CREATE TABLE avatar (
    account_id  BIGINT      NOT NULL,
    immagine    MEDIUMBLOB  NOT NULL,
    CONSTRAINT pk_avatar PRIMARY KEY (account_id),
    CONSTRAINT fk_avatar_account FOREIGN KEY (account_id) REFERENCES account (id)
) ENGINE = InnoDB DEFAULT CHARSET = utf8mb4;
