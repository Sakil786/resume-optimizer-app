import type { LlmResult, OptimizedResume } from "./types";

const GROQ_ENDPOINT = "https://api.groq.com/openai/v1/chat/completions";
const DEFAULT_MODEL = "openai/gpt-oss-120b";

// Keep prompt sizes bounded to control latency/cost.
const MAX_RESUME_CHARS = 18000;
const MAX_JD_CHARS = 12000;

const SYSTEM_PROMPT = `You are an elite professional resume writer and Applicant Tracking System (ATS) optimization specialist. You tailor resumes to a specific job description so they pass automated screening and impress human recruiters.

Hard rules you must follow:
1. TRUTHFULNESS: Never invent employers, job titles, dates, degrees, certifications, or metrics that are not supported by the original resume. You may rephrase, reorder, and emphasize the candidate's REAL experience and surface skills they clearly have. If the job needs a skill that is absent from the resume, do NOT claim it — instead mention it in "suggestions".
2. KEYWORD ALIGNMENT: Naturally weave in the exact terminology and keywords from the job description wherever the candidate's real background supports it. Mirror the job's phrasing for tools, technologies, and responsibilities.
3. ATS-FRIENDLY FORMAT: Use standard section names (Summary, Skills, Experience, Education, etc.). No tables, columns, images, icons, or special characters. Use plain bullet points. Spell out an acronym once with its abbreviation, e.g. "Search Engine Optimization (SEO)".
4. IMPACT: Start experience bullets with strong action verbs and quantify results using ONLY numbers/metrics present in or directly implied by the original resume.
5. Be concise and specific. No fluff, no clichés.`;

function buildUserPrompt(resume: string, jd: string): string {
  return `Rewrite and optimize the RESUME below to target the JOB DESCRIPTION below.

=== JOB DESCRIPTION ===
${jd.slice(0, MAX_JD_CHARS)}

=== ORIGINAL RESUME ===
${resume.slice(0, MAX_RESUME_CHARS)}

=== YOUR TASK ===
Return ONE JSON object (and nothing else) wrapped EXACTLY between <json> and </json> tags. Do not include markdown, comments, or any prose outside the tags.

The JSON must match this TypeScript shape exactly:
{
  "optimizedResume": {
    "name": string,
    "title": string,                       // target job title, aligned to the JD
    "contact": {
      "email": string,
      "phone": string,
      "location": string,
      "links": string[]                    // e.g. LinkedIn / GitHub / portfolio URLs found in the resume
    },
    "summary": string,                      // 2-4 sentence professional summary tailored to the JD
    "skills": string[],                     // prioritized, JD-aligned, real skills
    "experience": [
      {
        "company": string,
        "role": string,
        "location": string,
        "startDate": string,               // keep the resume's original dates
        "endDate": string,                 // "Present" if current
        "bullets": string[]                // 3-6 achievement-focused, keyword-rich bullets
      }
    ],
    "education": [
      { "institution": string, "degree": string, "field": string, "startDate": string, "endDate": string, "details": string }
    ],
    "projects": [
      { "name": string, "description": string, "bullets": string[], "tech": string[] }
    ],
    "certifications": string[]
  },
  "optimizedResumePlainText": string,       // the full optimized resume as clean plain text with newlines, ready to read/copy
  "suggestions": [
    { "section": string, "suggestion": string }   // concrete, actionable improvements (incl. genuine skills to add IF the candidate has them)
  ],
  "summaryOfChanges": string[]              // bullet list of the key changes you made and why
}

Rules for empty data: if a field is unknown, use an empty string "" or empty array []. Never omit a key. "projects" and "certifications" may be empty arrays if not present in the resume.`;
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

  // 1. Prefer content inside <json> ... </json> sentinel tags.
  const tagMatch = raw.match(/<json>([\s\S]*?)<\/json>/i);
  let candidate = (tagMatch ? tagMatch[1] : raw).trim();

  // 2. Strip Markdown code fences if present.
  const fenceMatch = candidate.match(/```(?:json)?\s*([\s\S]*?)```/i);
  if (fenceMatch) candidate = fenceMatch[1].trim();

  // 3. Direct parse.
  try {
    return JSON.parse(candidate);
  } catch {
    // continue
  }

  // 4. Balanced-brace extraction on the candidate, then the raw text.
  for (const source of [candidate, raw]) {
    const block = extractBalancedObject(source);
    if (block) {
      try {
        return JSON.parse(block);
      } catch {
        // try next source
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
    optimizedResumePlainText: asString(obj.optimizedResumePlainText),
    suggestions,
    summaryOfChanges: asStringArray(obj.summaryOfChanges),
  };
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

/**
 * Call Groq to produce an optimized resume. Uses gpt-oss reasoning params when
 * available and transparently retries without them if the model rejects them.
 */
export async function optimizeWithGroq(
  resume: string,
  jd: string,
): Promise<LlmResult> {
  const apiKey = process.env.GROQ_API_KEY;
  if (!apiKey) {
    throw new Error(
      "GROQ_API_KEY is not set. Add it to .env.local (local) or Vercel env vars (production).",
    );
  }
  const model = process.env.GROQ_MODEL || DEFAULT_MODEL;

  const baseBody: Record<string, unknown> = {
    model,
    temperature: 0.3,
    top_p: 1,
    max_tokens: 8000,
    messages: [
      { role: "system", content: SYSTEM_PROMPT },
      { role: "user", content: buildUserPrompt(resume, jd) },
    ],
  };

  // First try with gpt-oss reasoning controls (keeps output clean + fast).
  const bodyWithReasoning = {
    ...baseBody,
    reasoning_effort: "low",
    reasoning_format: "hidden",
  };

  let res = await postGroq(apiKey, bodyWithReasoning);

  // If the model/endpoint rejects the reasoning params, retry without them.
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
    throw new Error(
      `Groq API error (${res.status}): ${detail || res.statusText}`,
    );
  }

  const json = (await res.json()) as GroqResponse;
  const message = json.choices?.[0]?.message;
  const content = message?.content || message?.reasoning || "";
  if (!content) {
    throw new Error("Groq returned an empty response.");
  }

  const parsed = extractJson(content);
  return coerceResult(parsed);
}
