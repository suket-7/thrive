import Ionicons from "@expo/vector-icons/Ionicons";
import { router } from "expo-router";
import { useEffect, useState, type ComponentProps, type ReactNode } from "react";
import { BackHandler, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Button, Card, Chips, CountUp, FadeIn, IconButton, Input, Loading, Row, Screen, T, Tap } from "@/components/ui";
import { Pop } from "@/components/Pop";
import { api, type Profile, type User } from "@/lib/api";
import { useApi } from "@/lib/useApi";
import type { ProgramInfo } from "./programs";
import { useAuth } from "@/lib/auth";
import { localDate } from "@/lib/date";
import { haptic } from "@/lib/haptics";
import { HEALTH_NOTICE } from "@/lib/legal";
import { colors, fonts } from "@/lib/theme";

type Equip = ProgramInfo["equipment"];
const LEVELS = ["beginner", "intermediate", "advanced"];

/** The program that best fits: right equipment, days closest to what they can train, level not above theirs. */
function recommendProgram(programs: ProgramInfo[], equipment: Equip, experience?: string, days?: number) {
  const level = LEVELS.indexOf(experience ?? "beginner");
  const fit = programs.filter((p) => p.equipment === equipment);
  const pool = fit.length ? fit : programs;
  const score = (p: ProgramInfo) => Math.abs(p.daysPerWeek - (days ?? 3)) * 2 + (LEVELS.indexOf(p.level) > level ? 3 : 0) + Math.abs(LEVELS.indexOf(p.level) - level) * 0.5
    + (p.focus === "Glutes & legs" || p.focus === "Body-part split" || p.focus === "Sports & athletic" ? 1 : 0);
  return [...pool].sort((a, b) => score(a) - score(b))[0]?.id;
}

/** Body shapes in plain words, with the body fat each roughly means. */
const BODY = {
  male: [
    { label: "Lean", detail: "Abs clearly visible", value: 12 },
    { label: "Fit", detail: "Flat stomach, some muscle shape", value: 17 },
    { label: "Average", detail: "A little soft around the belly", value: 24 },
    { label: "Heavier", detail: "Belly clearly sticks out", value: 32 },
  ],
  female: [
    { label: "Lean", detail: "Muscle lines visible", value: 20 },
    { label: "Fit", detail: "Toned, flat stomach", value: 26 },
    { label: "Average", detail: "Soft around hips and belly", value: 33 },
    { label: "Heavier", detail: "Carrying clearly extra weight", value: 41 },
  ],
};

const num = (s: string) => Number(s.replace(",", "."));

interface Result { kcal: number; protein: number; carbs: number; fat: number; tdee: number; note?: string | null }

/** Waits for the account to load, so an existing profile fills the form instead of the defaults. */
export default function Onboarding() {
  const { user } = useAuth();
  if (!user) return <Loading />;
  return <Questions user={user} />;
}

/** One question per screen. Single-choice screens move on by themselves when tapped. */
function Questions({ user }: { user: User }) {
  const { setUser } = useAuth();
  const insets = useSafeAreaInsets();
  const p = user.profile ?? {};
  const [form, setForm] = useState<Profile>({ activityLevel: "light", sessionMinutes: 60, ...p });
  const [birthYear, setBirthYear] = useState(p.birthYear ? String(p.birthYear) : "");
  const [height, setHeight] = useState(p.heightCm ? String(p.heightCm) : "");
  const [weight, setWeight] = useState(p.weightKg ? String(p.weightKg) : "");
  const [equipment, setEquipment] = useState<Equip | null>(null);
  const [accepted, setAccepted] = useState(false);
  const [index, setIndex] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<Result | null>(null);
  const programs = useApi<{ programs: ProgramInfo[] }>("/programs").data?.programs ?? [];
  const needsNotice = !user.disclaimerAccepted;

  const set = <K extends keyof Profile>(k: K, v: Profile[K]) => setForm((f) => ({ ...f, [k]: v }));
  const place = equipment ?? programs.find((pr) => pr.id === form.programId)?.equipment ?? null;
  const age = new Date().getFullYear() - num(birthYear);
  const numbersOk = age >= 18 && age <= 95 && num(height) >= 120 && num(height) <= 230 && num(weight) >= 30 && num(weight) <= 250;
  const paced = form.goal === "cut" || form.goal === "bulk";
  const lifts = !form.trainingStyles || form.trainingStyles.includes("strength");
  const steps = ["goal", "you", "body", "day", "styles", "training", ...(lifts ? ["place"] : []), "diet", "dietStyle", "cuisine", "avoid", "meals", ...(paced ? ["pace"] : []), "finish"] as const;
  const step = steps[Math.min(index, steps.length - 1)];

  const next = () => setIndex((i) => i + 1);
  // The celebration after an answer; the next question appears when it finishes.
  const [pop, setPop] = useState<{ icon: ComponentProps<typeof Ionicons>["name"]; label: string } | null>(null);
  const celebrate = (icon: ComponentProps<typeof Ionicons>["name"], label: string) => setPop({ icon, label });
  const back = () => setIndex((i) => Math.max(0, i - 1));
  const canLeave = user.onboarded;

  // The phone's back button goes to the previous question rather than out of the form.
  useEffect(() => {
    if (result || index === 0) return;
    const sub = BackHandler.addEventListener("hardwareBackPress", () => { back(); return true; });
    return () => sub.remove();
  }, [index, result]);

  async function save() {
    setBusy(true);
    setError(null);
    try {
      // Keep the current program when editing, unless where or how often they train has changed.
      const current = programs.find((pr) => pr.id === p.programId);
      const unchanged = current && current.equipment === place && form.trainingDaysPerWeek === p.trainingDaysPerWeek && form.experience === p.experience;
      const programId = unchanged ? current.id : recommendProgram(programs, place ?? (lifts ? "gym" : "bodyweight"), form.experience, form.trainingDaysPerWeek) ?? p.programId ?? "beginner_ab";
      const { user: updated } = await api<{ user: User }>("PUT", "/profile", {
        ...form, programId, date: localDate(), ...(needsNotice ? { acceptDisclaimer: true } : {}),
        birthYear: num(birthYear), heightCm: num(height), weightKg: num(weight),
      });
      setUser(updated);
      const { targets } = await api<{ targets: Result }>("GET", `/targets?date=${localDate()}`);
      haptic.success();
      setResult(targets);
    } catch (e) {
      haptic.error();
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  if (result) {
    return (
      <Screen>
        <View style={{ marginTop: insets.top + 24, alignItems: "center", gap: 6 }}>
          <T variant="label" color={colors.primary}>Your daily target</T>
          <CountUp value={result.kcal} style={{ fontSize: 68, lineHeight: 80, fontFamily: fonts.display }} />
          <T color={colors.muted}>calories a day</T>
        </View>
        <Card style={{ flexDirection: "row", gap: 0 }}>
          {([["Protein", result.protein, colors.protein], ["Carbs", result.carbs, colors.carbs], ["Fat", result.fat, colors.fat]] as const).map(([label, value, color]) => (
            <View key={label} style={{ flex: 1, alignItems: "center", gap: 2 }}>
              <T variant="h2" color={color}>{value} g</T>
              <T variant="small">{label}</T>
            </View>
          ))}
        </Card>
        <Card>
          <T variant="h3">How we got this</T>
          <T variant="small">You burn about {result.tdee.toLocaleString()} calories on an average day, counting your training.
            {result.kcal < result.tdee - 20 ? " We set the target below that so you lose fat." : result.kcal > result.tdee + 20 ? " We set the target above that so you can build muscle." : " Your target matches it."}</T>
          {result.note ? <T variant="small" color={colors.warn}>{result.note}</T> : null}
          <T variant="small">It is a starting estimate. Weigh in a few mornings a week and log whole days of food, and LiftIQ adjusts it after about two weeks.</T>
        </Card>
        <Button title="Start" variant="light" onPress={() => router.replace("/(tabs)")} />
      </Screen>
    );
  }

  /** A single-choice answer: records it and moves to the next question. */
  const Choice = ({ title, detail, selected, onPick, icon }: { title: string; detail?: string; selected: boolean; onPick: () => void; icon: ComponentProps<typeof Ionicons>["name"] }) => (
    <Tap onPress={() => { if (pop) return; haptic.success(); onPick(); celebrate(icon, title); }} accessibilityRole="radio" accessibilityState={{ checked: selected }} accessibilityLabel={detail ? `${title}. ${detail}` : title}>
      <Row style={{ gap: 14, padding: 12, borderRadius: 22, backgroundColor: selected ? "rgba(255,255,255,0.18)" : "rgba(255,255,255,0.08)", borderWidth: 1, borderColor: selected ? "#FFFFFF" : "rgba(255,255,255,0.1)" }}>
        <View style={{ width: 46, height: 46, borderRadius: 15, alignItems: "center", justifyContent: "center", backgroundColor: "rgba(255,255,255,0.1)" }}>
          <Ionicons name={icon} size={22} color={colors.text} />
        </View>
        <View style={{ flex: 1 }}>
          <T variant="h3">{title}</T>
          {detail ? <T variant="small">{detail}</T> : null}
        </View>
        {selected ? <Ionicons name="checkmark-circle" size={22} color={colors.text} /> : null}
      </Row>
    </Tap>
  );

  const Question = ({ title, why, children }: { title: string; why?: string; children: ReactNode }) => (
    <View style={{ gap: 12 }}>
      <View style={{ gap: 6, marginBottom: 8 }}>
        <T variant="h1">{title}</T>
        {why ? <T color={colors.muted}>{why}</T> : null}
      </View>
      {children}
    </View>
  );

  /** Tiles you can pick several of. */
  const Picks = ({ options, chosen, onToggle }: { options: readonly (readonly [string, string, ComponentProps<typeof Ionicons>["name"]])[]; chosen: string[]; onToggle: (v: string[]) => void }) => (
    <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 10 }}>
      {options.map(([value, label, icon], i) => {
        const on = chosen.includes(value);
        return (
          <FadeIn key={value} delay={i * 45} style={{ width: "47%", flexGrow: 1 }}>
            <Tap onPress={() => { haptic.select(); onToggle(on ? chosen.filter((c) => c !== value) : [...chosen, value]); }} scaleTo={0.9}
              accessibilityRole="checkbox" accessibilityState={{ checked: on }} accessibilityLabel={label}>
              <View style={{ alignItems: "center", gap: 8, paddingVertical: 18, borderRadius: 24, borderWidth: 1.5, borderColor: on ? "#FFFFFF" : "rgba(255,255,255,0.1)", backgroundColor: on ? "rgba(255,146,112,0.35)" : "rgba(255,255,255,0.08)" }}>
                <Ionicons name={on ? "checkmark-circle" : icon} size={28} color={colors.text} />
                <T variant="h3">{label}</T>
              </View>
            </Tap>
          </FadeIn>
        );
      })}
    </View>
  );

  // Called as functions, not <Components />, so typing doesn't remount the fields and close the keyboard.
  let content: ReactNode;
  if (step === "goal") {
    content = Question({ title: "What do you want?", children: <>
      {([["cut", "Lose fat", "Get leaner and keep your muscle", "flame"], ["bulk", "Build muscle", "Get bigger and stronger", "barbell"], ["maintain", "Stay and tone up", "Same weight, better shape", "body"]] as const)
        .map(([value, title, detail, icon]) => <View key={value}>{Choice({ icon, title, detail, selected: form.goal === value, onPick: () => setForm((f) => ({ ...f, goal: value, weeklyPacePct: f.goal === value ? f.weeklyPacePct : undefined })) })}</View>)}
    </> });
  } else if (step === "you") {
    content = Question({ title: "About you", why: "Your body's size decides most of what you burn.", children: <>
      <Chips options={[{ label: "Male", value: "male" }, { label: "Female", value: "female" }]} value={form.sex}
        onChange={(v) => setForm((f) => ({ ...f, sex: v as Profile["sex"], bodyFatPct: f.sex === v ? f.bodyFatPct : undefined, pregnant: v === "female" ? f.pregnant : false }))} />
      <Input label="Birth year" value={birthYear} onChangeText={setBirthYear} keyboardType="number-pad" placeholder="2000" maxLength={4} />
      <Input label="Height in cm" value={height} onChangeText={setHeight} keyboardType="number-pad" placeholder="172" maxLength={3} hint="5 ft 6 in is 168 cm, 5 ft 10 in is 178 cm" />
      <Input label="Weight in kg" value={weight} onChangeText={setWeight} keyboardType="decimal-pad" placeholder="72.5" maxLength={5} />
      {birthYear.length === 4 && age < 18 ? <T color={colors.danger}>LiftIQ is for adults aged 18 and over.</T> : null}
      {form.sex === "female" ? (
        <Tap onPress={() => set("pregnant", !form.pregnant)} style={{ flexDirection: "row", alignItems: "center", gap: 10 }} accessibilityRole="checkbox" accessibilityState={{ checked: !!form.pregnant }}>
          <Ionicons name={form.pregnant ? "checkbox" : "square-outline"} size={24} color={form.pregnant ? colors.primary : colors.muted} />
          <T style={{ flex: 1 }}>I&apos;m pregnant or breastfeeding</T>
        </Tap>
      ) : null}
      <Button title="Continue" variant="light" onPress={() => celebrate("body", "Got it!")} disabled={!form.sex || !numbersOk} />
    </> });
  } else if (step === "body") {
    content = Question({ title: "Which is closest to you?", why: "Muscle burns more than fat, so two people of the same weight need different amounts.", children: <>
      {BODY[form.sex ?? "male"].map((b) => <View key={b.label}>{Choice({ icon: "body", title: b.label, detail: b.detail, selected: form.bodyFatPct === b.value, onPick: () => set("bodyFatPct", b.value) })}</View>)}
      <Button title="Not sure" variant="ghost" onPress={() => { set("bodyFatPct", null); next(); }} />
    </> });
  } else if (step === "day") {
    content = Question({ title: "Your normal day", why: "Not counting workouts.", children: <>
      {([["sedentary", "Mostly sitting", "Desk job, classes, driving", "desktop"], ["light", "Some walking", "On your feet now and then", "walk"], ["moderate", "On your feet", "Teaching, shop work, lots of walking", "storefront"], ["very", "Physical work", "Lifting, building, farming, delivery on foot", "hammer"]] as const)
        .map(([value, title, detail, icon]) => <View key={value}>{Choice({ icon, title, detail, selected: form.activityLevel === value, onPick: () => set("activityLevel", value) })}</View>)}
    </> });
  } else if (step === "styles") {
    content = Question({ title: "What do you love doing?", why: "Pick as many as you like. The app puts these first.", children: <>
      {Picks({ chosen: form.trainingStyles ?? [], onToggle: (v) => set("trainingStyles", v), options: [["strength", "Lifting", "barbell"], ["running", "Running", "fitness"], ["walking", "Walking", "walk"], ["cycling", "Cycling", "bicycle"], ["yoga", "Yoga", "body"], ["hiit", "HIIT", "flash"], ["sports", "Sports", "football"], ["swimming", "Swimming", "water"]] })}
      <Button title="Continue" variant="light" disabled={!form.trainingStyles?.length} onPress={() => celebrate("heart", "Great mix!")} />
    </> });
  } else if (step === "dietStyle") {
    content = Question({ title: "How do you want to eat?", why: "This changes your protein, carbs and fat.", children: <>
      {([["balanced", "Balanced", "A bit of everything", "pie-chart"], ["high_protein", "High protein", "More protein for muscle and fullness", "nutrition"], ["low_carb", "Lower carb", "Fewer rotis and rice, more fats", "leaf"], ["fasting_window", "Time window", "Intermittent fasting: eat within set hours", "time"]] as const)
        .map(([value, title, detail, icon]) => <View key={value}>{Choice({ icon, title, detail, selected: form.dietStyle === value, onPick: () => set("dietStyle", value) })}</View>)}
    </> });
  } else if (step === "cuisine") {
    content = Question({ title: "What food is home for you?", why: "Your coach suggests dishes you actually eat.", children: <>
      {Picks({ chosen: form.cuisines ?? [], onToggle: (v) => set("cuisines", v), options: [["north_indian", "North Indian", "flame"], ["south_indian", "South Indian", "restaurant"], ["east_indian", "East Indian", "fish"], ["west_indian", "West Indian", "leaf"], ["mess", "Mess / canteen", "fast-food"], ["outside", "Eat out often", "storefront"], ["continental", "Continental", "pizza"], ["any", "Anything", "happy"]] })}
      <Button title="Continue" variant="light" disabled={!form.cuisines?.length} onPress={() => celebrate("restaurant", "Tasty!")} />
    </> });
  } else if (step === "avoid") {
    content = Question({ title: "Anything you leave out?", why: "Allergies or choice: we won't suggest these.", children: <>
      {Picks({ chosen: form.avoid ?? [], onToggle: (v) => set("avoid", v as Profile["avoid"]), options: [["dairy", "Dairy", "cafe"], ["gluten", "Gluten", "ban"], ["nuts", "Nuts", "ellipse"], ["soy", "Soy", "leaf"], ["eggs", "Eggs", "egg"]] })}
      <Button title={form.avoid?.length ? "Continue" : "I eat all of these"} variant="light" onPress={() => { set("avoid", form.avoid ?? []); celebrate("shield-checkmark", "Noted!"); }} />
    </> });
  } else if (step === "meals") {
    content = Question({ title: "How many meals a day?", children: <>
      {([[2, "Two", "sunny"], [3, "Three", "restaurant"], [4, "Four", "cafe"], [5, "Five or more", "fast-food"]] as const)
        .map(([value, title, icon]) => <View key={value}>{Choice({ icon, title, selected: form.mealsPerDay === value, onPick: () => set("mealsPerDay", value) })}</View>)}
    </> });
  } else if (step === "training") {
    content = Question({ title: "Your training", children: <>
      <T variant="label">Lifting experience</T>
      <Chips options={[{ label: "Under 1 year", value: "beginner" }, { label: "1-3 years", value: "intermediate" }, { label: "3+ years", value: "advanced" }]} value={form.experience} onChange={(v) => set("experience", v as Profile["experience"])} />
      <T variant="label">Days a week</T>
      <Chips options={[2, 3, 4, 5, 6].map((d) => ({ label: String(d), value: d }))} value={form.trainingDaysPerWeek} onChange={(v) => set("trainingDaysPerWeek", v)} />
      <T variant="label">Length of a workout</T>
      <Chips options={[30, 45, 60, 90].map((m) => ({ label: `${m} min`, value: m }))} value={form.sessionMinutes} onChange={(v) => set("sessionMinutes", v)} />
      <Button title="Continue" variant="light" onPress={() => celebrate("barbell", "Let's go!")} disabled={!form.experience || !form.trainingDaysPerWeek} />
    </> });
  } else if (step === "place") {
    content = Question({ title: "Where do you train?", why: "We pick a program to match. You can change it later.", children: <>
      {([["gym", "Gym", "Barbells and machines", "barbell"], ["dumbbells", "Home with dumbbells", undefined, "home"], ["bodyweight", "Home, no equipment", undefined, "body"]] as const)
        .map(([value, title, detail, icon]) => <View key={value}>{Choice({ icon, title, detail, selected: place === value, onPick: () => setEquipment(value) })}</View>)}
    </> });
  } else if (step === "diet") {
    content = Question({ title: "What do you eat?", why: "Food ideas and search results will match.", children: <>
      {([["veg", "Vegetarian", "Dairy, no eggs", "leaf"], ["eggetarian", "Vegetarian + eggs", undefined, "egg"], ["nonveg", "Non-vegetarian", undefined, "fish"], ["jain", "Jain", undefined, "flower"]] as const)
        .map(([value, title, detail, icon]) => <View key={value}>{Choice({ icon, title, detail, selected: form.diet === value, onPick: () => set("diet", value) })}</View>)}
    </> });
  } else if (step === "pace") {
    const kg = (pct: number) => `about ${((pct / 100) * num(weight)).toFixed(2)} kg a week`;
    const options = form.goal === "cut"
      ? [[0.25, "Gentle"], [0.5, "Steady (recommended)"], [0.75, "Fast"]] as const
      : [[0.1, "Gentle"], [0.2, "Steady (recommended)"], [0.35, "Fast"]] as const;
    content = Question({ title: form.goal === "cut" ? "How fast to lose?" : "How fast to gain?", why: form.goal === "cut" ? "Slower is easier to stick to." : "Gaining faster mostly adds fat.", children: <>
      {options.map(([value, title], n) => <View key={value}>{Choice({ icon: (["leaf", "walk", "flash"] as const)[n], title, detail: kg(value), selected: form.weeklyPacePct === value, onPick: () => set("weeklyPacePct", value) })}</View>)}
    </> });
  } else {
    content = Question({ title: needsNotice ? "One last thing" : "Ready to update", children: <>
      {needsNotice ? (
        <Card>
          <T variant="small">{HEALTH_NOTICE}</T>
          <Tap onPress={() => setAccepted((a) => !a)} style={{ flexDirection: "row", alignItems: "center", gap: 10 }} accessibilityRole="checkbox" accessibilityState={{ checked: accepted }}>
            <Ionicons name={accepted ? "checkbox" : "square-outline"} size={24} color={accepted ? colors.primary : colors.muted} />
            <T style={{ flex: 1 }}>I understand and I&apos;m at least 18 years old</T>
          </Tap>
        </Card>
      ) : null}
      {error ? <T color={colors.danger}>{error}</T> : null}
      <Button title="Show my plan" variant="light" onPress={save} loading={busy} disabled={!form.goal || !form.sex || !numbersOk || !form.diet || (needsNotice && !accepted)} />
    </> });
  }

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <Row style={{ paddingTop: insets.top + 12, paddingHorizontal: 20, gap: 14, height: insets.top + 64 }}>
        {index > 0 || canLeave ? <IconButton icon="arrow-back" label="Back" onPress={() => (index > 0 ? back() : router.back())} /> : null}
        <View style={{ flex: 1, height: 26, justifyContent: "center" }} accessible accessibilityLabel={`Question ${index + 1} of ${steps.length}`}>
          <View style={{ height: 4, borderRadius: 2, backgroundColor: "rgba(255,255,255,0.22)" }}>
            <View style={{ width: `${((index + 1) / steps.length) * 100}%`, height: "100%", borderRadius: 2, backgroundColor: "#FFFFFF" }} />
          </View>
          <View style={{ position: "absolute", left: `${((index + 0.5) / steps.length) * 88}%`, paddingHorizontal: 10, height: 24, borderRadius: 12, justifyContent: "center", backgroundColor: "#FFFFFF" }}>
            <T variant="small" color="#1A1211" style={{ fontWeight: "800" }}>{index + 1}/{steps.length}</T>
          </View>
        </View>
      </Row>
      <Screen key={step} animate={false}>
        <FadeIn>{content}</FadeIn>
      </Screen>
      <Pop show={!!pop} icon={pop?.icon ?? "checkmark"} label={pop?.label} onDone={() => { setPop(null); next(); }} />
    </View>
  );
}
