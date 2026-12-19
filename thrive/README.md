# Thrive website

Next.js 16 (App Router), TypeScript, Tailwind CSS 4 and GSAP.

```sh
npm install
npm run dev      # http://localhost:3000
npm run build    # production build
npm test         # Playwright tests; run the build first
npx vercel --prod
```

| What | Where |
|---|---|
| Store links, site address, legal links | `lib/site.ts` |
| Demo scenes in the selector | `components/scenes.tsx` |
| Meal photo demo (two phones) | `components/MealPhoto.tsx`, photo in `public/food/` (CC0, from rawpixel.com image 5905447) |
| How scenes are timed (`data-at`, `data-fx`) | `lib/useStory.ts` |
| Phones at the top | `components/Deck.tsx`, images in `public/screenshots/` |
| Gallery, whole-day cards, science | `components/Sections.tsx` |
| Rotating closing line | `PHRASES` in `components/Motion.tsx` |
| Sizes, colours, glass effect | `app/globals.css` |

- Use the arrow keys in the selector to move between demos.
- `/privacy` and `/terms` forward to the pages published by `server/`, so there is one version of each.
- When a store link in `lib/site.ts` is filled in, `/download` swaps "Coming soon" for a real button.
- `tests/layout.spec.ts` holds the measurements the layout is checked against.
