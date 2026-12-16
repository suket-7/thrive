import { Redirect, Tabs } from "expo-router";
import { useState } from "react";
import { FloatingTabBar } from "@/components/FloatingTabBar";
import { LogMenu } from "@/components/LogMenu";
import { Loading } from "@/components/ui";
import { useAuth } from "@/lib/auth";
import { useReducedMotion } from "@/lib/motion";
import { colors, fonts } from "@/lib/theme";


export default function TabsLayout() {
  const { ready, user, startError } = useAuth();
  const reduced = useReducedMotion();
  const [adding, setAdding] = useState(false);
  if (!ready && startError) return <Redirect href="/" />;
  // Wait for the saved login before any tab loads data.
  if (!ready) return <Loading />;
  if (ready && !user) return <Redirect href="/login" />;
  if (ready && user && !user.onboarded) return <Redirect href="/onboarding" />;
  // First time in the app: show the tour once (it can be replayed from Progress).
  if (ready && user && user.tourSeen === false) return <Redirect href="/tour" />;

  return (
    <>
    <Tabs
      tabBar={(props) => <FloatingTabBar {...props} onAdd={() => setAdding(true)} />}
      screenOptions={{
        headerStyle: { backgroundColor: colors.bg },
        headerTintColor: colors.text,
        headerTitleStyle: { fontFamily: fonts.display, fontSize: 26 },
        headerTitleAlign: "left",
        headerShadowVisible: false,
        sceneStyle: { backgroundColor: colors.bg },
        // The old screen slides out and the new one slides in, in the direction of the tab.
        animation: reduced ? "none" : "shift",
      }}
    >
      <Tabs.Screen name="index" options={{ title: "Home", headerShown: false }} />
      <Tabs.Screen name="train" options={{ title: "Train" }} />
      <Tabs.Screen name="add" options={{ title: "" }} />
      <Tabs.Screen name="food" options={{ title: "Food" }} />
      <Tabs.Screen name="progress" options={{ title: "Progress" }} />
    </Tabs>
    <LogMenu visible={adding} onClose={() => setAdding(false)} />
    </>
  );
}
