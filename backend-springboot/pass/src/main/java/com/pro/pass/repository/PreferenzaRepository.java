package com.pro.pass.repository;

import java.util.List;
import java.util.Optional;

import org.springframework.data.jpa.repository.JpaRepository;

import com.pro.pass.entity.Preferenza;

public interface PreferenzaRepository extends JpaRepository<Preferenza, Long> {
    List<Preferenza> findByAccountId(Long accountId);
    Optional<Preferenza> findByAccountIdAndTipo(Long accountId, String tipo);
}
