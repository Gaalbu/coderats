package io.github.gaalbu.coderats;

import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import androidx.annotation.NonNull;
import androidx.core.app.NotificationCompat;
import androidx.work.Constraints;
import androidx.work.ExistingPeriodicWorkPolicy;
import androidx.work.NetworkType;
import androidx.work.PeriodicWorkRequest;
import androidx.work.WorkManager;
import androidx.work.Worker;
import androidx.work.WorkerParameters;
import java.util.concurrent.TimeUnit;
import org.json.JSONObject;

// Looks for a new release a few times a day, even with the app closed, and
// tells about each one only once.
public class UpdateWorker extends Worker {

    private static final String CHANNEL = "versao";

    public UpdateWorker(@NonNull Context context, @NonNull WorkerParameters params) {
        super(context, params);
    }

    static void schedule(Context context) {
        Constraints online = new Constraints.Builder().setRequiredNetworkType(NetworkType.CONNECTED).build();
        PeriodicWorkRequest work = new PeriodicWorkRequest.Builder(UpdateWorker.class, 6, TimeUnit.HOURS).setConstraints(online).build();
        WorkManager.getInstance(context).enqueueUniquePeriodicWork(CHANNEL, ExistingPeriodicWorkPolicy.KEEP, work);
    }

    @NonNull
    @Override
    public Result doWork() {
        Context context = getApplicationContext();
        try {
            JSONObject release = AppUpdate.latest();
            int code = release.getInt("code");
            int current = context.getPackageManager().getPackageInfo(context.getPackageName(), 0).versionCode;
            SharedPreferences memory = context.getSharedPreferences(CHANNEL, Context.MODE_PRIVATE);
            NotificationManager manager = context.getSystemService(NotificationManager.class);
            if (code <= current || code <= memory.getInt("told", 0) || !manager.areNotificationsEnabled()) return Result.success();
            manager.createNotificationChannel(new NotificationChannel(CHANNEL, "Versão nova", NotificationManager.IMPORTANCE_DEFAULT));
            Intent open = new Intent(context, MainActivity.class).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            manager.notify(
                1000,
                new NotificationCompat.Builder(context, CHANNEL)
                    .setSmallIcon(R.drawable.ic_notify)
                    .setColor(0xFFFFC93C)
                    .setContentTitle("Saiu versão nova do ACaí!")
                    .setContentText(release.optString("notes", "Toque pra atualizar"))
                    .setContentIntent(PendingIntent.getActivity(context, 0, open, PendingIntent.FLAG_IMMUTABLE))
                    .setAutoCancel(true)
                    .build()
            );
            memory.edit().putInt("told", code).apply();
            return Result.success();
        } catch (Exception e) {
            // The next round tries again.
            return Result.success();
        }
    }
}
