package com.example.bank.simulator;

import java.util.Map;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;

@RestController
@RequestMapping("/api/simulator")
@ConditionalOnProperty(name = "app.simulator.enabled", havingValue = "true")
public class SimulatorController {
    private final SimulatorService simulator;

    public SimulatorController(SimulatorService simulator) {
        this.simulator = simulator;
    }

    @PostMapping("/run")
    @PreAuthorize("hasRole('ADMIN')")
    public Map<String, Object> run(@RequestParam(defaultValue = "5") int workers,
                                   @RequestParam(defaultValue = "50000") int count) throws InterruptedException {
        if (workers < 1 || workers > 50 || count < 1 || count > 200_000) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "workers must be 1-50 and count 1-200000");
        }
        return simulator.run(workers, count);
    }
}
