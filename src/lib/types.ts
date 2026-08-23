// Shared types used across API routes, libraries, and UI components.

export interface ContactInfo {
  email?: string;
  phone?: string;
  location?: string;
  /** LinkedIn, GitHub, portfolio, etc. */
  links?: string[];
}

export interface ExperienceItem {
  company: string;
  role: string;
  location?: string;
  startDate?: string;
  endDate?: string;
  bullets: string[];
}

export interface EducationItem {
  institution: string;
  degree?: string;
  field?: string;
  startDate?: string;
  endDate?: string;
  details?: string;
}

export interface ProjectItem {
  name: string;
  description?: string;
  bullets?: string[];
  tech?: string[];
}

/** Structured, ATS-friendly resume produced by the optimizer. */
export interface OptimizedResume {
  name: string;
  title?: string;
  contact: ContactInfo;
  summary?: string;
  skills: string[];
  experience: ExperienceItem[];
  education: EducationItem[];
  projects?: ProjectItem[];
  certifications?: string[];
}

export interface Suggestion {
  section: string;
  suggestion: string;
}

/**
 * The structured result we ask the LLM to return.
 *
 * NOTE: we deliberately do NOT ask the model for a plain-text rendering of the
 * resume — that would duplicate the whole document in the response and roughly
 * double output tokens (which count against Groq's TPM limit). We derive it
 * locally instead via resumeToPlainText().
 */
export interface LlmResult {
  optimizedResume: OptimizedResume;
  suggestions: Suggestion[];
  summaryOfChanges: string[];
}

/** Deterministic ATS scoring result. */
export interface AtsResult {
  /** 0–100 overall score. */
  score: number;
  /** 0–100 keyword-coverage sub-score. */
  keywordScore: number;
  /** 0–100 structure/readiness sub-score. */
  structureScore: number;
  matched: string[];
  missing: string[];
}

/** Full payload returned by /api/optimize. */
export interface OptimizeResponse extends LlmResult {
  /** Derived server-side from optimizedResume (see resumeToPlainText). */
  optimizedResumePlainText: string;
  atsBefore: AtsResult;
  atsAfter: AtsResult;
  /** JD keywords that were missing from the ORIGINAL resume (the gap we closed). */
  keywordGaps: string[];
}

export interface ApiError {
  error: string;
}
