package expo.modules.sleepapi

import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import com.google.android.gms.location.SleepClassifyEvent
import com.google.android.gms.location.SleepSegmentEvent

/** Called by Google Play services, even when LiftIQ is closed. */
class SleepReceiver : BroadcastReceiver() {
  override fun onReceive(context: Context, intent: Intent) {
    if (!SleepStore.isOn(context)) return
    if (SleepSegmentEvent.hasEvents(intent)) {
      SleepStore.addNights(
        context,
        SleepSegmentEvent.extractEvents(intent)
          .filter { it.status != SleepSegmentEvent.STATUS_NOT_DETECTED }
          .map { "${it.startTimeMillis},${it.endTimeMillis}" }
      )
    }
    if (SleepClassifyEvent.hasEvents(intent)) {
      SleepStore.addReadings(context, SleepClassifyEvent.extractEvents(intent).map { "${it.timestampMillis},${it.confidence}" })
    }
  }
}

/** Subscribes again after the phone restarts or the app is updated. */
class RestartReceiver : BroadcastReceiver() {
  override fun onReceive(context: Context, intent: Intent) {
    if (intent.action != Intent.ACTION_BOOT_COMPLETED && intent.action != Intent.ACTION_MY_PACKAGE_REPLACED) return
    if (SleepStore.isOn(context) && SleepStore.available(context) && SleepStore.allowed(context)) SleepStore.subscribe(context)
  }
}
