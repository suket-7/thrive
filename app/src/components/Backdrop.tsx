import { useId } from "react";
import { StyleSheet, View } from "react-native";
import Svg, { Defs, RadialGradient, Rect, Stop } from "react-native-svg";
import { wash } from "@/lib/theme";

type Light = { color: "pink" | "amber" | "coral" | "teal" | "mauve"; /** Centre and reach, in % of the page. */ x: number; y: number; rx: number; ry: number; strength: number };

/** A main tab, which runs to the top of the screen: the brand picture's light, pink and amber above, teal below. */
const FULL: Light[] = [
  { color: "pink", x: 0, y: 0, rx: 78, ry: 38, strength: 1 },
  { color: "amber", x: 100, y: 0, rx: 78, ry: 34, strength: 1 },
  { color: "coral", x: 100, y: 42, rx: 62, ry: 26, strength: 0.5 },
  { color: "teal", x: 0, y: 84, rx: 88, ry: 38, strength: 0.75 },
  { color: "mauve", x: 100, y: 92, rx: 72, ry: 30, strength: 0.6 },
];
/** Under a header bar: nothing reaches the top edge, so the plain bar runs into the page without a seam. */
const BELOW_HEADER: Light[] = [
  { color: "pink", x: 0, y: 26, rx: 70, ry: 25, strength: 0.75 },
  { color: "amber", x: 100, y: 24, rx: 66, ry: 23, strength: 0.75 },
  { color: "teal", x: 0, y: 86, rx: 88, ry: 34, strength: 0.65 },
  { color: "mauve", x: 100, y: 94, rx: 72, ry: 28, strength: 0.55 },
];

/** Soft coloured light behind a page, for its glass to pick up. It stays still while the page scrolls. */
export function Backdrop({ belowHeader }: { belowHeader?: boolean }) {
  const id = "wash" + useId().replace(/[^a-zA-Z0-9]/g, "");
  const lights = belowHeader ? BELOW_HEADER : FULL;
  return (
    <View pointerEvents="none" accessible={false} importantForAccessibility="no-hide-descendants" style={StyleSheet.absoluteFill}>
      <Svg width="100%" height="100%" viewBox="0 0 100 100" preserveAspectRatio="none">
        <Defs>
          {lights.map((l, i) => (
            <RadialGradient key={i} id={`${id}${i}`} cx="0.5" cy="0.5" r="0.5">
              <Stop offset="0" stopColor={wash[l.color]} stopOpacity={wash.strength * l.strength} />
              <Stop offset="0.5" stopColor={wash[l.color]} stopOpacity={wash.strength * l.strength * 0.36} />
              <Stop offset="1" stopColor={wash[l.color]} stopOpacity={0} />
            </RadialGradient>
          ))}
        </Defs>
        {lights.map((l, i) => <Rect key={i} x={l.x - l.rx} y={l.y - l.ry} width={l.rx * 2} height={l.ry * 2} fill={`url(#${id}${i})`} />)}
      </Svg>
    </View>
  );
}
