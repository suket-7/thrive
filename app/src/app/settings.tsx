import { router } from "expo-router";
import { Alert, View } from "react-native";
import { Card, CardHeader, ListRow, Row, Screen, T } from "@/components/ui";
import { LookPicker } from "@/components/LookPicker";
import { api, type User } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { HEALTH_NOTICE, openUrl, PRIVACY_URL, SUPPORT_EMAIL, TERMS_URL } from "@/lib/legal";
import { requestTour } from "@/lib/coachTour";
import { remindersSupported } from "@/lib/reminders";
import { colors } from "@/lib/theme";
import { useToast } from "@/lib/toast";

/** Profile, connections, privacy, help and account actions. */
export default function Settings() {
  const { user, logout, logoutEverywhere, setUser } = useAuth();
  const toast = useToast();

  function revokeAi() {
    api<{ user: User }>("PUT", "/me/ai-consent", { consent: false })
      .then((r) => { setUser(r.user); toast("The AI coach will ask before it reads your data again"); })
      .catch((e: Error) => toast(e.message, "error"));
  }
  function revokePhoto() {
    api<{ user: User }>("PUT", "/me/photo-consent", { consent: false })
      .then((r) => { setUser(r.user); toast("AI food logging is off. It will ask before sending anything again"); })
      .catch((e: Error) => toast(e.message, "error"));
  }
  function confirmLogout() {
    Alert.alert("Log out?", "You can log back in any time with your email and password.", [
      { text: "Cancel", style: "cancel" },
      { text: "Log out", style: "destructive", onPress: () => void logout().then(() => router.replace("/login")) },
    ]);
  }
  function confirmLogoutEverywhere() {
    Alert.alert("Log out of all devices?", "Use this if you lost a phone or think someone else is using your account. You'll need to log in again on every device, including this one.", [
      { text: "Cancel", style: "cancel" },
      {
        text: "Log out everywhere", style: "destructive",
        onPress: () => void logoutEverywhere().then(() => router.replace("/login")).catch((e: Error) => toast(e.message, "error")),
      },
    ]);
  }
  return (
    <Screen>
      <LookPicker />
      <Card>
        <Row style={{ gap: 12 }}>
          <View style={{ width: 48, height: 48, borderRadius: 24, backgroundColor: colors.primarySoft, alignItems: "center", justifyContent: "center" }}>
            <T variant="h2" color={colors.accent}>{(user?.name ?? "?").trim().charAt(0).toUpperCase()}</T>
          </View>
          <View style={{ flex: 1 }}>
            <T variant="h3">{user?.name}</T>
            <T variant="small" numberOfLines={1}>{user?.email}</T>
          </View>
        </Row>
        <View style={{ marginTop: 4 }}>
          <ListRow first icon="calculator-outline" label="Your calorie numbers" detail="How your target is worked out, and body fat" onPress={() => router.push("/numbers")} />
          <ListRow icon="create-outline" label="Edit profile & plan" detail="Goal, diet, training days, program" onPress={() => router.push("/onboarding")} />
          <ListRow icon="fitness-outline" label="Health apps" detail="Health Connect or Apple Health: steps, sleep, heart rate" onPress={() => router.push("/health")} />
          {remindersSupported ? <ListRow icon="notifications-outline" label="Reminders" detail="Check-in, meals, water, workouts, rest timer" onPress={() => router.push("/reminders")} /> : null}
          <ListRow icon="lock-closed-outline" label="Change password" onPress={() => router.push("/change-password")} />
          {user?.aiConsent ? <ListRow icon="chatbubbles-outline" label="Stop sharing my data with the AI coach" onPress={revokeAi} /> : null}
          {user?.photoConsent ? <ListRow icon="camera-outline" label="Stop sending food photos, text and voice to AI" onPress={revokePhoto} /> : null}
          <ListRow icon="log-out-outline" label="Log out" onPress={confirmLogout} />
          <ListRow icon="phone-portrait-outline" label="Log out of all devices" detail="If you lost a phone" onPress={confirmLogoutEverywhere} />
        </View>
      </Card>

      <Card>
        <CardHeader icon="help-buoy" color={colors.accent} title="Help & legal" />
        <View style={{ marginTop: 4 }}>
          <ListRow first icon="compass-outline" label="Take the app tour again" detail="A guided walk through the app" onPress={() => { router.navigate("/(tabs)"); setTimeout(() => requestTour("replay"), 400); }} />
          <ListRow icon="albums-outline" label="What Thrive does" detail="The overview slides" onPress={() => router.push("/intro?replay=1")} />
          {user?.isAdmin ? <ListRow icon="shield-checkmark-outline" label="Food review" detail="Check foods and reports" onPress={() => router.push("/admin/foods")} /> : null}
          {SUPPORT_EMAIL ? <ListRow icon="mail-outline" label="Contact support" detail={SUPPORT_EMAIL} onPress={() => openUrl(`mailto:${SUPPORT_EMAIL}`)} /> : null}
          {PRIVACY_URL ? <ListRow icon="shield-checkmark-outline" label="Privacy policy" onPress={() => openUrl(PRIVACY_URL)} /> : null}
          {TERMS_URL ? <ListRow icon="document-text-outline" label="Terms of use" onPress={() => openUrl(TERMS_URL)} /> : null}
          <ListRow icon="images-outline" label="Exercise data by RepDB (repdb.co)" detail="The exercise pictures" onPress={() => openUrl("https://repdb.co")} />
          <ListRow danger icon="trash-outline" label="Delete account" detail="Permanently erases all your data" onPress={() => router.push("/delete-account")} />
        </View>
        <T variant="small" color={colors.faint}>{HEALTH_NOTICE}</T>
      </Card>
    </Screen>
  );
}
