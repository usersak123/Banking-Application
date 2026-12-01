package com.example.bank.exception;

/** Base class for rules that REJECT a request. */
public abstract class BusinessException extends RuntimeException {
    private final String category;
    protected BusinessException(String category, String message) {
        super(message);
        this.category = category;
    }
    public String category() { return category; }
}
