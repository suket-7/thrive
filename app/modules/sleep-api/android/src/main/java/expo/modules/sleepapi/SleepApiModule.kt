package expo.modules.sleepapi

import android.content.Context
import expo.modules.kotlin.Promise
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

/**
 * Sleep without logging, from Google's Sleep API: Google Play services infers sleep from the phone's movement and
 * the light around it. Data stays on the phone until Thrive reads it.
 */
class SleepApiModule : Module() {
  private val context: Context?
    get() = appContext.reactContext

  override fun definition() = ModuleDefinition {
    Name("SleepApi")

    Function("isAvailable") {
      context?.let { SleepStore.available(it) } ?: false
    }

    AsyncFunction("start") { promise: Promise ->
      val ctx = context
      if (ctx == null || !SleepStore.available(ctx) || !SleepStore.allowed(ctx)) {
        promise.resolve(false)
      } else {
        SleepStore.subscribe(ctx)
          .addOnSuccessListener { promise.resolve(true) }
          .addOnFailureListener { e -> promise.reject("ERR_SLEEP", e.message, e) }
      }
    }

    AsyncFunction("stop") { promise: Promise ->
      val ctx = context
      if (ctx == null) {
        promise.resolve(false)
      } else {
        SleepStore.unsubscribe(ctx)
          .addOnSuccessListener { promise.resolve(true) }
          .addOnFailureListener { e -> promise.reject("ERR_SLEEP", e.message, e) }
      }
    }

    AsyncFunction("read") {
      val ctx = context
      mapOf(
        "nights" to (ctx?.let { SleepStore.nights(it) } ?: emptyList()),
        "readings" to (ctx?.let { SleepStore.readings(it) } ?: emptyList())
      )
    }
  }
}
