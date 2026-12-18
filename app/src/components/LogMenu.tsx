import Ionicons from "@expo/vector-icons/Ionicons";
import { router, type Href } from "expo-router";
import type { ComponentProps } from "react";
import { View } from "react-native";
import { FadeIn, IconBadge, Sheet, T, Tap } from "@/components/ui";
import { api } from "@/lib/api";
import { localDate } from "@/lib/date";
import { haptic } from "@/lib/haptics";
import { colors } from "@/lib/theme";
import { useToast } from "@/lib/toast";

type IconName = ComponentProps<typeof Ionicons>["name"];

/** Every way of logging something, in one place. */
export function LogMenu({ visible, onClose }: { visible: boolean; onClose: () => void }) {
  const toast = useToast();

  // Let the menu slide away before the next screen slides in.
  const go = (to: Href) => () => { onClose(); setTimeout(() => router.push(to), 220); };

  async function water() {
    onClose();
    try {
      const r = await api<{ ml: number; goal: number }>("POST", "/water/add", { date: localDate(), ml: 250 });
      toast(`Added a glass of water · ${r.ml} of ${r.goal} ml`);
    } catch (e) {
      toast((e as Error).message, "error");
    }
  }

  const options: { icon: IconName; label: string; onPress: () => void }[] = [
    { icon: "mic", label: "Speak", onPress: go("/talk") },
    { icon: "camera", label: "Food photo", onPress: go("/food/photo") },
    { icon: "search", label: "Find food", onPress: go("/food/add") },
    { icon: "water", label: "Water +1", onPress: () => void water() },
    { icon: "happy", label: "How I feel", onPress: go("/checkin") },
    { icon: "barbell", label: "Workout", onPress: go("/(tabs)/train") },
    { icon: "navigate", label: "Run / ride", onPress: go("/track") },
  ];

  return (
    <Sheet visible={visible} onClose={onClose} title="Log">
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 10 }}>
        {options.map((o, i) => (
          <FadeIn key={o.label} delay={i * 45} style={{ width: "30%", flexGrow: 1 }}>
            <Tap onPress={() => { haptic.tap(); o.onPress(); }} accessibilityRole="button" accessibilityLabel={o.label}
              style={{ alignItems: "center", gap: 8, paddingVertical: 16, borderRadius: 20, backgroundColor: colors.cardAlt }}>
              <IconBadge icon={o.icon} size={44} />
              <T variant="small" color={colors.text} style={{ fontWeight: "600" }}>{o.label}</T>
            </Tap>
          </FadeIn>
        ))}
      </View>
    </Sheet>
  );
}
