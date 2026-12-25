package com.kvlogics.mymoney;

import java.io.File;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.util.concurrent.atomic.AtomicBoolean;

/** Downloads an app update. Every wait has a limit, so a bad connection ends in an error and never a hang. */
final class ApkDownloader {
    static final String RELEASES = "https://github.com/Kv-Logics/MyMoney/releases/download/";
    private static final int CONNECT_TIMEOUT_MS = 15_000;
    private static final int READ_TIMEOUT_MS = 20_000;
    private static final int MAX_REDIRECTS = 5;

    interface Progress {
        void onPercent(int percent);
    }

    private ApkDownloader() {}

    static boolean isTrusted(String url) {
        return url != null && url.startsWith(RELEASES) && url.endsWith(".apk") && !url.contains("..");
    }

    static void download(String url, File target, AtomicBoolean cancelled, Progress progress) throws IOException {
        if (!isTrusted(url)) throw new IOException("This is not a MyMoney release");
        HttpURLConnection connection = open(url);
        File partial = new File(target.getPath() + ".part");
        try {
            long total = connection.getContentLengthLong();
            long done = 0;
            int lastPercent = -1;
            try (InputStream in = connection.getInputStream(); OutputStream out = new FileOutputStream(partial)) {
                byte[] buffer = new byte[64 * 1024];
                int read;
                while ((read = in.read(buffer)) != -1) {
                    if (cancelled.get()) throw new IOException("Cancelled");
                    out.write(buffer, 0, read);
                    done += read;
                    int percent = total > 0 ? (int) (done * 100 / total) : 0;
                    if (percent != lastPercent) {
                        lastPercent = percent;
                        progress.onPercent(percent);
                    }
                }
            }
            if (done == 0 || (total > 0 && done != total)) throw new IOException("The download was cut short");
            if (target.exists() && !target.delete()) throw new IOException("Could not replace the old download");
            if (!partial.renameTo(target)) throw new IOException("Could not save the download");
        } finally {
            connection.disconnect();
            partial.delete();
        }
    }

    // GitHub sends release files on to its own file server, so follow that by hand and stay on https
    private static HttpURLConnection open(String url) throws IOException {
        URL current = new URL(url);
        for (int i = 0; i <= MAX_REDIRECTS; i++) {
            if (!"https".equals(current.getProtocol())) throw new IOException("The download link is not secure");
            HttpURLConnection connection = (HttpURLConnection) current.openConnection();
            connection.setConnectTimeout(CONNECT_TIMEOUT_MS);
            connection.setReadTimeout(READ_TIMEOUT_MS);
            connection.setInstanceFollowRedirects(false);
            int status = connection.getResponseCode();
            if (status == HttpURLConnection.HTTP_OK) return connection;
            String next = connection.getHeaderField("Location");
            connection.disconnect();
            if (status < 300 || status >= 400 || next == null) throw new IOException("GitHub answered with error " + status);
            current = new URL(current, next);
        }
        throw new IOException("The download link kept redirecting");
    }
}
