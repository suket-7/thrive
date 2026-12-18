import { Stack } from "expo-router";
import { StatusBar } from "expo-status-bar";
// Registers the background route task before any screen exists.
import "@/lib/tracking";
import { AuthProvider } from "@/lib/auth";
import { colors, fonts } from "@/lib/theme";
import { PlusJakartaSans_700Bold, PlusJakartaSans_800ExtraBold, useFonts } from "@expo-google-fonts/plus-jakarta-sans";
import { ToastProvider } from "@/lib/toast";
import { useEffect } from "react";
import { startOutbox } from "@/lib/outbox";

export default function RootLayout() {
  // Send changes made without internet whenever the connection is back.
  useEffect(() => startOutbox(), []);
  // Wait for the heading font so text doesn't jump; if it fails to load, carry on with the phone's font.
  const [fontsLoaded, fontError] = useFonts({ PlusJakartaSans_700Bold, PlusJakartaSans_800ExtraBold });
  if (!fontsLoaded && !fontError) return null;
  return (
    <AuthProvider>
      <ToastProvider>
        <StatusBar style="light" />
        <Stack
          screenOptions={{
            headerStyle: { backgroundColor: colors.bg },
            headerTintColor: colors.text,
            headerTitleStyle: { fontFamily: fonts.heading },
            headerShadowVisible: false,
            contentStyle: { backgroundColor: colors.bg },
            animation: "slide_from_right",
          }}
        >
          <Stack.Screen name="index" options={{ headerShown: false, animation: "fade" }} />
          <Stack.Screen name="login" options={{ headerShown: false, animation: "fade" }} />
          <Stack.Screen name="onboarding" options={{ headerShown: false }} />
          <Stack.Screen name="(tabs)" options={{ headerShown: false, animation: "fade" }} />
          <Stack.Screen name="talk" options={{ title: "Tell me", presentation: "modal", animation: "slide_from_bottom" }} />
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
          <Stack.Screen name="checkin" options={{ title: "Morning check-in", presentation: "modal", animation: "slide_from_bottom" }} />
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
  );
}
