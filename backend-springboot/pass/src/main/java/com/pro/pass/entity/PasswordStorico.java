package com.pro.pass.entity;

import java.time.Instant;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.FetchType;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.Table;

// Cronologia di prima della cifratura nel browser: serve solo alla conversione. Oggi sta dentro i dati cifrati.
@Entity
@Table (name = "password_storico")
public class PasswordStorico {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne (fetch = FetchType.LAZY, optional = false)
    @JoinColumn (name = "password_id", nullable = false)
    private Password voce;

    @Column (name = "password", nullable = false, length = 2000)
    private String password;

    @Column (name = "sostituitaIl", nullable = false)
    private Instant sostituitaIl;

    protected PasswordStorico() {
    }

    public String getPassword() {
        return password;
    }

    public Instant getSostituitaIl() {
        return sostituitaIl;
    }
}
