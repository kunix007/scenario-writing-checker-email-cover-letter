// The letter-check scoring engine: the rules the methodology page publishes,
// computed in the browser. The free check runs here, on the visitor's own
// device — the draft and the job description are never transmitted
// (tool-spec letter-check: execution "client"; privacy: "in-browser").
// One total score out of 100, five marks of 20 each, one fix line per
// failing mark, the matched and missing posting keywords, and findings that
// quote the visitor's own words.

export type Mark = {
  /** The mark's name as the report prints it ("Length", "Keyword match"). */
  name: string;
  score: number;
  max: number;
  /** What was found, in plain words. */
  note: string;
  /** One fix line per failing mark (absent when the mark passes). */
  fix?: string;
};

export type Finding = { line: string; note: string };

export type CheckResult = {
  /** Total 0–100. */
  score: number;
  marks: Mark[];
  keywords: { matched: string[]; missing: string[] };
  summary: string;
  findings: Finding[];
};

const MAX_MARK = 20;

const STOPWORDS = new Set(
  ("a an the and or but if then than that this these those there here of to in on at for with by from as is are was were be been being am do does did doing have has had " +
    "i you he she it we they me him her us them my your his its our their mine yours ours " +
    "who whom whose which what when where why how all any both each few more most other some such no nor not only own same so too very can will just should now " +
    "about above after again against before below between during further once out over under up down off " +
    "would could shall may might must also " +
    "their they're it's don't isn't aren't we've you'll " +
    "please ensure able well using used help need needs want wants " +
    "role work works working experience team time new like make made get gets")
    .split(" ")
    .filter(Boolean)
);

/** Weaker stopword pass for keyword ranking — keeps domain words like
 * "engineers", "designer", "specs" ranked. */
const WEAK_STOP = new Set(["and", "or", "the", "a", "an", "to", "of", "in", "for", "with", "on", "at", "by", "is", "are", "we", "our", "you", "your", "will", "be", "as", "it"]);

function words(text: string): string[] {
  return text.toLowerCase().match(/[a-z][a-z'’-]*/g) ?? [];
}

function sentences(text: string): string[] {
  return text
    .split(/(?<=[.!?])\s+|\n+/)
    .map((s) => s.trim())
    .filter(Boolean);
}

function paragraphs(text: string): string[] {
  return text
    .split(/\n\s*\n/)
    .map((p) => p.trim())
    .filter(Boolean);
}

/** Loose stem so "writes" matches "write", "engineers" matches
 * "engineering", "specs" matches "spec". */
function stem(word: string): string {
  return word
    .replace(/['’]s$/, "")
    .replace(/ies$/, "y")
    .replace(/(sses|shes|ches|xes|zes)$/, "")
    .replace(/(?<=[^s])s$/, "")
    .replace(/ing$/, "")
    .replace(/ed$/, "");
}

function normalize(text: string): string {
  return ` ${text.toLowerCase().replace(/[^a-z\s]/g, " ").replace(/\s+/g, " ")} `;
}

const VAGUE_CLAIMS: Array<[RegExp, string]> = [
  [/\bhard worker\b/i, "hard worker"],
  [/\bteam player\b/i, "team player"],
  [/\bfast learner\b/i, "fast learner"],
  [/\bdetail[- ]oriented\b/i, "detail-oriented"],
  [/\bself[- ]starter\b/i, "self-starter"],
  [/\bgo[- ]getter\b/i, "go-getter"],
  [/\bresults[- ]driven\b/i, "results-driven"],
  [/\bhard[- ]working\b/i, "hard-working"],
];

const SELF_NEGATION = /\b(i (do not|don't|never) have|sadly|unfortunately|i lack|i am not (sure|familiar)|not much experience|limited experience|although i have not)\b/i;

const CASUAL = new Set(["awesome", "stuff", "guys", "hey", "super", "totally", "cool", "yeah", "kinda", "gonna"]);

const FILLER: Array<[RegExp, string]> = [
  [/\bvery\b/i, "very"],
  [/\bjust\b/i, "just"],
  [/\breally\b/i, "really"],
  [/\bbasically\b/i, "basically"],
  [/\bactually\b/i, "actually"],
  [/\ba lot of\b/i, "a lot of"],
  [/\bthings\b/i, "things"],
];

const DUTY_LANGUAGE: Array<[RegExp, string]> = [
  [/\bresponsible for\b/i, "responsible for"],
  [/\bworked on\b/i, "worked on"],
  [/\bhelped with\b/i, "helped with"],
  [/\bduties included\b/i, "duties included"],
  [/\bin charge of\b/i, "in charge of"],
  [/\bmy job was\b/i, "my job was"],
];

const CLICHES: Array<[RegExp, string]> = [
  [/\bi am writing to (express|apply|inquire)\b/i, "I am writing to …"],
  [/\bi would like to apply\b/i, "I would like to apply"],
  [/\bperfect fit\b/i, "perfect fit"],
  [/\bdream job\b/i, "dream job"],
  [/\bto whom it may concern\b/i, "To whom it may concern"],
  [/\bdear sir or madam\b/i, "Dear Sir or Madam"],
];

/** Keywords the posting uses, ranked: salient bigrams first ("mobile app"),
 * then unigrams by frequency. Up to ten terms. */
export function extractKeywords(job: string, limit = 10): string[] {
  const raw = words(job).filter((w) => w.length > 2 && !STOPWORDS.has(w));
  const uni = new Map<string, { count: number; display: string }>();
  const firstAt = new Map<string, number>();
  raw.forEach((w, i) => {
    const key = stem(w);
    firstAt.set(key, firstAt.get(key) ?? i);
    const e = uni.get(key);
    if (e) {
      e.count += 1;
      if (w.length > e.display.length) e.display = w;
    } else {
      uni.set(key, { count: 1, display: w });
    }
  });
  const loose = words(job).filter((w) => w.length > 2 && !WEAK_STOP.has(w));
  const bi = new Map<string, number>();
  for (let i = 0; i < loose.length - 1; i += 1) {
    const a = loose[i];
    const b = loose[i + 1];
    if (STOPWORDS.has(a) || STOPWORDS.has(b)) continue;
    const key = `${a} ${b}`;
    bi.set(key, (bi.get(key) ?? 0) + 1);
  }
  const bigrams = [...bi.entries()]
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .slice(0, 3)
    .map(([phrase]) => phrase);
  const unigrams = [...uni.entries()]
    .map(([key, e]) => ({ key, display: e.display, count: e.count, at: firstAt.get(key) ?? 0 }))
    .sort((a, b) => b.count - a.count || a.at - b.at)
    .map((e) => e.display);
  const terms: string[] = [];
  for (const term of [...bigrams, ...unigrams]) {
    if (terms.length >= limit) break;
    terms.push(term);
  }
  return terms;
}

function termInDraft(term: string, draftNorm: string, draftStems: Set<string>): boolean {
  if (term.includes(" ")) {
    return draftNorm.includes(` ${term} `) || draftNorm.includes(` ${term}s `);
  }
  return draftStems.has(stem(term));
}

const IDEAL_MIN = 250;
const IDEAL_MAX = 400;

function lengthMark(text: string): Mark {
  const count = words(text).length;
  const paras = paragraphs(text).length;
  let score: number;
  let note: string;
  let fix: string | undefined;
  if (count >= IDEAL_MIN && count <= IDEAL_MAX) {
    score = MAX_MARK;
    note = `${count} words in ${paras} ${paras === 1 ? "paragraph" : "paragraphs"} — the length a letter needs.`;
  } else if ((count >= 180 && count < IDEAL_MIN) || (count > IDEAL_MAX && count <= 450)) {
    score = 16;
    note = `${count} words — acceptable, but 250–400 reads best on one page.`;
    fix = count < IDEAL_MIN
      ? "Add one concrete example with a number to reach roughly 250 words."
      : "Cut the weakest paragraph until you are inside 400 words.";
  } else if (count >= 120 && count < 180) {
    score = 10;
    note = `${count} words — half the length a letter usually needs.`;
    fix = "Add one or two specific results until you reach roughly 250 words.";
  } else if (count >= 60) {
    score = 6;
    note = `${count} words — this reads as a note, not a letter.`;
    fix = "Draft the middle properly: one paragraph per requirement the posting names.";
  } else {
    score = 2;
    note = `${count} words — far too short for a letter.`;
    fix = "Write the letter out in full: greeting, a paragraph per requirement, a closing ask.";
  }
  return { name: "Length", score, max: MAX_MARK, note, fix };
}

function structureMark(text: string, kwTerms: string[], draftNorm: string): Mark {
  const paras = paragraphs(text);
  const sents = sentences(text);
  let score = 0;
  const good: string[] = [];
  const missing: string[] = [];
  if (/^\s*(dear|hello|hi|greetings|to whom)\b/im.test(text)) {
    score += 5;
    good.push("a greeting");
  } else {
    missing.push("a greeting that names a reader (Dear Ms. …, or Dear Hiring Manager)");
  }
  if (/\b(sincerely|regards|best,|yours|thank you for|thank you,\b)/i.test(text)) {
    score += 5;
    good.push("a sign-off");
  } else {
    missing.push("a sign-off and your name");
  }
  const early = normalize(paras[0] ?? text.slice(0, 400));
  const namesRole = kwTerms.some((term) => termInDraft(term, early, new Set(words(early).map(stem))));
  if (namesRole) {
    score += 5;
    good.push("the kind of work named in the first paragraph");
  } else {
    missing.push("the role named in the first paragraph, where a reader decides to keep reading");
  }
  if (paras.length >= 2 || sents.length >= 4) {
    score += 5;
    good.push("a letter's shape — more than one paragraph");
  } else {
    missing.push("a second paragraph — one paragraph is not a letter's shape");
  }
  const note = good.length === 4
    ? "Greeting, shape, sign-off and the role early — a letter a reader can walk through."
    : `It has ${good.join(", ") || "none of a letter's parts"}.`;
  return {
    name: "Structure",
    score,
    max: MAX_MARK,
    note,
    fix: missing.length ? `Add ${missing[0]}${missing.length > 1 ? ` and ${missing[1]}` : ""}.` : undefined,
  };
}

function toneMark(text: string, lw: string[]): { mark: Mark; findings: Finding[] } {
  const findings: Finding[] = [];
  let score = 0;
  const good: string[] = [];
  const fails: string[] = [];
  if (lw.includes("i") || lw.includes("my") || lw.includes("me")) {
    score += 5;
    good.push("first person");
  } else {
    fails.push("written in the first person (I, my)");
  }
  const vague = VAGUE_CLAIMS.filter(([re]) => re.test(text)).map(([, label]) => label);
  if (vague.length === 0) {
    score += 5;
    good.push("no empty claims");
  } else {
    for (const claim of vague) {
      findings.push({
        line: `“${claim}”`,
        note: `“${claim}” is a claim any applicant can make — replace it with something you did and a number.`,
      });
    }
    fails.push(`the empty claim${vague.length > 1 ? "s" : ""} ${vague.map((c) => `“${c}”`).join(", ")}`);
  }
  if (!SELF_NEGATION.test(text)) {
    score += 5;
    good.push("no self-negation");
  } else {
    fails.push("a line that argues against you (“limited experience”, “I do not have”)");
    findings.push({ line: "a self-negating line", note: "State what you have done instead of what you have not — the reader is looking for reasons to say yes." });
  }
  const casual = lw.filter((w) => CASUAL.has(w)).length;
  const bangs = (text.match(/!/g) ?? []).length;
  if (casual === 0 && bangs <= 1) {
    score += 5;
    good.push("professional restraint");
  } else {
    fails.push(casual > 0 ? "casual wording" : `${bangs} exclamation marks`);
  }
  const note = good.length === 4
    ? "First person, no empty claims, no self-negation, restrained — it sounds like a person, not a form."
    : `It has ${good.join(", ") || "none of the tone markers"}.`;
  return {
    mark: {
      name: "Tone",
      score,
      max: MAX_MARK,
      note,
      fix: fails.length ? `Rewrite ${fails[0]} into a sentence about something you did.` : undefined,
    },
    findings,
  };
}

function wordingMark(text: string, lw: string[]): { mark: Mark; findings: Finding[] } {
  const findings: Finding[] = [];
  let score = 0;
  const good: string[] = [];
  const fails: string[] = [];
  const filler = FILLER.filter(([re]) => re.test(text)).map(([, label]) => label);
  if (filler.length <= 2) {
    score += 5;
    good.push("no filler");
  } else {
    fails.push(`${filler.length} filler phrases (${filler.slice(0, 3).map((f) => `“${f}”`).join(", ")})`);
    findings.push({ line: filler.slice(0, 3).map((f) => `“${f}”`).join(", "), note: "Filler words dilute the sentence around them — cut them and say the thing directly." });
  }
  const duty = DUTY_LANGUAGE.filter(([re]) => re.test(text)).map(([, label]) => label);
  if (duty.length === 0) {
    score += 5;
    good.push("no duty-language");
  } else {
    for (const d of duty) {
      findings.push({ line: `“${d}”`, note: `“${d}” describes the job you had, not what you changed — rewrite the pattern toward results: what changed, by how much, for whom.` });
    }
    fails.push(`duty language (${duty.map((d) => `“${d}”`).join(", ")})`);
  }
  const cliche = CLICHES.filter(([re]) => re.test(text)).map(([, label]) => label);
  if (cliche.length === 0) {
    score += 5;
    good.push("no stock openers");
  } else {
    for (const c of cliche) {
      findings.push({ line: `“${c}”`, note: `“${c}” opens thousands of letters — open with the role and one thing you have done instead.` });
    }
    fails.push(`the stock opener ${cliche.map((c) => `“${c}”`).join(", ")}`);
  }
  const repeats = new Map<string, number>();
  lw.forEach((w) => {
    if (w.length > 5) repeats.set(w, (repeats.get(w) ?? 0) + 1);
  });
  const over = [...repeats.entries()].filter(([, n]) => n >= 6).sort((a, b) => b[1] - a[1]);
  if (over.length === 0) {
    score += 5;
    good.push("no over-repeated words");
  } else {
    fails.push(`“${over[0][0]}” repeated ${over[0][1]} times`);
  }
  const note = good.length === 4
    ? "No filler, no duty-language, no stock openers, no over-repeated words."
    : `It has ${good.join(", ") || "none of the wording markers"}.`;
  return {
    mark: {
      name: "Wording",
      score,
      max: MAX_MARK,
      note,
      fix: fails.length ? `Replace ${fails[0]} with something you did — what changed, by how much, for whom.` : undefined,
    },
    findings,
  };
}

function keywordMark(job: string, draftNorm: string, draftStems: Set<string>): { mark: Mark; matched: string[]; missing: string[] } {
  const terms = extractKeywords(job);
  const matched = terms.filter((t) => termInDraft(t, draftNorm, draftStems));
  const missing = terms.filter((t) => !matched.includes(t));
  const score = terms.length ? Math.round((matched.length / terms.length) * MAX_MARK) : MAX_MARK;
  const note = terms.length
    ? `${matched.length} of the posting's ${terms.length} key terms appear in your letter.`
    : "The posting gave no keywords to match.";
  const fix = missing.length
    ? `Work these in where they are true: ${missing.slice(0, 6).join(", ")}.`
    : undefined;
  return { mark: { name: "Keyword match", score, max: MAX_MARK, note, fix }, matched, missing };
}

/** Run the full check. Pure computation — the inputs never leave the device. */
export function runCheck(draft: string, job: string): CheckResult {
  const lw = words(draft);
  const draftNorm = normalize(draft);
  const draftStems = new Set(lw.map(stem));

  const length = lengthMark(draft);
  const structure = structureMark(draft, extractKeywords(job), draftNorm);
  const tone = toneMark(draft, lw);
  const wording = wordingMark(draft, lw);
  const kw = keywordMark(job, draftNorm, draftStems);

  const marks = [length, structure, tone.mark, wording.mark, kw.mark];
  const score = marks.reduce((sum, m) => sum + m.score, 0);
  const findings = [...tone.findings, ...wording.findings];

  const failing = marks.filter((m) => m.score < m.max).sort((a, b) => a.score - b.score);
  const summary = failing.length === 0
    ? "Every mark passes — this letter is ready to send."
    : failing.length === 1
      ? `Start with ${failing[0].name}: it is the one mark costing you points.`
      : `Start with ${failing[0].name} and ${failing[1].name} — the two changes that move the score most.`;

  return { score, marks, keywords: { matched: kw.matched, missing: kw.missing }, summary, findings };
}

/** The report as plain text, for the .txt download. */
export function reportText(result: CheckResult): string {
  const lines: string[] = [];
  lines.push(`Score: ${result.score} / 100`);
  lines.push("");
  lines.push("The five marks");
  for (const mark of result.marks) {
    lines.push(`- ${mark.name}: ${mark.score}/${mark.max} — ${mark.note}`);
    if (mark.fix) lines.push(`  Fix: ${mark.fix}`);
  }
  if (result.keywords.matched.length || result.keywords.missing.length) {
    lines.push("");
    lines.push("Keywords from the posting");
    if (result.keywords.matched.length) lines.push(`Present in your letter: ${result.keywords.matched.join(", ")}`);
    if (result.keywords.missing.length) lines.push(`Not yet in your letter: ${result.keywords.missing.join(", ")}`);
  }
  if (result.findings.length) {
    lines.push("");
    lines.push("Findings, line by line");
    for (const f of result.findings) lines.push(`- ${f.line}: ${f.note}`);
  }
  lines.push("");
  lines.push(`In short: ${result.summary}`);
  return lines.join("\n");
}
