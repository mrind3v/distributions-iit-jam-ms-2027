# IIT JAM MS 2027 Trainer — Distributions, Limit Theorems & Sampling

Interactive CBT-style exam practice web app covering **Univariate Distributions (Sec. 5), Multivariate Distributions (Sec. 6), Limit Theorems (Sec. 7), and Sampling Distributions & Order Statistics (Sec. 8)** of the official **IIT JAM Mathematical Statistics (MS) 2027** syllabus.

- **Live App:** https://mrind3v.github.io/distributions-iit-jam-ms-2027/
- **Repository:** https://github.com/mrind3v/distributions-iit-jam-ms-2027

## Features
- **200 verified `[PYQ-Style]` problems** (`66 MCQ · 70 MSQ · 64 NAT`; `30 Core [1m] · 69 Exam-Standard [2m] · 101 Trap-Heavy [2m]`) across **36 patterns (`P01`–`P36`)** and **6 modules (`A`–`F`)** — adversarially audited and expanded for 2027 Sections 5–8 (no Confidence Intervals, no PGF, no standalone Lognormal, no Trivariate Normal).
- **Bundled KaTeX rendering** for statements, options, micro-solutions, `"Spot It Fast"` cues, and trap notes (`1,341` math fields validated with `0` errors).
- **Authentic MCQ / MSQ / NAT grading engine** with JAM-style negative-marking toggle (`-1/3` for 1-mark MCQ, `-2/3` for 2-mark MCQ; `0` for MSQ/NAT), strict set equality on MSQ, and rounding/tolerance windows on NAT.
- **Practice filters & search** (module, pattern, format, difficulty, status, hybrid/twist toggle, keyword search) + color/status question palette + keyboard shortcuts (`1–4` options, `P`/`←` prev, `N`/`→` next, `Enter` submit, `S` solution toggle, `F` flag/save).
- **Dedicated Timed Mock Section** — includes a **Full-Length Test covering the entire 200-Q problem set** (recommended **420 min / 7h** based on the `411.5 min` target-time sum, optional **600 min / 10h** JAM 3 min/Q pace, or custom duration; optional question shuffle), plus **60-Q JAM-style sprint**, **30-Q Quick Drill**, **single-module sprint**, and **Weak-Pattern Recovery Sprint**. Supports pause/resume, blank/flagged palette filters, `localStorage` session persistence across refreshes, and completed mock history.
- **Analytics & Weak-Pattern Queue** across modules `A`–`F` and all 36 patterns `P01`–`P36`.
- **Expandable Solution & Revision Drawer** with exact answer key, fast exam-hall micro-solution, `"Spot It Fast"` cue, common mistake warning, and **persistent Mistake Log** (`localStorage` + JSON/CSV export).
- **Multi-unit-ready schema** (`src/data/registry.ts` + `src/data/units/`).
- **Responsive light/dark UI** for desktop and tablet.

## Local Development

```bash
pnpm install
pnpm validate:data
pnpm dev
```

Production build:

```bash
pnpm build
pnpm preview
```

Re-extract `src/data/problems.json` from the parent markdown source (verbatim, no math edits):

```bash
pnpm extract:data
pnpm validate:data
```

## Adding Another JAM MS 2027 Unit
1. Place the new unit dataset JSON (matching `UnitDataset` in `src/types/trainer.ts`) into `src/data/units/<unit-slug>.json`.
2. Import it in `src/data/registry.ts` and append it to the `UNITS` array.
3. Run `pnpm build` — the unit switcher in the header activates automatically with zero component changes.

## Deploy to GitHub Pages

```bash
pnpm deploy
```
