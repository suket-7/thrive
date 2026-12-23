import { useEffect, useState } from "react";
import { View } from "react-native";
import { Button, Input, Row, Sheet, T, Tap } from "@/components/ui";
import { api, type Food, type PhotoItem } from "@/lib/api";
import { colors } from "@/lib/theme";

/**
 * For when the AI got a food wrong or missed one: type its real name, then pick it from the food database,
 * or have the AI estimate it if it isn't listed. `grams` is the amount to keep.
 */
export function FoodFixer({ visible, grams, onClose, onPick }: {
  visible: boolean; grams: number; onClose: () => void; onPick: (item: PhotoItem) => void;
}) {
  const [text, setText] = useState("");
  const [found, setFound] = useState<{ q: string; foods: Food[] } | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const q = text.trim();

  // Search as they type, after a short pause.
  useEffect(() => {
    if (!visible || q.length < 2) return;
    const timer = setTimeout(() => {
      api<{ foods: Food[] }>("GET", `/foods/search?q=${encodeURIComponent(q)}`)
        .then((r) => setFound({ q, foods: r.foods.slice(0, 4) }))
        .catch((e: Error) => setError(e.message));
    }, 300);
    return () => clearTimeout(timer);
  }, [q, visible]);

  const reset = () => { setText(""); setFound(null); setError(null); };
  const pick = (item: PhotoItem) => { reset(); onPick(item); };
  const results = found && found.q === q ? found.foods : null;

  async function estimate() {
    setBusy(true);
    setError(null);
    try {
      const r = await api<{ items: PhotoItem[] }>("POST", "/foods/describe", { text: `${grams} g ${q}` }, { timeoutMs: 90_000 });
      if (!r.items.length) setError("That didn't look like a food. Try another name.");
      // The typed name stays, so the list shows what the user said it was.
      else pick({ ...r.items[0], grams, confidence: "medium" });
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <Sheet visible={visible} onClose={() => { reset(); onClose(); }} title="What is it?">
      <Input value={text} onChangeText={(v) => { setText(v); setError(null); }} placeholder="e.g. chili, veggie burrito" autoFocus maxLength={80} />
      {results?.map((food) => (
        <Tap key={food._id} accessibilityRole="button" accessibilityLabel={food.name}
          onPress={() => pick({ name: food.name, grams, confidence: "high", food, estimate: food.per100g })}>
          <Row style={{ justifyContent: "space-between", paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: colors.border }}>
            <View style={{ flex: 1 }}><T style={{ fontWeight: "600" }} numberOfLines={1}>{food.name}</T></View>
            <T variant="small">{Math.round(food.per100g.kcal)} kcal per 100 g</T>
          </Row>
        </Tap>
      ))}
      {results && !results.length ? <T variant="small">Not in our food list. Let the AI estimate it.</T> : null}
      {error ? <T color={colors.danger}>{error}</T> : null}
      {q.length >= 2 ? <Button title={`Estimate "${q}" with AI`} icon="sparkles" variant="secondary" loading={busy} onPress={estimate} /> : null}
    </Sheet>
  );
}
