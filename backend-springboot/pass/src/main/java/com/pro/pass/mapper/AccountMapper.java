package com.pro.pass.mapper;

import java.util.List;

import org.mapstruct.Mapper;
import org.mapstruct.Mapping;

import com.pro.pass.dto.AccountDTO;
import com.pro.pass.dto.AccountRequestDTO;
import com.pro.pass.entity.Account;

@Mapper (componentModel = "spring")
public interface AccountMapper {

    // L'email in attesa di conferma la aggiunge il controller, solo al proprietario.
    @Mapping (target = "emailInAttesa", ignore = true)
    AccountDTO toDTO(Account account);

    List<AccountDTO> toDTOList(List<Account> accounts);

    @Mapping (target = "id", ignore = true)
    @Mapping (target = "creazioneAccount", ignore = true)
    @Mapping (target = "avatarColore", ignore = true)
    @Mapping (target = "avatarVersione", ignore = true)
    @Mapping (target = "totpSegreto", ignore = true)
    @Mapping (target = "totpAttivo", ignore = true)
    @Mapping (target = "totpUltimoPasso", ignore = true)
    @Mapping (target = "emailVerificata", ignore = true)
    // Chiavi e parametri li scrive ChiaviService, dopo averli controllati.
    Account toEntity(AccountRequestDTO accountRequestDTO);
}