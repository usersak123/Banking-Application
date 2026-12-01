package com.example.bank.transaction;

import jakarta.validation.constraints.*;
import java.math.BigDecimal;

public record TxRequest(
        @NotBlank @Pattern(regexp = "[A-Za-z0-9-]{1,40}") String transactionId,
        @NotNull TxType type,
        @Size(max = 20) String sourceAccount,
        @Size(max = 20) String destinationAccount,
        @NotNull @Digits(integer = 15, fraction = 2) BigDecimal amount) {
}
