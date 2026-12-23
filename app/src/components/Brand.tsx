import { View } from "react-native";
import Svg, { Path } from "react-native-svg";
import { T } from "@/components/ui";
import { colors, fonts } from "@/lib/theme";

/** One six-lobed outline of the mark, as a path around (50, 50). */
function lobes(radius: number, depth: number) {
  let d = "";
  for (let a = 0; a < 360; a += 3) {
    const t = (a * Math.PI) / 180;
    const r = radius + depth * Math.cos(6 * t);
    d += `${a ? "L" : "M"}${(50 + r * Math.sin(t)).toFixed(2)} ${(50 - r * Math.cos(t)).toFixed(2)}`;
  }
  return `${d}Z`;
}
/** Thrive's ring: thick at its six points, thin between them. Measured from the official logo. */
const RING = lobes(46, 3.1) + lobes(34.9, -2.2);

export function BrandMark({ size = 28, color = colors.text }: { size?: number; color?: string }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 100 100" accessible={false}>
      <Path d={RING} fill={color} fillRule="evenodd" />
    </Svg>
  );
}

/** The ring and the name, as on the website. */
export function BrandLockup({ size = 26, color = colors.text }: { size?: number; color?: string }) {
  return (
    <View accessible accessibilityLabel="Thrive" style={{ flexDirection: "row", alignItems: "center", gap: size * 0.34 }}>
      <BrandMark size={size} color={color} />
      <T color={color} style={{ fontFamily: fonts.display, fontSize: size * 1.02, lineHeight: size * 1.3, letterSpacing: -size * 0.02 }}>Thrive</T>
    </View>
  );
}
