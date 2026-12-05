package com.example.bank.simulator;

import com.example.bank.transaction.TxRequest;
import com.example.bank.transaction.TxType;
import java.math.BigDecimal;
import java.util.ArrayList;
import java.util.List;
import java.util.Random;

/** Builds the same pseudo-random list of requests every time: same seed, same list. */
final class Workload {
    private static final int HOT_ACCOUNTS = 10;

    private Workload() {}

    static String accountNo(int n) {
        return String.format("SIM%05d", n);
    }

    static List<TxRequest> generate(String runId, int count, int accounts, long seed) {
        Random rnd = new Random(seed);
        List<TxRequest> work = new ArrayList<>(count);
        for (int i = 0; i < count; i++) {
            String id = "SIM-" + runId + "-" + String.format("%06d", i);
            int roll = rnd.nextInt(100);
            if (roll < 40) {                                   // 40% transfers
                int from = pick(rnd, accounts);
                int to = pick(rnd, accounts);
                if (to == from) to = from % accounts + 1;
                work.add(new TxRequest(id, TxType.TRANSFER, accountNo(from), accountNo(to), amount(rnd)));
            } else if (roll < 65) {                            // 25% deposits
                work.add(new TxRequest(id, TxType.DEPOSIT, null, accountNo(pick(rnd, accounts)), amount(rnd)));
            } else if (roll < 90) {                            // 25% withdrawals
                work.add(new TxRequest(id, TxType.WITHDRAWAL, accountNo(pick(rnd, accounts)), null, amount(rnd)));
            } else if (roll < 95 && !work.isEmpty()) {         // 5% exact repeats of an earlier request
                TxRequest earlier = work.get(rnd.nextInt(work.size()));
                work.add(new TxRequest(earlier.transactionId(), earlier.type(), earlier.sourceAccount(),
                        earlier.destinationAccount(), earlier.amount()));
            } else {                                           // 5% requests that must be rejected
                work.add(invalid(rnd, id, accounts));
            }
        }
        return work;
    }

    /** 20% of the traffic hits the same 10 accounts, so the row locks are really tested. */
    private static int pick(Random rnd, int accounts) {
        return rnd.nextInt(100) < 20 ? 1 + rnd.nextInt(HOT_ACCOUNTS) : 1 + rnd.nextInt(accounts);
    }

    /** 1.00 to 4999.99 */
    private static BigDecimal amount(Random rnd) {
        return BigDecimal.valueOf(100 + rnd.nextInt(499_900), 2);
    }

    private static TxRequest invalid(Random rnd, String id, int accounts) {
        return switch (rnd.nextInt(3)) {
            case 0 -> new TxRequest(id, TxType.DEPOSIT, null, "NOSUCH01", amount(rnd));
            case 1 -> new TxRequest(id, TxType.WITHDRAWAL, accountNo(pick(rnd, accounts)), null,
                    BigDecimal.valueOf(-rnd.nextInt(1000), 2));
            default -> {
                String same = accountNo(pick(rnd, accounts));
                yield new TxRequest(id, TxType.TRANSFER, same, same, amount(rnd));
            }
        };
    }
}
