package expo.modules.stepcounter

import android.content.Context
import com.google.android.gms.common.ConnectionResult
import com.google.android.gms.common.GoogleApiAvailability
import com.google.android.gms.fitness.FitnessLocal
import com.google.android.gms.fitness.LocalRecordingClient
import com.google.android.gms.fitness.data.LocalDataType
import com.google.android.gms.fitness.data.LocalField
import com.google.android.gms.fitness.request.LocalDataReadRequest
import expo.modules.kotlin.Promise
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import java.time.Instant
import java.time.LocalDate
import java.time.ZoneId
import java.util.concurrent.TimeUnit

/**
 * Step counting on the phone itself, with Google's Recording API: no Google account, data stays on the device,
 * and it keeps counting while the app is closed. Google keeps up to 10 days.
 */
class StepCounterModule : Module() {
  private val context: Context?
    get() = appContext.reactContext

  private fun available(ctx: Context) = GoogleApiAvailability.getInstance()
    .isGooglePlayServicesAvailable(ctx, LocalRecordingClient.LOCAL_RECORDING_CLIENT_MIN_VERSION_CODE) == ConnectionResult.SUCCESS

  override fun definition() = ModuleDefinition {
    Name("StepCounter")

    Function("isAvailable") {
      val ctx = context
      ctx != null && available(ctx)
    }

    AsyncFunction("start") { promise: Promise ->
      val ctx = context
      if (ctx == null || !available(ctx)) {
        promise.resolve(false)
      } else {
        FitnessLocal.getLocalRecordingClient(ctx)
          .subscribe(LocalDataType.TYPE_STEP_COUNT_DELTA)
          .addOnSuccessListener { promise.resolve(true) }
          .addOnFailureListener { e -> promise.reject("ERR_STEPS", e.message, e) }
      }
    }

    AsyncFunction("dailySteps") { days: Int, promise: Promise ->
      val ctx = context
      if (ctx == null || !available(ctx)) {
        promise.resolve(emptyList<Map<String, Any>>())
      } else {
        val zone = ZoneId.systemDefault()
        val start = LocalDate.now(zone).minusDays((days.coerceIn(1, 10) - 1).toLong()).atStartOfDay(zone).toEpochSecond()
        val request = LocalDataReadRequest.Builder()
          .aggregate(LocalDataType.TYPE_STEP_COUNT_DELTA)
          .bucketByTime(1, TimeUnit.DAYS)
          .setTimeRange(start, Instant.now().epochSecond, TimeUnit.SECONDS)
          .build()
        FitnessLocal.getLocalRecordingClient(ctx)
          .readData(request)
          .addOnSuccessListener { response ->
            val result = response.buckets.mapNotNull { bucket ->
              val points = bucket.dataSets.flatMap { it.dataPoints }
              if (points.isEmpty()) {
                null
              } else {
                mapOf(
                  "date" to Instant.ofEpochSecond(bucket.getStartTime(TimeUnit.SECONDS)).atZone(zone).toLocalDate().toString(),
                  "steps" to points.sumOf { it.getValue(LocalField.FIELD_STEPS).asInt() }
                )
              }
            }
            promise.resolve(result)
          }
          .addOnFailureListener { e -> promise.reject("ERR_STEPS", e.message, e) }
      }
    }
  }
}
