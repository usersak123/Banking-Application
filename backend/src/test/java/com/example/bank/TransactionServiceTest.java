package com.example.bank;

import static org.junit.jupiter.api.Assertions.*;

import com.example.bank.transaction.*;
import java.math.BigDecimal;
import java.sql.DriverManager;
import java.util.*;
import java.util.concurrent.*;
import org.junit.jupiter.api.*;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.testcontainers.postgresql.PostgreSQLContainer;
import java.util.TimeZone;

@SpringBootTest
class TransactionServiceTest {
    static final PostgreSQLContainer db =
        new PostgreSQLContainer("postgres:17").withInitScript("test-roles.sql");
    static { TimeZone.setDefault(TimeZone.getTimeZone("UTC")); db.start();  }

    @DynamicPropertySource
    static void properties(DynamicPropertyRegistry r) {
        r.add("spring.datasource.url", db::getJdbcUrl);
        r.add("spring.datasource.username", () -> "bank_app");
        r.add("spring.datasource.password", () -> "a");
        r.add("spring.flyway.user", () -> "bank_owner");
        r.add("spring.flyway.password", () -> "o");
        r.add("app.jwt.secret", () -> "test-secret-test-secret-test-secret");
    }

    @Autowired TransactionService service;
    @Autowired JdbcClient app;
    JdbcClient owner;

    @BeforeEach
    void reset() throws Exception {
        var source = new org.springframework.jdbc.datasource.DriverManagerDataSource(
            db.getJdbcUrl(), "bank_owner", "o");
        owner = JdbcClient.create(source);
        owner.sql("""
            TRUNCATE bank.transaction_audit, bank.failed_transaction, bank.bank_transaction,
                     bank.account, bank.customer RESTART IDENTITY""").update();
        owner.sql("INSERT INTO bank.customer(name,email) VALUES ('T','t@example.com')").update();
        owner.sql("INSERT INTO bank.account(customer_id,account_no,balance) VALUES (1,'ACC1',10000)").update();
    }

    private TxRequest withdraw(String id, int amount) {
        return new TxRequest(id, TxType.WITHDRAWAL, "ACC1", null, BigDecimal.valueOf(amount));
    }

    private BigDecimal balance() {
        return app.sql("SELECT balance FROM account WHERE account_no='ACC1'").query(BigDecimal.class).single();
    }

    @RepeatedTest(20)
    void onlyOneOfTwoWithdrawalsSucceeds() throws Exception {
        var gate = new CountDownLatch(1);
        try (var pool = Executors.newFixedThreadPool(2)) {
            List<Future<TxResult>> results = new ArrayList<>();
            for (int amount : new int[] {7000, 5000}) {
                results.add(pool.submit(() -> {
                    gate.await();
                    return service.process(withdraw("T" + amount, amount), "test");
                }));
            }
            gate.countDown();
            int successes = 0;
            for (var f : results) if (f.get(10, TimeUnit.SECONDS).status().equals("SUCCESS")) successes++;
            assertEquals(1, successes);
        }
        assertTrue(balance().signum() >= 0);
    }

    @Test
    void duplicateIdMovesMoneyOnce() {
        service.process(withdraw("DUP1", 1000), "test");
        TxResult second = service.process(withdraw("DUP1", 1000), "test");
        assertTrue(second.duplicate());
        assertEquals(0, balance().compareTo(BigDecimal.valueOf(9000)));
    }

    @Test
    void appRoleCannotDeleteHistory() {
        assertThrows(Exception.class, () -> app.sql("DELETE FROM bank_transaction").update());
    }
}
