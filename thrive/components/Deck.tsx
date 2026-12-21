"use client";
import { useRef, useState } from "react";
import { Phone, Shot } from "./ui";

const CARDS = [
  ["home", "Home", "Thrive home screen with calories, protein, recovery, and steps"],
  ["train", "Train", "Thrive training screen with the next workout"],
  ["food", "Food", "Thrive food diary with calories and protein for each meal"],
] as const;
const SLOTS = ["front", "left", "right"] as const;

/** Three phones showing real app screens. Tap a back phone, swipe or use the arrow keys to bring it forward. */
export function Deck() {
  const [front, setFront] = useState(0);
  const start = useRef<number | null>(null);
  const swiped = useRef(false);
  const move = (by: number) => setFront((f) => (f + by + 3) % 3);

  return (
    <div
      className="deck" role="group" aria-label="Thrive app screens"
      onPointerDown={(e) => { start.current = e.clientX; swiped.current = false; }}
      onPointerUp={(e) => {
        const dx = start.current === null ? 0 : e.clientX - start.current;
        start.current = null;
        if (Math.abs(dx) > 40) { swiped.current = true; move(dx < 0 ? 1 : -1); }
      }}
      onPointerCancel={() => { start.current = null; }}
      onKeyDown={(e) => { const by = { ArrowRight: 1, ArrowLeft: -1 }[e.key]; if (by) { e.preventDefault(); move(by); } }}
    >
      {CARDS.map(([name, title, alt], i) => {
        const slot = SLOTS[(i - front + 3) % 3];
        return (
          <button key={name} className="deck-card" data-slot={slot} aria-label={`${title} screen`} aria-pressed={slot === "front"}
            onClick={() => { if (!swiped.current) setFront(i); }}>
            <Phone><Shot name={name} alt={alt} main={i === 0} eager /></Phone>
          </button>
        );
      })}
      <div className="deck-fade" />
    </div>
  );
}
