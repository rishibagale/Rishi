# Rishi's mind

**Author:** Rishi bagale  
**Status:** Living draft (`v0.1.0` — `v1.0` architecture scaffolded)  
**Origin:** [40-question X thread](https://x.com/Rishibagale/status/2131751548732809678?a=dlgArcVD7zIxBU5uxck&s=19)

## Thesis

> _Pending author thesis statement._

This repository houses a living investigation collapsing a 40-question brainstorm into six structured chapters plus a preface. Chapters separate established empirical/historical claims, formal mathematical or computational analogies, and personal hypotheses.

## `v1.0` Scope

0. [Preface — Living Investigation](src/00-preface.md)
1. [Chapter 1 — The Foundations (What Do We Actually Know?)](src/01-foundations.md)
2. [Chapter 2 — Human Cognition](src/02-cognition.md)
3. [Chapter 3 — Society's Invisible Structures](src/03-society.md)
4. [Chapter 4 — Curiosity & Civilization](src/04-curiosity.md)
5. [Chapter 5 — Reality & Perception](src/05-perception.md)
6. [Chapter 6 — The Observer Becomes the Observed](src/06-observer.md)

## Local Build

Install `mdbook` (`v0.5.4`) and run:

```bash
mdbook build
mdbook serve --open
```

If you edit the Three.js 3D hardcover showcase under `frontend/`, rebuild the bundled script first:

```bash
npm install
npm run build:3d
```

## Version Log

| Version | Date | Summary of Changes |
| :--- | :--- | :--- |
| `v0.2.0` | 2026-12-16 | Added interactive Three.js hardcover edition (`frontend/`, `theme/js/book-cover-3d.js`) and literary rag-paper/study `mdBook` theme (`theme/css/book-theme.css`, `theme/head.hbs`). |
| `v0.1.0` | 2026-12-16 | Initial repository scaffold (`mdBook` `v0.5.4`), GitHub Pages workflow, `v1.0` 6-chapter structure, and Chapter 1 outline. |
