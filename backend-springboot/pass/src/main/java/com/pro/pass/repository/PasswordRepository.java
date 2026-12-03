package com.pro.pass.repository;

import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import java.time.Instant;
import java.util.List;
import java.util.Optional;

import org.springframework.data.jpa.repository.JpaRepository;

import com.pro.pass.entity.Password;

// "IdAccountId" = campo idAccount della Password, poi id dell'Account: ogni ricerca è limitata a un account.
// "EliminataIlIsNull" = fuori dal cestino; "EliminataIlIsNotNull" = nel cestino.
// Per nome, username o link non si cerca più qui: il server vede solo blocchi cifrati.
public interface PasswordRepository extends JpaRepository<Password, Long> {
    Optional<Password> findByIdAndIdAccountIdAndEliminataIlIsNull(Long id, Long accountId);
    List<Password> findByIdAccountIdAndEliminataIlIsNullOrderByIdAsc(Long accountId);
    List<Password> findByIdAccountIdOrderByIdAsc(Long accountId);
    boolean existsByIdAccountIdAndUid(Long accountId, String uid);

    Optional<Password> findByIdAndIdAccountIdAndEliminataIlIsNotNull(Long id, Long accountId);
    List<Password> findByIdAccountIdAndEliminataIlIsNotNullOrderByEliminataIlDesc(Long accountId);
    List<Password> findByEliminataIlBefore(Instant limite);

    void deleteByIdAccountId(Long accountId);

    // Quanto spazio occupa un account (cestino compreso).
    long countByIdAccountId(Long accountId);

    @Query ("select coalesce(sum(length(p.dati)), 0) from Password p where p.idAccount.id = :accountId")
    long caratteriCifrati(@Param ("accountId") Long accountId);
}
