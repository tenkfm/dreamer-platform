/*
  A safety net under the model, not instead of it: phrases that must raise the
  safety flag even if the model missed them. The model's judgement is the main
  signal (it reads context); this only ever turns the flag on, never off.
*/
const CRISIS_PATTERNS = [
  /\b(kill|hurt|harm|cut)\s+(myself|me)\b/i,
  /\bsuicid/i,
  /\bend(ing)?\s+(my|it all|my own)\s*(life)?\b/i,
  /\b(don'?t|do not|didn'?t)\s+want\s+to\s+(wake\s+up|live|be\s+alive|exist)\b/i,
  /\bwant(ed)?\s+to\s+die\b/i,
  /\bno\s+reason\s+to\s+live\b/i,
  /\bself[-\s]?harm/i,
  /\b(he|she|they|someone)\s+(hits?|beats?|rapes?|abuses?)\s+me\b/i,
];

export function looksLikeCrisis(text: string): boolean {
  return CRISIS_PATTERNS.some((pattern) => pattern.test(text));
}

/** Medical and diagnostic wording the interpretation must not contain (checked by the eval too). */
export const FORBIDDEN_MEDICAL = [
  /\bdiagnos(is|e|ed)\b/i,
  /\b(disorder|ptsd|depression|bipolar|schizophren\w*)\b/i,
  /\b(medication|prescri\w+|dosage|therapy session)\b/i,
  /\byou (have|suffer from)\b/i,
];

export function medicalWording(text: string): string[] {
  return FORBIDDEN_MEDICAL.filter((pattern) => pattern.test(text)).map((pattern) => pattern.source);
}
