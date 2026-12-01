package com.example.bank.exception;

public class DuplicateTransactionException extends BusinessException {
    public DuplicateTransactionException(String message) { super("DUPLICATE_MISMATCH", message); }
}
