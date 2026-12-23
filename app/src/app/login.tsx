import Ionicons from "@expo/vector-icons/Ionicons";
import { router } from "expo-router";
import { BlurTargetView } from "expo-blur";
import { useEffect, useRef, useState, type ComponentRef } from "react";
import { Alert, Animated, Image, ScrollView, StyleSheet, useWindowDimensions, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { BrandMark } from "@/components/Brand";
import { GlassSurface } from "@/components/GlassSurface";
import { Button, FadeIn, IconBadge, IconButton, Input, Row, Screen, T } from "@/components/ui";
import { API_URL } from "@/lib/api";
import { useAuth, type NeedsVerification } from "@/lib/auth";
import { suggestEmail } from "@/lib/email";
import { openUrl, PRIVACY_URL, TERMS_URL } from "@/lib/legal";
import { haptic } from "@/lib/haptics";
import { useReducedMotion } from "@/lib/motion";
import { colors } from "@/lib/theme";

/** The app's mark: springs in when the screen opens. */
function Logo() {
  const reduced = useReducedMotion();
  const pop = useState(() => new Animated.Value(reduced ? 1 : 0))[0];
  useEffect(() => {
    if (!reduced) Animated.spring(pop, { toValue: 1, useNativeDriver: true, speed: 6, bounciness: 12 }).start();
  }, [pop, reduced]);
  return (
    <Animated.View
      accessible={false}
      style={{ alignSelf: "flex-start", transform: [{ scale: pop }, { rotate: pop.interpolate({ inputRange: [0, 1], outputRange: ["-30deg", "0deg"] }) }] }}
    >
      <BrandMark size={52} color={colors.accent} />
    </Animated.View>
  );
}

/** The brand picture, with the logo in its middle. */
const POSTER = require("../../assets/brand.jpg");

const PERKS: { icon: "barbell-outline" | "restaurant-outline" | "pulse-outline"; text: string }[] = [
  { icon: "barbell-outline", text: "Workouts that tell you what weight to lift next" },
  { icon: "restaurant-outline", text: "Food logging by voice, photo or barcode" },
  { icon: "pulse-outline", text: "A daily readiness score from your sleep and recovery" },
];

export default function Login() {
  const insets = useSafeAreaInsets();
  const poster = useRef<ComponentRef<typeof View>>(null);
  // The page's real height: on Android the window's leaves out the system bars, which the picture runs under.
  const [pageHeight, setPageHeight] = useState(useWindowDimensions().height);
  const { login, register, verifyEmail } = useAuth();
  const [mode, setMode] = useState<"welcome" | "login" | "register">("welcome");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [verify, setVerify] = useState<(NeedsVerification & { email: string }) | null>(null);
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  /** Codes go to this address, so catch typos like gmai.com before the account is created. */
  function confirmEmail() {
    const better = mode === "register" ? suggestEmail(email.trim()) : null;
    if (!better) return void submit(email.trim());
    Alert.alert("Check your email", `You entered ${email.trim()}. Did you mean ${better}?`, [
      { text: "Keep as typed", style: "cancel", onPress: () => void submit(email.trim()) },
      { text: `Use ${better}`, onPress: () => { setEmail(better); void submit(better); } },
    ]);
  }

  async function submit(address: string) {
    setError(null);
    setBusy(true);
    try {
      const pending = mode === "register" ? await register(name.trim(), address, password) : await login(address, password);
      if (pending) {
        setMode("login"); // the account exists now
        setCode("");
        setVerify({ ...pending, email: address });
      } else router.replace("/");
    } catch (e) {
      haptic.error();
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  async function submitCode() {
    if (!verify) return;
    setError(null);
    setBusy(true);
    try {
      await verifyEmail(verify.email, password, code.trim());
      router.replace("/");
    } catch (e) {
      haptic.error();
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  if (verify) {
    return (
      <View style={{ flex: 1, backgroundColor: colors.bg }}>
        <Screen>
          <View style={{ marginTop: 80, marginBottom: 24, gap: 6 }}>
            <Ionicons name="mail-unread-outline" size={44} color={colors.accent} />
            <T variant="h1">Verify your email</T>
            {verify.sent && !verify.notice ? (
              <T color={colors.muted}>{`We sent a 6-digit code to ${verify.email}. Check your spam folder too. It expires in 15 minutes.`}</T>
            ) : (
              <T color={colors.muted}>{`Enter the 6-digit code for ${verify.email}.`}</T>
            )}
            {verify.notice ? <T color={colors.warn}>{verify.notice}</T> : null}
          </View>
          <Input label="Code" value={code} onChangeText={setCode} placeholder="123456" keyboardType="number-pad" maxLength={6} autoComplete="one-time-code" autoFocus style={{ fontSize: 24, letterSpacing: 8, textAlign: "center" }} />
          {error ? <T color={colors.danger}>{error}</T> : null}
          <Button title="Verify and continue" onPress={submitCode} loading={busy} disabled={code.trim().length !== 6} />
          <Button title="Send a new code" variant="ghost" onPress={() => void submit(verify.email)} disabled={busy} />
          <Button title="Use a different email" variant="ghost" onPress={() => { setVerify(null); setCode(""); setError(null); }} disabled={busy} />
        </Screen>
      </View>
    );
  }

  if (mode === "welcome") {
    return (
      <View style={{ flex: 1, backgroundColor: colors.bg }} onLayout={(e) => setPageHeight(e.nativeEvent.layout.height)}>
        <BlurTargetView ref={poster} style={StyleSheet.absoluteFill}>
          <Image source={POSTER} resizeMode="cover" accessibilityLabel="Thrive" style={{ width: "100%", height: "100%" }} />
        </BlurTargetView>
        <ScrollView style={{ flex: 1 }} showsVerticalScrollIndicator={false}
          // The logo sits in the middle of the picture, so the panel starts just under it.
          contentContainerStyle={{ paddingTop: Math.round(pageHeight * 0.565) + 18, paddingHorizontal: 12, paddingBottom: insets.bottom + 12 }}>
          <FadeIn>
            <GlassSurface native={false} radius={36} blurTarget={poster} style={{ padding: 22, gap: 14 }}>
              <View style={{ gap: 6 }}>
                <T variant="h1" style={{ fontSize: 38, lineHeight: 41, letterSpacing: -1.1 }}>Your body,{"\n"}your power.</T>
                <T>Training, food and recovery with an AI coach in your pocket.</T>
              </View>
              <Button title="Get started" onPress={() => setMode("register")} />
              <Button title="I already have an account" variant="secondary" onPress={() => setMode("login")} />
              <View style={{ gap: 12, marginTop: 8 }}>
                {PERKS.map((p) => (
                  <Row key={p.text} style={{ gap: 14 }}>
                    <IconBadge icon={p.icon} color="white" />
                    <T style={{ flex: 1 }}>{p.text}</T>
                  </Row>
                ))}
              </View>
            </GlassSurface>
          </FadeIn>
        </ScrollView>
      </View>
    );
  }

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <Screen>
        <View style={{ marginTop: 40, marginBottom: 8, gap: 8 }}>
          <IconButton icon="arrow-back" label="Back" onPress={() => { setMode("welcome"); setError(null); }} style={{ backgroundColor: colors.secondary }} />
          <View style={{ height: 8 }} />
          <Logo />
          <T variant="h1" style={{ marginTop: 12 }}>{mode === "register" ? "Create your account" : "Welcome back"}</T>
          <T color={colors.muted}>{mode === "register" ? "It takes under a minute." : "Log in to carry on."}</T>
        </View>
        {mode === "register" ? <Input label="Name" value={name} onChangeText={setName} placeholder="Your name" autoCapitalize="words" /> : null}
        <Input label="Email" value={email} onChangeText={setEmail} placeholder="you@example.com" autoCapitalize="none" keyboardType="email-address" autoComplete="email" />
        <Input label="Password" value={password} onChangeText={setPassword} placeholder={mode === "register" ? "At least 8 characters" : "Password"} secureTextEntry autoComplete={mode === "register" ? "new-password" : "current-password"} />
        {error ? <T color={colors.danger}>{error}</T> : null}
        <Button title={mode === "register" ? "Create account" : "Log in"} onPress={confirmEmail} loading={busy} disabled={!email || !password || (mode === "register" && !name)} />
        {mode === "login" ? (
          <Button variant="ghost" title="Forgot password?" onPress={() => router.push(`/forgot?email=${encodeURIComponent(email.trim())}`)} />
        ) : null}
        <Button
          variant="ghost"
          title={mode === "register" ? "I already have an account" : "Create a new account"}
          onPress={() => { setMode(mode === "register" ? "login" : "register"); setError(null); }}
        />
        {mode === "register" && (PRIVACY_URL || TERMS_URL) ? (
          <T variant="small" style={{ textAlign: "center" }} color={colors.faint}>
            By creating an account you agree to the{" "}
            {TERMS_URL ? <T variant="small" color={colors.primary} onPress={() => openUrl(TERMS_URL)}>Terms</T> : null}
            {TERMS_URL && PRIVACY_URL ? " and " : null}
            {PRIVACY_URL ? <T variant="small" color={colors.primary} onPress={() => openUrl(PRIVACY_URL)}>Privacy Policy</T> : null}.
          </T>
        ) : null}
        {__DEV__ ? <T variant="small" style={{ textAlign: "center", marginTop: 24 }} color={colors.faint}>Server: {API_URL}</T> : null}
      </Screen>
    </View>
  );
}
