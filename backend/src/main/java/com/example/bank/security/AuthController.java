package com.example.bank.security;

import jakarta.validation.Valid;
import jakarta.validation.constraints.*;
import java.time.Instant;
import java.util.Map;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.security.oauth2.jose.jws.MacAlgorithm;
import org.springframework.security.oauth2.jwt.*;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

@RestController
public class AuthController {
    private static final Logger log = LoggerFactory.getLogger(AuthController.class);

    public record Login(@NotBlank @Size(max = 50) String username,
                        @NotBlank @Size(max = 72) String password) {}
    private record User(String name, String hash, String role, boolean locked) {}

    private final JdbcClient db;
    private final PasswordEncoder passwords;
    private final JwtEncoder jwt;

    public AuthController(JdbcClient db, PasswordEncoder passwords, JwtEncoder jwt) {
        this.db = db;
        this.passwords = passwords;
        this.jwt = jwt;
    }

    @PostMapping("/api/auth/login")
    public Map<String, String> login(@Valid @RequestBody Login login) {
        User user = db.sql("""
                SELECT username, password_hash, role, coalesce(locked_until > now(), false)
                FROM app_user WHERE username = ?""")
            .params(login.username())
            .query((rs, n) -> new User(rs.getString(1), rs.getString(2), rs.getString(3), rs.getBoolean(4)))
            .optional().orElse(null);

        if (user == null || user.locked() || !passwords.matches(login.password(), user.hash())) {
            if (user != null && !user.locked()) {
                // 5 wrong passwords lock the account for 15 minutes
                db.sql("""
                    UPDATE app_user SET
                      locked_until = CASE WHEN failed_attempts >= 4 THEN now() + interval '15 minutes' END,
                      failed_attempts = CASE WHEN failed_attempts >= 4 THEN 0 ELSE failed_attempts + 1 END
                    WHERE username = ?""").params(user.name()).update();
            }
            log.warn("login failed");
            // Same message for every cause, so attackers learn nothing
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Invalid credentials");
        }
        db.sql("UPDATE app_user SET failed_attempts = 0, locked_until = NULL WHERE username = ?")
          .params(user.name()).update();

        Instant now = Instant.now();
        var claims = JwtClaimsSet.builder().subject(user.name()).claim("role", user.role())
            .issuedAt(now).expiresAt(now.plusSeconds(900)).build();
        String token = jwt.encode(JwtEncoderParameters.from(
            JwsHeader.with(MacAlgorithm.HS256).build(), claims)).getTokenValue();
        return Map.of("token", token, "role", user.role());
    }
}
