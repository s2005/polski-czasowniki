package io.github.s2005.raffle;
import java.io.IOException;
import java.time.Instant;
import java.nio.charset.StandardCharsets;

public final class RaffleLogTest {
    private static void eq(Object expected, Object actual) {
        if (!expected.equals(actual)) throw new AssertionError(expected + " != " + actual);
    }
    public static void main(String[] args) throws Exception {
        String one = RaffleLog.record(Instant.parse("2026-12-07T21:00:00Z"), "test", 1, 42);
        eq("2026-12-07T21:00:00Z | run test | #1 | draw 42", one);
        byte[] existing = RaffleLog.append(new byte[0], RaffleLog.NAME, one);
        eq(RaffleLog.HEADER + one + "\n", new String(existing, StandardCharsets.UTF_8));
        eq(RaffleLog.HEADER + one + "\ntwo\n",
            new String(RaffleLog.append(existing, RaffleLog.NAME, "two"), StandardCharsets.UTF_8));
        eq(true, RaffleLog.blankAllowed("onedrive-raffle-test (1).txt"));
        eq(60_000L, RaffleLog.INTERVAL_MS);
        for (byte[] bytes : new byte[][]{new byte[0], "existing private data".getBytes(StandardCharsets.UTF_8)}) {
            try { RaffleLog.append(bytes, "progress.json", one); throw new AssertionError("Should refuse unrelated file"); }
            catch (IOException expected) {}
        }
        System.out.println("Raffle log checks passed");
    }
}
