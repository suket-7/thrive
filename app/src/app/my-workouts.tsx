import { router } from "expo-router";
import { Button, Card, CardHeader, EmptyState, IconButton, Loading, Screen, T } from "@/components/ui";
import type { Routine, Workout } from "@/lib/api";
import { useExercises } from "@/lib/exercises";
import { useStartWorkout } from "@/lib/startWorkout";
import { colors } from "@/lib/theme";
import { useApi } from "@/lib/useApi";

export default function MyWorkouts() {
  const routines = useApi<{ routines: Routine[] }>("/routines");
  const active = useApi<{ workout: Workout | null }>("/workouts/active");
  const { byId } = useExercises();
  const { busy, start } = useStartWorkout();
  if (!routines.data) return <Loading error={routines.error} onRetry={routines.reload} />;
  const open = active.data?.workout;

  return (
    <Screen refreshing={routines.loading} onRefresh={() => { void routines.reload(); void active.reload(); }}>
      {routines.data.routines.map((r) => (
        <Card key={r._id}>
          <CardHeader icon="bookmark" title={r.name} subtitle={`${r.exercises.length} exercise${r.exercises.length === 1 ? "" : "s"}`}
            right={<IconButton icon="create-outline" label={`Edit ${r.name}`} color={colors.muted} size={20} onPress={() => router.push(`/routine/${r._id}`)} />} />
          <T variant="small" numberOfLines={2}>{r.exercises.map((e) => byId(e.exerciseId)?.name ?? e.exerciseId).join(" · ")}</T>
          {!open ? <Button title="Start" icon="play" variant="secondary" loading={busy === r._id} onPress={() => start(false, r._id)} /> : null}
        </Card>
      ))}
      {!routines.data.routines.length ? (
        <Card><EmptyState icon="construct-outline" title="Build your own workout" text="Pick your favourite exercises, set your sets and reps, and start it any day." /></Card>
      ) : null}
      <Button title="Create a workout" icon="add" onPress={() => router.push("/routine/new")} />
    </Screen>
  );
}
