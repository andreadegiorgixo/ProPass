package com.pro.pass.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

// Un codice monouso per entrare senza il telefono. Si conserva solo l'impronta.
@Entity
@Table (name = "codice_riserva")
public class CodiceRiserva {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column (name = "accountId", nullable = false)
    private Long accountId;

    @Column (name = "impronta", nullable = false, length = 64)
    private String impronta;

    protected CodiceRiserva() {
    }

    public CodiceRiserva(Long accountId, String impronta) {
        this.accountId = accountId;
        this.impronta = impronta;
    }
}
