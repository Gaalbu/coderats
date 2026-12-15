package io.github.gaalbu.coderats;

import android.app.PendingIntent;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.IntentFilter;
import android.content.pm.PackageInstaller;
import android.os.Build;
import androidx.core.content.ContextCompat;
import androidx.core.content.IntentCompat;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import org.json.JSONException;
import org.json.JSONObject;

// Downloads the newest GitHub release and hands it to Android, which only
// accepts packages signed with the same key as the one installed.
@CapacitorPlugin(name = "AppUpdate")
public class AppUpdate extends Plugin {

    private static final String RELEASE = "https://github.com/Gaalbu/coderats/releases/latest/download/";
    private static final String RESULT = "io.github.gaalbu.coderats.INSTALL_RESULT";
    private PluginCall installing;

    private static HttpURLConnection open(String file) throws IOException {
        HttpURLConnection connection = (HttpURLConnection) new URL(RELEASE + file).openConnection();
        connection.setConnectTimeout(15000);
        connection.setReadTimeout(30000);
        connection.setUseCaches(false);
        if (connection.getResponseCode() != 200) {
            connection.disconnect();
            throw new IOException("HTTP " + connection.getResponseCode());
        }
        return connection;
    }

    static JSONObject latest() throws IOException, JSONException {
        HttpURLConnection connection = open("versao.json");
        try (InputStream in = connection.getInputStream(); ByteArrayOutputStream out = new ByteArrayOutputStream()) {
            byte[] buffer = new byte[4096];
            for (int n; (n = in.read(buffer)) > 0 && out.size() < 65536; ) out.write(buffer, 0, n);
            return new JSONObject(new String(out.toByteArray(), StandardCharsets.UTF_8));
        } finally {
            connection.disconnect();
        }
    }

    private final BroadcastReceiver result = new BroadcastReceiver() {
        @Override
        public void onReceive(Context context, Intent intent) {
            int status = intent.getIntExtra(PackageInstaller.EXTRA_STATUS, PackageInstaller.STATUS_FAILURE);
            if (status == PackageInstaller.STATUS_PENDING_USER_ACTION) {
                Intent confirm = IntentCompat.getParcelableExtra(intent, Intent.EXTRA_INTENT, Intent.class);
                if (confirm != null) getActivity().startActivity(confirm);
                return;
            }
            finish(
                status == PackageInstaller.STATUS_SUCCESS
                    ? null
                    : status == PackageInstaller.STATUS_FAILURE_ABORTED
                        ? "Atualização cancelada"
                        : "O Android não aceitou a atualização"
            );
        }
    };

    private synchronized void finish(String error) {
        if (installing == null) return;
        if (error == null) installing.resolve();
        else installing.reject(error);
        installing = null;
    }

    @Override
    public void load() {
        ContextCompat.registerReceiver(getContext(), result, new IntentFilter(RESULT), ContextCompat.RECEIVER_NOT_EXPORTED);
    }

    @Override
    protected void handleOnDestroy() {
        getContext().unregisterReceiver(result);
    }

    @PluginMethod
    public void check(PluginCall call) {
        new Thread(() -> {
            try {
                call.resolve(JSObject.fromJSONObject(latest()));
            } catch (Exception e) {
                call.reject("Sem resposta do GitHub");
            }
        }).start();
    }

    @PluginMethod
    public synchronized void install(PluginCall call) {
        if (installing != null) {
            call.reject("A atualização já começou");
            return;
        }
        installing = call;
        new Thread(() -> {
            try {
                download();
            } catch (Exception e) {
                finish("Não deu pra baixar, tente de novo");
            }
        }).start();
    }

    private void download() throws IOException {
        Context context = getContext();
        PackageInstaller installer = context.getPackageManager().getPackageInstaller();
        // Leftovers of downloads that never finished.
        for (PackageInstaller.SessionInfo old : installer.getMySessions()) installer.abandonSession(old.getSessionId());
        PackageInstaller.SessionParams params = new PackageInstaller.SessionParams(PackageInstaller.SessionParams.MODE_FULL_INSTALL);
        params.setAppPackageName(context.getPackageName());
        // From the second update on, Android may skip its own confirmation.
        if (Build.VERSION.SDK_INT >= 31) params.setRequireUserAction(PackageInstaller.SessionParams.USER_ACTION_NOT_REQUIRED);
        int id = installer.createSession(params);
        HttpURLConnection connection = open("ACai.apk");
        try (PackageInstaller.Session session = installer.openSession(id)) {
            long total = connection.getContentLengthLong(), done = 0;
            int shown = -1;
            try (InputStream in = connection.getInputStream(); OutputStream out = session.openWrite("ACai.apk", 0, total)) {
                byte[] buffer = new byte[65536];
                for (int n; (n = in.read(buffer)) > 0; ) {
                    out.write(buffer, 0, n);
                    done += n;
                    int percent = total > 0 ? (int) ((done * 100) / total) : 0;
                    if (percent != shown) {
                        shown = percent;
                        notifyListeners("progress", new JSObject().put("percent", percent));
                    }
                }
                session.fsync(out);
            }
            if (total > 0 && done != total) throw new IOException("Arquivo incompleto");
            int flags = PendingIntent.FLAG_UPDATE_CURRENT | (Build.VERSION.SDK_INT >= 31 ? PendingIntent.FLAG_MUTABLE : 0);
            Intent answer = new Intent(RESULT).setPackage(context.getPackageName());
            session.commit(PendingIntent.getBroadcast(context, id, answer, flags).getIntentSender());
        } catch (IOException | RuntimeException e) {
            installer.abandonSession(id);
            throw e;
        } finally {
            connection.disconnect();
        }
    }
}
