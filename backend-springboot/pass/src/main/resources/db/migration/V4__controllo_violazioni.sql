-- Esito del controllo delle violazioni (Pwned Passwords), fatto dal browser.
-- Non modificare questo file dopo l'esecuzione: ogni cambio di schema va in un nuovo V5__...sql.

-- NULL = mai controllata, oppure cambiata dopo l'ultimo controllo; 0 = non trovata.
ALTER TABLE password
    ADD COLUMN violazioni BIGINT NULL;

ALTER TABLE account
    ADD COLUMN violazioni_controllate_il DATETIME(6) NULL;
