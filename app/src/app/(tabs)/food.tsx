import Ionicons from "@expo/vector-icons/Ionicons";
import { router } from "expo-router";
import { useState } from "react";
import { Alert, View } from "react-native";
import { Bar, Button, Card, CardHeader, Chips, CountUp, Disclosure, FadeIn, IconButton, Input, Loading, Menu, MenuRow, PageTitle, Ring, RoundButton, Row, Screen, Sheet, Stepper, T, Tap } from "@/components/ui";
import { TAB_FLOOR } from "@/components/FloatingTabBar";
import { WaterCard } from "@/components/WaterCard";
import { SyncStatus } from "@/components/SyncStatus";
import { api, type FoodEntry, type Meal, type Nutrients, type Targets } from "@/lib/api";
import { localDate, prettyDate, shiftDate } from "@/lib/date";
import { haptic } from "@/lib/haptics";
import { colors, fonts } from "@/lib/theme";
import { useToast } from "@/lib/toast";
import { newClientId, send, useOutbox } from "@/lib/outbox";
import { useApi } from "@/lib/useApi";

const MEALS: { key: Meal; label: string; icon: "sunny-outline" | "restaurant-outline" | "cafe-outline" | "moon-outline" }[] = [
  { key: "breakfast", label: "Breakfast", icon: "sunny-outline" },
  { key: "lunch", label: "Lunch", icon: "restaurant-outline" },
  { key: "snacks", label: "Snacks", icon: "cafe-outline" },
  { key: "dinner", label: "Dinner", icon: "moon-outline" },
];
const MEAL_CHIPS = MEALS.map((m) => ({ label: m.label, value: m.key }));

interface Day { date: string; entries: FoodEntry[]; totals: Nutrients; targets: Targets }

/** "2 × cup (240 g) · 480 g · 12 g protein" */
function entryDetail(e: FoodEntry) {
  if (e.servingLabel === "quick add") return `Quick add · ${Math.round(e.nutrients.protein)} g protein`;
  // "1 plate", "2 × egg", "3 × slice"
  const unit = e.servingLabel?.replace(/^1 /, "") ?? "";
  const portion = e.servingLabel && e.servingLabel !== "grams" ? (e.quantity === 1 ? `${e.servingLabel} · ` : `${e.quantity} × ${unit} · `) : "";
  return `${portion}${Math.round(e.grams)} g · ${Math.round(e.nutrients.protein)} g protein`;
}

export default function FoodTab() {
  const toast = useToast();
  const [date, setDate] = useState(localDate());
  const { data, error, loading, reload, stale } = useApi<Day>(`/nutrition/day?date=${date}`);
  // Entries logged without internet, shown until they're sent.
  const pending = useOutbox().flatMap((i) => (i.preview?.kind === "food" && i.preview.date === date ? [{ id: i.id, ...i.preview }] : []));
  // Logged items always show; tapping a meal opens the other ways to add to it.
  const [openMeal, setOpenMeal] = useState<Meal | null>(null);
  const [editing, setEditing] = useState<FoodEntry | null>(null);
  const [quickMeal, setQuickMeal] = useState<Meal | null>(null);
  const [copying, setCopying] = useState<Meal | null>(null);
  const [saveMeal, setSaveMeal] = useState<{ meal: Meal; label: string } | null>(null);

  if (!data) return <Loading tab error={error} onRetry={reload} />;
  const t = data.targets;
  const totals = Object.fromEntries(Object.entries(data.totals).map(([k, v]) => [k, v + pending.reduce((n, p) => n + ((p.nutrients as Record<string, number>)[k] ?? 0), 0)])) as Nutrients;
  const left = Math.round(t.kcal - totals.kcal);
  const isToday = date >= localDate();

  async function copyYesterday(meal: Meal, label: string) {
    setCopying(meal);
    try {
      const r = await api<{ count: number }>("POST", "/nutrition/copy", { from: shiftDate(date, -1), to: date, meal });
      if (r.count) {
        toast(`Copied ${r.count} item${r.count === 1 ? "" : "s"} from yesterday's ${label.toLowerCase()}`);
        void reload();
      } else toast(`Nothing was logged for ${label.toLowerCase()} the day before`, "info");
    } catch (e) {
      toast((e as Error).message, "error");
    } finally {
      setCopying(null);
    }
  }

  return (
    <Screen floor={TAB_FLOOR} refreshing={loading} onRefresh={reload}>
      <PageTitle title="Food" right={<RoundButton icon="search-outline" label="Find food" onPress={() => router.push(`/food/add?date=${date}`)} />} />
      <SyncStatus stale={stale} />
      <Row style={{ justifyContent: "space-between" }}>
        <IconButton icon="chevron-back" label="Previous day" size={20} style={{ backgroundColor: colors.secondary }} onPress={() => setDate(shiftDate(date, -1))} />
        <Tap onPress={() => setDate(localDate())} disabled={isToday} accessibilityRole="button" accessibilityLabel={isToday ? `Showing today` : `Showing ${prettyDate(date)}. Tap to go to today.`}>
          <T variant="h3" style={{ textAlign: "center" }}>{prettyDate(date)}</T>
          {!isToday ? <T variant="small" color={colors.accent} style={{ textAlign: "center" }}>Back to today</T> : null}
        </Tap>
        <IconButton icon="chevron-forward" label="Next day" size={20} style={{ backgroundColor: colors.secondary }} disabled={isToday} onPress={() => setDate(shiftDate(date, 1))} />
      </Row>

      <Card style={{ alignItems: "center", gap: 18, paddingVertical: 24 }}>
        <Ring value={totals.kcal} max={t.kcal} size={184} stroke={14} color={totals.kcal > t.kcal * 1.05 ? colors.danger : colors.energy}
          label={`${Math.abs(left)} calories ${left >= 0 ? "left" : "over"}`}>
          <CountUp value={Math.abs(left)} style={{ fontSize: 46, lineHeight: 56, fontFamily: fonts.display }} />
          <T variant="label">{left >= 0 ? "kcal left" : "kcal over"}</T>
        </Ring>
        {(t.earnedKcal ?? 0) > 0 ? (
          <Tap onPress={() => router.push("/numbers")} accessibilityRole="button" accessibilityLabel={`${t.earnedKcal} calories added for extra activity. Tap to see how.`}
            style={{ flexDirection: "row", alignItems: "center", gap: 8, paddingHorizontal: 14, paddingVertical: 8, borderRadius: 20, backgroundColor: colors.primarySoft }}>
            <Ionicons name="flame" size={16} color={colors.primary} />
            <T variant="small" color={colors.text}>+{t.earnedKcal} kcal earned from {[t.earned?.cardio ? "exercise" : "", t.earned?.steps ? "extra steps" : ""].filter(Boolean).join(" and ")}</T>
          </Tap>
        ) : null}
        <Row style={{ alignSelf: "stretch", gap: 14 }}>
          {([["Protein", totals.protein, t.protein, colors.protein], ["Carbs", totals.carbs, t.carbs, colors.carbs], ["Fat", totals.fat, t.fat, colors.fat]] as const).map(([label, value, max, color]) => (
            <View key={label} style={{ flex: 1, gap: 6 }} accessible accessibilityLabel={`${label}: ${Math.round(value)} of ${Math.round(max)} grams`}>
              <T variant="small">{label}</T>
              <T variant="h3">{Math.round(value)}<T variant="small"> / {Math.round(max)} g</T></T>
              <View style={{ height: 6, borderRadius: 3, backgroundColor: colors.border, overflow: "hidden" }}>
                <View style={{ width: `${max > 0 ? Math.min(100, (value / max) * 100) : 0}%`, height: "100%", backgroundColor: color }} />
              </View>
            </View>
          ))}
        </Row>
      </Card>

      {MEALS.map((m) => {
        const waiting = pending.filter((p) => p.meal === m.key);
        const items = data.entries.filter((e) => e.meal === m.key);
        const kcal = Math.round([...items, ...waiting].reduce((n, e) => n + e.nutrients.kcal, 0));
        const count = items.length + waiting.length;
        const expanded = openMeal === m.key;
        const summary = count ? `${kcal} kcal · ${count} item${count === 1 ? "" : "s"}` : "Nothing yet";
        return (
          <Card key={m.key} style={{ paddingVertical: 14 }}>
            <Row style={{ gap: 12 }}>
              <Tap onPress={() => { haptic.select(); setOpenMeal(expanded ? null : m.key); }} style={{ flex: 1 }} scaleTo={0.98}
                accessibilityRole="button" accessibilityState={{ expanded }} accessibilityLabel={`${m.label}. ${summary}`}>
                <CardHeader icon={m.icon} title={m.label} subtitle={summary}
                  right={<Ionicons name={expanded ? "chevron-up" : "chevron-down"} size={16} color={colors.faint} />} />
              </Tap>
              <IconButton icon="add" label={`Add food to ${m.label}`} filled size={22} onPress={() => router.push(`/food/add?meal=${m.key}&date=${date}`)} />
            </Row>
            {expanded || count ? (
              <FadeIn style={{ gap: 6 }}>
                {items.map((e) => (
                  <Tap
                    key={e._id}
                    onPress={() => { haptic.tap(); setEditing(e); }}
                    accessibilityRole="button"
                    accessibilityLabel={`${e.foodName}, ${Math.round(e.nutrients.kcal)} calories. Tap to edit or remove.`}
                    style={({ pressed }) => ({ paddingVertical: 10, borderTopWidth: 1, borderTopColor: colors.border, opacity: pressed ? 0.6 : 1 })}
                  >
                    <Row style={{ justifyContent: "space-between" }}>
                      <T style={{ flex: 1, fontWeight: "600" }} numberOfLines={1}>{e.foodName}</T>
                      <T variant="small" color={colors.text}>{Math.round(e.nutrients.kcal)} kcal</T>
                      <Ionicons name="chevron-forward" size={14} color={colors.faint} />
                    </Row>
                    <T variant="small">{entryDetail(e)}</T>
                  </Tap>
                ))}
                {waiting.map((p) => (
                  <View key={p.id} style={{ paddingVertical: 8 }} accessible accessibilityLabel={`${p.foodName}, waiting to sync`}>
                    <Row style={{ justifyContent: "space-between" }}>
                      <T style={{ flex: 1 }} numberOfLines={1} color={colors.muted}>{p.foodName}</T>
                      <T variant="small">{Math.round(p.nutrients.kcal)} kcal</T>
                    </Row>
                    <Row style={{ gap: 4 }}>
                      <Ionicons name="cloud-upload-outline" size={12} color={colors.warn} />
                      <T variant="small" color={colors.warn}>Waiting to sync</T>
                    </Row>
                  </View>
                ))}
                {expanded ? <>
                <Row style={{ gap: 8, paddingTop: 6 }}>
                  <MealAction icon="mic" label="Say it" onPress={() => router.push(`/food/photo?meal=${m.key}&date=${date}&voice=1`)} />
                  <MealAction icon="camera" label="Photo" onPress={() => router.push(`/food/photo?meal=${m.key}&date=${date}`)} />
                  <MealAction icon="flash" label="Quick add" onPress={() => setQuickMeal(m.key)} />
                </Row>
                {items.length ? (
                  <Button title="Save as my meal" icon="bookmark-outline" variant="ghost" style={{ height: 40 }}
                    onPress={() => setSaveMeal({ meal: m.key, label: m.label })} accessibilityHint="Lets you log these foods again in one tap" />
                ) : !waiting.length ? (
                  <Button title="Same as yesterday" icon="copy-outline" variant="ghost" style={{ height: 40 }}
                    loading={copying === m.key} onPress={() => void copyYesterday(m.key, m.label)}
                    accessibilityHint={`Copies yesterday's ${m.label.toLowerCase()} to this day`} />
                ) : null}
                </> : null}
              </FadeIn>
            ) : null}
          </Card>
        );
      })}

      <WaterCard date={date} />

      <Disclosure icon="leaf" title="Nutrients" subtitle="Fibre, iron, calcium, B12 and more">
        <Bar label="Fiber" value={totals.fiber} max={t.fiber} unit="g" color={colors.good} />
        {Object.entries(t.micros).map(([k, m]) => (
          <Bar key={k} label={m.label} value={totals[k as keyof Nutrients] ?? 0} max={m.amount} unit={m.unit} kind={m.kind} color={colors.accent} />
        ))}
        <T variant="small" color={colors.faint}>
          Targets: US Dietary Reference Intakes. Food values are estimates. Calorie target {t.kcal.toLocaleString()} kcal, maintenance ~{t.tdee.toLocaleString()} kcal ({t.tdeeSource === "adaptive" ? "measured from your logs" : "an estimate until you've logged about 2 weeks"}).
        </T>
      </Disclosure>

      <Menu>
        <MenuRow first icon="compass" label="Eat smart" detail="Fasting, cheap protein, holidays" onPress={() => router.push("/guide")} />
      </Menu>

      <EditEntrySheet entry={editing} onClose={() => setEditing(null)} onChanged={() => { setEditing(null); void reload(); }} />
      <QuickAddSheet meal={quickMeal} date={date} onClose={() => setQuickMeal(null)} onAdded={() => { setQuickMeal(null); void reload(); }} />
      <SaveMealSheet target={saveMeal} date={date} onClose={() => setSaveMeal(null)} />
    </Screen>
  );
}

/** A big, labelled way to log food, inside an open meal. */
function MealAction({ icon, label, onPress }: { icon: "mic" | "camera" | "flash"; label: string; onPress: () => void }) {
  return (
    <Tap onPress={() => { haptic.tap(); onPress(); }} accessibilityRole="button" accessibilityLabel={label}
      style={{ flex: 1, alignItems: "center", gap: 4, paddingVertical: 12, borderRadius: 16, backgroundColor: colors.cardAlt }}>
      <Ionicons name={icon} size={20} color={colors.primary} />
      <T variant="small" color={colors.text}>{label}</T>
    </Tap>
  );
}

/** Change how much was eaten, move it to another meal, or remove it. */
function EditEntrySheet({ entry, onClose, onChanged }: { entry: FoodEntry | null; onClose: () => void; onChanged: () => void }) {
  const toast = useToast();
  const [qty, setQty] = useState(1);
  const [meal, setMeal] = useState<Meal>("lunch");
  const [busy, setBusy] = useState(false);
  const [shown, setShown] = useState<FoodEntry | null>(null);
  // Reset the form whenever a different entry is opened.
  if (entry && entry !== shown) {
    setShown(entry);
    setQty(entry.quantity ?? 1);
    setMeal(entry.meal);
  }
  const e = entry ?? shown;
  if (!e) return null;

  const isGrams = e.servingLabel === "grams";
  const step = isGrams ? (e.quantity && e.quantity >= 100 ? 25 : 10) : 0.5;
  const ratio = qty / (e.quantity || 1);
  const kcal = Math.round(e.nutrients.kcal * ratio);
  const protein = Math.round(e.nutrients.protein * ratio);
  const unit = isGrams ? "g" : e.servingLabel === "quick add" ? "×" : `× ${e.servingLabel}`;

  async function save() {
    setBusy(true);
    try {
      await api("PATCH", `/nutrition/log/${e!._id}`, { meal, quantity: qty });
      toast("Entry updated");
      onChanged();
    } catch (err) {
      toast((err as Error).message, "error");
    } finally {
      setBusy(false);
    }
  }

  function remove() {
    Alert.alert("Remove this entry?", e!.foodName, [
      { text: "Cancel", style: "cancel" },
      {
        text: "Remove", style: "destructive", onPress: async () => {
          try {
            await api("DELETE", `/nutrition/log/${e!._id}`);
            toast("Removed");
            onChanged();
          } catch (err) {
            toast((err as Error).message, "error");
          }
        },
      },
    ]);
  }

  return (
    <Sheet visible={!!entry} onClose={onClose} title={e.foodName}>
      <T variant="label">Amount</T>
      <Stepper value={qty} onChange={setQty} step={step} min={step} max={5000} label="amount" format={(n) => `${n} ${unit}`} />
      <Row style={{ justifyContent: "center", gap: 16 }}>
        <T color={colors.text}>{kcal} kcal</T>
        <T color={colors.protein}>{protein} g protein</T>
      </Row>
      <T variant="label">Meal</T>
      <Chips options={MEAL_CHIPS} value={meal} onChange={setMeal} />
      <Button title="Save changes" icon="checkmark" onPress={save} loading={busy} disabled={qty === e.quantity && meal === e.meal} />
      <Button title="Remove from log" icon="trash-outline" variant="danger" onPress={remove} />
    </Sheet>
  );
}

/** Log calories (and optionally macros) without searching, e.g. a restaurant meal. */
function QuickAddSheet({ meal, date, onClose, onAdded }: { meal: Meal | null; date: string; onClose: () => void; onAdded: () => void }) {
  const toast = useToast();
  const [name, setName] = useState("");
  const [kcal, setKcal] = useState("");
  const [protein, setProtein] = useState("");
  const [carbs, setCarbs] = useState("");
  const [fat, setFat] = useState("");
  const [busy, setBusy] = useState(false);
  const num = (s: string) => Number(s.replace(",", ".")) || 0;
  const label = MEALS.find((m) => m.key === meal)?.label ?? "";

  async function add() {
    if (!meal) return;
    setBusy(true);
    try {
      const nutrients = { kcal: num(kcal), protein: num(protein), carbs: num(carbs), fat: num(fat), fiber: 0, iron: 0, calcium: 0, b12: 0, vitD: 0, sodium: 0, potassium: 0, magnesium: 0, zinc: 0 };
      const r = await send({
        method: "POST", path: "/nutrition/quick", body: { date, meal, name: name.trim() || undefined, kcal: nutrients.kcal, protein: nutrients.protein, carbs: nutrients.carbs, fat: nutrients.fat, clientId: newClientId() },
        preview: { kind: "food", date, meal, foodName: name.trim() || "Quick add", grams: 0, servingLabel: "quick add", quantity: 1, nutrients },
      });
      toast(r.queued ? "Saved on this phone. It will sync when you're back online" : `Added to ${label.toLowerCase()}`, r.queued ? "info" : "success");
      setName(""); setKcal(""); setProtein(""); setCarbs(""); setFat("");
      onAdded();
    } catch (e) {
      toast((e as Error).message, "error");
    } finally {
      setBusy(false);
    }
  }

  return (
    <Sheet visible={!!meal} onClose={onClose} title={`Quick add · ${label}`}>
      <T variant="small">For food that isn&apos;t in the list, like a restaurant meal. Enter what you know.</T>
      <Input label="Name (optional)" value={name} onChangeText={setName} placeholder="e.g. Usual work lunch" />
      <Input label="Calories (kcal)" value={kcal} onChangeText={setKcal} keyboardType="number-pad" placeholder="500" />
      <Row style={{ alignItems: "flex-start" }}>
        <View style={{ flex: 1 }}><Input label="Protein g" value={protein} onChangeText={setProtein} keyboardType="decimal-pad" placeholder="0" /></View>
        <View style={{ flex: 1 }}><Input label="Carbs g" value={carbs} onChangeText={setCarbs} keyboardType="decimal-pad" placeholder="0" /></View>
        <View style={{ flex: 1 }}><Input label="Fat g" value={fat} onChangeText={setFat} keyboardType="decimal-pad" placeholder="0" /></View>
      </Row>
      <Button title="Add" icon="add" onPress={add} loading={busy} disabled={num(kcal) < 1} />
    </Sheet>
  );
}

/** Saves the foods in one meal (e.g. today's breakfast) as a reusable meal. */
function SaveMealSheet({ target, date, onClose }: { target: { meal: Meal; label: string } | null; date: string; onClose: () => void }) {
  const toast = useToast();
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);
  const [shown, setShown] = useState(target);
  if (target && target !== shown) { setShown(target); setName(`My usual ${target.label.toLowerCase()}`); }
  const t = target ?? shown;
  if (!t) return null;
  async function save() {
    setBusy(true);
    try {
      const r = await api<{ skipped: number }>("POST", "/meals/from-log", { name: name.trim(), date, meal: t!.meal });
      toast(r.skipped ? `Saved. ${r.skipped} photo or quick-add item${r.skipped === 1 ? " wasn't" : "s weren't"} included` : `Saved "${name.trim()}"`);
      onClose();
    } catch (e) {
      toast((e as Error).message, "error");
    } finally {
      setBusy(false);
    }
  }
  return (
    <Sheet visible={!!target} onClose={onClose} title="Save as my meal">
      <T variant="small">Log these foods again in one tap from Add food → My meals.</T>
      <Input label="Name" value={name} onChangeText={setName} maxLength={60} placeholder="e.g. Usual breakfast" />
      <Button title="Save meal" icon="bookmark" onPress={save} loading={busy} disabled={!name.trim()} />
    </Sheet>
  );
}
