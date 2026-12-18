import Ionicons from "@expo/vector-icons/Ionicons";
import { router } from "expo-router";
import { useCallback, useEffect, useState, type ComponentProps } from "react";
import { BackHandler, Modal, Pressable, useWindowDimensions, View } from "react-native";
import { Button, Row, T } from "@/components/ui";
import { api, type User } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { daysSinceLastOpen, LONG_ABSENCE_DAYS, measureTarget, onTourRequested, type TourKind } from "@/lib/coachTour";
import { haptic } from "@/lib/haptics";
import { colors } from "@/lib/theme";

type IconName = ComponentProps<typeof Ionicons>["name"];
interface Step { target?: string; tab?: string; icon: IconName; title: string; text: string }

const first = (name: string): Step[] => [
  { icon: "sparkles", title: `Welcome${name ? `, ${name}` : ""}!`, text: "Let's take a quick tour of the app. It takes under a minute, and you can skip any time." },
  { target: "tab-index", tab: "/(tabs)", icon: "home", title: "Home: your day at a glance", text: "Your recovery score, calories, steps and water, plus one clear next thing to do. Start every day here." },
  { target: "tab-train", tab: "/(tabs)/train", icon: "barbell", title: "Train", text: "Your workout plan, with the weight and reps to aim for on every set. Tick each set and a rest timer starts." },
  { target: "tab-add", tab: "/(tabs)", icon: "add", title: "Log anything, fast", text: "Tap + to log food, water, your weight, sleep, a run or a workout. Choose Speak and just say it: \"do roti, ek katori dal\"." },
  { target: "tab-food", tab: "/(tabs)/food", icon: "restaurant", title: "Food", text: "Search Indian foods, scan a barcode or photograph your plate. Your calorie target fits your body, and grows when you exercise more." },
  { target: "tab-progress", tab: "/(tabs)/progress", icon: "stats-chart", title: "Progress", text: "Weight trend, strength charts, steps and body measurements. Add your waist and neck for a more accurate calorie target." },
  { tab: "/(tabs)", icon: "checkmark-circle", title: "You're all set", text: "Ask your AI coach anything from Home. You can replay this tour from Account & settings → Take the app tour again." },
];

const returning = (name: string): Step[] => [
  { icon: "hand-right", title: `Welcome back${name ? `, ${name}` : ""}!`, text: "It's been a while. Here's a quick refresher on where everything is." },
  ...first(name).slice(1),
];

/**
 * The guided tour: dims the screen, spotlights one real part of the app at a time (the tab bar buttons) and
 * explains it. Shows once for a new user, again for someone who hasn't opened the app in a month, and on request.
 */
export function CoachTour() {
  const { user, setUser } = useAuth();
  const { width, height } = useWindowDimensions();
  const [kind, setKind] = useState<TourKind | null>(null);
  const [index, setIndex] = useState(0);
  const [measured, setMeasured] = useState<{ index: number; rect: { x: number; y: number; width: number; height: number } } | null>(null);
  // Only trust a measurement made for the step on screen.
  const hole = measured?.index === index ? measured.rect : null;

  const name = user?.name.split(" ")[0] ?? "";
  const steps = kind === "returning" ? returning(name) : first(name);
  const step = steps[index];

  // New here, or away for a month: start by themselves.
  const userId = user?.id;
  const needsFirst = user?.onboarded && user.tourSeen === false;
  useEffect(() => {
    if (!userId) return;
    let alive = true;
    void daysSinceLastOpen().then((days) => {
      if (!alive) return;
      if (needsFirst) setTimeout(() => alive && setKind("first"), 900);
      else if (days != null && days >= LONG_ABSENCE_DAYS) setTimeout(() => alive && setKind("returning"), 900);
    });
    return () => { alive = false; };
    // Only when the account changes: not every time the profile reloads.
  }, [userId]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => onTourRequested((k) => { setIndex(0); setMeasured(null); setKind(k); }), []);

  // Show the tab being explained, then find where its button is.
  useEffect(() => {
    if (!kind) return;
    let alive = true;
    if (step.tab) router.navigate(step.tab as never);
    if (!step.target) return;
    const id = step.target;
    // The tab bar may still be settling after a navigation, so measure once it has.
    const t = setTimeout(() => void measureTarget(id).then((r) => { if (alive && r) setMeasured({ index, rect: r }); }), 350);
    return () => { alive = false; clearTimeout(t); };
  }, [kind, index]); // eslint-disable-line react-hooks/exhaustive-deps

  const close = useCallback(async () => {
    const k = kind;
    setKind(null);
    setIndex(0);
    setMeasured(null);
    router.navigate("/(tabs)" as never);
    if (k === "replay" || !user || user.tourSeen) return;
    try {
      const r = await api<{ user: User }>("PUT", "/me/tour", { seen: true });
      setUser(r.user);
    } catch {
      // Offline: let them in. It may show once more next time.
      setUser({ ...user, tourSeen: true });
    }
  }, [kind, user, setUser]);

  useEffect(() => {
    if (!kind) return;
    const sub = BackHandler.addEventListener("hardwareBackPress", () => { void close(); return true; });
    return () => sub.remove();
  }, [kind, close]);

  if (!kind) return null;
  const last = index === steps.length - 1;
  const pad = 6;
  const spot = hole ? { x: hole.x - pad, y: hole.y - pad, w: hole.width + pad * 2, h: hole.height + pad * 2 } : null;
  const dim = "rgba(8,6,6,0.82)";
  const bubbleBottom = spot ? height - spot.y + 14 : undefined;

  return (
    <Modal transparent visible animationType="fade" statusBarTranslucent onRequestClose={() => void close()}>
      <View style={{ flex: 1 }} accessibilityViewIsModal>
        {/* Four panels around the spotlight (or one over everything), so only the lit part is clear. */}
        {spot ? (
          <>
            <View style={{ position: "absolute", left: 0, right: 0, top: 0, height: Math.max(0, spot.y), backgroundColor: dim }} />
            <View style={{ position: "absolute", left: 0, right: 0, top: spot.y + spot.h, bottom: 0, backgroundColor: dim }} />
            <View style={{ position: "absolute", left: 0, width: Math.max(0, spot.x), top: spot.y, height: spot.h, backgroundColor: dim }} />
            <View style={{ position: "absolute", left: spot.x + spot.w, right: 0, top: spot.y, height: spot.h, backgroundColor: dim }} />
            <View pointerEvents="none" style={{ position: "absolute", left: spot.x, top: spot.y, width: spot.w, height: spot.h, borderRadius: Math.min(spot.h, spot.w) / 2, borderWidth: 2, borderColor: colors.primary }} />
            {/* Touches on the lit button do nothing during the tour. */}
            <Pressable style={{ position: "absolute", left: spot.x, top: spot.y, width: spot.w, height: spot.h }} accessible={false} />
          </>
        ) : <View style={{ ...absolute, backgroundColor: dim }} />}

        <View
          style={{
            position: "absolute", left: 16, right: 16,
            ...(bubbleBottom != null ? { bottom: bubbleBottom } : { top: height * 0.28 }),
            maxWidth: 440, alignSelf: "center", width: Math.min(width - 32, 440),
            padding: 18, borderRadius: 24, gap: 12, backgroundColor: colors.card, borderWidth: 1, borderColor: colors.border,
          }}
        >
          <Row style={{ gap: 12 }}>
            <View style={{ width: 40, height: 40, borderRadius: 20, backgroundColor: colors.primary, alignItems: "center", justifyContent: "center" }}>
              <Ionicons name={step.icon} size={20} color={colors.onPrimary} />
            </View>
            <T variant="h3" style={{ flex: 1 }}>{step.title}</T>
          </Row>
          <T color={colors.muted}>{step.text}</T>
          <Row style={{ justifyContent: "space-between" }}>
            <View style={{ flexDirection: "row", gap: 6 }} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
              {steps.map((s, i) => <View key={s.title} style={{ width: i === index ? 18 : 7, height: 7, borderRadius: 4, backgroundColor: i === index ? colors.primary : colors.border }} />)}
            </View>
            <T variant="small" color={colors.faint}>{index + 1} of {steps.length}</T>
          </Row>
          <Row style={{ gap: 10 }}>
            {!last ? <Button title="Skip" variant="ghost" style={{ height: 46 }} onPress={() => void close()} accessibilityHint="Closes the tour" /> : null}
            <View style={{ flex: 1 }}>
              <Button title={last ? "Got it" : "Next"} icon={last ? "checkmark" : "arrow-forward"} onPress={() => { haptic.select(); if (last) void close(); else setIndex(index + 1); }} />
            </View>
          </Row>
        </View>
      </View>
    </Modal>
  );
}

const absolute = { position: "absolute", left: 0, right: 0, top: 0, bottom: 0 } as const;
