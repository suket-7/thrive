import { useState } from "react";
import { View } from "react-native";
import { Gradient, T } from "@/components/ui";
import { colors, heat } from "@/lib/theme";

const clamp = (n: number) => Math.min(1, Math.max(0, n));

/** A small speech bubble whose tail points at `at` (0-1) along the width below it. */
function Bubble({ at, text, color, ink }: { at: number; text: string; color: string; ink: string }) {
  const [track, setTrack] = useState(0);
  const [own, setOwn] = useState(0);
  const x = clamp(at) * track;
  return (
    <View onLayout={(e) => setTrack(e.nativeEvent.layout.width)} style={{ height: 34, opacity: own ? 1 : 0 }}>
      <View onLayout={(e) => setOwn(e.nativeEvent.layout.width)}
        style={{ position: "absolute", left: Math.max(0, Math.min(track - own, x - own / 2)), height: 27, justifyContent: "center", paddingHorizontal: 11, borderRadius: 14, backgroundColor: color }}>
        <T variant="small" color={ink} style={{ fontWeight: "600", fontSize: 12, lineHeight: 16 }}>{text}</T>
      </View>
      <View style={{ position: "absolute", left: Math.max(10, Math.min(track - 13, x - 1.5)), top: 26, width: 3, height: 8, backgroundColor: color }} />
    </View>
  );
}

/** A bar that warms from amber to green as it fills, with a bubble on the end saying where you are. */
export function Meter({ pct, text, over }: { pct: number; text: string; over?: boolean }) {
  const [width, setWidth] = useState(0);
  const color = over ? colors.danger : colors.good;
  return (
    <View>
      <Bubble at={pct} text={text} color={color} ink={colors.onGood} />
      <View onLayout={(e) => setWidth(e.nativeEvent.layout.width)} style={{ height: 12, borderRadius: 6, backgroundColor: color + "2E", overflow: "hidden" }}>
        <Gradient from={over ? "#F0A24A" : "#F5B731"} to={color} angle="horizontal" style={{ width: Math.max(12, clamp(pct) * width), height: 12, borderRadius: 6 }} />
      </View>
    </View>
  );
}

const DOTS = 36;

/** Two rows of dots from 0 to 100, deepening in colour up to the score. */
export function DotScale({ score, text }: { score: number; text: string }) {
  const at = Math.round(clamp(score / 100) * (DOTS - 1));
  return (
    <View style={{ alignSelf: "stretch", gap: 6 }}>
      <Bubble at={(at + 0.5) / DOTS} text={text} color={colors.primary} ink={colors.onPrimary} />
      {[0, 1].map((row) => (
        <View key={row} style={{ flexDirection: "row", justifyContent: "space-between" }}>
          {Array.from({ length: DOTS }, (_, i) => (
            <View key={i} style={{ width: 6.5, height: 6.5, borderRadius: 4, backgroundColor: i > at ? colors.track : heat[Math.min(heat.length - 1, Math.floor((i / Math.max(1, at)) * heat.length))] }} />
          ))}
        </View>
      ))}
      <View style={{ flexDirection: "row", justifyContent: "space-between" }}>
        <T variant="small">0</T>
        <T variant="small">100</T>
      </View>
    </View>
  );
}
