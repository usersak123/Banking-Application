package com.example.bank.transaction;

public record TxResult(String transactionId, String status, boolean duplicate) {}
