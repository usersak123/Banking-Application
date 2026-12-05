package com.example.bank.simulator;

import com.example.bank.transaction.TxRequest;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.List;
import java.util.Map;
import java.util.TreeMap;
import java.util.concurrent.ExecutionException;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;
import java.util.concurrent.Semaphore;
import java.util.function.Function;

/** Runs requests on a fixed team of worker threads, with a limit on how many wait in line. */
final class ParallelRunner {

    record Outcome(Map<String, Integer> counts, double seconds, long[] latencyNanos) {
        /** p between 0 and 1, result in milliseconds */
        double percentileMillis(double p) {
            long[] sorted = latencyNanos.clone();
            Arrays.sort(sorted);
            int index = Math.max(0, (int) Math.ceil(p * sorted.length) - 1);
            return sorted[index] / 1_000_000.0;
        }
    }

    private ParallelRunner() {}

    static Outcome execute(List<TxRequest> work, int workers, Function<TxRequest, String> handler)
            throws InterruptedException {
        Semaphore slots = new Semaphore(workers * 4);          // at most 4 waiting per worker
        List<Future<String>> results = new ArrayList<>(work.size());
        long[] latency = new long[work.size()];
        long start = System.nanoTime();
        try (ExecutorService pool = Executors.newFixedThreadPool(workers)) {
            for (int i = 0; i < work.size(); i++) {
                TxRequest request = work.get(i);
                int index = i;
                slots.acquire();                               // waits here when the line is full
                results.add(pool.submit(() -> {
                    long begun = System.nanoTime();
                    try {
                        return handler.apply(request);
                    } finally {
                        latency[index] = System.nanoTime() - begun;
                        slots.release();
                    }
                }));
            }
        }                                                      // closing the pool waits for every task
        double seconds = (System.nanoTime() - start) / 1e9;

        Map<String, Integer> counts = new TreeMap<>();
        for (Future<String> future : results) {
            try {
                counts.merge(future.get(), 1, Integer::sum);
            } catch (ExecutionException e) {
                counts.merge("ERROR", 1, Integer::sum);
            }
        }
        return new Outcome(counts, seconds, latency);
    }
}
