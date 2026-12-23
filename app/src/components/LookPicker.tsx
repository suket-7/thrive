import Ionicons from "@expo/vector-icons/Ionicons";
import { View } from "react-native";
import { Card, Row, T, Tap } from "@/components/ui";
import { setLook, useLookChoice, type LookChoice } from "@/lib/appearance";
import { haptic } from "@/lib/haptics";
import { colors } from "@/lib/theme";

const LIGHT = { page: "#FBEBE4", card: "#FFFFFF", line: "#DCC6BC", ink: "#1F1917", tiles: ["#FAD0C0", "#CFE7E3"] };
const DARK = { page: "#1A1413", card: "#352B29", line: "#5A4B47", ink: "#FF9270", tiles: ["#5A3226", "#24504B"] };
const OPTIONS: { value: LookChoice; label: string; icon: "sunny" | "moon" | "phone-portrait" }[] = [
  { value: "light", label: "Light", icon: "sunny" },
  { value: "dark", label: "Dark", icon: "moon" },
  { value: "system", label: "Match phone", icon: "phone-portrait" },
];

/** A tiny Home screen in one look. */
function Mini({ look }: { look: typeof LIGHT }) {
  return (
    <View style={{ flex: 1, padding: 7, gap: 5, backgroundColor: look.page }}>
      <View style={{ width: 22, height: 4, borderRadius: 2, backgroundColor: look.line }} />
      <View style={{ flexDirection: "row", gap: 4 }}>
        {look.tiles.map((c) => <View key={c} style={{ flex: 1, height: 20, borderRadius: 6, backgroundColor: c }} />)}
      </View>
      <View style={{ height: 14, borderRadius: 5, backgroundColor: look.card }} />
      <View style={{ position: "absolute", bottom: 6, left: 7, right: 7, height: 11, borderRadius: 6, backgroundColor: look.card, justifyContent: "center", paddingHorizontal: 2 }}>
        <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: look.ink }} />
      </View>
    </View>
  );
}

/** Light, dark or the phone's own setting, each shown as a small preview. Changes straight away. */
export function LookPicker() {
  const choice = useLookChoice();
  return (
    <Card>
      <T variant="h3">Appearance</T>
      <View style={{ flexDirection: "row", gap: 12, marginTop: 2 }} accessibilityRole="radiogroup">
        {OPTIONS.map((o) => {
          const on = o.value === choice;
          return (
            <Tap key={o.value} onPress={() => { haptic.select(); setLook(o.value); }} style={{ flex: 1, gap: 8, alignItems: "center" }}
              accessibilityRole="radio" accessibilityState={{ selected: on, checked: on }} accessibilityLabel={o.label}>
              <View style={{ alignSelf: "stretch", padding: 3, borderRadius: 19, borderWidth: 2, borderColor: on ? colors.primary : "transparent" }}>
                <View style={{ height: 92, borderRadius: 14, overflow: "hidden", flexDirection: "row", borderWidth: 1, borderColor: colors.border }}>
                  {o.value !== "dark" ? <Mini look={LIGHT} /> : null}
                  {o.value !== "light" ? <Mini look={DARK} /> : null}
                </View>
              </View>
              <Row style={{ gap: 5 }}>
                <Ionicons name={o.icon} size={13} color={on ? colors.text : colors.faint} />
                <T variant="small" color={on ? colors.text : undefined} style={{ fontWeight: on ? "600" : "400" }}>{o.label}</T>
              </Row>
            </Tap>
          );
        })}
      </View>
    </Card>
  );
}
