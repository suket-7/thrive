import { useEffect, useState } from "react";

/** A counter that goes up whenever something is saved, so the screen in view can fetch the new data. */
let version = 0;
const listeners = new Set<(v: number) => void>();

export function dataChanged() {
  version += 1;
  listeners.forEach((l) => l(version));
}

export function useDataVersion() {
  const [value, setValue] = useState(version);
  useEffect(() => {
    listeners.add(setValue);
    return () => { listeners.delete(setValue); };
  }, []);
  return value;
}
