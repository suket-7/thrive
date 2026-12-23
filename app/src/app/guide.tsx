import Ionicons from "@expo/vector-icons/Ionicons";
import { useState } from "react";
import { Alert, View } from "react-native";
import { Button, Card, CardHeader, Chips, Row, Screen, T } from "@/components/ui";
import { api, type FastKind, type User } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { localDate, prettyDate } from "@/lib/date";
import { colors, section } from "@/lib/theme";

const FASTS: { label: string; value: FastKind; days: number; tip: string }[] = [
  { label: "Ramadan", value: "ramzan", days: 30, tip: "Split protein between the meal before dawn and the one after sunset, train after you break your fast (or just before), and drink water steadily through the evening." },
  { label: "Other fast", value: "other", days: 1, tip: "Tell the coach what your fast allows and it will plan around it." },
];
/** A fast started before the choices were changed still shows and can be ended. */
const fastFor = (kind: FastKind) => FASTS.find((f) => f.value === kind) ?? FASTS[1];

/** Protein per typical serving. Cost is a rough tier, not a price: prices vary by city and season. */
const BUDGET: { food: string; serving: string; protein: number; cost: 1 | 2 | 3; veg: boolean; note?: string }[] = [
  { food: "Eggs", serving: "3 eggs", protein: 18, cost: 1, veg: true },
  { food: "Dried beans or lentils", serving: "1 cup cooked", protein: 16, cost: 1, veg: true, note: "With rice for a complete protein" },
  { food: "Canned tuna", serving: "1 can (5 oz)", protein: 26, cost: 1, veg: false },
  { food: "Peanut butter", serving: "2 tbsp", protein: 7, cost: 1, veg: true, note: "High in calories: go easy on a cut" },
  { food: "Milk", serving: "1 cup", protein: 8, cost: 1, veg: true },
  { food: "Canned chickpeas or black beans", serving: "1/2 can", protein: 10, cost: 1, veg: true },
  { food: "Chicken thighs or breast", serving: "6 oz raw", protein: 35, cost: 2, veg: false },
  { food: "Ground turkey", serving: "4 oz raw", protein: 22, cost: 2, veg: false },
  { food: "Greek yogurt", serving: "1 cup", protein: 20, cost: 2, veg: true },
  { food: "Cottage cheese", serving: "1 cup", protein: 25, cost: 2, veg: true },
  { food: "Whey protein", serving: "1 scoop (30 g)", protein: 24, cost: 2, veg: true, note: "Cheap per gram of protein. Buy third-party tested brands" },
  { food: "Tofu", serving: "1/2 block (7 oz)", protein: 17, cost: 2, veg: true },
];

const FESTIVAL_TIPS = [
  "Eat a protein-rich meal before the party, so you arrive hungry for company, not for the whole buffet.",
  "Pick one plate of the desserts you love most, sit down, and enjoy it. Grazing is where the calories hide.",
  "Fill half the plate with turkey, chicken, fish or salad first, then add the rest.",
  "Walk after the meal: 15 minutes helps blood sugar and digestion.",
  "Log it anyway, without guilt. One big day is a blip; the weekly average is what matters.",
  "Back to your normal plan the next morning: no punishment fasting or extra-long cardio.",
];

export default function Guide() {
  const { user, setUser } = useAuth();
  const today = localDate();
  const active = user?.fasting && user.fasting.until >= today ? user.fasting : null;
  const [kind, setKind] = useState<FastKind>(active ? fastFor(active.kind).value : "ramzan");
  const fast = fastFor(kind);
  const [days, setDays] = useState<number>(fast.days);
  const [saving, setSaving] = useState(false);
  const [vegOnly, setVegOnly] = useState(user?.profile?.diet !== "nonveg");

  async function save(next: { kind: FastKind | null; until?: string }) {
    setSaving(true);
    try {
      const r = await api<{ user: User }>("PUT", "/me/fasting", next);
      setUser(r.user);
    } catch (e) {
      Alert.alert("Couldn't save", (e as Error).message);
    } finally {
      setSaving(false);
    }
  }
  const untilFor = (n: number) => {
    const d = new Date();
    d.setDate(d.getDate() + n - 1);
    return localDate(d);
  };

  return (
    <Screen>
      <Card tint={section.food}>
        <CardHeader icon="moon" color={section.food} title="Fasting mode" subtitle={active ? `${fastFor(active.kind).label} until ${prettyDate(active.until)}` : "Your plan and coach adapt while you fast"} />
        {active ? (
          <>
            <T variant="small">{fastFor(active.kind).tip}</T>
            <Button title="End my fast" icon="close-circle-outline" variant="secondary" loading={saving} onPress={() => void save({ kind: null })} />
          </>
        ) : (
          <>
            <Chips options={FASTS.map((f) => ({ label: f.label, value: f.value }))} value={kind} onChange={(v) => { setKind(v); setDays(fastFor(v).days); }} />
            <T variant="small">{fast.tip}</T>
            <T variant="label">How long</T>
            <Chips options={[1, 3, 7, 30].map((n) => ({ label: n === 1 ? "Today" : `${n} days`, value: n }))} value={days} onChange={setDays} />
            <Button title={`Start: ${days === 1 ? "today only" : `until ${prettyDate(untilFor(days))}`}`} icon="play" loading={saving} onPress={() => void save({ kind, until: untilFor(days) })} />
          </>
        )}
      </Card>

      <Card>
        <CardHeader icon="wallet" color={section.food} title="Protein on a budget" subtitle="Protein per serving · $ = cheapest" />
        <Chips options={[{ label: "Vegetarian", value: "veg" }, { label: "Everything", value: "all" }]} value={vegOnly ? "veg" : "all"} onChange={(v) => setVegOnly(v === "veg")} />
        {BUDGET.filter((b) => !vegOnly || b.veg).map((b, i) => (
          <Row key={b.food} style={{ alignItems: "flex-start", paddingVertical: 8, borderTopWidth: i ? 1 : 0, borderTopColor: colors.border }}>
            <View style={{ flex: 1, gap: 1 }}>
              <T style={{ fontWeight: "600" }}>{b.food}</T>
              <T variant="small">{b.serving}{b.note ? ` · ${b.note}` : ""}</T>
            </View>
            <View style={{ alignItems: "flex-end", gap: 1 }}>
              <T color={colors.primary} style={{ fontWeight: "700" }}>{b.protein} g</T>
              <T variant="small" color={colors.warn}>{"$".repeat(b.cost)}</T>
            </View>
          </Row>
        ))}
        <T variant="small" color={colors.faint}>Protein values are typical; check labels for packaged foods. Cost tiers are rough: prices vary by city and season.</T>
      </Card>

      <Card>
        <CardHeader icon="sparkles" color={colors.warn} title="Holidays and parties" subtitle="Enjoy them, without undoing your week" />
        {FESTIVAL_TIPS.map((t) => (
          <Row key={t} style={{ alignItems: "flex-start", gap: 8 }}>
            <Ionicons name="checkmark-circle" size={16} color={colors.primary} style={{ marginTop: 2 }} />
            <T variant="small" color={colors.text} style={{ flex: 1 }}>{t}</T>
          </Row>
        ))}
      </Card>
    </Screen>
  );
}
