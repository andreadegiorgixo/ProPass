package com.pro.pass.entity;

import java.util.ArrayList;
import java.util.List;

import jakarta.persistence.AttributeConverter;
import jakarta.persistence.Converter;

// Le etichette stanno in una sola colonna, una per riga: il service toglie gli "a capo" dal testo.
@Converter
public class EtichetteConverter implements AttributeConverter<List<String>, String> {

    @Override
    public String convertToDatabaseColumn(List<String> etichette) {
        return etichette == null || etichette.isEmpty() ? null : String.join("\n", etichette);
    }

    @Override
    public List<String> convertToEntityAttribute(String colonna) {
        return colonna == null || colonna.isEmpty() ? new ArrayList<>() : new ArrayList<>(List.of(colonna.split("\n")));
    }
}
