import { StyleSheet, View } from "react-native";
import Svg, { Defs, RadialGradient, Rect, Stop } from "react-native-svg";
import { wash } from "@/lib/theme";

const HEIGHT = 280;

/** A faint wash of colour fading down from the top corners of a main screen. */
export function Backdrop() {
  return (
    <View pointerEvents="none" accessible={false} importantForAccessibility="no-hide-descendants" style={[StyleSheet.absoluteFill, { height: HEIGHT, bottom: undefined }]}>
      <Svg width="100%" height={HEIGHT} viewBox="0 0 100 100" preserveAspectRatio="none">
        <Defs>
          <RadialGradient id="backdropLeft" cx="0" cy="0" r="1">
            <Stop offset="0" stopColor={wash.left} stopOpacity={0.85} />
            <Stop offset="1" stopColor={wash.left} stopOpacity={0} />
          </RadialGradient>
          <RadialGradient id="backdropRight" cx="1" cy="0" r="1">
            <Stop offset="0" stopColor={wash.right} stopOpacity={0.9} />
            <Stop offset="1" stopColor={wash.right} stopOpacity={0} />
          </RadialGradient>
        </Defs>
        <Rect x="0" y="0" width="70" height="100" fill="url(#backdropLeft)" />
        <Rect x="30" y="0" width="70" height="100" fill="url(#backdropRight)" />
      </Svg>
    </View>
  );
}
