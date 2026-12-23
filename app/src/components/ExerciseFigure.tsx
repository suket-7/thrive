import { Image } from "expo-image";
import { useIsFocused } from "expo-router";
import { useEffect, useMemo, useState } from "react";
import { Animated, Easing, View } from "react-native";
import Svg, { Circle, Line, Path, Rect } from "react-native-svg";
import type { Exercise } from "@/lib/api";
import { Glow } from "@/components/ui";
import { imagesFor } from "@/lib/exerciseImages";
import { drawFrame, type Palette } from "@/lib/exerciseDraw";
import { motionFor, repPhase } from "@/lib/exerciseMotion";
import { useReducedMotion } from "@/lib/motion";
import { colors, deep, isDark, pastel } from "@/lib/theme";

export const MUSCLE_COLOURS = { primary: "#FF3B50", secondary: "#FF9A3D" };
/** In the box it stands in, or `onCard`: straight on a pastel card, whose colour the floor takes. */
const palette = (onCard: boolean): Palette => ({
  skin: "#F0C4A2", skinFar: "#C4906F", shade: "#B97F60", line: "#33211D", shorts: "#3F4664", shortsFar: "#2C3149", shoe: "#F7F4F1", eye: "#8FF3E8",
  // Dark hair would vanish against the dark stage, so there the coach goes silver-haired.
  ...(isDark() ? { hair: "#EDEAF4", hairLight: "#FFFFFF", load: "#A08F88", bar: "#D9CCC6" } : { hair: "#231C2B", hairLight: "#6A5F80", load: "#6B5C5F", bar: "#C9B8B1" }),
  ...MUSCLE_COLOURS,
  cable: colors.faint, scene: onCard ? colors.shade : colors.stageFloor, bg: onCard ? pastel.lilac : colors.stage,
});
/** One rep (down and back up) takes this long. */
const REP_MS = 3200;

/** How long each position is held, and how long the change between them takes. */
const HOLD_MS = 900;
const FADE_MS = 450;

/** One rep in two pictures: the start, a fade to the hardest point, and back. Still, it shows the hardest point. */
/** `inset` leaves that much room around the picture, for one standing in the corner of a card. */
function ExercisePhoto({ images, size: full, moving, name, inset = 0 }: { images: { start: number; peak?: number }; size: number; moving: boolean; name: string; inset?: number }) {
  const size = full - inset * 2;
  const peak = useState(() => new Animated.Value(1))[0];
  useEffect(() => {
    if (!moving || !images.peak) return peak.setValue(1);
    peak.setValue(0);
    const fade = (toValue: number) => Animated.timing(peak, { toValue, duration: FADE_MS, easing: Easing.inOut(Easing.quad), useNativeDriver: true });
    const loop = Animated.loop(Animated.sequence([Animated.delay(HOLD_MS), fade(1), Animated.delay(HOLD_MS), fade(0)]));
    loop.start();
    return () => loop.stop();
  }, [moving, images.peak, peak]);
  return (
    <View style={{ width: size, height: size, margin: inset, borderRadius: size / 8, overflow: "hidden" }} accessible accessibilityRole="image" accessibilityLabel={`Picture of ${name}`}>
      <Image source={images.start} style={{ width: size, height: size }} contentFit="cover" />
      {images.peak ? (
        <Animated.View style={{ position: "absolute", opacity: peak }}>
          <Image source={images.peak} style={{ width: size, height: size }} contentFit="cover" />
        </Animated.View>
      ) : null}
    </View>
  );
}

/**
 * An exercise shown as pictures of a person doing it (lib/exerciseImages.ts). One without pictures, such as an
 * exercise added later, is drawn instead: Thrive's coach, with the muscles it works on its body (red = main
 * muscles, orange = helpers). `animate={false}` shows a still, for lists.
 */
export function ExerciseFigure({ exercise, size = 160, animate = true, bare = false }: {
  exercise: Pick<Exercise, "pattern" | "equipment" | "primary" | "secondary" | "name"> & { id?: string }; size?: number; animate?: boolean; /** No box around it, for standing on a coloured card. */ bare?: boolean;
}) {
  const reduced = useReducedMotion();
  const motion = motionFor(exercise.pattern);
  // Only the screen in view animates: a figure left behind another screen would keep redrawing for nothing.
  const focused = useIsFocused();
  const images = imagesFor(exercise.id);
  const moving = animate && !reduced && focused;
  // The pictures animate themselves, so the drawn figure only needs redrawing when there are none.
  const playing = moving && !!motion && !images;
  const [t, setT] = useState(1);

  useEffect(() => {
    if (!playing) return;
    let frame = 0;
    const start = Date.now();
    let drawn = 0;
    const tick = () => {
      // About 30 pictures a second is smooth enough, and half the work of 60.
      const now = Date.now();
      if (now - drawn >= 32) {
        drawn = now;
        setT(repPhase((now - start) / REP_MS, motion?.lower));
      }
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [playing, motion]);

  const shapes = useMemo(
    () => (motion ? drawFrame(motion, playing ? t : 1, exercise.equipment, exercise.primary, exercise.secondary, palette(bare)) : []),
    [motion, playing, t, bare, exercise.equipment, exercise.primary, exercise.secondary],
  );

  if (images) return <ExercisePhoto images={images} size={size} moving={moving} name={exercise.name} inset={bare ? 14 : 0} />;
  if (!motion) return <View style={{ width: size, height: size }} />;
  return (
    <View
      style={{ width: size, height: size, borderRadius: size / 8, backgroundColor: bare ? "transparent" : colors.stage, overflow: "hidden" }}
      accessible
      accessibilityRole="image"
      accessibilityLabel={`Animation of ${exercise.name}`}
    >
      {bare ? <Glow color={isDark() ? deep.lilac : "#FFFFFF"} size={size} opacity={isDark() ? 0.28 : 0.7} style={{ top: 0, left: 0 }} /> : null}
      <Svg width={size} height={size} viewBox="0 0 120 120" style={{ position: "absolute" }}>
        {shapes.map((s, i) => {
          if (s.t === "line") return <Line key={i} x1={s.a[0]} y1={s.a[1]} x2={s.b[0]} y2={s.b[1]} stroke={s.c} strokeWidth={s.w} strokeLinecap="round" opacity={s.o ?? 1} />;
          if (s.t === "circle") return <Circle key={i} cx={s.p[0]} cy={s.p[1]} r={s.r} fill={s.fill} stroke={s.stroke} strokeWidth={s.sw ?? 0} opacity={s.o ?? 1} />;
          if (s.t === "path") return <Path key={i} d={s.d} fill={s.fill} stroke={s.stroke} strokeWidth={s.sw ?? 0} strokeLinejoin="round" strokeLinecap="round" opacity={s.o ?? 1} />;
          return <Rect key={i} x={s.x} y={s.y} width={s.w} height={s.h} rx={s.r ?? 0} fill={s.fill} opacity={s.o ?? 1} />;
        })}
      </Svg>
    </View>
  );
}
