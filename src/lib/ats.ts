import { STOPWORDS } from "./stopwords";
import type { AtsResult } from "./types";

/**
 * Deterministic, explainable ATS scoring.
 *
 * The score is a proxy for how an Applicant Tracking System would rank a
 * resume against a job description. It is intentionally NOT AI-based so that
 * the before/after comparison is stable and trustworthy: the same input always
 * yields the same score, and the "after" score rises only when real JD
 * keywords actually appear in the optimized resume.
 *
 * overall = 0.7 * keywordCoverage + 0.3 * structureReadiness
 */

interface Keyword {
  term: string;
  weight: number;
}

/** Normalize text, preserving tech tokens like c++, c#, node.js, .net. */
function normalize(text: string): string {
  return text.toLowerCase().replace(/[^a-z0-9+#.\- ]+/g, " ");
}

/** Split normalized text into cleaned tokens. */
function tokenize(normalized: string): string[] {
  return normalized
    .split(/\s+/)
    .map((t) => t.replace(/^[.\-]+|[.\-]+$/g, "")) // trim stray dots/hyphens
    .filter((t) => t.length > 0);
}

function isMeaningful(token: string): boolean {
  if (token.length < 2) return false;
  if (STOPWORDS.has(token)) return false;
  if (/^[0-9]+$/.test(token)) return false; // pure numbers
  return true;
}

/**
 * Extract weighted keywords (unigrams + bigrams) from a job description.
 * Weight is capped frequency; bigrams get a small specificity boost.
 */
export function extractKeywords(jd: string, limit = 40): Keyword[] {
  const tokens = tokenize(normalize(jd));
  const counts = new Map<string, number>();

  // unigrams
  for (const tok of tokens) {
    if (isMeaningful(tok)) {
      counts.set(tok, (counts.get(tok) ?? 0) + 1);
    }
  }

  // bigrams (both parts meaningful)
  for (let i = 0; i < tokens.length - 1; i++) {
    const a = tokens[i];
    const b = tokens[i + 1];
    if (isMeaningful(a) && isMeaningful(b)) {
      const bigram = `${a} ${b}`;
      // Bigram counts a touch higher to reward specific phrases.
      counts.set(bigram, (counts.get(bigram) ?? 0) + 1.5);
    }
  }

  const keywords: Keyword[] = [];
  for (const [term, freq] of counts.entries()) {
    keywords.push({ term, weight: Math.min(freq, 4) });
  }

  keywords.sort((x, y) => y.weight - x.weight || x.term.localeCompare(y.term));
  return keywords.slice(0, limit);
}

/** Build a lookup of unigrams + bigrams present in the resume. */
function buildResumeIndex(resume: string): Set<string> {
  const tokens = tokenize(normalize(resume));
  const index = new Set<string>();
  for (let i = 0; i < tokens.length; i++) {
    index.add(tokens[i]);
    if (i < tokens.length - 1) {
      index.add(`${tokens[i]} ${tokens[i + 1]}`);
    }
  }
  return index;
}

/** Score resume structure/readiness for ATS parsing (0–100). */
function structureScore(resume: string): number {
  const text = resume.toLowerCase();
  let score = 0;
  if (/[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}/i.test(resume)) score += 15; // email
  if (/(\+?\d[\d\s().-]{7,}\d)/.test(resume)) score += 10; // phone
  if (/(experience|employment|work history|professional background)/.test(text))
    score += 20;
  if (/(education|academic)/.test(text)) score += 10;
  if (/(skills|technical skills|competencies|technologies)/.test(text))
    score += 15;
  if (/(^|\n)\s*[•\-*•]/.test(resume)) score += 15; // bullet points
  const words = text.split(/\s+/).filter(Boolean).length;
  if (words >= 150 && words <= 1200) score += 15;
  else if (words >= 80) score += 8;
  return Math.min(score, 100);
}

/**
 * Compute an ATS result for a resume against a job description.
 * Pass a precomputed keyword list to score the "before" and "after" resumes
 * against the SAME JD keywords for an apples-to-apples comparison.
 */
export function computeAtsScore(
  resume: string,
  jd: string,
  keywords?: Keyword[],
): AtsResult {
  const kws = keywords ?? extractKeywords(jd);
  const index = buildResumeIndex(resume);

  let totalWeight = 0;
  let matchedWeight = 0;
  const matched: string[] = [];
  const missing: string[] = [];

  for (const { term, weight } of kws) {
    totalWeight += weight;
    if (index.has(term)) {
      matchedWeight += weight;
      matched.push(term);
    } else {
      missing.push(term);
    }
  }

  const keywordScore =
    totalWeight > 0 ? Math.round((matchedWeight / totalWeight) * 100) : 0;
  const structure = structureScore(resume);
  const score = Math.round(0.7 * keywordScore + 0.3 * structure);

  return {
    score,
    keywordScore,
    structureScore: structure,
    matched,
    missing,
  };
}

/** Convenience: return the raw keyword terms for reuse across before/after. */
export function keywordTerms(jd: string, limit = 40): Keyword[] {
  return extractKeywords(jd, limit);
}
