package com.pro.pass.dto;

import java.util.List;

public record CodiciRiservaDTO(List<String> codici) {
    @Override
    public String toString() {
        return "CodiciRiservaDTO[riservato]";
    }
}
