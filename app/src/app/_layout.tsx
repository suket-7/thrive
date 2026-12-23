import { DarkTheme, DefaultTheme, Stack, ThemeProvider } from "expo-router";
import { StatusBar } from "expo-status-bar";
// Registers the background route task before any screen exists.
import "@/lib/tracking";
import { AuthProvider } from "@/lib/auth";
import { colors, fonts } from "@/lib/theme";
import { useFonts } from "expo-font";
// One file each, not the whole package, so only these weights end up in the app.
import { HostGrotesk_400Regular } from "@expo-google-fonts/host-grotesk/400Regular";
import { HostGrotesk_500Medium } from "@expo-google-fonts/host-grotesk/500Medium";
import { HostGrotesk_600SemiBold } from "@expo-google-fonts/host-grotesk/600SemiBold";
import { HostGrotesk_700Bold } from "@expo-google-fonts/host-grotesk/700Bold";
import { Newsreader_400Regular } from "@expo-google-fonts/newsreader/400Regular";
import { ToastProvider } from "@/lib/toast";
import { Fragment, useEffect, useState } from "react";
import { loadLook, useScheme } from "@/lib/appearance";
import { startOutbox } from "@/lib/outbox";

export default function RootLayout() {
  // Send changes made without internet whenever the connection is back.
  useEffect(() => startOutbox(), []);
  const scheme = useScheme();
  const [lookReady, setLookReady] = useState(false);
  useEffect(() => { void loadLook().finally(() => setLookReady(true)); }, []);
  // Wait for the typeface so text doesn't jump; if it fails to load, carry on with the phone's font.
  const [fontsLoaded, fontError] = useFonts({ HostGrotesk_400Regular, HostGrotesk_500Medium, HostGrotesk_600SemiBold, HostGrotesk_700Bold, Newsreader_400Regular });
  if (!lookReady || (!fontsLoaded && !fontError)) return null;
  // What shows behind screens while they slide.
  const base = scheme === "dark" ? DarkTheme : DefaultTheme;
  const theme = { ...base, colors: { ...base.colors, background: colors.bg, card: colors.bg, text: colors.text, border: colors.border, primary: colors.text } };
  return (
    <ThemeProvider value={theme}>
    <AuthProvider>
      <ToastProvider>
        <StatusBar style={scheme === "dark" ? "light" : "dark"} />
        <Stack
          // A new look redraws each screen in place. The tabs do this for themselves, so the open tab is kept.
          screenLayout={({ children, route }) => <Fragment key={route.name === "(tabs)" ? "tabs" : scheme}>{children}</Fragment>}
          screenOptions={{
            headerStyle: { backgroundColor: colors.bg },
            headerTintColor: colors.text,
            headerTitleStyle: { fontFamily: fonts.heading, fontSize: 17 },
            headerTitleAlign: "center",
            headerBackButtonDisplayMode: "minimal",
            headerShadowVisible: false,
            contentStyle: { backgroundColor: colors.bg },
            animation: "slide_from_right",
          }}
        >
          <Stack.Screen name="index" options={{ headerShown: false, animation: "fade" }} />
          <Stack.Screen name="login" options={{ headerShown: false, animation: "fade" }} />
          <Stack.Screen name="onboarding" options={{ headerShown: false }} />
          <Stack.Screen name="(tabs)" options={{ headerShown: false, animation: "fade" }} />
          <Stack.Screen name="talk" options={{ title: "Talk with your coach", presentation: "modal", animation: "slide_from_bottom" }} />
          <Stack.Screen name="recovery" options={{ title: "Recovery" }} />
          <Stack.Screen name="track" options={{ title: "Record activity" }} />
          <Stack.Screen name="activity/[id]" options={{ title: "Activity" }} />
          <Stack.Screen name="day" options={{ title: "Today's plan" }} />
          <Stack.Screen name="settings" options={{ title: "Account & settings" }} />
          <Stack.Screen name="history" options={{ title: "Workout history" }} />
          <Stack.Screen name="my-workouts" options={{ title: "My workouts" }} />
          <Stack.Screen name="workout/[id]" options={{ title: "Workout", headerBackTitle: "Back" }} />
          <Stack.Screen name="food/add" options={{ title: "Add food", presentation: "modal", animation: "slide_from_bottom" }} />
          <Stack.Screen name="food/scan" options={{ title: "Scan barcode", presentation: "modal", animation: "slide_from_bottom" }} />
          <Stack.Screen name="food/photo" options={{ title: "AI food log", presentation: "modal", animation: "slide_from_bottom" }} />
          <Stack.Screen name="food/custom" options={{ title: "Add from label", presentation: "modal", animation: "slide_from_bottom" }} />
          <Stack.Screen name="checkin" options={{ title: "How you feel", presentation: "modal", animation: "slide_from_bottom" }} />
          <Stack.Screen name="coach" options={{ title: "AI Coach" }} />
          <Stack.Screen name="exercises" options={{ title: "Exercise library" }} />
          <Stack.Screen name="reminders" options={{ title: "Reminders" }} />
          <Stack.Screen name="cardio" options={{ title: "Cardio & sports" }} />
          <Stack.Screen name="health" options={{ title: "Health apps" }} />
          <Stack.Screen name="programs" options={{ title: "Programs" }} />
          <Stack.Screen name="plan-builder" options={{ title: "Build my plan" }} />
          <Stack.Screen name="admin/foods" options={{ title: "Food review" }} />
          <Stack.Screen name="achievements" options={{ title: "Streaks & badges" }} />
          <Stack.Screen name="recipe/[id]" options={{ title: "Recipe" }} />
          <Stack.Screen name="exercise/[id]" options={{ title: "Exercise" }} />
          <Stack.Screen name="measurements" options={{ title: "Body measurements" }} />
          <Stack.Screen name="numbers" options={{ title: "Your numbers" }} />
          <Stack.Screen name="review" options={{ title: "Weekly review" }} />
          <Stack.Screen name="guide" options={{ title: "Eat smart" }} />
          <Stack.Screen name="friends" options={{ title: "Friends & trainer" }} />
          <Stack.Screen name="trainer" options={{ title: "Trainer mode" }} />
          <Stack.Screen name="trainer/[id]" options={{ title: "Client" }} />
          <Stack.Screen name="share" options={{ title: "Share", presentation: "modal", animation: "slide_from_bottom" }} />
          <Stack.Screen name="photos" options={{ title: "Progress photos" }} />
          <Stack.Screen name="intro" options={{ headerShown: false, animation: "fade" }} />
          <Stack.Screen name="routine/[id]" options={{ title: "Workout" }} />
          <Stack.Screen name="forgot" options={{ title: "Reset password" }} />
          <Stack.Screen name="change-password" options={{ title: "Change password" }} />
          <Stack.Screen name="delete-account" options={{ title: "Delete account" }} />
        </Stack>
      </ToastProvider>
    </AuthProvider>
    </ThemeProvider>
  );
}
