import Ionicons from "@expo/vector-icons/Ionicons";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { router } from "expo-router";
import { useEffect, useState, type ComponentProps } from "react";
import { View } from "react-native";
import { Button, Card, CardHeader, Disclosure, IconBadge, Loading, Menu, MenuRow, Row, Screen, T, Tap } from "@/components/ui";
import { stepAction, type Dashboard } from "@/lib/dashboard";
import { localDate } from "@/lib/date";
import { remindersSupported } from "@/lib/reminders";
import { colors } from "@/lib/theme";
import { useApi } from "@/lib/useApi";

/** The detail behind Home: the whole plan for today, what stands out in the data, and the weekly review. */
export default function Day() {
  const { data, error, reload } = useApi<Dashboard>(`/dashboard?date=${localDate()}`);
  // Offer reminders once, until the user sets them up or says not now.
  const [askReminders, setAskReminders] = useState(false);
  useEffect(() => {
    if (!remindersSupported) return;
    void Promise.all([AsyncStorage.getItem("thrive_reminders"), AsyncStorage.getItem("thrive_reminders_prompt")])
      .then(([set, dismissed]) => setAskReminders(!set && !dismissed));
  }, []);
  const dismissReminders = () => { setAskReminders(false); void AsyncStorage.setItem("thrive_reminders_prompt", "1"); };

  if (!data) return <Loading error={error} onRetry={reload} />;
  const { weight } = data;
  // Older servers still ask for sleep to be logged; it's tracked automatically now.
  const todo = data.plan?.steps.filter((s) => s.id !== "checkin") ?? [];

  return (
    <Screen>
      {data.plan && todo.length ? (
        <>
          <T variant="h1">{data.plan.headline}</T>
          <Card style={{ paddingVertical: 8, gap: 0 }}>
            {todo.map((s, i) => {
              const action = stepAction(s.id);
              const body = (
                <Row style={{ alignItems: "flex-start", gap: 14, paddingVertical: 14, borderTopWidth: i ? 1 : 0, borderTopColor: colors.border }}>
                  <IconBadge icon={s.icon as ComponentProps<typeof IconBadge>["icon"]} size={40} />
                  <View style={{ flex: 1, gap: 2 }}>
                    <T variant="h3">{s.title}</T>
                    <T variant="small">{s.why}</T>
                  </View>
                  {action ? <Ionicons name="chevron-forward" size={18} color={colors.faint} style={{ marginTop: 10 }} /> : null}
                </Row>
              );
              return action
                ? <Tap key={s.id} onPress={action.open} scaleTo={0.98} accessibilityRole="button" accessibilityLabel={`${s.title}. ${s.why}`}>{body}</Tap>
                : <View key={s.id} accessible accessibilityLabel={`${s.title}. ${s.why}`}>{body}</View>;
            })}
          </Card>
        </>
      ) : null}

      {askReminders ? (
        <Card>
          <CardHeader icon="notifications" title="Turn on reminders?" subtitle="Check-in, meals, water and workouts" />
          <Row>
            <View style={{ flex: 1 }}><Button title="Not now" variant="ghost" onPress={dismissReminders} /></View>
            <View style={{ flex: 1 }}><Button title="Set up" variant="secondary" onPress={() => { dismissReminders(); router.push("/reminders"); }} /></View>
          </Row>
        </Card>
      ) : null}

      {data.insights.length ? (
        <Disclosure icon="bulb" title="Insights" subtitle={`${data.insights.length} thing${data.insights.length === 1 ? "" : "s"} to notice`}>
          {data.insights.map((i) => (
            <View key={i.id} style={{ gap: 2 }}>
              <T style={{ fontWeight: "700" }}>{i.title}</T>
              <T variant="small">{i.text.charAt(0).toUpperCase() + i.text.slice(1)}</T>
            </View>
          ))}
        </Disclosure>
      ) : null}

      <Menu>
        <MenuRow first icon="chatbubbles" label="Ask the AI coach" detail="Answers from your own data" onPress={() => router.push("/coach")} />
        <MenuRow icon="sparkles" label="Weekly review" detail="One change for next week" onPress={() => router.push("/review")} />
        <MenuRow icon="scale" label="Body weight"
          detail={weight.latest ? `${weight.latest.trend.toFixed(1)} kg${weight.weeklyRate != null ? ` · ${weight.weeklyRate > 0 ? "+" : ""}${weight.weeklyRate.toFixed(2)} kg a week` : ""}` : "Add your first weigh-in"}
          onPress={() => router.push("/(tabs)/progress")} />
      </Menu>
    </Screen>
  );
}
