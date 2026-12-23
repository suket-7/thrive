import Ionicons from "@expo/vector-icons/Ionicons";
import { ImageManipulator, SaveFormat } from "expo-image-manipulator";
import * as ImagePicker from "expo-image-picker";
import { router, useLocalSearchParams } from "expo-router";
import { useCallback, useEffect, useState } from "react";
import { ActivityIndicator, Alert, Image, TextInput, View } from "react-native";
import { Button, Card, CardHeader, Chips, Loading, Row, Screen, T, Tap } from "@/components/ui";
import { FoodFixer } from "@/components/FoodFixer";
import { VoiceRecorder, voiceSupported } from "@/components/VoiceRecorder";
import { api, type Meal, type PhotoItem, type PhotoStatus, type User } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { localDate } from "@/lib/date";
import { openUrl, PRIVACY_URL } from "@/lib/legal";
import { colors, fonts } from "@/lib/theme";
import { useToast } from "@/lib/toast";

interface ItemRow { item: PhotoItem; include: boolean; grams: string; useEstimate: boolean }

const MEALS: { label: string; value: Meal }[] = [
  { label: "Breakfast", value: "breakfast" }, { label: "Lunch", value: "lunch" }, { label: "Snacks", value: "snacks" }, { label: "Dinner", value: "dinner" },
];

/** Shrink to 1024 px wide JPEG before upload: faster, cheaper, and plenty for recognition. */
async function prepare(uri: string, width: number) {
  const ctx = ImageManipulator.manipulate(uri);
  if (width > 1024) ctx.resize({ width: 1024 });
  const ref = await ctx.renderAsync();
  const out = await ref.saveAsync({ base64: true, compress: 0.7, format: SaveFormat.JPEG });
  return { uri: out.uri, base64: out.base64 ?? "" };
}

export default function PhotoLog() {
  const toast = useToast();
  const params = useLocalSearchParams<{ meal?: Meal; date?: string; voice?: string }>();
  const date = params.date || localDate();
  const { setUser } = useAuth();
  const [meal, setMeal] = useState<Meal>(params.meal ?? "lunch");
  const [status, setStatus] = useState<PhotoStatus | null>(null);
  const [statusError, setStatusError] = useState<string | null>(null);
  const [photo, setPhoto] = useState<string | null>(null);
  const [analyzing, setAnalyzing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notes, setNotes] = useState("");
  const [rows, setRows] = useState<ItemRow[] | null>(null);
  const [saving, setSaving] = useState(false);
  const [consenting, setConsenting] = useState(false);
  const [described, setDescribed] = useState("");
  const [heard, setHeard] = useState("");
  const [usedVoice, setUsedVoice] = useState(false);
  // Opened from a mic button: start listening straight away, once.
  const [autoVoice, setAutoVoice] = useState(params.voice === "1");
  // The item being corrected, "new" when adding one the AI missed, or null when closed.
  const [fixing, setFixing] = useState<number | "new" | null>(null);

  const fetchStatus = useCallback(() => api<PhotoStatus>("GET", "/foods/photo/status").then(setStatus).catch((e: Error) => setStatusError(e.message)), []);
  useEffect(() => { void fetchStatus(); }, [fetchStatus]);
  const loadStatus = () => { setStatusError(null); void fetchStatus(); };

  async function allow() {
    setConsenting(true);
    try {
      const r = await api<{ user: User }>("PUT", "/me/photo-consent", { consent: true });
      setUser(r.user);
      setStatus((s) => (s ? { ...s, consent: true } : s));
    } catch (e) {
      Alert.alert("Couldn't save", (e as Error).message);
    } finally {
      setConsenting(false);
    }
  }

  async function recognise(run: () => Promise<{ items: PhotoItem[]; notes: string; remaining: number; heard?: string }>) {
    setError(null);
    setRows(null);
    setNotes("");
    setHeard("");
    setAnalyzing(true);
    try {
      const r = await run();
      setRows(r.items.map((item) => ({ item, include: true, grams: String(item.grams), useEstimate: !item.food })));
      setNotes(r.notes);
      setHeard(r.heard ?? "");
      setStatus((s) => (s ? { ...s, remaining: r.remaining } : s));
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setAnalyzing(false);
    }
  }

  function describe() {
    const text = described.trim();
    if (text.length < 2) return;
    setPhoto(null);
    setUsedVoice(false);
    void recognise(() => api("POST", "/foods/describe", { text }, { timeoutMs: 90_000 }));
  }

  function sendVoice(audio: string) {
    setPhoto(null);
    setUsedVoice(true);
    void recognise(() => api("POST", "/foods/voice", { audio, mimeType: "audio/mp4" }, { timeoutMs: 90_000 }));
  }

  async function pick(source: "camera" | "library") {
    const perm = source === "camera" ? await ImagePicker.requestCameraPermissionsAsync() : await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) {
      Alert.alert("Permission needed", source === "camera" ? "Allow camera access in Settings to photograph your meal." : "Allow photo access in Settings to choose a meal photo.");
      return;
    }
    const opts: ImagePicker.ImagePickerOptions = { mediaTypes: "images", quality: 0.8 };
    const result = source === "camera" ? await ImagePicker.launchCameraAsync(opts) : await ImagePicker.launchImageLibraryAsync(opts);
    if (result.canceled || !result.assets?.[0]) return;
    const asset = result.assets[0];
    setUsedVoice(false);
    await recognise(async () => {
      const img = await prepare(asset.uri, asset.width);
      setPhoto(img.uri);
      return api("POST", "/foods/photo", { image: img.base64, mimeType: "image/jpeg" }, { timeoutMs: 90_000 });
    });
  }

  const update = (i: number, patch: Partial<ItemRow>) => setRows((rs) => rs && rs.map((r, j) => (j === i ? { ...r, ...patch } : r)));
  const gramsOf = (r: ItemRow) => Number(r.grams.replace(",", ".")) || 0;
  const per100 = (r: ItemRow) => (r.useEstimate || !r.item.food ? r.item.estimate : r.item.food.per100g);
  const chosen = (rows ?? []).filter((r) => r.include && gramsOf(r) > 0);
  const total = chosen.reduce((t, r) => ({ kcal: t.kcal + (per100(r).kcal * gramsOf(r)) / 100, protein: t.protein + (per100(r).protein * gramsOf(r)) / 100 }), { kcal: 0, protein: 0 });

  /** Puts the food the user chose in place of the AI's guess, or adds it to the list. */
  function applyFix(item: PhotoItem) {
    const row: ItemRow = { item, include: true, grams: String(item.grams), useEstimate: !item.food };
    setRows((rs) => (fixing === "new" ? [...(rs ?? []), row] : (rs ?? []).map((r, j) => (j === fixing ? row : r))));
    setFixing(null);
  }

  async function save() {
    setSaving(true);
    try {
      await api("POST", "/nutrition/log-photo", {
        date, meal,
        items: chosen.map((r) => ({
          name: r.item.name, grams: gramsOf(r),
          ...(r.item.food && !r.useEstimate ? { foodId: r.item.food._id } : { estimate: r.item.estimate }),
        })),
      });
      toast(`Added ${chosen.length} item${chosen.length === 1 ? "" : "s"} to ${meal}`);
      router.back();
    } catch (e) {
      Alert.alert("Couldn't add", (e as Error).message);
    } finally {
      setSaving(false);
    }
  }

  if (!status) return <Loading error={statusError} onRetry={loadStatus} />;

  if (!status.enabled) {
    return (
      <Screen>
        <T>AI food logging isn&apos;t available right now. You can search for the food or scan its barcode instead.</T>
        {__DEV__ ? <T variant="small">Add a GEMINI_API_KEY (or set PHOTO_PROVIDER=anthropic with an Anthropic key) in server/.env and restart the server.</T> : null}
      </Screen>
    );
  }

  if (!status.consent) {
    return (
      <Screen>
        <Card>
          <T variant="h3">Before you use AI food logging</T>
          <T>{`Thrive sends your meal photo, description or voice recording to ${status.provider} to work out the food. Only that is sent: not your name, profile or logs. Thrive doesn't keep it.`}</T>
          {status.sharesForTraining ? (
            <T variant="small" color={colors.warn}>Google may use these photos, descriptions and recordings to improve its AI, and its reviewers may see or hear them. Don&apos;t include people, documents or anything private.</T>
          ) : null}
          <Button title="Allow and continue" onPress={allow} loading={consenting} />
          {PRIVACY_URL ? <Button title="Read the privacy policy" variant="ghost" onPress={() => openUrl(PRIVACY_URL)} /> : null}
        </Card>
      </Screen>
    );
  }

  const voice = voiceSupported && status.voice;
  const nothingFound = usedVoice
    ? heard ? "No food found in that. Try naming each food and how much." : "Didn't catch that. Try again a little closer to the phone, somewhere quieter."
    : photo ? "No food found in this photo. Try again closer, from above, in good light."
      : "No food found in that description. Try naming each food and how much, e.g. \"2 eggs and 2 slices of toast\".";

  return (
    <Screen>
      <Chips options={MEALS} value={meal} onChange={setMeal} />

      {voice && !analyzing && !rows?.length ? (
        <VoiceRecorder autoStart={autoVoice} onStart={() => setAutoVoice(false)} onRecorded={sendVoice} />
      ) : null}

      {!analyzing && !rows?.length ? (
        <Card>
          <CardHeader icon="chatbox-ellipses" color={colors.primary} title={voice ? "Or type it" : "Describe what you ate"} subtitle="In your own words" />
          <TextInput
            value={described}
            onChangeText={setDescribed}
            placeholder="2 eggs, 2 slices of toast and a coffee with milk"
            placeholderTextColor={colors.faint}
            accessibilityLabel="Describe what you ate"
            multiline
            maxLength={500}
            style={{ minHeight: 76, maxHeight: 160, color: colors.text, fontFamily: fonts.body, fontSize: 16, backgroundColor: colors.cardAlt, borderRadius: 12, borderWidth: 1, borderColor: colors.border, padding: 12, textAlignVertical: "top" }}
          />
          <Button title="Work it out" icon="sparkles" onPress={describe} disabled={described.trim().length < 2} />
        </Card>
      ) : null}

      {photo ? <Image source={{ uri: photo }} style={{ width: "100%", aspectRatio: 4 / 3, borderRadius: 14, backgroundColor: colors.card }} resizeMode="cover" /> : null}

      {analyzing ? (
        <Row style={{ justifyContent: "center", paddingVertical: 12 }}>
          <ActivityIndicator color={colors.primary} />
          <T color={colors.muted}>{usedVoice ? "Working out what you said…" : "Recognising your food…"}</T>
        </Row>
      ) : null}
      {error ? <T color={colors.danger}>{error}</T> : null}

      {heard ? <T color={colors.muted}>{`You said: "${heard}"`}</T> : null}
      {rows && rows.length === 0 ? <T>{usedVoice ? nothingFound : notes || nothingFound}</T> : null}

      {rows && rows.length > 0 ? (
        <>
          <T variant="small">Check each item and fix the grams. AI portion sizes are estimates.</T>
          {notes ? <T variant="small" color={colors.muted}>{notes}</T> : null}
          {rows.map((r, i) => {
            const n = per100(r);
            const g = gramsOf(r);
            return (
              <Card key={`item-${i}`} style={{ opacity: r.include ? 1 : 0.5 }}>
                <Row style={{ justifyContent: "space-between", alignItems: "flex-start" }}>
                  <Tap onPress={() => update(i, { include: !r.include })} hitSlop={8} style={{ flexDirection: "row", gap: 10, flex: 1 }} accessibilityRole="checkbox" accessibilityState={{ checked: r.include }}>
                    <Ionicons name={r.include ? "checkbox" : "square-outline"} size={24} color={r.include ? colors.primary : colors.muted} />
                    <View style={{ flex: 1, gap: 2 }}>
                      <T variant="h3">{r.item.name}</T>
                      <T variant="small" color={r.item.confidence === "low" ? colors.warn : colors.muted}>
                        {r.item.food && !r.useEstimate ? `Matched: ${r.item.food.name}` : "AI estimate"}
                        {r.item.confidence === "low" ? " · not sure, please check" : ""}
                      </T>
                    </View>
                  </Tap>
                  <Row style={{ gap: 4 }}>
                    <TextInput
                      value={r.grams}
                      onChangeText={(v) => update(i, { grams: v })}
                      keyboardType="decimal-pad"
                      maxLength={5}
                      style={{ width: 76, textAlign: "right", color: colors.text, fontFamily: fonts.body, fontSize: 16, backgroundColor: colors.cardAlt, borderRadius: 8, paddingHorizontal: 10, paddingVertical: 6 }}
                    />
                    <T color={colors.muted}>g</T>
                  </Row>
                </Row>
                <Button title="Not this? Change it" icon="create-outline" variant="secondary" style={{ height: 40 }} onPress={() => setFixing(i)} />
                <T variant="small">{`${Math.round((n.kcal * g) / 100)} kcal · ${((n.protein * g) / 100).toFixed(1)} g protein · ${((n.carbs * g) / 100).toFixed(0)} g carbs · ${((n.fat * g) / 100).toFixed(0)} g fat`}</T>
                {r.item.food ? (
                  <T variant="small" color={colors.primary} onPress={() => update(i, { useEstimate: !r.useEstimate })}>
                    {r.useEstimate ? `Use database values for ${r.item.food.name}` : "Wrong match? Use the AI estimate instead"}
                  </T>
                ) : null}
              </Card>
            );
          })}
          <Button title="Add something it missed" icon="add" variant="ghost" onPress={() => setFixing("new")} />
          <Button
            title={chosen.length ? `Add ${chosen.length} item${chosen.length > 1 ? "s" : ""} · ${Math.round(total.kcal)} kcal · ${Math.round(total.protein)} g protein` : "Select items to add"}
            onPress={save}
            loading={saving}
            disabled={!chosen.length}
          />
        </>
      ) : null}

      {rows && rows.length === 0 ? <Button title="Type the food yourself" icon="create-outline" onPress={() => setFixing("new")} /> : null}
      <FoodFixer
        visible={fixing !== null}
        grams={typeof fixing === "number" && rows?.[fixing] ? gramsOf(rows[fixing]) || 100 : 100}
        onClose={() => setFixing(null)}
        onPick={applyFix}
      />

      {!analyzing ? (
        <>
          {rows ? <Button title={voice ? "Say or type it again" : "Describe another meal"} icon={voice ? "mic-outline" : "chatbox-ellipses-outline"} variant="secondary" onPress={() => { setRows(null); setPhoto(null); setDescribed(""); setHeard(""); setNotes(""); }} /> : null}
          <Button title={photo ? "Take another photo" : "Or take a photo"} icon="camera" variant="secondary" onPress={() => void pick("camera")} />
          <Button title="Choose from gallery" icon="images-outline" variant="secondary" onPress={() => void pick("library")} />
          {!photo ? <T variant="small">Tip: shoot from above, with the whole plate in frame, in good light.</T> : null}
          <T variant="small" color={colors.faint}>{`${status.remaining} of ${status.dailyLimit} AI food logs left today`}</T>
        </>
      ) : null}
    </Screen>
  );
}
