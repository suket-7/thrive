import { useIsFocused } from "expo-router";
import { useEffect, useMemo, useState } from "react";
import { View } from "react-native";
import Svg, { Circle, Line, Path, Rect } from "react-native-svg";
import type { Exercise } from "@/lib/api";
import { Glow } from "@/components/ui";
import { drawFrame, type Palette } from "@/lib/exerciseDraw";
import { motionFor, repPhase } from "@/lib/exerciseMotion";
import { useReducedMotion } from "@/lib/motion";
import { colors } from "@/lib/theme";

export const MUSCLE_COLOURS = { primary: "#FF4D5E", secondary: "#FF9E57" };
const PALETTE: Palette = {
  body: "#C9D3E3", far: "#5C677B", joint: "#77839A", visor: "#1B2231", eye: "#5EF2FF", ...MUSCLE_COLOURS,
  load: colors.accent, scene: "#3A4658", cable: colors.muted, bg: colors.bg,
};
/** On a coloured card the floor and shadow are a dark tint of whatever is behind, instead of grey-blue. */
const ON_CARD: Palette = { ...PALETTE, far: "#8D8894", scene: "rgba(35, 6, 8, 0.34)", bg: "#3A1418" };
/** One rep (down and back up) takes this long. */
const REP_MS = 2600;

/**
 * An exercise performed by LiftIQ's robot coach, with the muscles it works on its body
 * (red = main muscles, orange = helpers). `animate={false}` shows a still frame, for lists.
 */
export function ExerciseFigure({ exercise, size = 160, animate = true, bare = false }: {
  exercise: Pick<Exercise, "pattern" | "equipment" | "primary" | "secondary" | "name">; size?: number; animate?: boolean; /** No box around it, for standing on a coloured card. */ bare?: boolean;
}) {
  const reduced = useReducedMotion();
  const motion = motionFor(exercise.pattern);
  // Only the screen in view animates: a figure left behind another screen would keep redrawing for nothing.
  const focused = useIsFocused();
  const playing = animate && !reduced && !!motion && focused;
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
        setT(repPhase((now - start) / REP_MS));
      }
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [playing]);

  const shapes = useMemo(
    () => (motion ? drawFrame(motion, playing ? t : 1, exercise.equipment, exercise.primary, exercise.secondary, bare ? ON_CARD : PALETTE) : []),
    [motion, playing, t, bare, exercise.equipment, exercise.primary, exercise.secondary],
  );

  if (!motion) return <View style={{ width: size, height: size }} />;
  return (
    <View
      style={{ width: size, height: size, borderRadius: size / 8, backgroundColor: bare ? "transparent" : colors.bg, overflow: "hidden" }}
      accessible
      accessibilityRole="image"
      accessibilityLabel={`Animation of ${exercise.name}`}
    >
      {bare ? <Glow color="#FFFFFF" size={size} opacity={0.22} style={{ top: 0, left: 0 }} /> : null}
      <Svg width={size} height={size} viewBox="0 0 120 120">
        {shapes.map((s, i) => {
          if (s.t === "line") return <Line key={i} x1={s.a[0]} y1={s.a[1]} x2={s.b[0]} y2={s.b[1]} stroke={s.c} strokeWidth={s.w} strokeLinecap="round" opacity={s.o ?? 1} />;
          if (s.t === "circle") return <Circle key={i} cx={s.p[0]} cy={s.p[1]} r={s.r} fill={s.fill} stroke={s.stroke} strokeWidth={s.sw ?? 0} opacity={s.o ?? 1} />;
          if (s.t === "path") return <Path key={i} d={s.d} fill={s.fill} opacity={s.o ?? 1} />;
          return <Rect key={i} x={s.x} y={s.y} width={s.w} height={s.h} rx={s.r ?? 0} fill={s.fill} opacity={s.o ?? 1} />;
        })}
      </Svg>
    </View>
  );
}
