package com.example.bank.exception;

public class InactiveAccountException extends BusinessException {
    public InactiveAccountException(String message) { super("INACTIVE_ACCOUNT", message); }
}
