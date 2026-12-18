import AsyncStorage from "@react-native-async-storage/async-storage";
import { Redirect } from "expo-router";
import { useEffect, useState } from "react";
import { Loading } from "@/components/ui";
import { useAuth } from "@/lib/auth";

/** Set once the first-run introduction slides have been seen (see app/intro). */
const INTRO_SEEN = "liftiq_intro_seen";

/** Entry point: send the user to the introduction (first launch only), login, onboarding, or the app. */
export default function Index() {
  const { ready, user, startError, retryStart } = useAuth();
  // undefined until we've looked; a failed read just skips the slides.
  const [introSeen, setIntroSeen] = useState<boolean | undefined>(undefined);
  useEffect(() => { AsyncStorage.getItem(INTRO_SEEN).then((v) => setIntroSeen(v === "1"), () => setIntroSeen(true)); }, []);

  if (!ready || introSeen === undefined) return <Loading error={startError} onRetry={retryStart} />;
  if (!user) return <Redirect href={introSeen ? "/login" : "/intro"} />;
  if (!user.onboarded) return <Redirect href="/onboarding" />;
  return <Redirect href="/(tabs)" />;
}
