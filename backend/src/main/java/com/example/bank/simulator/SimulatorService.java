package com.example.bank.simulator;

import com.example.bank.transaction.TransactionService;
import com.example.bank.transaction.TxRequest;
import com.example.bank.transaction.TxResult;
import java.math.BigDecimal;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.concurrent.atomic.AtomicBoolean;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;

/** Load test. Exists only when app.simulator.enabled=true. */
@Service
@ConditionalOnProperty(name = "app.simulator.enabled", havingValue = "true")
public class SimulatorService {
    private static final int ACCOUNTS = 1000;
    private static final BigDecimal OPENING_BALANCE = new BigDecimal("100000.00");

    private final JdbcClient db;
    private final TransactionService service;
    private final AtomicBoolean running = new AtomicBoolean(false);

    public SimulatorService(JdbcClient db, TransactionService service) {
        this.db = db;
        this.service = service;
    }

    public Map<String, Object> run(int workers, int count) throws InterruptedException {
        if (!running.compareAndSet(false, true)) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "A run is already in progress");
        }
        try {
            ensureAccounts();
            String runId = Long.toString(System.currentTimeMillis(), 36);
            List<TxRequest> work = Workload.generate(runId, count, ACCOUNTS, 42L);

            BigDecimal before = totalBalance();
            ParallelRunner.Outcome outcome = ParallelRunner.execute(work, workers, request -> {
                TxResult result = service.process(request, "simulator");
                return result.duplicate() ? "DUPLICATE" : result.status();
            });
            BigDecimal after = totalBalance();

            // Money check: the final total must equal the start total plus deposits minus withdrawals.
            String prefix = "SIM-" + runId + "-%";
            BigDecimal deposits = successfulTotal("DEPOSIT", prefix);
            BigDecimal withdrawals = successfulTotal("WITHDRAWAL", prefix);
            BigDecimal expected = before.add(deposits).subtract(withdrawals);
            long negative = db.sql("SELECT count(*) FROM account WHERE account_no LIKE 'SIM%' AND balance < 0")
                    .query(Long.class).single();

            Map<String, Object> latency = new LinkedHashMap<>();
            latency.put("p50", round(outcome.percentileMillis(0.50)));
            latency.put("p95", round(outcome.percentileMillis(0.95)));
            latency.put("p99", round(outcome.percentileMillis(0.99)));
            latency.put("max", round(outcome.percentileMillis(1.0)));

            Map<String, Object> reconciliation = new LinkedHashMap<>();
            reconciliation.put("ok", after.compareTo(expected) == 0 && negative == 0);
            reconciliation.put("balanceBefore", before);
            reconciliation.put("expected", expected);
            reconciliation.put("actual", after);
            reconciliation.put("negativeBalances", negative);

            Map<String, Object> response = new LinkedHashMap<>();
            response.put("workers", workers);
            response.put("requests", count);
            response.put("seconds", round(outcome.seconds()));
            response.put("tps", round(count / outcome.seconds()));
            response.put("counts", outcome.counts());
            response.put("latencyMs", latency);
            response.put("reconciliation", reconciliation);
            return response;
        } finally {
            running.set(false);
        }
    }

    /** 100 test customers with 10 accounts each. Does nothing for those that already exist. */
    private void ensureAccounts() {
        db.sql("""
                INSERT INTO customer(name, email)
                SELECT 'Simulator ' || g, 'sim' || lpad(g::text, 3, '0') || '@example.com'
                FROM generate_series(1, 100) AS g
                ON CONFLICT (email) DO NOTHING""").update();
        db.sql("""
                INSERT INTO account(customer_id, account_no, balance)
                SELECT c.customer_id, 'SIM' || lpad(g::text, 5, '0'), ?
                FROM generate_series(1, ?) AS g
                JOIN customer c ON c.email = 'sim' || lpad((((g - 1) % 100) + 1)::text, 3, '0') || '@example.com'
                ON CONFLICT (account_no) DO NOTHING""").params(OPENING_BALANCE, ACCOUNTS).update();
    }

    private BigDecimal totalBalance() {
        return db.sql("SELECT coalesce(sum(balance), 0) FROM account WHERE account_no LIKE 'SIM%'")
                .query(BigDecimal.class).single();
    }

    private BigDecimal successfulTotal(String type, String idPattern) {
        return db.sql("""
                SELECT coalesce(sum(amount), 0) FROM bank_transaction
                WHERE type = ? AND status = 'SUCCESS' AND transaction_id LIKE ?""")
                .params(type, idPattern).query(BigDecimal.class).single();
    }

    private static double round(double value) {
        return Math.round(value * 100.0) / 100.0;
    }
}
