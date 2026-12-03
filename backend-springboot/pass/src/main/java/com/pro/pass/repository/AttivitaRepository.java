package com.pro.pass.repository;

import java.time.Instant;
import java.util.List;

import org.springframework.data.domain.Limit;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import com.pro.pass.entity.Attivita;

public interface AttivitaRepository extends JpaRepository<Attivita, Long> {
    List<Attivita> findByAccountIdOrderByQuandoDescIdDesc(Long accountId, Limit limite);

    @Modifying
    @Query ("delete from Attivita a where a.quando < :limite")
    void cancellaPrimaDi(@Param ("limite") Instant limite);
}
