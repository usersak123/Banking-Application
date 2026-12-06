package com.example.bank.transaction;

import com.example.bank.security.Masking;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;

/** Read-only views of transactions for the history screen. Everyone signed in may read; auditors get masked numbers. */
@RestController
@RequestMapping("/api/transactions")
@PreAuthorize("hasAnyRole('ADMIN','TELLER','AUDITOR')")
public class TransactionQueryController {

    private static final String SELECT = """
            SELECT t.transaction_id, t.type, t.amount, t.status,
                   COALESCE(sa.account_no, t.requested_source)      AS source_account,
                   COALESCE(da.account_no, t.requested_destination) AS destination_account,
                   t.initiated_by, t.created_at, f.error_category, f.reason
            FROM bank_transaction t
            LEFT JOIN account sa ON sa.account_id = t.source_account_id
            LEFT JOIN account da ON da.account_id = t.destination_account_id
            LEFT JOIN failed_transaction f ON f.txn_id = t.id
            """;

    private final JdbcClient db;

    public TransactionQueryController(JdbcClient db) {
        this.db = db;
    }

    /** Filters are all optional. Values are always passed as parameters, never glued into the SQL text. */
    @GetMapping
    public List<Map<String, Object>> list(@RequestParam(required = false) String status,
                                          @RequestParam(required = false) String type,
                                          @RequestParam(required = false) String account,
                                          @RequestParam(defaultValue = "50") int limit,
                                          Authentication auth) {
        StringBuilder where = new StringBuilder(" WHERE 1=1");
        List<Object> params = new ArrayList<>();
        if (status != null && !status.isBlank()) { where.append(" AND t.status = ?"); params.add(status.toUpperCase()); }
        if (type != null && !type.isBlank()) { where.append(" AND t.type = ?"); params.add(type.toUpperCase()); }
        if (account != null && !account.isBlank()) {
            where.append(" AND (sa.account_no = ? OR da.account_no = ? OR t.requested_source = ? OR t.requested_destination = ?)");
            String a = account.trim().toUpperCase();
            params.add(a); params.add(a); params.add(a); params.add(a);
        }
        int capped = Math.max(1, Math.min(limit, 200));
        params.add(capped);
        List<Map<String, Object>> rows = db
                .sql(SELECT + where + " ORDER BY t.created_at DESC, t.id DESC LIMIT ?")
                .params(params).query().listOfRows();
        return maskAll(rows, Masking.isAuditor(auth));
    }

    /** One transaction with its audit trail (which thread handled it and how long it took). */
    @GetMapping("/{transactionId}")
    public Map<String, Object> detail(@PathVariable String transactionId, Authentication auth) {
        boolean mask = Masking.isAuditor(auth);
        List<Map<String, Object>> found = db.sql(SELECT + " WHERE t.transaction_id = ?")
                .params(transactionId).query().listOfRows();
        if (found.isEmpty()) throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Transaction not found");
        Map<String, Object> result = new LinkedHashMap<>(maskAll(found, mask).get(0));
        result.put("audit", db.sql("""
                SELECT a.outcome, a.thread_name, a.duration_ms, a.created_at
                FROM transaction_audit a JOIN bank_transaction t ON t.id = a.txn_id
                WHERE t.transaction_id = ? ORDER BY a.audit_id""")
                .params(transactionId).query().listOfRows());
        return result;
    }

    public static List<Map<String, Object>> maskAll(List<Map<String, Object>> rows, boolean mask) {
        if (!mask) return rows;
        List<Map<String, Object>> out = new ArrayList<>(rows.size());
        for (Map<String, Object> row : rows) {
            Map<String, Object> copy = new LinkedHashMap<>(row);
            for (String key : new String[] {"source_account", "destination_account"}) {
                Object v = copy.get(key);
                if (v != null) copy.put(key, Masking.account(v.toString()));
            }
            out.add(copy);
        }
        return out;
    }
}
