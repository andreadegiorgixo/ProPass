package com.pro.pass.entity;

import java.time.Instant;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.List;

import jakarta.persistence.CascadeType;
import jakarta.persistence.Column;
import jakarta.persistence.Convert;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.OneToMany;
import jakarta.persistence.OrderBy;
import jakarta.persistence.Table;
import jakarta.persistence.Version;

@Entity
@Table (name = "password")
public class Password {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @JoinColumn (name = "account_id", nullable = false)
    @ManyToOne
    private Account idAccount;

    // Identificativo scelto dal browser, legato alla cifratura dei dati.
    @Column (name = "uid", length = 36)
    private String uid;

    // Il contenuto della voce, cifrato nel browser ("iv.ct").
    @Column (name = "dati", columnDefinition = "MEDIUMTEXT")
    private String dati;

    @Column (name = "creazionePassword", nullable = false)
    private LocalDate creazionePassword;

    // NULL = non è nel cestino.
    @Column (name = "eliminataIl")
    private Instant eliminataIl;

    // Due modifiche partite dalla stessa versione non si sovrascrivono a vicenda.
    @Version
    @Column (name = "versione", nullable = false)
    private long versione;

    // ----------------------- CAMPI DI PRIMA DELLA CIFRATURA NEL BROWSER -----------------------
    // Servono solo a convertire gli account esistenti; per ogni voce convertita sono vuoti.

    @Column (name = "nomePassword")
    private String nomePassword;

    @Column (name = "password", length = 2000)
    private String password;

    @Column (name = "link")
    private String link;

    @Column (name = "username")
    private String username;

    @Column (name = "note")
    private String note;

    @Column (name = "preferita", nullable = false)
    private boolean preferita;

    @Column (name = "cartella", length = 100)
    private String cartella;

    @Convert (converter = EtichetteConverter.class)
    @Column (name = "etichette", length = 2000)
    private List<String> etichette = new ArrayList<>();

    @Column (name = "dueFattori", nullable = false)
    private boolean dueFattori;

    @Column (name = "passwordCambiataIl")
    private LocalDate passwordCambiataIl;

    @Column (name = "violazioni")
    private Long violazioni;

    @OneToMany (mappedBy = "voce", cascade = CascadeType.ALL, orphanRemoval = true)
    @OrderBy ("sostituitaIl desc, id desc")
    private List<PasswordStorico> storico = new ArrayList<>();

    // ----------------------- COSTRUTTORI -----------------------

    protected Password() {
    }

    public Password(Account idAccount, String uid, String dati, LocalDate creazionePassword) {
        this.idAccount = idAccount;
        this.uid = uid;
        this.dati = dati;
        this.creazionePassword = creazionePassword;
    }

    // ----------------------- GETTER & SETTER -----------------------

    public Long getId() {
        return id;
    }

    public Account getIdAccount() {
        return idAccount;
    }

    public String getUid() {
        return uid;
    }

    public String getDati() {
        return dati;
    }

    public void setDati(String dati) {
        this.dati = dati;
    }

    public LocalDate getCreazionePassword() {
        return creazionePassword;
    }

    public Instant getEliminataIl() {
        return eliminataIl;
    }

    public void setEliminataIl(Instant eliminataIl) {
        this.eliminataIl = eliminataIl;
    }

    public long getVersione() {
        return versione;
    }

    public String getNomePassword() {
        return nomePassword;
    }

    public String getPassword() {
        return password;
    }

    public String getLink() {
        return link;
    }

    public String getUsername() {
        return username;
    }

    public String getNote() {
        return note;
    }

    public boolean isPreferita() {
        return preferita;
    }

    public String getCartella() {
        return cartella;
    }

    public List<String> getEtichette() {
        return etichette;
    }

    public boolean isDueFattori() {
        return dueFattori;
    }

    public LocalDate getPasswordCambiataIl() {
        return passwordCambiataIl;
    }

    public List<PasswordStorico> getStorico() {
        return storico;
    }

    // ----------------------- CONVERSIONE -----------------------

    // Da qui in poi la voce esiste solo cifrata: ogni traccia leggibile viene cancellata.
    public void convertita(String uid, String dati) {
        this.uid = uid;
        this.dati = dati;
        nomePassword = null;
        password = null;
        link = null;
        username = null;
        note = null;
        preferita = false;
        cartella = null;
        etichette = new ArrayList<>();
        dueFattori = false;
        passwordCambiataIl = null;
        violazioni = null;
        storico.clear();
    }
}
