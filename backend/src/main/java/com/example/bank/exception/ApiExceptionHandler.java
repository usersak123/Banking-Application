package com.example.bank.exception;

import java.util.Map;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.dao.DuplicateKeyException;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestControllerAdvice;

@RestControllerAdvice
public class ApiExceptionHandler {

    @ExceptionHandler(DuplicateTransactionException.class)
    @ResponseStatus(HttpStatus.CONFLICT)
    Map<String, String> duplicateTransaction(DuplicateTransactionException e) {
        return Map.of("error", e.category(), "message", e.getMessage());
    }

    /** A UNIQUE rule was broken, for example an email or account number that already exists. */
    @ExceptionHandler(DuplicateKeyException.class)
    @ResponseStatus(HttpStatus.CONFLICT)
    Map<String, String> alreadyExists(DuplicateKeyException e) {
        return Map.of("error", "ALREADY_EXISTS", "message", "That value already exists");
    }

    /** Any other database rule, for example a customer id that does not exist. */
    @ExceptionHandler(DataIntegrityViolationException.class)
    @ResponseStatus(HttpStatus.BAD_REQUEST)
    Map<String, String> badReference(DataIntegrityViolationException e) {
        return Map.of("error", "INVALID_REFERENCE", "message", "The request refers to something that does not exist");
    }
}
