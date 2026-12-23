import { router } from "expo-router";
import { View } from "react-native";
import { Button, Card, CardHeader, Loading, Row, Screen, T } from "@/components/ui";
import type { Targets } from "@/lib/api";
import { localDate } from "@/lib/date";
import { colors, section } from "@/lib/theme";
import { useApi } from "@/lib/useApi";

const SOURCE = {
  measured: { label: "Your measured body fat", trust: "Most accurate", detail: "From the body fat you entered or a scan." },
  tape: { label: "Worked out from your tape measurements", trust: "Accurate", detail: "US Navy method, from your waist and neck (and hips) in Body measurements." },
  picked: { label: "The body shape you picked", trust: "Rough", detail: "You picked a picture when you set up. Photos are usually off by 4 to 8 points." },
  estimated: { label: "A guess from your height, weight and age", trust: "Least accurate", detail: "You haven't told us your body fat, so it counts for very little." },
} as const;

function Line({ label, value, note, strong }: { label: string; value: string; note?: string; strong?: boolean }) {
  return (
    <View style={{ gap: 2 }}>
      <Row style={{ justifyContent: "space-between", alignItems: "flex-start", gap: 12 }}>
        <T style={{ flex: 1, fontWeight: strong ? "800" : "600" }}>{label}</T>
        <T variant={strong ? "h3" : "body"} style={{ fontWeight: "700" }}>{value}</T>
      </Row>
      {note ? <T variant="small">{note}</T> : null}
    </View>
  );
}

const sign = (n: number) => `${n >= 0 ? "+" : "−"}${Math.abs(n).toLocaleString()} kcal`;

/** Where the calorie target comes from, line by line, and how to make it more accurate. */
export default function Numbers() {
  const { data, error, reload } = useApi<{ targets: Targets }>(`/targets?date=${localDate()}`);
  if (!data) return <Loading error={error} onRetry={reload} />;
  const t = data.targets;
  const ex = t.explain, bf = t.bodyFat;
  if (!ex || !bf) return <Loading error="Update the app to see this screen." />;
  const src = SOURCE[bf.source];
  const weak = bf.source === "picked" || bf.source === "estimated";

  return (
    <Screen refreshing={false} onRefresh={reload}>
      <Card tint={section.food}>
        <T variant="label" color={section.food}>Your calories today</T>
        <T variant="h1">{t.kcal.toLocaleString()} kcal</T>
        <T variant="small">Built from your body, your goal and what you&apos;ve done today. Nothing here is a guess you can&apos;t change.</T>
      </Card>

      <Card>
        <CardHeader icon="body" color={section.food} title="Body fat" subtitle={`${bf.pct}% · ${src.trust}`} />
        <T>{src.label}.</T>
        <T variant="small">{src.detail} Muscle burns far more than fat, so someone with the same weight and less body fat needs more food. {Math.round(ex.katchShare * 100)}% of your resting burn is worked out from your {ex.leanMassKg} kg of lean mass.</T>
        {weak ? (
          <>
            <T variant="small" color={colors.text}>For a better number, enter your waist and neck (and hips if you&apos;re a woman) in Body measurements, or type in a reading from a body-fat scale or DEXA scan.</T>
            <Button title="Add measurements" icon="resize-outline" variant="secondary" onPress={() => router.push("/measurements")} />
          </>
        ) : null}
      </Card>

      <Card>
        <CardHeader icon="calculator" color={section.food} title="How it adds up" />
        <Line label="Resting burn (BMR)" value={`${t.bmr.toLocaleString()} kcal`} note={`What your body spends lying still. Mifflin-St Jeor says ${ex.mifflin}, lean-mass formula (Katch-McArdle) says ${ex.katch}.`} />
        <Line label="Daily life" value={sign(ex.dailyLife)} note="Work, walking around and chores, from the activity level you chose." />
        <Line label="Training" value={sign(ex.training)} note="Your usual lifting sessions, averaged over the week." />
        <Line label="Maintenance" value={`${t.tdee.toLocaleString()} kcal`} strong note={t.tdeeSource === "adaptive" ? "Measured from your food logs and weight trend." : "Calculated. Once you log food and weigh in for about 2 weeks, Thrive replaces this with your measured number."} />
        {ex.goalAdjust !== 0 ? <Line label="Your goal" value={sign(ex.goalAdjust)} note={ex.goalAdjust < 0 ? "A gentle deficit to lose fat." : "A small surplus to build muscle."} /> : null}
        {(t.baseKcal ?? t.kcal) !== t.tdee + ex.goalAdjust ? <Line label="Rest and training days" value={sign((t.baseKcal ?? t.kcal) - (t.tdee + ex.goalAdjust))} note="Carbs move up on days you train and down on rest days." /> : null}
        {(t.earnedKcal ?? 0) > 0 ? (
          <Line label="Earned from activity" value={sign(t.earnedKcal!)} note={[
            t.earned?.cardio ? `${t.earned.cardio} kcal from logged exercise` : "", t.earned?.steps ? `${t.earned.steps} kcal from steps beyond your goal` : "",
          ].filter(Boolean).join(" and ") + ". Only half of the extra is added back, because activity estimates run high."} />
        ) : null}
        <View style={{ height: 1, backgroundColor: colors.border }} />
        <Line label="Today's target" value={`${t.kcal.toLocaleString()} kcal`} strong />
      </Card>

      <Card>
        <CardHeader icon="sync" color={section.food} title="Stays in step with you" />
        <T variant="small">Run, cycle, play a sport or walk past your step goal, and the extra calories are added to today&apos;s target on Home and in Food automatically. Your body fat, weight and logged food feed back into these numbers too, so they get more accurate the more you use the app.</T>
      </Card>
    </Screen>
  );
}
