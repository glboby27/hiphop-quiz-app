# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Overview

A Korean-language hip-hop dance quiz: a static site in plain HTML/CSS/JS with no dependencies, build step, linter, or tests. UI text, code comments, and quiz content are in Korean.

It works as self-graded flashcards: a question is shown, the user or a timer reveals the answer, and the user marks it known or unknown. Users never type an answer.

## Commands

```bash
python3 -m http.server 8000      # run locally; file:// won't work because the JSON is loaded with fetch()
node --check script.js           # syntax check
python3 -m json.tool <file>.json # validate a quiz file (a malformed one is skipped with only a console warning)

npx wrangler deploy               # deploy to Cloudflare Workers static assets (wrangler.jsonc)
./deploy.sh <key.pem> <ec2-ip>        # deploy to EC2 with Apache
./deploy-nginx.sh <key.pem> <ec2-ip>  # deploy to EC2 with Nginx
```

Pushing to `main` deploys to Cloudflare through `.github/workflows/deploy.yml`, and GitHub Pages also serves `main`. Changes reach `main` by PR: feature → `develop` → `main`.

On Cloudflare every request goes through `worker.js` first (`run_worker_first`), which redirects http to https and then serves the static asset.

`.assetsignore` is an allowlist: a new file that the site needs must be added there or Cloudflare won't serve it.

Both EC2 scripts `rm -rf` the remote web root and then upload `./*`, so everything non-hidden in the repo directory becomes public. Keep the `.pem` key outside it. `README.md` also covers static hosts (GitHub Pages, Netlify, Vercel, Firebase); `deploy-ec2.md` covers EC2 setup.

## Architecture

Design concept: each question is a 12-inch single. The question is side A, the answer side B; the tonearm's position shows elapsed time, the record flips on reveal, and the background is the "sleeve" colour of the question's group.

All logic is in `script.js`, mostly the `HipHopQuizApp` class. Screens are `.screen` sections in `index.html`; `showScreen(name)` activates `#<name>-screen`, sets `body[data-screen]` (which CSS uses to place or hide the shared `#deck` turntable), and stops the timers.

Quiz flow: `questionPool` filters by priority and group → `selectQuestions` prefers questions not in the recent list, picking round-robin across `category` → `beginQuiz` → `showQuestion` → `showAnswer` → `grade` → `showResults`. `phase` is `question` or `answer`; one clock (`startClock`) serves both and calls `timeUp()` at zero. A limit of `0` means no timer. Answer time stretches with answer length (`READING_SPEED`).

- `grade` takes `known`, `unknown`, or `none` (skipped or timed out). Unknown and recent question `id`s persist in `localStorage` under `hiphopQuizAppProgress`, so never renumber an existing `id`.
- `groupOf(question)` is the display group: `category`, except that dance styles use `subcategory`. `SLEEVES` maps each group to its sleeve and label colours, exposed as the CSS variables `--sleeve` and `--label`. Black text sits on both, so keep them light.
- Gasoek One is for the title and numerals only; Hangul in it is illegible at small sizes.
- Settings persist in `localStorage` under `hiphopQuizAppSettings`; `SETTINGS_VERSION` moves users of the old defaults to the new ones. A new setting needs changes in `index.html`, `readSettings`, and `loadSettings`.

## Quiz data

Each `hiphop_quiz_<section>_<topic>.json` is an array of questions; `hiphop_quiz_999_template.json` shows the shape (it omits `id`, which real entries have).

- **New files must be added to the hardcoded `QUIZ_FILES` list in `script.js`.** Files 6, 7, 9, and 12 are empty placeholders and are deliberately absent from it; add them once they have content.
- `id` is unique across all files and prefixed by section: file 1_2 → 1001+, 3_a → 3001+, 3_b → 3101+, 3_c → 3201+, 3_d → 3301+, 3_e_hiphop → 3401+, 3_e_waacking → 3501+, 20 → 20001+.
- `priority` is 10 (high), 5 (normal), or 0. The quiz offers only "높음만" (≥10) and "보통까지" (≥5). The 79 priority-0 `3_*` entries are move names with blank answers; blank-answer entries are filtered out on load, so they appear nowhere until someone writes the answer.
- `category` drives balancing, so its spelling must match exactly across files. All `3_*` files share one category, so together they get a single slot per round; `subcategory` distinguishes the styles.
- Breaking was dropped from the exam subject. `hiphop_quiz_3_a_breaking.json` is kept but not loaded, and breaking questions in other files are filtered by `EXCLUDED_IDS`.
- This is exam material. Fix typos, but ask before changing regulation numbers or facts, and don't invent missing answers.
