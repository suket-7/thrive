import { BlurView } from "expo-blur";
import { GlassView, isGlassEffectAPIAvailable, isLiquidGlassAvailable } from "expo-glass-effect";
import type { ComponentProps, ReactNode } from "react";
import { Platform, StyleSheet, View, type StyleProp, type ViewStyle } from "react-native";
import { floating, glass, isDark } from "@/lib/theme";

/** Apple's own Liquid Glass, on iOS 26 and later. */
const NATIVE = Platform.OS === "ios" && isLiquidGlassAvailable() && isGlassEffectAPIAvailable();

/** Browsers would draw the pane over plain text and fields inside it, so there it goes underneath. Phones draw in order. */
const UNDER: ViewStyle | null = Platform.OS === "web" ? { zIndex: -1 } : null;

/**
 * A pane of Liquid Glass, for the few things that float over a page: the tab bar, the coach bar, messages.
 * iOS 26 draws the real material. Elsewhere it is a blur with a lit rim. Android can only blur a page wrapped in a
 * BlurTargetView, passed as `blurTarget`; without one the pane is nearly solid, so text on it stays readable.
 * `native={false}` is for panes that fade in, since Apple's material doesn't show inside a faded view.
 */
export function GlassSurface({ children, radius, style, blurTarget, native = true, dense }: {
  children: ReactNode; radius: number; style?: StyleProp<ViewStyle>; blurTarget?: ComponentProps<typeof BlurView>["blurTarget"]; native?: boolean;
  /** Nearly solid, for text that lands on top of other text. */ dense?: boolean;
}) {
  const scheme = isDark() ? "dark" : "light";
  if (NATIVE && native) {
    return (
      <View style={[{ borderRadius: radius }, style]}>
        <GlassView pointerEvents="none" glassEffectStyle="regular" colorScheme={scheme} tintColor={glass.fill} style={[StyleSheet.absoluteFill, { borderRadius: radius }]} />
        {children}
      </View>
    );
  }
  const blurs = Platform.OS !== "android" || (!!blurTarget && Number(Platform.Version) >= 31);
  return (
    <View style={[{ borderRadius: radius }, { boxShadow: floating.boxShadow }, style]}>
      <View pointerEvents="none" style={[StyleSheet.absoluteFill, { borderRadius: radius, overflow: "hidden" }, UNDER]}>
        {blurs ? <BlurView intensity={42} tint={scheme} blurTarget={blurTarget} blurMethod="dimezisBlurViewSdk31Plus" style={StyleSheet.absoluteFill} /> : null}
      </View>
      <View pointerEvents="none" style={[StyleSheet.absoluteFill, { borderRadius: radius, backgroundColor: blurs && !dense ? glass.fill : glass.solid, borderWidth: 1, borderColor: glass.rim, boxShadow: glass.edge }, UNDER]} />
      {children}
    </View>
  );
}
