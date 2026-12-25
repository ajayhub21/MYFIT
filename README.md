# MY FIT

A personal gym, workout and weight-gain tracker for the phone: the weekly routine with a 3D
demonstration of every exercise, every set and weight, a gym calendar, an affordable Chennai meal plan,
and progress towards a goal weight. Made for one person's own use, not a commercial product.
Live at **https://ajayhub21.github.io/MYFIT/**.

Everything you record stays in your browser, on your device. There is no account and no server.

## What it does

- **First visit:** asks for age, height, weight and daily life, works out a daily calorie and protein goal, and fits the meal plan to it.
- **Dashboard:** today's workout, attendance, meals, water, last and next workout.
- **Workouts:** the weekly routine, fully editable. Completed workouts are copies, so changing the routine never changes them.
- **Live workout:** large buttons, last time's weights filled in, rest timer, warm-ups and drop sets, works without internet.
- **Check my form:** film a set and the app follows your joints on the phone itself, counts the reps and says what to work on. Nothing is uploaded.
- **Calendar:** trained, missed, planned and rest days. One day can be moved without touching the weekly routine.
- **Meal plan:** seven meals with several choices each, and a search over 340 foods with calories and protein.
- **Progress:** body weight, strength, before and after photos, history.
- **Backup:** one file with everything, photos included.

## Stack

- React 19 + TypeScript, built with Vite
- Redux Toolkit for the data, saved in `localStorage`; photos and videos in IndexedDB
- React Router (hash links, so it works on GitHub Pages)
- CSS Modules on top of a small token-based design system (`src/styles/tokens.css`)
- Three.js for the exercise demonstrations and the sea behind the app, with sun or moon by the time of day
- MediaPipe Pose for the form check, served from this site and run on the device
- Vitest + Testing Library, Playwright, ESLint (typescript-eslint, react-hooks)
- GitHub Actions for checks and deployment

## Scripts

```bash
npm install          # install dependencies
npm run dev          # dev server on http://localhost:3000
npm run build        # typecheck + production build into dist/
npm run preview      # serve dist/ at http://localhost:4173/MYFIT/
npm run lint         # ESLint
npm test             # Vitest (unit + component tests)
npm run test:e2e     # Playwright browser tests in the installed Edge
npm run foods        # work out the food table again (src/data/foodTable.ts)
npm run demos        # render the exercise animations again (needs Edge, ffmpeg, Python + Pillow)
npm run athlete      # build the 3D athlete again (needs Python + numpy, scipy, Pillow)
node scripts/form-lab.mjs   # try the form check on films of the athlete, with and without mistakes
```

## Project structure

```
src/
  App.tsx                 the five sections and the live workout
  data/                   exercises, weekly routine, meal plan, food table and food search
  state/                  Redux slices, saving and upgrading old data, plan, goals, progress, backup
  components/             one folder per part of the app; ui/ has the shared controls
  form/                   form check: tracker, video, counting reps, rules for each exercise
  scene/                  the 3D athlete: rig, equipment, poses for every exercise, and the sea
  offline/                service worker and "install as an app"
  studio/                 development only: photographs and films the athlete for the scripts
public/                   athlete model, rendered demonstrations, icons
scripts/                  the generators listed above
e2e/                      browser tests
```

## Changing the content

- **Routine:** in the app. The starting routine is `src/data/routine.ts`.
- **Meals:** in the app. The starting plan is `src/data/meals.ts`; a test keeps its numbers equal to the food table.
- **Foods:** one line in `scripts/make-foods.mjs`, then `npm run foods`. A dish is a recipe of raw ingredients.
- **Exercises:** the text in `src/data/exercises.ts`, the movement in `src/scene/exercises/`, then `npm run demos -- <id>`.

## Where the numbers come from

- **Foods:** per 100 g from USDA FoodData Central, the pack or the maker for branded food, and home recipes worked out from their raw ingredients. Every kitchen cooks differently, so the value of a dish is an estimate.
- **Daily goal:** the ICMR-NIN 2020 method for Indian adults, plus 350 kcal to gain about 0.3 kg a week, and 1.8 g of protein per kg of body weight.
- **Exercises:** checked against the ExRx.net page linked in each exercise. Coaching text is written in our own words.

This is general guidance, not medical advice.

## Deployment

`.github/workflows/deploy.yml` runs `npm ci`, lint, tests and `npm run build` on every push to `main`,
then publishes `dist/` to the `gh-pages` branch. Vite's `base` is `/MYFIT/` for builds and preview.
Free GitHub accounts can only show GitHub Pages of public repositories.

To try the live site with the browser tests, set `MYFIT_URL=https://ajayhub21.github.io/MYFIT/` before
`npm run test:e2e`. They use an empty browser of their own, so nobody's records are touched.

## Licences

See [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md) for the parts made by others.
