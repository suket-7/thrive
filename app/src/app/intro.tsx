import Ionicons from "@expo/vector-icons/Ionicons";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { router, useLocalSearchParams } from "expo-router";
import { useRef, useState, type ComponentProps, type ReactNode } from "react";
import { Animated, ScrollView, useWindowDimensions, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Backdrop } from "@/components/Backdrop";
import { ExerciseFigure } from "@/components/ExerciseFigure";
import { Bar, Button, IconBadge, Ring, Row, T } from "@/components/ui";
import { haptic } from "@/lib/haptics";
import { useReducedMotion } from "@/lib/motion";
import { colors, glass, pastel, section } from "@/lib/theme";

type IconName = ComponentProps<typeof Ionicons>["name"];
interface Slide { key: string; color: string; icon: IconName; title: string; text: string; art: (w: number) => ReactNode }

export const INTRO_SEEN = "thrive_intro_seen";

const SQUAT = { id: "squat", name: "Squat", pattern: "squat_back", equipment: "barbell" as const, primary: ["quads", "glutes"], secondary: ["hamstrings", "back"] };

const slides = (): Slide[] => [
  {
    key: "train", color: section.train, icon: "barbell",
    title: "Always know what to lift",
    text: "A plan built for you, with the exact weight and reps to aim for on every set. It goes up when you're ready, and eases off when you're not.",
    art: () => <ExerciseFigure exercise={SQUAT} size={190} />,
  },
  {
    key: "food", color: section.food, icon: "restaurant",
    title: "Log food in seconds",
    text: "Say it, scan it or snap it: \"two eggs, toast and a coffee\". Hundreds of everyday foods, from chicken and rice to pizza and burritos, with protein, carbs and fat worked out for you.",
    art: (w) => (
      <View style={{ gap: 14, width: Math.min(280, w - 90) }}>
        <Row style={{ justifyContent: "space-between" }}>
          {(["mic", "barcode-outline", "camera-outline", "search"] as IconName[]).map((i) => <IconBadge key={i} icon={i} size={56} />)}
        </Row>
        <Bar label="Protein" value={96} max={140} unit="g" color={colors.protein} />
        <Bar label="Carbs" value={180} max={290} unit="g" color={colors.carbs} />
        <Bar label="Fat" value={48} max={70} unit="g" color={colors.fat} />
      </View>
    ),
  },
  {
    key: "calories", color: section.progress, icon: "flame",
    title: "Calories that fit your body",
    text: "Your target comes from your body fat, lean muscle, goal and lifestyle, not a generic formula. Run, walk extra or play a sport, and the calories you burn are added to your day automatically.",
    art: () => (
      <Row style={{ gap: 20 }}>
        <Ring value={1480} max={2260} size={128} stroke={13} color={colors.energy}>
          <T variant="h1">780</T>
          <T variant="small">kcal left</T>
        </Ring>
        <View style={{ gap: 8 }}>
          <View style={{ padding: 10, borderRadius: 14, backgroundColor: colors.primarySoft, flexDirection: "row", gap: 6, alignItems: "center" }}>
            <Ionicons name="flame" size={16} color={colors.primary} />
            <T variant="small" color={colors.text}>+160 from a run</T>
          </View>
          <View style={{ padding: 10, borderRadius: 14, backgroundColor: colors.cardAlt, flexDirection: "row", gap: 6, alignItems: "center" }}>
            <Ionicons name="body" size={16} color={colors.muted} />
            <T variant="small" color={colors.text}>Body fat 18%</T>
          </View>
        </View>
      </Row>
    ),
  },
  {
    key: "sleep", color: section.recovery, icon: "moon",
    title: "Sleep and recovery, tracked",
    text: "See a sleep score, how much sleep you owe and how steady your bedtime is. Connect your watch, or let your phone work out your night. A daily readiness score tells you when to push and when to rest.",
    art: () => (
      <Row style={{ gap: 20 }}>
        <Ring value={84} max={100} size={118} stroke={12} color={section.recovery}>
          <T variant="h1">84</T>
          <T variant="small">sleep</T>
        </Ring>
        <Ring value={78} max={100} size={118} stroke={12} color={section.today}>
          <T variant="h1">78</T>
          <T variant="small">ready</T>
        </Ring>
      </Row>
    ),
  },
  {
    key: "coach", color: section.coach, icon: "sparkles",
    title: "A coach in your pocket",
    text: "Ask anything about training, food or recovery and get answers based on your own numbers. Track runs and walks on a map, count steps and watch your progress build up.",
    art: (w) => (
      <View style={{ gap: 8, width: Math.min(300, w - 76) }}>
        <View style={{ alignSelf: "flex-end", maxWidth: "85%", padding: 12, borderRadius: 16, borderBottomRightRadius: 4, backgroundColor: pastel.peach }}>
          <T>Why am I so tired today?</T>
        </View>
        <View style={{ alignSelf: "flex-start", maxWidth: "92%", padding: 12, borderRadius: 16, borderBottomLeftRadius: 4, backgroundColor: colors.card, borderWidth: 1, borderColor: colors.border }}>
          <T>You slept 5.5 h and you&apos;re 3 h short this week. Keep today light and aim for bed by 10:30.</T>
        </View>
      </View>
    ),
  },
];

/** Shown once, the first time the app is opened: what Thrive does for you, in 5 swipes. */
export default function Intro() {
  const SLIDES = slides();
  const { replay } = useLocalSearchParams<{ replay?: string }>();
  const { width } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const reduced = useReducedMotion();
  const [index, setIndex] = useState(0);
  const scrollX = useState(() => new Animated.Value(0))[0];
  const pager = useRef<{ scrollTo: (o: { x: number; animated?: boolean }) => void } | null>(null);
  const last = index === SLIDES.length - 1;

  function goTo(i: number) {
    haptic.select();
    pager.current?.scrollTo({ x: i * width, animated: !reduced });
    setIndex(i);
  }
  async function finish() {
    haptic.success();
    if (replay) return router.back();
    await AsyncStorage.setItem(INTRO_SEEN, "1").catch(() => {});
    router.replace("/login");
  }

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg, paddingTop: insets.top, paddingBottom: insets.bottom + 12 }}>
      <Backdrop />
      <Row style={{ justifyContent: "space-between", paddingHorizontal: 16, height: 48 }}>
        <T variant="small" color={colors.faint}>{index + 1} of {SLIDES.length}</T>
        {!last ? <Button title="Skip" variant="ghost" style={{ height: 40, paddingHorizontal: 10 }} onPress={finish} accessibilityHint="Skips the introduction" /> : <View />}
      </Row>

      <Animated.ScrollView
        ref={pager as never}
        horizontal pagingEnabled showsHorizontalScrollIndicator={false} scrollEventThrottle={16} style={{ flex: 1 }}
        onScroll={Animated.event([{ nativeEvent: { contentOffset: { x: scrollX } } }], { useNativeDriver: true })}
        onMomentumScrollEnd={(e) => setIndex(Math.round(e.nativeEvent.contentOffset.x / width))}
      >
        {SLIDES.map((s, i) => {
          const range = [(i - 1) * width, i * width, (i + 1) * width];
          const artStyle = reduced ? {} : {
            opacity: scrollX.interpolate({ inputRange: range, outputRange: [0, 1, 0], extrapolate: "clamp" }),
            transform: [
              { scale: scrollX.interpolate({ inputRange: range, outputRange: [0.75, 1, 0.75], extrapolate: "clamp" }) },
              { translateX: scrollX.interpolate({ inputRange: range, outputRange: [width * 0.25, 0, -width * 0.25], extrapolate: "clamp" }) },
            ],
          };
          return (
            <ScrollView key={s.key} style={{ width }} contentContainerStyle={{ paddingHorizontal: 20, gap: 18, paddingBottom: 16 }} showsVerticalScrollIndicator={false} accessibilityLabel={`${s.title}. ${s.text}`}>
              <Animated.View style={[{ height: 280, alignItems: "center", justifyContent: "center", borderRadius: 34, borderWidth: 1, borderColor: colors.cardBorder, backgroundColor: colors.card, boxShadow: glass.card }, artStyle]}>{s.art(width)}</Animated.View>
              <IconBadge icon={s.icon} color={s.color} size={44} />
              <T variant="h1" style={{ fontSize: 36, lineHeight: 40, letterSpacing: -1 }}>{s.title}</T>
              <T color={colors.muted} style={{ fontSize: 16, lineHeight: 24 }}>{s.text}</T>
            </ScrollView>
          );
        })}
      </Animated.ScrollView>

      <View style={{ flexDirection: "row", justifyContent: "center", gap: 6, paddingVertical: 14 }} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
        {SLIDES.map((s, i) => <View key={s.key} style={{ width: i === index ? 24 : 8, height: 8, borderRadius: 4, backgroundColor: i === index ? colors.energy : colors.shade }} />)}
      </View>

      <Row style={{ paddingHorizontal: 24, gap: 12 }}>
        {index > 0 ? <View style={{ flex: 1 }}><Button title="Back" variant="secondary" onPress={() => goTo(index - 1)} /></View> : null}
        <View style={{ flex: 2 }}>
          <Button title={last ? (replay ? "Done" : "Get started") : "Next"} icon={last ? "rocket-outline" : "arrow-forward"} onPress={() => (last ? void finish() : goTo(index + 1))} />
        </View>
      </Row>
    </View>
  );
}
