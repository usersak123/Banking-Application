package com.example.bank.security;

import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import org.springframework.security.core.Authentication;

/** Hides most of an account number for the AUDITOR role. */
public final class Masking {
    private Masking() {}

    public static boolean isAuditor(Authentication authentication) {
        return authentication.getAuthorities().stream()
                .anyMatch(a -> a.getAuthority().equals("ROLE_AUDITOR"));
    }

    public static String account(String accountNo) {
        if (accountNo == null || accountNo.length() < 4) return "****";
        return "XXXX" + accountNo.substring(accountNo.length() - 4);
    }

    /** Returns copies of the rows with account_no masked, when mask is true. */
    public static List<Map<String, Object>> maskAccounts(List<Map<String, Object>> rows, boolean mask) {
        if (!mask) return rows;
        List<Map<String, Object>> out = new ArrayList<>(rows.size());
        for (Map<String, Object> row : rows) {
            Map<String, Object> copy = new LinkedHashMap<>(row);
            Object number = copy.get("account_no");
            if (number != null) copy.put("account_no", account(number.toString()));
            out.add(copy);
        }
        return out;
    }
}
