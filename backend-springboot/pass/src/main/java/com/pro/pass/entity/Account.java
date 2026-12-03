package com.pro.pass.entity;

import java.time.Instant;
import java.time.LocalDate;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

@Entity
@Table (name = "account")
public class Account {
    
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    
    @Column (name = "username", nullable = false, unique = false)
    private String username;

    @Column (name = "email", nullable = false, unique = true)
    private String email;

    @Column (name = "password", nullable = false, unique = false)
    private String password;

    @Column (name = "emailVerificata", nullable = false)
    private boolean emailVerificata;

    @Column (name = "terminiVersione", length = 20)
    private String terminiVersione;

    @Column (name = "terminiAccettatiIl")
    private Instant terminiAccettatiIl;

    @Column (name = "creazioneAccount", nullable = false, unique = false)
    private LocalDate creazioneAccount;

    // Colore di sfondo dell'avatar, "#rrggbb". Bianco finché l'utente non ne sceglie un altro.
    @Column (name = "avatarColore", nullable = false, length = 7)
    private String avatarColore = "#ffffff";

    // NULL = nessuna foto (si mostra l'iniziale). Cambia a ogni caricamento.
    @Column (name = "avatarVersione")
    private Long avatarVersione;

    // ----------------------- CIFRATURA NEL BROWSER -----------------------
    // kdfSale vuoto = account nato prima, ancora da convertire.

    @Column (name = "kdfSale", length = 32)
    private String kdfSale;

    @Column (name = "kdfMemoria")
    private Integer kdfMemoria;

    @Column (name = "kdfIterazioni")
    private Integer kdfIterazioni;

    @Column (name = "kdfParallelismo")
    private Integer kdfParallelismo;

    // La chiave del vault, avvolta con la password principale: il server non può aprirla.
    @Column (name = "chiaveVault")
    private String chiaveVault;

    @Column (name = "recuperoImpronta")
    private String recuperoImpronta;

    // La stessa chiave, avvolta con la chiave di recupero.
    @Column (name = "chiaveVaultRecupero")
    private String chiaveVaultRecupero;

    // Verifica in due passaggi: il segreto è cifrato con la chiave del server.
    @Column (name = "totpSegreto")
    private String totpSegreto;

    @Column (name = "totpAttivo", nullable = false)
    private boolean totpAttivo;

    @Column (name = "totpUltimoPasso")
    private Long totpUltimoPasso;

    // ----------------------- COSTRUTTORI -----------------------

    public Account(Long id, String username, String email, String password, LocalDate creazioneAccount) {
        this.id = id;
        this.username = username;
        this.email = email;
        this.password = password;
        this.creazioneAccount = creazioneAccount;
    }

    public Account() {}

    // ----------------------- GETTER & SETTER -----------------------

    public Long getId() {
        return id;
    }

    public void setId(Long id) {
        this.id = id;
    }

    public String getUsername() {
        return username;
    }

    public void setUsername(String username) {
        this.username = username;
    }

    public String getEmail() {
        return email;
    }

    public void setEmail(String email) {
        this.email = email;
    }

    public boolean isEmailVerificata() {
        return emailVerificata;
    }

    public void setEmailVerificata(boolean emailVerificata) {
        this.emailVerificata = emailVerificata;
    }

    public String getTerminiVersione() {
        return terminiVersione;
    }

    public void accettaTermini(String versione, Instant quando) {
        this.terminiVersione = versione;
        this.terminiAccettatiIl = quando;
    }

    public String getPassword() {
        return password;
    }

    public void setPassword(String password) {
        this.password = password;
    }

    public LocalDate getCreazioneAccount() {
        return creazioneAccount;
    }

    public void setCreazioneAccount(LocalDate creazioneAccount) {
        this.creazioneAccount = creazioneAccount;
    }

    public String getAvatarColore() {
        return avatarColore;
    }

    public void setAvatarColore(String avatarColore) {
        this.avatarColore = avatarColore;
    }

    public Long getAvatarVersione() {
        return avatarVersione;
    }

    public void setAvatarVersione(Long avatarVersione) {
        this.avatarVersione = avatarVersione;
    }

    public String getTotpSegreto() {
        return totpSegreto;
    }

    public void setTotpSegreto(String totpSegreto) {
        this.totpSegreto = totpSegreto;
    }

    public boolean isTotpAttivo() {
        return totpAttivo;
    }

    public void setTotpAttivo(boolean totpAttivo) {
        this.totpAttivo = totpAttivo;
    }

    public Long getTotpUltimoPasso() {
        return totpUltimoPasso;
    }

    public void setTotpUltimoPasso(Long totpUltimoPasso) {
        this.totpUltimoPasso = totpUltimoPasso;
    }

    public boolean isCifrato() {
        return kdfSale != null;
    }

    public String getKdfSale() {
        return kdfSale;
    }

    public Integer getKdfMemoria() {
        return kdfMemoria;
    }

    public Integer getKdfIterazioni() {
        return kdfIterazioni;
    }

    public Integer getKdfParallelismo() {
        return kdfParallelismo;
    }

    public String getChiaveVault() {
        return chiaveVault;
    }

    public String getRecuperoImpronta() {
        return recuperoImpronta;
    }

    public String getChiaveVaultRecupero() {
        return chiaveVaultRecupero;
    }

    public void setChiavi(String sale, int memoria, int iterazioni, int parallelismo, String chiaveVault) {
        this.kdfSale = sale;
        this.kdfMemoria = memoria;
        this.kdfIterazioni = iterazioni;
        this.kdfParallelismo = parallelismo;
        this.chiaveVault = chiaveVault;
    }

    public void setRecupero(String impronta, String chiaveVaultRecupero) {
        this.recuperoImpronta = impronta;
        this.chiaveVaultRecupero = chiaveVaultRecupero;
    }
}
