package com.example.bank.transaction;

import jakarta.validation.Valid;
import java.security.Principal;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/transactions")
public class TransactionController {
    private final TransactionService service;
    public TransactionController(TransactionService service) { this.service = service; }

    @PostMapping
    @PreAuthorize("hasAnyRole('ADMIN','TELLER')")
    public TxResult create(@Valid @RequestBody TxRequest request, Principal principal) {
        return service.process(request, principal.getName());
    }
}
