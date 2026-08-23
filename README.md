# ResumeTailor — AI ATS Resume Optimizer

Upload or paste your **resume** and a **job description**, and get an
ATS-optimized rewrite with a real match score, keyword-gap analysis,
section-by-section suggestions, and one-click **PDF / DOCX** export.

Built with **Next.js 14 (App Router)** + **TypeScript** + **Tailwind CSS**, and
powered by **Groq** (`openai/gpt-oss-120b`). Deploys to **Vercel** with zero
configuration.

---

## ✨ Features

- **Flexible input** — upload PDF/DOCX/TXT (drag & drop) *or* paste text, for both the resume and the job description.
- **Truthful AI rewrite** — the model rephrases, reorders, and surfaces your *real* experience to match the JD. It never invents employers, titles, dates, or credentials.
- **Real ATS score** — a deterministic keyword-coverage + formatting scorer computes a **before → after** score, so the improvement is trustworthy (not just the model's opinion).
- **Keyword gap analysis** — see exactly which JD keywords you cover and which are still missing.
- **Export** — download a clean, single-column, ATS-friendly **PDF** and **DOCX**, or copy as plain text.

---

## 🧱 Project structure

```
src/
  app/
    layout.tsx            Root layout
    page.tsx              Main UI (client)
    globals.css           Tailwind + base styles
    api/
      parse/route.ts      File (PDF/DOCX/TXT) -> text
      optimize/route.ts   Resume + JD -> Groq rewrite + before/after ATS score
  components/
    InputPanel.tsx        Upload/paste with drag & drop
    ResultsPanel.tsx      Scores, suggestions, preview, downloads
    ScoreCard.tsx         Before/after score rings
    KeywordChips.tsx      Covered vs missing keywords
  lib/
    types.ts              Shared TypeScript types
    ats.ts                Deterministic ATS keyword scoring
    stopwords.ts          Stopword list for keyword extraction
    groq.ts               Groq client + prompt + robust JSON parsing
    resumeText.ts         Structured resume -> plain text
    generatePdf.ts        PDF export (@react-pdf/renderer, client-side)
    generateDocx.ts       DOCX export (docx, client-side)
  types/
    pdf-parse.d.ts        Type shim for pdf-parse internal import
```

---

## 🚀 Run locally

Requires **Node.js 18.17+** (Node 20 recommended).

```bash
# 1. Install dependencies
npm install

# 2. Your key is already in .env.local for local dev.
#    (To create it from scratch: cp .env.example .env.local and fill it in.)

# 3. Start the dev server
npm run dev
```

Open http://localhost:3000.

### Environment variables

| Variable          | Required | Default               | Description                                    |
| ----------------- | -------- | --------------------- | ---------------------------------------------- |
| `GROQ_API_KEY`    | ✅ yes   | —                     | Groq API key (https://console.groq.com/keys)   |
| `GROQ_MODEL`      | no       | `openai/gpt-oss-120b` | Groq model id used for optimization            |
| `GROQ_TPM_BUDGET` | no       | `7200`                | Tokens-per-minute budget to size requests into |

### About `GROQ_TPM_BUDGET` and rate limits

Groq enforces a **tokens-per-minute (TPM)** limit that counts your prompt
**plus** the `max_tokens` reserved for the reply. Free / `on_demand` tiers are
commonly **8,000 TPM**, which is easy to exceed.

The app handles this automatically: it estimates the prompt size, sizes the
response reservation to fit within `GROQ_TPM_BUDGET`, strips job-description
boilerplate (About us, benefits, EEO), and trims inputs if needed — retrying
once with a smaller budget if Groq still says the request is too large.

If you see a "too large" or "rate limit" message:

- Shorten the job description (paste just the responsibilities and requirements).
- Wait ~60 seconds — TPM resets each minute, so back-to-back runs can trip it.
- Raise `GROQ_TPM_BUDGET` if your Groq plan has a higher limit, or upgrade at
  https://console.groq.com/settings/billing.

> Note: if you set `GROQ_MODEL` to a smaller model, its own TPM limit may be
> lower than `gpt-oss-120b`'s. The error message from Groq always names the
> model and limit actually in effect.

> ⚠️ **Security:** `.env.local` is gitignored and never committed. The API key
> is only ever used server-side (in `/api/optimize`) and never sent to the
> browser. **Rotate your key** in the Groq console if it has ever been shared in
> plain text.

---

## ☁️ Deploy to Vercel

### Step 1 — Push to GitHub (repo: `Sakil786/resume-optimizer-app`)

From this project folder:

```bash
git init
git add .
git commit -m "ResumeTailor: AI ATS resume optimizer"
git branch -M main
git remote add origin https://github.com/Sakil786/resume-optimizer-app.git
git push -u origin main
```

> If the remote already has commits, run `git pull origin main --allow-unrelated-histories` first, resolve any conflicts, then push.

### Step 2 — Import into Vercel

1. Go to https://vercel.com/new and **import** `Sakil786/resume-optimizer-app`.
2. Framework preset is auto-detected as **Next.js** — leave the defaults.
3. Under **Environment Variables**, add:
   - `GROQ_API_KEY` = *your Groq key*
   - `GROQ_MODEL` = `openai/gpt-oss-120b` (optional)
4. Click **Deploy**.

That's it — Vercel builds and hosts it. Every push to `main` redeploys.

### Deploy via CLI (alternative)

```bash
npm i -g vercel
vercel            # first deploy (follow prompts)
vercel env add GROQ_API_KEY
vercel --prod     # promote to production
```

---

## 🔍 How the ATS score works

The score is intentionally **deterministic**, not AI-generated, so before/after
comparisons are stable:

- **Keyword coverage (70%)** — extracts weighted keywords (single words +
  meaningful two-word phrases) from the job description, then measures how many
  appear in the resume.
- **Formatting readiness (30%)** — checks for contact details, standard section
  headings, bullet points, and a sensible length.

The optimized resume is scored against the **same** JD keywords as the original,
so any lift reflects real keyword coverage the rewrite added.

---

## 🛠️ Tech notes

- File parsing runs in Node serverless routes (`runtime = "nodejs"`); `pdf-parse`
  is imported via its internal lib path to avoid its debug-mode test-file read.
- PDF/DOCX are generated **client-side** from structured JSON, keeping the
  serverless functions light and fast.
- Groq is called with plain `fetch` (OpenAI-compatible endpoint) and the response
  is parsed defensively (sentinel tags + balanced-brace extraction).

---

## 📄 License

MIT — use it freely.
