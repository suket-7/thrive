import Ionicons from "@expo/vector-icons/Ionicons";
import { router, type Href } from "expo-router";
import type { ComponentProps } from "react";
import { View } from "react-native";
import { Card, FadeIn, Menu, MenuRow, T, Tap } from "@/components/ui";
import { localDate, prettyDate } from "@/lib/date";
import { haptic } from "@/lib/haptics";
import { colors } from "@/lib/theme";
import { useApi } from "@/lib/useApi";

type IconName = ComponentProps<typeof Ionicons>["name"];

/** `style` is the onboarding choice that moves a tile to the front. */
const TILES: { style: string; label: string; icon: IconName; color: string; to: Href }[] = [
  { style: "running", label: "Run", icon: "fitness", color: "#FF9270", to: "/track?sport=running" },
  { style: "cycling", label: "Ride", icon: "bicycle", color: "#A4A8FF", to: "/track?sport=cycling" },
  { style: "walking", label: "Walk", icon: "walk", color: "#63D6A0", to: "/track?sport=walking" },
  { style: "yoga", label: "Yoga", icon: "body", color: "#F58FBE", to: "/cardio?activity=yoga" },
  { style: "hiit", label: "HIIT", icon: "flash", color: "#F7C566", to: "/cardio?activity=hiit" },
  { style: "sports", label: "Sports", icon: "football", color: "#8FB4FF", to: "/cardio?activity=cricket" },
  { style: "swimming", label: "Swim", icon: "water", color: "#6FD3E8", to: "/cardio?activity=swimming" },
];
const NAMES: Record<string, string> = { running: "Run", walking: "Walk", cycling: "Ride", hiking: "Hike" };

interface Session { _id: string; date: string; activity: string; distanceKm?: number; minutes: number; startPlace?: string; endPlace?: string; movingSeconds?: number }

/** Every way of training besides lifting, with the user's favourites first, and their latest routes. */
export function Move({ styles }: { styles?: string[] }) {
  const { data } = useApi<{ sessions: Session[] }>(`/cardio?date=${localDate()}&days=30`);
  const mine = (s: string) => (styles?.includes(s) ? 0 : 1);
  const tiles = [...TILES].sort((a, b) => mine(a.style) - mine(b.style));
  const routes = data?.sessions.filter((s) => s.movingSeconds).slice(0, 3) ?? [];

  return (
    <>
      <T variant="h2" style={{ marginTop: 6 }}>Move</T>
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 10 }}>
        {tiles.map((t, i) => (
          <FadeIn key={t.label} delay={i * 50} style={{ width: "22%", flexGrow: 1 }}>
            <Tap onPress={() => { haptic.tap(); router.push(t.to); }} scaleTo={0.9} accessibilityRole="button" accessibilityLabel={t.label}>
              <View style={{ alignItems: "center", gap: 6, paddingVertical: 14, borderRadius: 22, backgroundColor: t.color + (mine(t.style) ? "16" : "30") }}>
                <Ionicons name={t.icon} size={26} color={t.color} />
                <T variant="small" color={colors.text} style={{ fontWeight: "700" }}>{t.label}</T>
              </View>
            </Tap>
          </FadeIn>
        ))}
      </View>
      {routes.length ? (
        <Menu>
          {routes.map((s, i) => (
            <MenuRow key={s._id} first={i === 0} icon="map" label={`${NAMES[s.activity] ?? "Activity"} · ${(s.distanceKm ?? 0).toFixed(2)} km`}
              detail={`${prettyDate(s.date)}${s.startPlace ? ` · ${s.startPlace}${s.endPlace && s.endPlace !== s.startPlace ? ` to ${s.endPlace}` : ""}` : ""}`}
              onPress={() => router.push(`/activity/${s._id}`)} />
          ))}
        </Menu>
      ) : (
        <Card><T variant="small">Tap Run, Ride or Walk to record your route on a map.</T></Card>
      )}
    </>
  );
}
