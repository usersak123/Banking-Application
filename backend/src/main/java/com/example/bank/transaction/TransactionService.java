package com.example.bank.transaction;

import com.example.bank.exception.*;
import java.math.BigDecimal;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.util.*;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.slf4j.MDC;
import org.springframework.dao.PessimisticLockingFailureException;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Service;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.support.TransactionTemplate;

@Service
public class TransactionService {
    private static final Logger log = LoggerFactory.getLogger(TransactionService.class);
    private static final int MAX_ATTEMPTS = 3;

    private final JdbcClient db;
    private final TransactionTemplate tx;

    public TransactionService(JdbcClient db, PlatformTransactionManager manager) {
        this.db = db;
        this.tx = new TransactionTemplate(manager);
    }

    private record Account(long id, String number, BigDecimal balance, String status) {}

    public TxResult process(TxRequest request, String user) {
        long start = System.nanoTime();
        MDC.put("transactionId", request.transactionId());
        MDC.put("operation", request.type().name());
        MDC.put("account", mask(request.sourceAccount() != null
                ? request.sourceAccount() : request.destinationAccount()));
        try {
            for (int attempt = 1; ; attempt++) {
                try {
                    TxResult result = tx.execute(s -> apply(request, user, start));
                    // Logged only after the commit has happened
                    log.info("result={} duplicate={} durationMs={}",
                            result.status(), result.duplicate(), millis(start));
                    return result;
                } catch (PessimisticLockingFailureException e) {
                    // Deadlock or lock timeout: everything was rolled back, so retry is safe
                    if (attempt == MAX_ATTEMPTS) {
                        recordTechnicalFailure(request, user, start, "LOCK_FAILURE");
                        throw e;
                    }
                    log.warn("retrying after lock failure, attempt={}", attempt);
                }
            }
        } catch (DuplicateTransactionException e) {
            log.warn("result=REJECTED errorCategory={}", e.category());
            throw e;
        } catch (PessimisticLockingFailureException e) {
            throw e;
        } catch (RuntimeException e) {
            log.error("result=FAILED errorCategory=TECHNICAL", e);
            recordTechnicalFailure(request, user, start, "TECHNICAL");
            throw e;
        } finally {
            MDC.clear();
        }
    }

    /** Everything in this method is ONE database transaction. */
    private TxResult apply(TxRequest r, String user, long start) {
        db.sql("SET LOCAL lock_timeout = '3s'").update();

        // 1. Claim the id. The UNIQUE constraint makes this safe across threads.
        Optional<Long> claimed = claim(r, user, "PENDING");
        if (claimed.isEmpty()) {
            return duplicate(r);
        }
        long txnId = claimed.get();

        Long sourceId = null;
        Long destinationId = null;
        String status = "SUCCESS";
        try {
            validate(r);
            // 2. Lock accounts in a fixed order (by account number) to avoid deadlocks
            TreeSet<String> numbers = new TreeSet<>();
            if (r.sourceAccount() != null) numbers.add(r.sourceAccount());
            if (r.destinationAccount() != null) numbers.add(r.destinationAccount());
            Map<String, Account> locked = new HashMap<>();
            for (String number : numbers) locked.put(number, lock(number));

            Account source = locked.get(r.sourceAccount());
            Account destination = locked.get(r.destinationAccount());
            sourceId = source == null ? null : source.id();
            destinationId = destination == null ? null : destination.id();

            // 3. Check every rule BEFORE changing any balance
            for (Account a : locked.values()) {
                if (!a.status().equals("ACTIVE")) {
                    throw new InactiveAccountException("Account is not active");
                }
            }
            if (source != null && source.balance().compareTo(r.amount()) < 0) {
                throw new InsufficientBalanceException("Insufficient balance");
            }
            if (source != null) change(source.id(), r.amount().negate());
            if (destination != null) change(destination.id(), r.amount());
        } catch (BusinessException e) {
            status = "REJECTED";
            db.sql("INSERT INTO failed_transaction(txn_id, error_category, reason) VALUES (?,?,?)")
              .params(txnId, e.category(), e.getMessage()).update();
            log.warn("errorCategory={} reason={}", e.category(), e.getMessage());
        }

        db.sql("UPDATE bank_transaction SET status=?, source_account_id=?, destination_account_id=? WHERE id=?")
          .params(status, sourceId, destinationId, txnId).update();
        audit(txnId, status, start);
        return new TxResult(r.transactionId(), status, false);
    }

    private Optional<Long> claim(TxRequest r, String user, String status) {
        return db.sql("""
                INSERT INTO bank_transaction(transaction_id, type, amount, status,
                    requested_source, requested_destination, payload_hash, initiated_by)
                VALUES (?,?,?,?,?,?,?,?)
                ON CONFLICT (transaction_id) DO NOTHING
                RETURNING id""")
            .params(r.transactionId(), r.type().name(), r.amount(), status,
                    r.sourceAccount(), r.destinationAccount(), hash(r), user)
            .query(Long.class).optional();
    }

    private TxResult duplicate(TxRequest r) {
        return db.sql("SELECT id, status, payload_hash FROM bank_transaction WHERE transaction_id=?")
            .params(r.transactionId())
            .query((rs, n) -> {
                if (!rs.getString("payload_hash").equals(hash(r))) {
                    throw new DuplicateTransactionException("Transaction id reused with different details");
                }
                return new Object[] { rs.getLong("id"), rs.getString("status") };
            })
            .list().stream().findFirst()
            .map(row -> {
                audit((Long) row[0], "DUPLICATE", System.nanoTime());
                return new TxResult(r.transactionId(), (String) row[1], true);
            })
            .orElseThrow();
    }

    private void validate(TxRequest r) {
        if (r.amount().signum() <= 0) throw new InvalidTransactionException("Amount must be positive");
        boolean ok = switch (r.type()) {
            case DEPOSIT -> r.sourceAccount() == null && r.destinationAccount() != null;
            case WITHDRAWAL -> r.sourceAccount() != null && r.destinationAccount() == null;
            case TRANSFER -> r.sourceAccount() != null && r.destinationAccount() != null
                    && !r.sourceAccount().equals(r.destinationAccount());
        };
        if (!ok) throw new InvalidTransactionException("Wrong accounts for this transaction type");
    }

    private Account lock(String number) {
        return db.sql("SELECT account_id, account_no, balance, status FROM account WHERE account_no=? FOR UPDATE")
            .params(number)
            .query((rs, n) -> new Account(rs.getLong(1), rs.getString(2), rs.getBigDecimal(3), rs.getString(4)))
            .optional()
            .orElseThrow(() -> new AccountNotFoundException("Account not found"));
    }

    private void change(long accountId, BigDecimal delta) {
        db.sql("UPDATE account SET balance = balance + ? WHERE account_id = ?")
          .params(delta, accountId).update();
    }

    private void audit(long txnId, String outcome, long start) {
        db.sql("INSERT INTO transaction_audit(txn_id, outcome, thread_name, duration_ms) VALUES (?,?,?,?)")
          .params(txnId, outcome, Thread.currentThread().getName(), millis(start)).update();
    }

    private void recordTechnicalFailure(TxRequest r, String user, long start, String category) {
        try {
            tx.executeWithoutResult(s -> claim(r, user, "FAILED").ifPresent(id -> {
                db.sql("INSERT INTO failed_transaction(txn_id, error_category, reason) VALUES (?,?,?)")
                  .params(id, category, "Processing failed; no money moved").update();
                audit(id, "FAILED", start);
            }));
        } catch (RuntimeException e) {
            log.error("could not record failure", e);
        }
    }

    private static long millis(long start) { return (System.nanoTime() - start) / 1_000_000; }

    static String mask(String account) {
        if (account == null || account.length() < 4) return "****";
        return "****" + account.substring(account.length() - 4);
    }

    private static String hash(TxRequest r) {
        String text = String.join("|", r.type().name(), String.valueOf(r.sourceAccount()),
                String.valueOf(r.destinationAccount()), r.amount().stripTrailingZeros().toPlainString());
        try {
            return HexFormat.of().formatHex(
                    MessageDigest.getInstance("SHA-256").digest(text.getBytes(StandardCharsets.UTF_8)));
        } catch (NoSuchAlgorithmException e) {
            throw new IllegalStateException(e);
        }
    }
}
