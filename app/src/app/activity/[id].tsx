import Ionicons from "@expo/vector-icons/Ionicons";
import { router, Stack, useLocalSearchParams } from "expo-router";
import { Alert, View } from "react-native";
import { RouteMap } from "@/components/RouteMap";
import { Button, Card, Loading, Row, Screen, T } from "@/components/ui";
import { api } from "@/lib/api";
import { prettyDate } from "@/lib/date";
import { colors, fonts } from "@/lib/theme";
import { clock, paceText, splits, type Point } from "@/lib/tracking";
import { useApi } from "@/lib/useApi";

interface Session {
  _id: string; date: string; activity: string; minutes: number; kcal: number; distanceKm?: number; movingSeconds?: number;
  route?: Point[]; startPlace?: string; endPlace?: string;
}

const NAMES: Record<string, string> = { running: "Run", walking: "Walk", cycling: "Ride", hiking: "Hike" };

/** One recorded activity: where it went, from where to where, and how fast. */
export default function Activity() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { data, error, reload } = useApi<{ session: Session }>(`/cardio/${id}`);
  if (!data) return <Loading error={error} onRetry={reload} />;
  const s = data.session;
  const ms = (s.movingSeconds ?? s.minutes * 60) * 1000;
  const metres = (s.distanceKm ?? 0) * 1000;
  const laps = s.route ? splits(s.route) : [];
  const slowest = Math.max(...laps, 1);

  function remove() {
    Alert.alert("Delete this activity?", "The route is deleted too.", [
      { text: "Cancel", style: "cancel" },
      { text: "Delete", style: "destructive", onPress: async () => { await api("DELETE", `/cardio/${s._id}`).catch(() => {}); router.back(); } },
    ]);
  }

  return (
    <>
      <Stack.Screen options={{ title: `${NAMES[s.activity] ?? "Activity"} · ${prettyDate(s.date)}` }} />
      <Screen>
        {s.route?.length ? <RouteMap points={s.route} height={340} /> : null}

        {s.startPlace || s.endPlace ? (
          <Card>
            {([["From", s.startPlace, "#22A45D"], ["To", s.endPlace, "#E5383B"]] as const).map(([label, place, color]) => (
              <Row key={label} style={{ gap: 12 }}>
                <Ionicons name="location" size={20} color={color} />
                <View style={{ flex: 1 }}>
                  <T variant="small">{label}</T>
                  <T variant="h3">{place ?? "Unnamed place"}</T>
                </View>
              </Row>
            ))}
          </Card>
        ) : null}

        <Card style={{ alignItems: "center", gap: 2 }}>
          <T style={{ fontSize: 58, lineHeight: 68, fontFamily: fonts.display }}>{(s.distanceKm ?? 0).toFixed(2)}<T variant="h2"> km</T></T>
          <Row style={{ alignSelf: "stretch" }}>
            {[[clock(ms), "Time"], [paceText(s.activity, metres, ms), s.activity === "cycling" ? "Speed" : "Pace"], [`${s.kcal}`, "kcal"]].map(([value, label]) => (
              <View key={label} style={{ flex: 1, alignItems: "center" }}><T variant="h2">{value}</T><T variant="small">{label}</T></View>
            ))}
          </Row>
        </Card>

        {laps.length ? (
          <Card>
            <T variant="h3">Each kilometre</T>
            {laps.map((secs, i) => (
              <Row key={i} style={{ gap: 10 }}>
                <T variant="small" style={{ width: 22 }}>{i + 1}</T>
                <View style={{ flex: 1, height: 10, borderRadius: 5, backgroundColor: colors.cardAlt, overflow: "hidden" }}>
                  <View style={{ width: `${(secs / slowest) * 100}%`, height: "100%", borderRadius: 5, backgroundColor: colors.primary }} />
                </View>
                <T variant="small" color={colors.text} style={{ width: 52, textAlign: "right" }}>{clock(secs * 1000)}</T>
              </Row>
            ))}
          </Card>
        ) : null}

        <Button title="Delete activity" variant="ghost" onPress={remove} />
      </Screen>
    </>
  );
}
