package com.pro.pass.repository;

import java.time.Instant;
import java.util.Optional;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import com.pro.pass.entity.TipoToken;
import com.pro.pass.entity.TokenEmail;

public interface TokenEmailRepository extends JpaRepository<TokenEmail, Long> {
    Optional<TokenEmail> findByAccountIdAndTipo(Long accountId, TipoToken tipo);

    @Modifying (flushAutomatically = true)
    @Query ("delete from TokenEmail t where t.accountId = :accountId and t.tipo = :tipo")
    void cancella(@Param ("accountId") Long accountId, @Param ("tipo") TipoToken tipo);

    @Modifying
    @Query ("delete from TokenEmail t where t.scadeIl < :limite")
    void cancellaScaduti(@Param ("limite") Instant limite);
}
