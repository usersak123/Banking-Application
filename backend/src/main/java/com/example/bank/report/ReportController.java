package com.example.bank.report;

import com.example.bank.security.Masking;
import java.util.List;
import java.util.Map;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

/** The five reports from the assignment. Only ADMIN and AUDITOR may read them. */
@RestController
@RequestMapping("/api/reports")
@PreAuthorize("hasAnyRole('ADMIN','AUDITOR')")
public class ReportController {

    /** One row per account that took part in a transaction: the source side and the destination side. */
    private static final String LEGS = """
            (SELECT source_account_id AS account_id, amount, status
               FROM bank_transaction WHERE source_account_id IS NOT NULL
             UNION ALL
             SELECT destination_account_id, amount, status
               FROM bank_transaction WHERE destination_account_id IS NOT NULL)""";

    private final JdbcClient db;

    public ReportController(JdbcClient db) {
        this.db = db;
    }

    private List<Map<String, Object>> rows(String sql, Object... params) {
        var statement = db.sql(sql);
        if (params.length > 0) statement = statement.params(params);
        return statement.query().listOfRows();
    }

    /** 1. Top 10 accounts by number of successful transactions. A transfer counts for both its accounts. */
    @GetMapping("/top-accounts")
    public List<Map<String, Object>> topAccounts(Authentication auth) {
        var result = rows("""
                SELECT a.account_no, count(*) AS txn_count, sum(x.amount) AS total_amount
                FROM """ + LEGS + """
                 x
                JOIN account a ON a.account_id = x.account_id
                WHERE x.status = 'SUCCESS'
                GROUP BY a.account_id, a.account_no
                ORDER BY txn_count DESC, total_amount DESC
                LIMIT 10""");
        return Masking.maskAccounts(result, Masking.isAuditor(auth));
    }

    /** 2. Rejected and failed requests grouped by reason. */
    @GetMapping("/failures")
    public List<Map<String, Object>> failures() {
        return rows("""
                SELECT error_category, reason, count(*) AS txn_count
                FROM failed_transaction
                GROUP BY error_category, reason
                ORDER BY txn_count DESC""");
    }

    /** 3. Successful amount per day and type, for the last N days. */
    @GetMapping("/daily-amounts")
    public List<Map<String, Object>> dailyAmounts(@RequestParam(defaultValue = "30") int days) {
        int capped = Math.max(1, Math.min(days, 3650));
        return rows("""
                SELECT (created_at AT TIME ZONE 'UTC')::date AS day, type,
                       count(*) AS txn_count, sum(amount) AS total_amount
                FROM bank_transaction
                WHERE status = 'SUCCESS' AND created_at >= now() - (? * interval '1 day')
                GROUP BY 1, 2
                ORDER BY 1 DESC, 2""", capped);
    }

    /** 4. Accounts that took part in more than N requests, of any status. */
    @GetMapping("/busy-accounts")
    public List<Map<String, Object>> busyAccounts(@RequestParam(defaultValue = "5") int min, Authentication auth) {
        int n = Math.max(0, Math.min(min, 1_000_000));
        var result = rows("""
                SELECT a.account_no, count(*) AS txn_count
                FROM """ + LEGS + """
                 x
                JOIN account a ON a.account_id = x.account_id
                GROUP BY a.account_id, a.account_no
                HAVING count(*) > ?
                ORDER BY txn_count DESC
                LIMIT 100""", n);
        return Masking.maskAccounts(result, Masking.isAuditor(auth));
    }

    /** 5. History of every request that touched one of the customer's accounts, newest first. */
    @GetMapping("/customers/{customerId}/history")
    public List<Map<String, Object>> customerHistory(@PathVariable long customerId,
                                                     @RequestParam(defaultValue = "500") int limit) {
        int capped = Math.max(1, Math.min(limit, 5000));
        return rows("""
                SELECT t.transaction_id, t.type, t.amount, t.status, t.created_at
                FROM account a JOIN bank_transaction t ON t.source_account_id = a.account_id
                WHERE a.customer_id = ?
                UNION
                SELECT t.transaction_id, t.type, t.amount, t.status, t.created_at
                FROM account a JOIN bank_transaction t ON t.destination_account_id = a.account_id
                WHERE a.customer_id = ?
                ORDER BY created_at DESC
                LIMIT ?""", customerId, customerId, capped);
    }
}
