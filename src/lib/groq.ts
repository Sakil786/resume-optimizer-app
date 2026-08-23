import type { LlmResult, OptimizedResume } from "./types";

const GROQ_ENDPOINT = "https://api.groq.com/openai/v1/chat/completions";
const DEFAULT_MODEL = "openai/gpt-oss-120b";

/**
 * IMPORTANT — Groq tokens-per-minute (TPM) accounting.
 *
 * Groq's TPM limit counts prompt tokens PLUS the `max_tokens` you reserve for
 * the response. Reserving a large max_tokens therefore burns your whole budget
 * before any of the resume is counted. On free / on_demand tiers the cap is
 * often 8,000 TPM, so we:
 *   1. size `max_tokens` to whatever is left after the prompt, and
 *   2. trim the inputs so prompt + reservation stays under the budget.
 *
 * Override with GROQ_TPM_BUDGET if your account has a higher limit.
 */
const DEFAULT_TPM_BUDGET = 7200; // headroom under a common 8,000 TPM cap
const MIN_OUTPUT_TOKENS = 1100;
const MAX_OUTPUT_TOKENS = 3200;
/** Conservative chars-per-token ratio (English prose is ~4; we under-estimate). */
const CHARS_PER_TOKEN = 3.6;

function tpmBudget(): number {
  const n = Number(process.env.GROQ_TPM_BUDGET);
  return Number.isFinite(n) && n >= 2000 ? Math.floor(n) : DEFAULT_TPM_BUDGET;
}

function estTokens(text: string): number {
  return Math.ceil(text.length / CHARS_PER_TOKEN);
}

const SYSTEM_PROMPT = `You are an expert resume writer and ATS optimization specialist.

Rules:
1. TRUTHFUL: never invent employers, job titles, dates, degrees, certifications, or metrics. Rephrase, reorder and re-emphasize only what the original resume supports. If the job needs something the resume lacks, put it in "suggestions" instead of claiming it.
2. KEYWORDS: mirror the job's exact terminology for tools, technologies and responsibilities wherever the candidate's real background supports it.
3. ATS-SAFE: standard section names, plain bullets, no tables/columns/graphics. Expand an acronym once, e.g. "Search Engine Optimization (SEO)".
4. IMPACT: start experience bullets with strong action verbs; quantify only with numbers already present in the resume.
5. Be concise and specific. No fluff. Output JSON only.`;

/** Compact JSON template — far cheaper in tokens than a prose schema spec. */
const JSON_TEMPLATE =
  '{"optimizedResume":{"name":"","title":"","contact":{"email":"","phone":"","location":"","links":[]},"summary":"","skills":[],"experience":[{"company":"","role":"","location":"","startDate":"","endDate":"","bullets":[]}],"education":[{"institution":"","degree":"","field":"","startDate":"","endDate":"","details":""}],"projects":[{"name":"","description":"","bullets":[],"tech":[]}],"certifications":[]},"suggestions":[{"section":"","suggestion":""}],"summaryOfChanges":[]}';

function buildUserPrompt(resume: string, jd: string): string {
  return `Tailor the RESUME below to the JOB DESCRIPTION below.

=== JOB DESCRIPTION ===
${jd}

=== RESUME ===
${resume}

Return ONLY one JSON object wrapped between <json> and </json>. No markdown, no commentary.

Shape:
<json>${JSON_TEMPLATE}</json>

Constraints: keep the resume's original dates; use "Present" for current roles; 3-6 bullets per role; "summary" is 2-4 sentences targeting this job; at most 6 suggestions and 6 summaryOfChanges items. Use "" or [] for unknown fields and never omit a key.`;
}

/** Fixed prompt overhead (system + scaffolding), in tokens. */
function overheadTokens(): number {
  return estTokens(SYSTEM_PROMPT) + estTokens(buildUserPrompt("", "")) + 40;
}

/**
 * Drop low-signal JD boilerplate (About us, benefits, EEO statements...).
 * These sections waste tokens and pollute keyword extraction.
 */
function stripJdBoilerplate(jd: string): string {
  const noise =
    /^\s*(about (us|the company|our team)|who we are|why join|benefits|perks|what we offer|compensation|salary range|equal (employment )?opportunity|eeo|diversity|accommodations?|how to apply|our mission|our values)\b/i;
  const blocks = jd.split(/\n\s*\n/);
  const kept = blocks.filter((b) => !noise.test(b));
  // Only use the stripped version if we didn't gut the whole thing.
  const joined = kept.join("\n\n").trim();
  return joined.length >= Math.min(400, jd.length * 0.4) ? joined : jd;
}

/** Truncate to a token budget on a whitespace boundary. */
function trimToTokens(text: string, maxTokens: number): string {
  const maxChars = Math.max(200, Math.floor(maxTokens * CHARS_PER_TOKEN));
  if (text.length <= maxChars) return text;
  return `${text.slice(0, maxChars).replace(/\s+\S*$/, "")}\n[...truncated to fit token limit]`;
}

/**
 * Fit resume + JD into the available input budget. The resume gets priority
 * (it's the thing being rewritten); the JD is capped at ~40% since it's
 * usually padded with boilerplate.
 */
function fitInputs(
  resume: string,
  jd: string,
  inputBudget: number,
): { resume: string; jd: string; trimmed: boolean } {
  let r = resume.trim();
  let j = jd.trim();

  if (estTokens(r) + estTokens(j) <= inputBudget) {
    return { resume: r, jd: j, trimmed: false };
  }

  // Step 1: strip JD boilerplate.
  j = stripJdBoilerplate(j);
  if (estTokens(r) + estTokens(j) <= inputBudget) {
    return { resume: r, jd: j, trimmed: false };
  }

  // Step 2: cap the JD, give the remainder to the resume.
  const jdCap = Math.max(400, Math.floor(inputBudget * 0.4));
  const jdTokens = Math.min(estTokens(j), jdCap);
  j = trimToTokens(j, jdTokens);
  r = trimToTokens(r, Math.max(600, inputBudget - jdTokens));

  return { resume: r, jd: j, trimmed: true };
}

interface GroqMessage {
  role: string;
  content: string | null;
  reasoning?: string | null;
}

interface GroqResponse {
  choices?: { message?: GroqMessage; finish_reason?: string }[];
  error?: { message?: string };
}

/** Scan a string for the first balanced {...} block, respecting JSON strings. */
function extractBalancedObject(text: string): string | null {
  const start = text.indexOf("{");
  if (start === -1) return null;
  let depth = 0;
  let inString = false;
  let escaped = false;
  for (let i = start; i < text.length; i++) {
    const ch = text[i];
    if (inString) {
      if (escaped) escaped = false;
      else if (ch === "\\") escaped = true;
      else if (ch === '"') inString = false;
      continue;
    }
    if (ch === '"') inString = true;
    else if (ch === "{") depth++;
    else if (ch === "}") {
      depth--;
      if (depth === 0) return text.slice(start, i + 1);
    }
  }
  return null;
}

/** Robustly extract a JSON object from a raw model response. */
export function extractJson(raw: string): unknown {
  if (!raw) throw new Error("Empty model response.");

  const tagMatch = raw.match(/<json>([\s\S]*?)<\/json>/i);
  let candidate = (tagMatch ? tagMatch[1] : raw).trim();

  const fenceMatch = candidate.match(/```(?:json)?\s*([\s\S]*?)```/i);
  if (fenceMatch) candidate = fenceMatch[1].trim();

  try {
    return JSON.parse(candidate);
  } catch {
    // fall through
  }

  for (const source of [candidate, raw]) {
    const block = extractBalancedObject(source);
    if (block) {
      try {
        return JSON.parse(block);
      } catch {
        // try next
      }
    }
  }

  throw new Error("Could not parse a JSON object from the model response.");
}

function asString(v: unknown): string {
  return typeof v === "string" ? v : v == null ? "" : String(v);
}

function asStringArray(v: unknown): string[] {
  if (!Array.isArray(v)) return [];
  return v.map(asString).filter((s) => s.trim().length > 0);
}

/** Coerce arbitrary parsed JSON into a safe, fully-populated LlmResult. */
export function coerceResult(data: unknown): LlmResult {
  const obj = (data ?? {}) as Record<string, unknown>;
  const r = (obj.optimizedResume ?? {}) as Record<string, unknown>;
  const contact = (r.contact ?? {}) as Record<string, unknown>;

  const experience = Array.isArray(r.experience)
    ? (r.experience as Record<string, unknown>[]).map((e) => ({
        company: asString(e.company),
        role: asString(e.role),
        location: asString(e.location),
        startDate: asString(e.startDate),
        endDate: asString(e.endDate),
        bullets: asStringArray(e.bullets),
      }))
    : [];

  const education = Array.isArray(r.education)
    ? (r.education as Record<string, unknown>[]).map((e) => ({
        institution: asString(e.institution),
        degree: asString(e.degree),
        field: asString(e.field),
        startDate: asString(e.startDate),
        endDate: asString(e.endDate),
        details: asString(e.details),
      }))
    : [];

  const projects = Array.isArray(r.projects)
    ? (r.projects as Record<string, unknown>[]).map((p) => ({
        name: asString(p.name),
        description: asString(p.description),
        bullets: asStringArray(p.bullets),
        tech: asStringArray(p.tech),
      }))
    : [];

  const optimizedResume: OptimizedResume = {
    name: asString(r.name),
    title: asString(r.title),
    contact: {
      email: asString(contact.email),
      phone: asString(contact.phone),
      location: asString(contact.location),
      links: asStringArray(contact.links),
    },
    summary: asString(r.summary),
    skills: asStringArray(r.skills),
    experience,
    education,
    projects,
    certifications: asStringArray(r.certifications),
  };

  const suggestions = Array.isArray(obj.suggestions)
    ? (obj.suggestions as Record<string, unknown>[])
        .map((s) => ({
          section: asString(s.section),
          suggestion: asString(s.suggestion),
        }))
        .filter((s) => s.suggestion.trim().length > 0)
    : [];

  return {
    optimizedResume,
    suggestions,
    summaryOfChanges: asStringArray(obj.summaryOfChanges),
  };
}

class GroqHttpError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
    this.name = "GroqHttpError";
  }
}

async function postGroq(
  apiKey: string,
  body: Record<string, unknown>,
): Promise<Response> {
  return fetch(GROQ_ENDPOINT, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify(body),
  });
}

/** One optimization attempt sized to a given TPM budget. */
async function attempt(
  apiKey: string,
  model: string,
  resume: string,
  jd: string,
  budget: number,
): Promise<LlmResult> {
  const overhead = overheadTokens();
  // Reserve output first, then let the inputs use what's left.
  const desiredOutput = Math.min(MAX_OUTPUT_TOKENS, Math.floor(budget * 0.45));
  const outputTokens = Math.max(MIN_OUTPUT_TOKENS, desiredOutput);
  const inputBudget = Math.max(500, budget - outputTokens - overhead);

  const fitted = fitInputs(resume, jd, inputBudget);
  const userPrompt = buildUserPrompt(fitted.resume, fitted.jd);

  const baseBody: Record<string, unknown> = {
    model,
    temperature: 0.3,
    top_p: 1,
    max_tokens: outputTokens,
    messages: [
      { role: "system", content: SYSTEM_PROMPT },
      { role: "user", content: userPrompt },
    ],
  };

  // gpt-oss models support reasoning controls; other models reject them, so
  // retry without on a 400.
  let res = await postGroq(apiKey, {
    ...baseBody,
    reasoning_effort: "low",
    reasoning_format: "hidden",
  });
  if (res.status === 400) {
    res = await postGroq(apiKey, baseBody);
  }

  if (!res.ok) {
    let detail = "";
    try {
      const errJson = (await res.json()) as GroqResponse;
      detail = errJson.error?.message ?? "";
    } catch {
      detail = await res.text().catch(() => "");
    }
    throw new GroqHttpError(res.status, detail || res.statusText);
  }

  const json = (await res.json()) as GroqResponse;
  const message = json.choices?.[0]?.message;
  const content = message?.content || message?.reasoning || "";
  if (!content) throw new Error("Groq returned an empty response.");

  return coerceResult(extractJson(content));
}

/** Turn Groq HTTP errors into actionable, user-facing messages. */
function friendlyError(err: GroqHttpError, model: string): Error {
  const raw = err.message || "";
  const tpm = raw.match(/Limit\s+(\d+)/i)?.[1];

  if (err.status === 413) {
    return new Error(
      `Your resume and job description are too large for this account's rate limit${
        tpm ? ` (${tpm} tokens/minute)` : ""
      }. Try a shorter job description, or raise GROQ_TPM_BUDGET if your Groq plan allows more.`,
    );
  }
  if (err.status === 429) {
    return new Error(
      `Rate limit reached on Groq${
        tpm ? ` (${tpm} tokens/minute)` : ""
      }. Wait about a minute and try again — free tiers reset per minute.`,
    );
  }
  if (err.status === 401 || err.status === 403) {
    return new Error(
      "Groq rejected the API key. Check GROQ_API_KEY in your environment variables (and redeploy after changing it).",
    );
  }
  if (err.status === 404) {
    return new Error(
      `Groq model "${model}" was not found. Set GROQ_MODEL to a valid model id, e.g. openai/gpt-oss-120b.`,
    );
  }
  return new Error(`Groq API error (${err.status}): ${raw}`);
}

/**
 * Call Groq to produce an optimized resume, automatically sizing the request
 * to fit the account's tokens-per-minute budget. Retries once with a smaller
 * budget if the request is still rejected as too large.
 */
export async function optimizeWithGroq(
  resume: string,
  jd: string,
): Promise<LlmResult> {
  const apiKey = process.env.GROQ_API_KEY;
  if (!apiKey) {
    throw new Error(
      "GROQ_API_KEY is not set. Add it to .env.local (local) or your Vercel environment variables (production).",
    );
  }
  const model = process.env.GROQ_MODEL || DEFAULT_MODEL;
  const budget = tpmBudget();

  try {
    return await attempt(apiKey, model, resume, jd, budget);
  } catch (err) {
    if (err instanceof GroqHttpError) {
      // Too large: shrink hard and try once more before giving up.
      if (err.status === 413) {
        try {
          return await attempt(
            apiKey,
            model,
            resume,
            jd,
            Math.max(2600, Math.floor(budget * 0.55)),
          );
        } catch (retryErr) {
          throw retryErr instanceof GroqHttpError
            ? friendlyError(retryErr, model)
            : retryErr;
        }
      }
      throw friendlyError(err, model);
    }
    throw err;
  }
}
