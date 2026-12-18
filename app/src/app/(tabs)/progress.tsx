import { router, useLocalSearchParams } from "expo-router";
import { useEffect, useState } from "react";
import { ScrollView, useWindowDimensions } from "react-native";
import { BarChart, Button, Card, CardHeader, Chips, Disclosure, EmptyState, Input, LineChart, Menu, MenuRow, PageTitle, RoundButton, Row, Screen, T } from "@/components/ui";
import { TAB_FLOOR } from "@/components/FloatingTabBar";
import { api, type WeightPoint } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { localDate, shortDay, shiftDate, weekdayShort } from "@/lib/date";
import { enableSteps, stepsSupported, syncSteps } from "@/lib/steps";
import { colors, section } from "@/lib/theme";
import { useToast } from "@/lib/toast";
import { send } from "@/lib/outbox";
import { useApi } from "@/lib/useApi";
import { WeekCard, type Summary } from "@/components/WeekSummary";
import { MeasurementsCard, VolumeCard } from "@/components/ProgressExtras";
import { SyncStatus } from "@/components/SyncStatus";
import { photosSupported } from "@/lib/photos";

interface WeightResponse { points: WeightPoint[]; weeklyRate: number | null; latest: WeightPoint | null; goal?: string }
interface Lift { exerciseId: string; name: string; e1rm: number; sessions: number }
interface LiftPoints { points: { date: string; e1rm: number; topSet: { weight: number; reps: number; rir?: number } | null }[] }

function rateMessage(rate: number | null, kg: number | undefined, goal?: string) {
  if (rate === null || !kg) return "Weigh in most mornings (after the toilet, before food) to see your real trend.";
  const pct = (rate / kg) * 100;
  if (goal === "cut") return pct <= -0.2 && pct >= -1.2 ? "Right in the 0.5-1%/week fat-loss zone." : pct > -0.2 ? "Slower than planned for a cut." : "Faster than ~1%/week - you may lose muscle.";
  if (goal === "bulk") return pct >= 0.1 && pct <= 0.6 ? "Lean-gain pace (~0.25-0.5%/week)." : pct < 0.1 ? "Not gaining yet - eat a little more." : "Gaining fast - mostly fat at this rate.";
  return Math.abs(pct) < 0.25 ? "Stable - good for maintenance or recomp." : "Drifting - check calories.";
}

export default function Progress() {
  const date = localDate();
  const { width } = useWindowDimensions();
  const chartW = width - 82;
  const { user } = useAuth();
  // Home can ask for a section to be open already (e.g. tapping the step count).
  const { open } = useLocalSearchParams<{ open?: string }>();
  const toast = useToast();

  const weight = useApi<WeightResponse>(`/weight?date=${date}&days=60`);
  const steps = useApi<{ days: { date: string; steps: number }[] }>(`/steps?date=${date}`);
  const lifts = useApi<{ lifts: Lift[] }>("/stats/lifts");
  const summary = useApi<Summary>(`/progress/summary?date=${date}`);
  const [kg, setKg] = useState("");
  const [stepInput, setStepInput] = useState("");
  const [liftId, setLiftId] = useState<string | null>(null);
  const [liftPoints, setLiftPoints] = useState<LiftPoints["points"]>([]);

  useEffect(() => {
    const id = liftId ?? lifts.data?.lifts[0]?.exerciseId;
    if (!id) return;
    api<LiftPoints>("GET", `/stats/exercise/${id}`).then((r) => setLiftPoints(r.points)).catch(() => {});
  }, [liftId, lifts.data]);

  async function saveWeight() {
    const v = Number(kg.replace(",", "."));
    if (!(v > 30 && v < 250)) return toast("Enter your weight in kg, e.g. 72.5", "error");
    try {
      const r = await send({ method: "PUT", path: "/weight", body: { date, kg: v }, key: `weight:${date}` });
      setKg("");
      toast(r.queued ? "Saved on this phone. It will sync when you're back online" : `Weight saved: ${v} kg`, r.queued ? "info" : "success");
      void weight.reload();
    } catch (e) {
      toast((e as Error).message, "error");
    }
  }

  async function saveSteps() {
    const v = parseInt(stepInput, 10);
    if (!(v >= 0)) return toast("Enter a number of steps", "error");
    try {
      const r = await send({ method: "PUT", path: "/steps", body: { days: [{ date, steps: v }], source: "manual" }, key: `steps:${date}` });
      setStepInput("");
      toast(r.queued ? "Saved on this phone. It will sync when you're back online" : `${v.toLocaleString()} steps saved`, r.queued ? "info" : "success");
      void steps.reload();
    } catch (e) {
      toast((e as Error).message, "error");
    }
  }

  async function sync() {
    await enableSteps();
    const r = await syncSteps();
    if (!r.ok) toast(r.reason ?? "Couldn't read steps from this phone", "info");
    else toast("Steps synced");
    void steps.reload();
  }

  const pts = weight.data?.points ?? [];
  const last7 = Array.from({ length: 7 }, (_, i) => shiftDate(date, i - 6));
  const stepsByDate = new Map((steps.data?.days ?? []).map((d) => [d.date, d.steps]));
  const currentLift = liftId ?? lifts.data?.lifts[0]?.exerciseId;

  return (
    <Screen floor={TAB_FLOOR} refreshing={weight.loading} onRefresh={() => { void weight.reload(); void steps.reload(); void lifts.reload(); void summary.reload(); }}>
      <PageTitle title="Progress" right={<RoundButton icon="settings-outline" label="Account and settings" onPress={() => router.push("/settings")} />} />
      <SyncStatus stale={weight.stale} />
      <Card>
        <CardHeader icon="scale" color={section.progress} title="Body weight"
          subtitle={weight.data?.weeklyRate != null ? `${weight.data.weeklyRate > 0 ? "+" : ""}${weight.data.weeklyRate.toFixed(2)} kg per week` : "Trend from your weigh-ins"}
          right={weight.data?.latest ? <T variant="h2">{weight.data.latest.trend.toFixed(1)}<T variant="small"> kg</T></T> : undefined} />
        <T variant="small">{rateMessage(weight.data?.weeklyRate ?? null, weight.data?.latest?.trend, weight.data?.goal)}</T>
        {pts.length > 1 ? (
          <>
            <LineChart
              width={chartW}
              series={[{ values: pts.map((p) => p.kg), color: colors.faint, dots: true, strokeWidth: 0 }, { values: pts.map((p) => p.trend), color: section.progress, strokeWidth: 3 }]}
              labels={pts.map((p) => shortDay(p.date))}
            />
            <T variant="small" color={colors.faint}>Dots = scale weight · line = trend, which smooths out water and food</T>
          </>
        ) : (
          <T variant="small" color={colors.faint}>Your chart appears after two weigh-ins.</T>
        )}
        <Row>
          <Input style={{ flex: 1, minWidth: 140 }} placeholder="Today's weight (kg)" value={kg} onChangeText={setKg} keyboardType="decimal-pad" />
          <Button title="Save" variant="secondary" onPress={saveWeight} disabled={!kg} />
        </Row>
      </Card>

      {summary.data ? <WeekCard s={summary.data} /> : null}

      <Disclosure icon="trending-up" title="Strength" subtitle="Estimated 1-rep max per lift">
        {currentLift ? <Button title="Lift history" variant="ghost" style={{ height: 36 }} onPress={() => router.push(`/exercise/${currentLift}`)} /> : null}
        {lifts.data?.lifts.length ? (
          <>
            <ScrollView horizontal showsHorizontalScrollIndicator={false}>
              <Chips options={lifts.data.lifts.slice(0, 10).map((l) => ({ label: l.name, value: l.exerciseId }))} value={currentLift} onChange={setLiftId} wrap={false} />
            </ScrollView>
            {liftPoints.length === 1 ? (
              <T variant="small">Your trend line appears after a second session of this lift. Latest: <T variant="small" color={colors.text}>{liftPoints[0].e1rm} kg</T></T>
            ) : liftPoints.length > 1 ? (
              <>
                <LineChart width={chartW} series={[{ values: liftPoints.map((p) => p.e1rm), color: section.progress, dots: true, strokeWidth: 3 }]} labels={liftPoints.map((p) => shortDay(p.date))} unit="" />
                <T variant="small">Latest: <T variant="small" color={colors.text}>{liftPoints.at(-1)!.e1rm} kg</T>
                  {liftPoints.at(-1)!.topSet ? ` (${liftPoints.at(-1)!.topSet!.weight} kg × ${liftPoints.at(-1)!.topSet!.reps})` : ""}</T>
              </>
            ) : null}
          </>
        ) : <EmptyState icon="trending-up" title="No lifts tracked yet" text="Finish a workout and your estimated 1-rep max for each lift will be charted here." />}
      </Disclosure>

      <VolumeCard date={date} />

      <Disclosure key={`steps-${open}`} defaultOpen={open === "steps"} icon="footsteps" title="Steps" subtitle={`Goal ${(user?.profile?.stepGoal ?? 8000).toLocaleString()} a day`}>
        {stepsSupported() ? <Button title="Sync from phone" icon="sync" variant="ghost" onPress={sync} /> : null}
        <BarChart width={chartW} values={last7.map((d) => stepsByDate.get(d) ?? 0)} labels={last7.map((d) => weekdayShort(d))} goal={user?.profile?.stepGoal ?? 8000} color={section.progress} />
        <Row>
          <Input style={{ flex: 1, minWidth: 140 }} placeholder="Enter today's steps" value={stepInput} onChangeText={setStepInput} keyboardType="number-pad" />
          <Button title="Save" variant="secondary" onPress={saveSteps} disabled={!stepInput} />
        </Row>
      </Disclosure>

      <MeasurementsCard />

      <Menu>
        {photosSupported ? <MenuRow first icon="images" label="Progress photos" detail="Private to this phone" onPress={() => router.push("/photos")} /> : null}
        <MenuRow first={!photosSupported} icon="flame" label="Streaks & badges"
          detail={summary.data ? `${summary.data.badges.filter((b) => b.earned).length} of ${summary.data.badges.length} badges earned` : undefined}
          onPress={() => router.push("/achievements")} />
        <MenuRow icon="sparkles" label="Weekly review" detail="Your week in numbers" onPress={() => router.push("/review")} />
        <MenuRow icon="people" label="Friends & trainer" detail="Leaderboard and invite code" onPress={() => router.push("/friends")} />
        <MenuRow icon="settings" label="Account & settings" detail="Profile, reminders, privacy, log out" onPress={() => router.push("/settings")} />
      </Menu>
    </Screen>
  );
}
