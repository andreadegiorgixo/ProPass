package com.pro.pass.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

// Un blocco di preferenze di un account, cifrato nel browser.
@Entity
@Table (name = "account_preferenza")
public class Preferenza {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column (name = "accountId", nullable = false)
    private Long accountId;

    @Column (name = "tipo", nullable = false, length = 20)
    private String tipo;

    @Column (name = "valore", nullable = false, columnDefinition = "MEDIUMTEXT")
    private String valore;

    protected Preferenza() {
    }

    public Preferenza(Long accountId, String tipo, String valore) {
        this.accountId = accountId;
        this.tipo = tipo;
        this.valore = valore;
    }

    public String getTipo() {
        return tipo;
    }

    public String getValore() {
        return valore;
    }

    public void setValore(String valore) {
        this.valore = valore;
    }
}
