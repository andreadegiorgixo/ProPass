package com.pro.pass.entity;

import java.time.Instant;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;

// Una riga del registro: cosa è successo, quando e da dove. Mai nomi o contenuti delle password.
@Entity
@Table (name = "attivita")
public class Attivita {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column (name = "accountId", nullable = false)
    private Long accountId;

    @Enumerated (EnumType.STRING)
    @JdbcTypeCode (SqlTypes.VARCHAR)
    @Column (name = "tipo", nullable = false, length = 40)
    private TipoAttivita tipo;

    /** Id della password interessata, se c'è. */
    @Column (name = "riferimento")
    private Long riferimento;

    @Column (name = "quando", nullable = false)
    private Instant quando;

    @Column (name = "browser", nullable = false, length = 100)
    private String browser;

    @Column (name = "ip", nullable = false, length = 64)
    private String ip;

    protected Attivita() {
    }

    public Attivita(Long accountId, TipoAttivita tipo, Long riferimento, Instant quando, String browser, String ip) {
        this.accountId = accountId;
        this.tipo = tipo;
        this.riferimento = riferimento;
        this.quando = quando;
        this.browser = browser;
        this.ip = ip;
    }

    public Long getId() {
        return id;
    }

    public TipoAttivita getTipo() {
        return tipo;
    }

    public Long getRiferimento() {
        return riferimento;
    }

    public Instant getQuando() {
        return quando;
    }

    public String getBrowser() {
        return browser;
    }

    public String getIp() {
        return ip;
    }
}
