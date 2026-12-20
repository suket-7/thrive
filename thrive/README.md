# Thrive website

Next.js 16 (App Router), TypeScript, Tailwind CSS 4 and GSAP.

```sh
npm install
npm run dev      # http://localhost:3000
npm run build    # production build
npm test         # Playwright tests; run the build first. Without Edge: PW_CHANNEL=chrome npm test
npx vercel --prod
```

| What | Where |
|---|---|
| Store links, site address, header links, legal links | `lib/site.ts` |
| Visitor statistics (Umami) | `UMAMI_ID` in `lib/site.ts`; clicks marked with `data-track` are sent by `components/Analytics.tsx` |
| Header and phone menu | `components/Nav.tsx` |
| Main buttons, how it works, common questions | `components/Info.tsx` |
| Waitlist page (`/waitlist`, also at the end of the home page; add `?from=instagram` to a link to either to see where people came from) | `app/waitlist/page.tsx`, `components/WaitlistForm.tsx`. Saved in Supabase by `supabase/functions/waitlist`; see the emails in the Supabase dashboard, table `waitlist` |
| Blog articles (`/blog`) | Supabase dashboard, table `posts` (text in Markdown) and storage bucket `blog` (photos, 1600 × 900). New rows need `published` = true. The site picks up changes within an hour or two. Served by `supabase/functions/blog`, shown by `lib/blog.ts` and `app/blog/` |
| Search and share details | `lib/seo.ts`, `app/sitemap.ts`, `components/JsonLd.tsx` |
| Demo scenes in the selector | `components/scenes.tsx` |
| Meal photo demo (two phones) | `components/MealPhoto.tsx`, photo in `public/food/` (CC0, from rawpixel.com image 5905447) |
| How scenes are timed (`data-at`, `data-fx`) | `lib/useStory.ts` |
| Phones at the top | `components/Deck.tsx`, images in `public/screenshots/light/` (780 x 1688, with 46 pt left clear at the top for the island). Give changed images a new folder or name: Vercel caches them by address |
| Gallery, whole-day cards, science | `components/Sections.tsx` |
| Rotating closing line | `PHRASES` in `components/Motion.tsx` |
| Sizes, colours, glass effect | `app/globals.css` |

- Use the arrow keys in the selector to move between demos.
- `/privacy` and `/terms` forward to the pages published by `server/`, so there is one version of each.
- While the store links in `lib/site.ts` are empty, the site says "Coming soon". Fill one in and the home page and `/download` show a real button for that store (and `/download` its QR code).
- `tests/layout.spec.ts` holds the measurements the layout is checked against.
