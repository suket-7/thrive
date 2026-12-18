import { router } from "expo-router";
import { useEffect, useState } from "react";
import { Alert } from "react-native";
import { Button, Card, CardHeader, IconButton, Rating, Row, Screen, T } from "@/components/ui";
import { api } from "@/lib/api";
import { localDate } from "@/lib/date";
import { colors, section } from "@/lib/theme";
import { useToast } from "@/lib/toast";
import { send } from "@/lib/outbox";

const toMin = (t: string) => { const [h, m] = t.split(":").map(Number); return h * 60 + m; };
const toTime = (min: number) => { const m = ((min % 1440) + 1440) % 1440; return `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`; };
const hm = (h: number) => { const m = Math.round(h * 60); return `${Math.floor(m / 60)} h ${String(m % 60).padStart(2, "0")} min`; };
const sleepHours = (bed: string, wake: string) => (((toMin(wake) - toMin(bed)) + 1440) % 1440) / 60;

function TimeStepper({ label, value, onChange }: { label: string; value: string; onChange: (v: string) => void }) {
  return (
    <Row style={{ justifyContent: "space-between" }}>
      <T variant="label">{label}</T>
      <Row style={{ gap: 16 }}>
        <IconButton icon="remove-circle-outline" label={`${label} 15 minutes earlier`} size={30} color={colors.muted} onPress={() => onChange(toTime(toMin(value) - 15))} />
        <T variant="h2" style={{ width: 70, textAlign: "center" }} >{value}</T>
        <IconButton icon="add-circle-outline" label={`${label} 15 minutes later`} size={30} color={colors.muted} onPress={() => onChange(toTime(toMin(value) + 15))} />
      </Row>
    </Row>
  );
}

export default function CheckIn() {
  const toast = useToast();
  const date = localDate();
  const [bedtime, setBedtime] = useState("23:00");
  const [wakeTime, setWakeTime] = useState("07:00");
  const [r, setR] = useState<Record<string, number | null>>({ sleepQuality: null, soreness: null, energy: null, stress: null, motivation: null });
  /** Last night as tracked, if it was, and whether the user is correcting it. */
  const [tracked, setTracked] = useState<number | null>(null);
  const [fixing, setFixing] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    api<{ log: Record<string, unknown> | null }>("GET", `/recovery?date=${date}`).then(({ log }) => {
      if (!log) return;
      if (typeof log.sleepHours === "number") setTracked(log.sleepHours);
      if (typeof log.bedtime === "string") setBedtime(log.bedtime);
      if (typeof log.wakeTime === "string") setWakeTime(log.wakeTime);
      setR((prev) => Object.fromEntries(Object.keys(prev).map((k) => [k, typeof log[k] === "number" ? (log[k] as number) : null])));
    }).catch(() => {});
  }, [date]);

  const hours = sleepHours(bedtime, wakeTime);
  const set = (k: string) => (v: number) => setR((p) => ({ ...p, [k]: v }));

  async function save() {
    setSaving(true);
    try {
      const res = await send({ method: "PUT", path: "/recovery", body: { date, ...(fixing ? { bedtime, wakeTime, sleepHours: Math.round(hours * 100) / 100 } : {}), ...r }, key: `recovery:${date}` });
      toast(res.queued ? "Saved on this phone. It will sync when you're back online" : "Check-in saved. Readiness updated", res.queued ? "info" : "success");
      router.back();
    } catch (e) {
      Alert.alert("Couldn't save", (e as Error).message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <Screen>
      <Card>
        <CardHeader icon="happy" color={section.recovery} title="How do you feel?" subtitle="Optional. Makes your recovery score sharper" />
        <Rating label="Sleep quality" value={r.sleepQuality} onChange={set("sleepQuality")} low="terrible" high="great" />
        <Rating label="Muscle soreness" value={r.soreness} onChange={set("soreness")} low="none" high="very sore" />
        <Rating label="Energy" value={r.energy} onChange={set("energy")} low="drained" high="full of energy" />
        <Rating label="Stress" value={r.stress} onChange={set("stress")} low="calm" high="very stressed" />
        <Rating label="Motivation to train" value={r.motivation} onChange={set("motivation")} low="none" high="fired up" />
      </Card>
      <Card>
        <CardHeader icon="moon" color={section.recovery} title="Last night's sleep"
          subtitle={fixing ? hm(hours) : tracked != null ? `${hm(tracked)}, tracked for you` : "No night recorded"} />
        {fixing ? (
          <>
            <TimeStepper label="Bedtime" value={bedtime} onChange={setBedtime} />
            <TimeStepper label="Woke up" value={wakeTime} onChange={setWakeTime} />
          </>
        ) : <Button title="Not right? Correct it" variant="ghost" style={{ height: 40 }} onPress={() => setFixing(true)} />}
      </Card>
      <Button title="Save check-in" icon="checkmark" onPress={save} loading={saving} />
    </Screen>
  );
}
