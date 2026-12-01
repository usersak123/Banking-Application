package com.example.bank.exception;

import java.util.Map;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;

@RestControllerAdvice
public class ApiExceptionHandler {
    @ExceptionHandler(DuplicateTransactionException.class)
    @ResponseStatus(HttpStatus.CONFLICT)
    Map<String, String> duplicate(DuplicateTransactionException e) {
        return Map.of("error", e.category(), "message", e.getMessage());
    }
}
