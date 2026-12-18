import { Redirect, Tabs } from "expo-router";
import { Fragment, useState } from "react";
import { CoachTour } from "@/components/CoachTour";
import { FloatingTabBar } from "@/components/FloatingTabBar";
import { LogMenu } from "@/components/LogMenu";
import { Loading } from "@/components/ui";
import { useScheme } from "@/lib/appearance";
import { useAuth } from "@/lib/auth";
import { useReducedMotion } from "@/lib/motion";
import { colors } from "@/lib/theme";


export default function TabsLayout() {
  const { ready, user, startError } = useAuth();
  const reduced = useReducedMotion();
  const scheme = useScheme();
  const [adding, setAdding] = useState(false);
  if (!ready && startError) return <Redirect href="/" />;
  // Wait for the saved login before any tab loads data.
  if (!ready) return <Loading tab />;
  if (ready && !user) return <Redirect href="/login" />;
  if (ready && user && !user.onboarded) return <Redirect href="/onboarding" />;

  return (
    <>
    <Tabs
      screenLayout={({ children }) => <Fragment key={scheme}>{children}</Fragment>}
      tabBar={(props) => <FloatingTabBar {...props} onAdd={() => setAdding(true)} />}
      screenOptions={{
        // Each tab draws its own title, so the page can scroll under the status bar.
        headerShown: false,
        sceneStyle: { backgroundColor: colors.bg },
        // The old screen slides out and the new one slides in, in the direction of the tab.
        animation: reduced ? "none" : "shift",
      }}
    >
      <Tabs.Screen name="index" options={{ title: "Home" }} />
      <Tabs.Screen name="train" options={{ title: "Train" }} />
      <Tabs.Screen name="add" options={{ title: "" }} />
      <Tabs.Screen name="food" options={{ title: "Food" }} />
      <Tabs.Screen name="progress" options={{ title: "Progress" }} />
    </Tabs>
    <LogMenu visible={adding} onClose={() => setAdding(false)} />
    {/* First visit, or back after a long time: a guided walk through the tabs. Also starts on request from Settings. */}
    <CoachTour />
    </>
  );
}
