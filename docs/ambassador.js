/**
 * Deterministic retrieval only. Never generates or modifies factual answers.
 * All displayed answers and source labels come from facts.json.
 */
const normalize = (value) => String(value)
  .normalize("NFD").replace(/[\u0300-\u036f]/g, "")
  .toLowerCase().replace(/[^a-z0-9%+&]+/g, " ").trim();

const ignored = new Set([
  "a", "an", "and", "are", "as", "at", "be", "can", "could", "did", "do",
  "does", "for", "from", "has", "have", "he", "his", "how", "i", "in",
  "is", "it", "jaime", "ayala", "morales", "me", "of", "on", "or", "please",
  "tell", "that", "the", "their", "them", "there", "these", "they", "this",
  "to", "was", "were", "what", "when", "where", "which", "who", "will",
  "with", "would", "you", "your", "about"
]);

const compensation = /\b(salar(?:y|ies|io|ios)|compensat\w*|remunerat\w*|pay(?:check|roll|ment|ments)?|paid|wages?|bonuse?s?|benefits?|earnings?|equity|stock options?|income|package|stipend|honorarium|pension|sueldo\w*|prestaciones|honorarios|remuneracion)\b/i;
const unsupportedPersonal = /\b(age|birthday|birthdate|born|married|spouse|children|religion|passport|password|phone|address|ssn|hobbies|hobby|favorite)\b/i;

export function answerQuestion(question, database) {
  const { policies, facts } = database;
  const normalized = normalize(question);
  if (compensation.test(normalized) || /how much.*(?:make|earn|expect|charge)/i.test(normalized)) {
    return { answer: policies.compensation, source: policies.compensationSource };
  }
  if (!normalized || unsupportedPersonal.test(normalized)) {
    return { answer: policies.unknown, source: null };
  }
  const query = new Set(normalized.split(" ").filter((word) => !ignored.has(word)));
  if (!query.size) return { answer: policies.unknown, source: null };
  let best = null;
  let bestScore = 0;
  for (const fact of facts) {
    let score = 0;
    const matched = new Set();
    for (const keyword of fact.keywords) {
      const phrase = normalize(keyword);
      const tokens = phrase.split(" ");
      if (` ${normalized} `.includes(` ${phrase} `)) {
        score += tokens.length * 4;
        tokens.forEach((word) => matched.add(word));
      }
    }
    // One complete keyword is needed: partial words never count as evidence.
    if (score === 0) continue;
    const relevantMatches = [...matched].filter((word) => query.has(word)).length;
    score += relevantMatches / query.size;
    if (score > bestScore) {
      best = fact;
      bestScore = score;
    }
  }
  return best
    ? { answer: best.answer, source: best.source }
    : { answer: policies.unknown, source: null };
}
