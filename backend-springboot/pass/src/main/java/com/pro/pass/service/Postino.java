package com.pro.pass.service;

import java.util.concurrent.ArrayBlockingQueue;
import java.util.concurrent.ThreadPoolExecutor;
import java.util.concurrent.TimeUnit;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.mail.MailException;
import org.springframework.mail.SimpleMailMessage;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.stereotype.Service;
import org.springframework.transaction.support.TransactionSynchronization;
import org.springframework.transaction.support.TransactionSynchronizationManager;

import com.pro.pass.config.ImpostazioniApp;

import jakarta.annotation.PreDestroy;

// Spedisce in disparte, dopo che i dati sono salvati: la risposta non aspetta il server di posta e il
// suo tempo non rivela se un'email è partita. Nei log non finiscono indirizzi né testi.
@Service
public class Postino {

    private static final Logger LOG = LoggerFactory.getLogger(Postino.class);

    private final ObjectProvider<JavaMailSender> posta;
    private final ImpostazioniApp app;
    private final ThreadPoolExecutor esecutore = new ThreadPoolExecutor(1, 1, 0, TimeUnit.SECONDS,
            new ArrayBlockingQueue<>(500),
            (lavoro, pool) -> LOG.error("Troppe email in coda: un messaggio è stato scartato"));

    public Postino(ObjectProvider<JavaMailSender> posta, ImpostazioniApp app) {
        this.posta = posta;
        this.app = app;
    }

    public void spedisci(String destinatario, String oggetto, String testo) {
        JavaMailSender mittente = posta.getIfAvailable();
        if (mittente == null) {
            LOG.warn("Posta non configurata: messaggio non spedito ({})", oggetto);
            return;
        }
        SimpleMailMessage messaggio = new SimpleMailMessage();
        messaggio.setFrom(app.email().mittente());
        messaggio.setTo(destinatario);
        messaggio.setSubject(oggetto);
        messaggio.setText(testo);
        Runnable invio = () -> {
            try {
                mittente.send(messaggio);
            } catch (MailException e) {
                // Solo il tipo: il messaggio dell'errore può contenere l'indirizzo.
                LOG.error("Invio di un'email non riuscito: {}", e.getClass().getSimpleName());
            }
        };
        if (TransactionSynchronizationManager.isSynchronizationActive()) {
            TransactionSynchronizationManager.registerSynchronization(new TransactionSynchronization() {
                @Override
                public void afterCommit() {
                    esecutore.execute(invio);
                }
            });
        } else {
            esecutore.execute(invio);
        }
    }

    @PreDestroy
    void chiudi() throws InterruptedException {
        esecutore.shutdown();
        esecutore.awaitTermination(10, TimeUnit.SECONDS);
    }
}
