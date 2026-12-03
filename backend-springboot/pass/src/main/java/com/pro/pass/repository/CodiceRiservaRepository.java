package com.pro.pass.repository;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import com.pro.pass.entity.CodiceRiserva;

public interface CodiceRiservaRepository extends JpaRepository<CodiceRiserva, Long> {
    long countByAccountId(Long accountId);

    // Cancellare e contare in un colpo solo: lo stesso codice non può valere due volte.
    @Modifying
    @Query ("delete from CodiceRiserva c where c.accountId = :accountId and c.impronta = :impronta")
    int consuma(@Param ("accountId") Long accountId, @Param ("impronta") String impronta);

    @Modifying
    @Query ("delete from CodiceRiserva c where c.accountId = :accountId")
    void cancellaTutti(@Param ("accountId") Long accountId);
}
