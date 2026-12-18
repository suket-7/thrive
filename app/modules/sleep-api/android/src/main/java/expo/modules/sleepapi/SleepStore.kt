package expo.modules.sleepapi

import android.Manifest
import android.annotation.SuppressLint
import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.os.Build
import com.google.android.gms.common.ConnectionResult
import com.google.android.gms.common.GoogleApiAvailability
import com.google.android.gms.location.ActivityRecognition
import com.google.android.gms.location.SleepSegmentRequest
import com.google.android.gms.tasks.Task

/** Keeps what the Sleep API reports on the phone until the app next opens, and manages the subscription. */
internal object SleepStore {
  private const val PREFS = "liftiq_sleep_api"
  private const val ON = "on"
  private const val NIGHTS = "nights"
  private const val READINGS = "readings"
  private const val KEEP_MS = 7L * 24 * 60 * 60 * 1000

  private fun prefs(ctx: Context) = ctx.getSharedPreferences(PREFS, Context.MODE_PRIVATE)

  /** The Sleep API needs Android 10 and Google Play services. */
  fun available(ctx: Context) = Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q &&
    GoogleApiAvailability.getInstance().isGooglePlayServicesAvailable(ctx) == ConnectionResult.SUCCESS

  fun allowed(ctx: Context) = Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q &&
    ctx.checkSelfPermission(Manifest.permission.ACTIVITY_RECOGNITION) == PackageManager.PERMISSION_GRANTED

  fun isOn(ctx: Context) = prefs(ctx).getBoolean(ON, false)

  private fun pending(ctx: Context): PendingIntent {
    // Mutable because Google Play services adds the sleep data to it.
    val mutable = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) PendingIntent.FLAG_MUTABLE else 0
    return PendingIntent.getBroadcast(ctx, 0, Intent(ctx, SleepReceiver::class.java), PendingIntent.FLAG_UPDATE_CURRENT or mutable)
  }

  /** Subscribes to both the nightly summary and the readings every 10 minutes. Safe to repeat. */
  @SuppressLint("MissingPermission")
  fun subscribe(ctx: Context): Task<Void> {
    prefs(ctx).edit().putBoolean(ON, true).apply()
    return ActivityRecognition.getClient(ctx)
      .requestSleepSegmentUpdates(pending(ctx), SleepSegmentRequest.getDefaultSleepSegmentRequest())
  }

  /** Stops, and forgets what was kept. */
  @SuppressLint("MissingPermission")
  fun unsubscribe(ctx: Context): Task<Void> {
    prefs(ctx).edit().clear().apply()
    return ActivityRecognition.getClient(ctx).removeSleepSegmentUpdates(pending(ctx))
  }

  /** Rows are "time,value,value", one per line, with old and repeated ones dropped. */
  @Synchronized
  private fun add(ctx: Context, key: String, rows: List<String>) {
    val oldest = System.currentTimeMillis() - KEEP_MS
    val all = (read(ctx, key) + rows).distinct().filter { (it.substringBefore(',').toLongOrNull() ?: 0L) >= oldest }
    // The receiver may be stopped as soon as it returns, so write before that.
    prefs(ctx).edit().putString(key, all.joinToString("\n")).commit()
  }

  private fun read(ctx: Context, key: String) =
    prefs(ctx).getString(key, "").orEmpty().lines().filter { it.isNotBlank() }

  fun addNights(ctx: Context, rows: List<String>) = add(ctx, NIGHTS, rows)
  fun addReadings(ctx: Context, rows: List<String>) = add(ctx, READINGS, rows)

  private fun numbers(rows: List<String>) = rows.map { row -> row.split(',').map { it.toDouble() } }
  fun nights(ctx: Context) = numbers(read(ctx, NIGHTS))
  fun readings(ctx: Context) = numbers(read(ctx, READINGS))
}
