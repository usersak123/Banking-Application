package com.example.bank.account;

import com.example.bank.security.Masking;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import java.security.Principal;
import java.util.List;
import java.util.Map;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;

@RestController
@RequestMapping("/api")
public class AccountController {
    private static final Logger log = LoggerFactory.getLogger(AccountController.class);

    public record NewCustomer(
            @NotBlank @Size(max = 100) String name,
            @NotBlank @Email @Size(max = 150) String email) {}

    /** Numbers starting with SIM are reserved for the load simulator. */
    public record NewAccount(
            @NotNull Long customerId,
            @NotBlank @Pattern(regexp = "(?!SIM)[A-Z0-9]{4,20}") String accountNo) {}

    private final JdbcClient db;

    public AccountController(JdbcClient db) {
        this.db = db;
    }

    @GetMapping("/accounts")
    @PreAuthorize("hasAnyRole('ADMIN','TELLER','AUDITOR')")
    public List<Map<String, Object>> list(@RequestParam(defaultValue = "50") int limit, Authentication auth) {
        int capped = Math.max(1, Math.min(limit, 200));
        List<Map<String, Object>> rows = db
                .sql("SELECT account_no, balance, status FROM account ORDER BY account_no LIMIT ?")
                .params(capped).query().listOfRows();
        return Masking.maskAccounts(rows, Masking.isAuditor(auth));
    }

    @PostMapping("/customers")
    @PreAuthorize("hasRole('ADMIN')")
    @ResponseStatus(HttpStatus.CREATED)
    public Map<String, Object> createCustomer(@Valid @RequestBody NewCustomer body, Principal principal) {
        long id = db.sql("INSERT INTO customer(name, email) VALUES (?, ?) RETURNING customer_id")
                .params(body.name(), body.email()).query(Long.class).single();
        log.info("customer created customerId={} by={}", id, principal.getName());
        return Map.of("customerId", id);
    }

    /** New accounts start at zero. Money enters only through a DEPOSIT, so it is always on record. */
    @PostMapping("/accounts")
    @PreAuthorize("hasRole('ADMIN')")
    @ResponseStatus(HttpStatus.CREATED)
    public Map<String, Object> createAccount(@Valid @RequestBody NewAccount body, Principal principal) {
        long id = db.sql("INSERT INTO account(customer_id, account_no) VALUES (?, ?) RETURNING account_id")
                .params(body.customerId(), body.accountNo()).query(Long.class).single();
        log.info("account created account={} by={}", Masking.account(body.accountNo()), principal.getName());
        return Map.of("accountId", id);
    }

    @PatchMapping("/accounts/{number}/status/{status}")
    @PreAuthorize("hasRole('ADMIN')")
    public void changeStatus(@PathVariable String number, @PathVariable String status, Principal principal) {
        if (!status.equals("ACTIVE") && !status.equals("INACTIVE")) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Status must be ACTIVE or INACTIVE");
        }
        int rows = db.sql("UPDATE account SET status = ? WHERE account_no = ?").params(status, number).update();
        if (rows == 0) throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Account not found");
        log.info("account status changed account={} status={} by={}", Masking.account(number), status, principal.getName());
    }
}
