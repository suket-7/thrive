import Image from "next/image";
import { CheckIcon } from "./icons";
import { Count } from "./scenes";
import { Phone } from "./ui";

const Photo = ({ className, sizes }: { className: string; sizes: string }) => (
  <Image className={className} src="/food/salmon-dinner.webp" alt="Plate of grilled salmon, mixed salad, and tomato" width={1024} height={768} sizes={sizes} draggable={false} />
);

/** Name, how it was matched, portion, calories. Totals: 460 cal, 41 g protein. */
const ITEMS = [
  ["Grilled salmon", "Matched: Salmon (cooked)", "6 oz", 350],
  ["Mixed salad", "AI estimate", "1.5 cups", 90],
  ["Tomato", "Matched: Tomato", "4 oz", 20],
] as const;

/** Two phones: photograph the meal, then check what was found. Timings are explained in lib/useStory.ts. */
export function MealPhoto() {
  return (
    <>
      <div className="duo-a">
        <Phone>
          <div className="camera">
            <Photo className="camera-fill" sizes="300px" />
            <span className="camera-title">Meal photo</span>
            <div className="finder"><Photo className="finder-photo" sizes="(max-width: 640px) 240px, 500px" /><i /><i /><i /><i /><b className="beam" /></div>
            <span className="camera-note" data-at={0.5}>Recognizing your food…</span>
            <span className="shutter" />
          </div>
        </Phone>
      </div>
      <svg className="duo-arrow" viewBox="0 0 140 90" aria-hidden="true">
        <path pathLength={100} strokeDasharray="100" d="M6 38C28 62 62 68 76 46 88 25 68 5 57 17 43 34 66 74 130 54" data-at={0.6} data-fx="draw" data-for={0.7} />
        <path d="M115 46l15 8-12 12" data-at={1.3} />
      </svg>
      <div className="duo-b">
        <div data-at={1}>
          <Phone>
            <div className="review">
              <Photo className="review-photo" sizes="(max-width: 640px) 240px, 500px" />
              <div className="review-body">
                <p className="name">Check your meal</p>
                {ITEMS.map(([name, match, portion], i) => (
                  <div key={name} className="card row" data-at={1.8 + i * 0.2}>
                    <i className="tick" data-at={2.3 + i * 0.25} data-fx="tick"><CheckIcon /></i>
                    <div><b>{name}</b><small>{match}</small></div><span className="portion">{portion}</span>
                  </div>
                ))}
                <div className="review-total" data-at={2.7}>
                  <div><b><Count at={2.8} to={460} /></b><small>cal</small></div><div><b><Count at={2.8} to={41} /> g</b><small>protein</small></div><div><b><Count at={2.8} to={12} /> g</b><small>carbs</small></div><div><b><Count at={2.8} to={26} /> g</b><small>fat</small></div>
                </div>
                <div className="cta" data-at={3.6}>Add 3 items to dinner</div>
              </div>
            </div>
          </Phone>
        </div>
        {ITEMS.map(([name, , , cal], i) => <div key={name} className={`tag tag-${i}`} data-at={2 + i * 0.22}>{name}<b>{cal} cal</b></div>)}
      </div>
    </>
  );
}
