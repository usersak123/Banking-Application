package com.example.bank.stats;

import com.example.bank.security.Masking;
import com.example.bank.transaction.TransactionQueryController;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

/** Numbers for the dashboard and the alerts screen. */
@RestController
@RequestMapping("/api")
@PreAuthorize("hasAnyRole('ADMIN','TELLER','AUDITOR')")
public class StatsController {

    private final JdbcClient db;

    public StatsController(JdbcClient db) {
        this.db = db;
    }

    /** Totals, success/failure split and daily volume for the last N days. */
    @GetMapping("/stats/summary")
    public Map<String, Object> summary(@RequestParam(defaultValue = "14") int days) {
        int capped = Math.max(1, Math.min(days, 365));
        Map<String, Object> totals = db.sql("""
                SELECT count(*) AS total,
                       count(*) FILTER (WHERE status = 'SUCCESS')  AS success,
                       count(*) FILTER (WHERE status = 'REJECTED') AS rejected,
                       count(*) FILTER (WHERE status = 'FAILED')   AS failed,
                       COALESCE(sum(amount) FILTER (WHERE status = 'SUCCESS'), 0) AS success_amount
                FROM bank_transaction""").query().singleRow();
        Map<String, Object> accounts = db.sql("""
                SELECT count(*) AS accounts,
                       count(*) FILTER (WHERE status = 'ACTIVE') AS active_accounts,
                       COALESCE(sum(balance), 0) AS total_balance
                FROM account""").query().singleRow();
        List<Map<String, Object>> daily = db.sql("""
                SELECT (created_at AT TIME ZONE 'UTC')::date AS day,
                       count(*) AS txn_count,
                       COALESCE(sum(amount) FILTER (WHERE status = 'SUCCESS'), 0) AS success_amount,
                       count(*) FILTER (WHERE status = 'SUCCESS') AS success_count,
                       count(*) FILTER (WHERE status <> 'SUCCESS') AS failed_count
                FROM bank_transaction
                WHERE created_at >= now() - (? * interval '1 day')
                GROUP BY 1 ORDER BY 1""").params(capped).query().listOfRows();
        Map<String, Object> result = new LinkedHashMap<>(totals);
        result.putAll(accounts);
        result.put("daily", daily);
        return result;
    }

    /** Flagged items: recent failures and rejections, very large transfers, and inactive accounts. */
    @GetMapping("/alerts")
    public Map<String, Object> alerts(@RequestParam(defaultValue = "100000") java.math.BigDecimal largeAmount,
                                      Authentication auth) {
        boolean mask = Masking.isAuditor(auth);
        List<Map<String, Object>> flagged = db.sql("""
                SELECT t.transaction_id, t.type, t.amount, t.status, t.created_at,
                       COALESCE(sa.account_no, t.requested_source)      AS source_account,
                       COALESCE(da.account_no, t.requested_destination) AS destination_account,
                       CASE WHEN t.status <> 'SUCCESS' THEN f.reason
                            ELSE 'Large amount' END AS flag_reason
                FROM bank_transaction t
                LEFT JOIN account sa ON sa.account_id = t.source_account_id
                LEFT JOIN account da ON da.account_id = t.destination_account_id
                LEFT JOIN failed_transaction f ON f.txn_id = t.id
                WHERE t.status <> 'SUCCESS' OR t.amount >= ?
                ORDER BY t.created_at DESC, t.id DESC
                LIMIT 50""").params(largeAmount).query().listOfRows();
        List<Map<String, Object>> inactive = db.sql("""
                SELECT account_no, balance, status FROM account
                WHERE status <> 'ACTIVE' ORDER BY account_no LIMIT 50""").query().listOfRows();
        Map<String, Object> result = new LinkedHashMap<>();
        result.put("flaggedTransactions", TransactionQueryController.maskAll(flagged, mask));
        result.put("inactiveAccounts", Masking.maskAccounts(inactive, mask));
        return result;
    }

    /** One account by number, so a screen can show the balance after a transaction. */
    @GetMapping("/accounts/{number}")
    public Map<String, Object> account(@org.springframework.web.bind.annotation.PathVariable String number,
                                       Authentication auth) {
        List<Map<String, Object>> rows = db.sql("SELECT account_no, balance, status FROM account WHERE account_no = ?")
                .params(number).query().listOfRows();
        if (rows.isEmpty()) {
            throw new org.springframework.web.server.ResponseStatusException(
                    org.springframework.http.HttpStatus.NOT_FOUND, "Account not found");
        }
        return Masking.maskAccounts(rows, Masking.isAuditor(auth)).get(0);
    }
}
