// Common English stopwords + hiring/JD boilerplate that should NOT be treated
// as meaningful ATS keywords. Kept as a Set for O(1) lookups.

export const STOPWORDS: Set<string> = new Set([
  // articles / pronouns / conjunctions / prepositions
  "a", "an", "the", "and", "or", "but", "if", "then", "else", "when", "at",
  "by", "for", "with", "about", "against", "between", "into", "through",
  "during", "before", "after", "above", "below", "to", "from", "up", "down",
  "in", "out", "on", "off", "over", "under", "again", "further", "of", "as",
  "is", "are", "was", "were", "be", "been", "being", "am", "do", "does",
  "did", "doing", "have", "has", "had", "having", "i", "me", "my", "we",
  "our", "you", "your", "he", "him", "his", "she", "her", "it", "its",
  "they", "them", "their", "this", "that", "these", "those", "which", "who",
  "whom", "what", "where", "why", "how", "all", "any", "both", "each", "few",
  "more", "most", "other", "some", "such", "no", "nor", "not", "only", "own",
  "same", "so", "than", "too", "very", "can", "will", "just", "should",
  "now", "also", "us", "we're", "we'll",
  // JD / hiring boilerplate
  "job", "role", "position", "candidate", "candidates", "applicant", "team",
  "teams", "work", "working", "working", "company", "companies", "opportunity",
  "opportunities", "responsibilities", "responsibility", "requirements",
  "requirement", "required", "preferred", "qualifications", "qualification",
  "skills", "skill", "experience", "experienced", "years", "year", "months",
  "month", "ability", "able", "strong", "excellent", "good", "great",
  "including", "include", "includes", "etc", "e.g", "i.e", "plus", "must",
  "looking", "seeking", "join", "help", "using", "used", "use", "across",
  "within", "well", "new", "based", "like", "make", "made", "get", "one",
  "two", "three", "day", "days", "week", "weeks", "please", "apply", "hire",
  "hiring", "benefits", "salary", "location", "remote", "onsite", "hybrid",
  "full-time", "part-time", "contract", "employer", "employee", "employees",
  "environment", "culture", "world", "class", "cutting", "edge", "fast",
  "paced", "self", "starter", "detail", "oriented", "highly", "motivated",
  "passionate", "responsible", "ensure", "ensuring", "provide", "providing",
  "support", "supporting", "including", "etc.", "years'", "must-have",
  "nice", "have", "haves",
]);
