package io.github.s2005.raffle;

import android.app.Activity;
import android.content.ContentResolver;
import android.content.Intent;
import android.database.Cursor;
import android.graphics.Typeface;
import android.net.Uri;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.provider.OpenableColumns;
import android.view.WindowManager;
import android.widget.Button;
import android.widget.LinearLayout;
import android.widget.ScrollView;
import android.widget.TextView;

import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.time.Instant;
import java.util.Arrays;
import java.util.UUID;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.ThreadLocalRandom;

public final class MainActivity extends Activity {
    private static final int PICK = 1, CREATE = 2;
    private static final int READ = Intent.FLAG_GRANT_READ_URI_PERMISSION, WRITE = Intent.FLAG_GRANT_WRITE_URI_PERMISSION;
    private final Handler timer = new Handler(Looper.getMainLooper());
    private final ExecutorService io = Executors.newSingleThreadExecutor();
    private final Runnable tick = this::writeEntry;
    private Button pick, create, start, stop;
    private TextView target, status, entries;
    private Uri selected;
    private String name;
    private String run;
    private int sequence;
    private boolean running;
    private boolean inFlight;
    private boolean blocked;
    private byte[] lastVerified;
    private int generation;

    @Override public void onCreate(Bundle state) {
        super.onCreate(state);
        ScrollView scroll = new ScrollView(this);
        LinearLayout layout = new LinearLayout(this);
        layout.setOrientation(LinearLayout.VERTICAL);
        int p = Math.round(getResources().getDisplayMetrics().density * 20);
        layout.setPadding(p, p, p, p);
        scroll.addView(layout);
        setContentView(scroll);

        TextView title = label(layout, "OneDrive Raffle Test");
        title.setTextSize(26);
        title.setTypeface(Typeface.DEFAULT, Typeface.BOLD);
        label(layout, "Writes a timestamped draw now, then about once a minute while this screen is open. Use a disposable test file only.");
        pick = button(layout, "Choose existing test file", () -> picker(PICK));
        create = button(layout, "Create test file", () -> picker(CREATE));
        target = label(layout, "No file selected");
        start = button(layout, "Start", this::startRun);
        stop = button(layout, "Stop", () -> stopRun("Stopped."));
        status = label(layout, "Choose OneDrive in the file picker. Do not select a downloaded copy.");
        entries = label(layout, "");
        entries.setTypeface(Typeface.MONOSPACE);
        controls();
    }

    private TextView label(LinearLayout parent, String text) {
        TextView v = new TextView(this);
        v.setText(text); v.setTextSize(16); v.setPadding(0, 10, 0, 10);
        parent.addView(v);
        return v;
    }

    private Button button(LinearLayout parent, String text, Runnable action) {
        Button b = new Button(this);
        b.setAllCaps(false); b.setText(text); b.setOnClickListener(v -> action.run());
        parent.addView(b);
        return b;
    }

    private void controls() {
        boolean idle = !running && !inFlight;
        pick.setEnabled(idle); create.setEnabled(idle);
        start.setEnabled(idle && selected != null && !blocked);
        stop.setEnabled(running);
    }

    private void picker(int request) {
        Intent intent = new Intent(request == CREATE ? Intent.ACTION_CREATE_DOCUMENT : Intent.ACTION_OPEN_DOCUMENT);
        intent.addCategory(Intent.CATEGORY_OPENABLE);
        intent.setType(request == CREATE ? "text/plain" : "*/*");
        intent.addFlags(READ | WRITE);
        if (request == CREATE) intent.putExtra(Intent.EXTRA_TITLE, RaffleLog.NAME);
        try { startActivityForResult(intent, request); }
        catch (android.content.ActivityNotFoundException e) { status.setText("Android could not open the file picker."); }
    }

    @Override protected void onActivityResult(int request, int result, Intent data) {
        super.onActivityResult(request, result, data);
        if ((request != PICK && request != CREATE) || result != RESULT_OK || data == null || data.getData() == null) return;
        Uri uri = data.getData();
        selected = null; blocked = false; lastVerified = null;
        target.setText("No file selected"); entries.setText("");
        if (!ContentResolver.SCHEME_CONTENT.equals(uri.getScheme()) || (data.getFlags() & (READ | WRITE)) != (READ | WRITE)) {
            status.setText("Picker did not grant both read and write access. No write attempted.");
            controls(); return;
        }
        inFlight = true; controls();
        io.execute(() -> {
            String display = null;
            String failure = null;
            try {
                display = displayName(uri);
                RaffleLog.append(read(uri), display, "validation-only"); // No write during selection.
            } catch (Exception e) {
                failure = message(e);
            }
            final String resultName = display, resultError = failure;
            runOnUiThread(() -> {
                if (isDestroyed()) return;
                inFlight = false;
                if (resultError == null) {
                    selected = uri; name = resultName;
                    target.setText(resultName + "\nAndroid provider: " + uri.getAuthority());
                    status.setText("Ready. Start writes once now, then about every 60 seconds.");
                } else {
                    status.setText("Cannot open this test file: " + resultError);
                }
                controls();
            });
        });
    }

    private String displayName(Uri uri) {
        try (Cursor c = getContentResolver().query(uri, new String[]{OpenableColumns.DISPLAY_NAME}, null, null, null)) {
            if (c != null && c.moveToFirst() && c.getString(0) != null) return c.getString(0);
        }
        return "Selected document";
    }

    private byte[] read(Uri uri) throws IOException {
        ByteArrayOutputStream bytes = new ByteArrayOutputStream();
        try (InputStream input = getContentResolver().openInputStream(uri)) {
            if (input == null) throw new IOException("Provider returned no read stream.");
            byte[] buf = new byte[4096];
            for (int n; (n = input.read(buf)) != -1; ) {
                if (bytes.size() + n > RaffleLog.LIMIT) throw new IOException("File exceeds test size limit.");
                bytes.write(buf, 0, n);
            }
        }
        return bytes.toByteArray();
    }

    private void startRun() {
        if (running || inFlight || selected == null || blocked) return;
        running = true; generation++;
        sequence = 0;
        run = UUID.randomUUID().toString().substring(0, 8);
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        controls();
        writeEntry();
    }

    private void writeEntry() {
        if (!running || inFlight || selected == null) return;
        inFlight = true;
        final int requestGeneration = generation;
        final Uri uri = selected;
        final String display = name;
        final byte[] expected = lastVerified;
        final String line = RaffleLog.record(Instant.now(), run, ++sequence, ThreadLocalRandom.current().nextInt(1, 1000));
        controls(); status.setText("Writing " + line + "…");
        io.execute(() -> {
            byte[] verified = null;
            String error = null;
            String stage = "read before write";
            try {
                byte[] before = read(uri);
                if (expected != null && !Arrays.equals(before, expected)) {
                    throw new IOException("File changed, or the previous write is no longer visible. No new write attempted.");
                }
                byte[] next = RaffleLog.append(before, display, line);
                stage = "open or close write stream";
                // Match Polish Trainer's provider write path. The file is a disposable test log.
                try (OutputStream output = getContentResolver().openOutputStream(uri, "wt")) {
                    if (output == null) throw new IOException("Provider returned no write stream.");
                    output.write(next); output.flush();
                }
                stage = "verify through Android provider";
                if (!Arrays.equals(next, read(uri))) throw new IOException("Read-back did not match the written bytes.");
                verified = next;
            } catch (Exception e) {
                error = stage + ": " + message(e);
            }
            final byte[] resultBytes = verified;
            final String resultError = error;
            runOnUiThread(() -> {
                if (isDestroyed()) return;
                inFlight = false;
                if (resultError != null) {
                    blocked = true;
                    stopRun("Stopped on " + resultError + "\nCheck the test file on OneDrive before trying again.");
                    return;
                }
                lastVerified = resultBytes;
                String visible = line + "\n" + entries.getText();
                entries.setText(visible.substring(0, Math.min(1400, visible.length())));
                if (running && generation == requestGeneration) {
                    status.setText("Android read-back OK. Cloud upload is not verified. Next write in about 60 seconds.");
                    timer.postDelayed(tick, RaffleLog.INTERVAL_MS);
                } else { status.setText("Stopped. The last write was read back on Android; check OneDrive on your laptop."); }
                controls();
            });
        });
    }

    private static String message(Exception e) {
        // Do not display provider paths, URIs or account details.
        return e instanceof IOException && e.getMessage() != null &&
            (e.getMessage().startsWith("Not a ") || e.getMessage().startsWith("File changed") ||
                e.getMessage().startsWith("Test log") || e.getMessage().startsWith("File exceeds") ||
                e.getMessage().startsWith("Read-back") || e.getMessage().startsWith("Provider returned"))
            ? e.getMessage() : e.getClass().getSimpleName();
    }

    private void stopRun(String why) {
        running = false; generation++;
        timer.removeCallbacks(tick);
        getWindow().clearFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        status.setText(why);
        controls();
    }

    @Override protected void onStop() {
        if (running) stopRun("Paused because the app left the screen. Tap Start to resume.");
        super.onStop();
    }

    @Override protected void onDestroy() {
        timer.removeCallbacks(tick);
        io.shutdown();
        super.onDestroy();
    }
}
