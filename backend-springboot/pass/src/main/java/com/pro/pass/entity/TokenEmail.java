package com.pro.pass.entity;

import java.time.Instant;

import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

// Un link spedito per email. Si conserva solo l'impronta: chi legge il database non può usarlo.
@Entity
@Table (name = "token_email")
public class TokenEmail {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column (name = "accountId", nullable = false)
    private Long accountId;

    @Enumerated (EnumType.STRING)
    @JdbcTypeCode (SqlTypes.VARCHAR)
    @Column (name = "tipo", nullable = false, length = 20)
    private TipoToken tipo;

    @Column (name = "impronta", nullable = false, length = 64)
    private String impronta;

    // Solo per il cambio di email: l'indirizzo che si sta confermando.
    @Column (name = "nuovaEmail", length = 254)
    private String nuovaEmail;

    @Column (name = "scadeIl", nullable = false)
    private Instant scadeIl;

    protected TokenEmail() {
    }

    public TokenEmail(Long accountId, TipoToken tipo, String impronta, String nuovaEmail, Instant scadeIl) {
        this.accountId = accountId;
        this.tipo = tipo;
        this.impronta = impronta;
        this.nuovaEmail = nuovaEmail;
        this.scadeIl = scadeIl;
    }

    public Long getAccountId() {
        return accountId;
    }

    public String getImpronta() {
        return impronta;
    }

    public String getNuovaEmail() {
        return nuovaEmail;
    }

    public Instant getScadeIl() {
        return scadeIl;
    }
}
