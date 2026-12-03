package com.pro.pass.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

// La foto del profilo (sempre PNG quadrato, rielaborato dal server). Al massimo una per account:
// la chiave primaria è l'id dell'account.
@Entity
@Table (name = "avatar")
public class Avatar {

    @Id
    @Column (name = "accountId")
    private Long accountId;

    @Column (name = "immagine", nullable = false, columnDefinition = "mediumblob")
    private byte[] immagine;

    // ----------------------- COSTRUTTORI -----------------------

    public Avatar() {}

    public Avatar(Long accountId, byte[] immagine) {
        this.accountId = accountId;
        this.immagine = immagine;
    }

    // ----------------------- GETTER & SETTER -----------------------

    public Long getAccountId() {
        return accountId;
    }

    public void setAccountId(Long accountId) {
        this.accountId = accountId;
    }

    public byte[] getImmagine() {
        return immagine;
    }

    public void setImmagine(byte[] immagine) {
        this.immagine = immagine;
    }
}
