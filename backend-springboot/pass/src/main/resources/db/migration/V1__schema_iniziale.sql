-- Schema iniziale di ProPass (MySQL): tabelle account e password.
-- Allineato alle entity Account e Password. Hibernate lo controlla a ogni avvio (ddl-auto=validate).
-- Nomi delle colonne: quelli che Spring Boot ricava dai campi (creazioneAccount -> creazione_account).
-- Non modificare questo file dopo l'esecuzione: ogni cambio di schema va in un nuovo V2__...sql.

CREATE TABLE account (
    id                 BIGINT        NOT NULL AUTO_INCREMENT,
    username           VARCHAR(255)  NOT NULL,
    email              VARCHAR(255)  NOT NULL,
    password           VARCHAR(255)  NOT NULL,
    creazione_account  DATE          NOT NULL,
    CONSTRAINT pk_account PRIMARY KEY (id),
    CONSTRAINT uq_account_email UNIQUE (email)
) ENGINE = InnoDB DEFAULT CHARSET = utf8mb4;

-- link e note sono piu' larghi del default 255 delle entity: un URL con parametri o un
-- appunto superano facilmente i 255 caratteri e darebbero "Data too long" (errore 500 lato API).
CREATE TABLE password (
    id                  BIGINT         NOT NULL AUTO_INCREMENT,
    nome_password       VARCHAR(255)   NOT NULL,
    password            VARCHAR(255)   NOT NULL,
    link                VARCHAR(1000)  NOT NULL,
    username            VARCHAR(255)   NOT NULL,
    note                VARCHAR(1000),
    creazione_password  DATE           NOT NULL,
    account_id          BIGINT         NOT NULL,
    CONSTRAINT pk_password PRIMARY KEY (id),
    CONSTRAINT fk_password_account FOREIGN KEY (account_id) REFERENCES account (id),
    INDEX idx_password_account_id (account_id)
) ENGINE = InnoDB DEFAULT CHARSET = utf8mb4;
