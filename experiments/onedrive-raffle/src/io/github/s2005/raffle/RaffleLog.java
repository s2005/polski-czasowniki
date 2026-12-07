package io.github.s2005.raffle;

import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.time.Instant;

final class RaffleLog {
    static final String NAME = "onedrive-raffle-test.txt";
    static final String HEADER = "# OneDrive Raffle Test v1\n";
    static final int LIMIT = 128 * 1024;
    static final long INTERVAL_MS = 60_000L;

    static boolean blankAllowed(String name) {
        return name != null && name.matches("onedrive-raffle-test( \\([0-9]+\\))?\\.txt");
    }

    static String record(Instant timestamp, String run, int sequence, int draw) {
        return timestamp + " | run " + run + " | #" + sequence + " | draw " + draw;
    }

    static byte[] append(byte[] before, String name, String record) throws IOException {
        String prior = new String(before, StandardCharsets.UTF_8);
        if (!java.util.Arrays.equals(before, prior.getBytes(StandardCharsets.UTF_8))) {
            throw new IOException("Not a UTF-8 test log.");
        }
        if (prior.isEmpty() && blankAllowed(name)) prior = HEADER;
        if (!prior.startsWith(HEADER) || !prior.endsWith("\n")) {
            throw new IOException("Not a Raffle test log. Choose an empty " + NAME + " or a log from this app.");
        }
        byte[] next = (prior + record + "\n").getBytes(StandardCharsets.UTF_8);
        if (next.length > LIMIT) throw new IOException("Test log is full. Choose a new test file.");
        return next;
    }
}
