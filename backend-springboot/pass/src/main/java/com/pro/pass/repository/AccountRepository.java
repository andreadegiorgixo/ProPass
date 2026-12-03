package com.pro.pass.repository;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import com.pro.pass.entity.Account;

public interface AccountRepository extends JpaRepository<Account, Long> {
    Account findByEmail(String email);
    boolean existsByEmail(String email);

    // Il confronto sta nella query: due accessi contemporanei non possono usare lo stesso codice.
    @Modifying
    @Query ("update Account a set a.totpUltimoPasso = :passo "
            + "where a.id = :id and (a.totpUltimoPasso is null or a.totpUltimoPasso < :passo)")
    int avanzaPassoTotp(@Param ("id") Long id, @Param ("passo") long passo);

    // Un account mai confermato e senza più un link valido. Il database cancella anche ciò che gli appartiene.
    @Modifying
    @Query ("delete from Account a where a.emailVerificata = false and not exists "
            + "(select t.id from TokenEmail t where t.accountId = a.id)")
    void cancellaMaiConfermati();
}
