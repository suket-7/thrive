import { useEffect, useState } from "react";
import { View } from "react-native";
import { Card, CardHeader, IconButton, Row } from "@/components/ui";
import { api, ApiError } from "@/lib/api";
import { haptic } from "@/lib/haptics";
import { colors } from "@/lib/theme";
import { useToast } from "@/lib/toast";
import { send } from "@/lib/outbox";

const GLASS = 250;
const WATER = "#38BDF8";

/** Water for one day: a glass per 250 ml of the goal, filled as you drink, and a + button. */
export function WaterCard({ date, ml: initialMl, goal: initialGoal, onChange }: {
  date: string; ml?: number; goal?: number; onChange?: (ml: number) => void;
}) {
  const toast = useToast();
  // Load it ourselves when the screen didn't pass it in.
  const [fetched, setFetched] = useState<{ date: string; ml: number; goal: number } | null>(null);
  useEffect(() => {
    if (initialMl !== undefined) return;
    api<{ ml: number; goal: number }>("GET", `/water?date=${date}`).then((r) => setFetched({ date, ...r })).catch(() => {});
  }, [date, initialMl]);
  // Taps show straight away; this local value is used until the screen's data changes.
  const base = initialMl ?? (fetched?.date === date ? fetched.ml : undefined);
  const [local, setLocal] = useState<{ base: number | undefined; date: string; ml: number; goal: number } | null>(null);
  const fresh = local && local.base === base && local.date === date ? local : null;
  const ml = fresh?.ml ?? base ?? 0;
  const goal = fresh?.goal ?? initialGoal ?? fetched?.goal ?? 2500;
  const setMl = (v: number, g = goal) => setLocal({ base, date, ml: v, goal: g });

  async function add(delta: number) {
    const before = ml;
    const next = Math.max(0, ml + delta);
    setMl(next); // show it straight away
    if (delta > 0) haptic.tap();
    if (before < goal && next >= goal) toast("Water goal reached 💧");
    try {
      const r = await api<{ ml: number; goal: number }>("POST", "/water/add", { date, ml: delta });
      setMl(r.ml, r.goal);
      onChange?.(r.ml);
    } catch (e) {
      if (e instanceof ApiError && e.status === 0) {
        // No connection: keep the new total and send it later.
        await send({ method: "PUT", path: "/water", body: { date, ml: next }, key: `water:${date}` }).catch(() => {});
        return;
      }
      setMl(before);
      toast((e as Error).message, "error");
    }
  }

  const filled = Math.floor(ml / GLASS);
  const litres = (n: number) => (n / 1000).toFixed(n % 1000 === 0 ? 0 : n % 100 === 0 ? 1 : 2).replace(/\.?0+$/, "");

  return (
    <Card style={{ paddingVertical: 14 }}>
      <CardHeader icon="water" color={WATER} title="Water" subtitle={`${litres(ml)} of ${litres(goal)} L · ${filled} glass${filled === 1 ? "" : "es"}`}
        right={
          <Row>
            <IconButton icon="remove" label="Remove a glass" color={colors.muted} size={20} disabled={ml <= 0} onPress={() => void add(-GLASS)} style={{ backgroundColor: colors.cardAlt }} />
            <IconButton icon="add" label="Add a glass (250 ml)" color={WATER} size={22} onPress={() => void add(GLASS)} style={{ backgroundColor: colors.cardAlt }} />
          </Row>
        } />
      <View style={{ height: 6, borderRadius: 3, backgroundColor: colors.border, overflow: "hidden" }}>
        <View style={{ width: `${goal > 0 ? Math.min(100, (ml / goal) * 100) : 0}%`, height: "100%", backgroundColor: WATER }} />
      </View>
    </Card>
  );
}
