package com.example.bank.exception;

public class InvalidTransactionException extends BusinessException {
    public InvalidTransactionException(String message) { super("INVALID_TRANSACTION", message); }
}
