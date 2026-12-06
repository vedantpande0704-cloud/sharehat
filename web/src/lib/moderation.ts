/**
 * Message check that runs on the sender's device before a message goes out (the server never sees
 * messages). It reads the whole sentence, not just single words:
 *  - "block": explicit sexual content, sexual solicitation, strong abuse or slurs (English, Hindi, Hinglish)
 *  - "warn":  milder swearing, or a sensitive word with no clear meaning either way
 *  - "ok":    everything else, including sensitive words in a clearly neutral context ("sex education")
 * Secrets (passwords, PINs) are not checked.
 */
export type Verdict = "ok" | "warn" | "block"

// Strong abuse, slurs and explicit sexual words: blocked in any sentence.
const SEVERE = new Set([
  "fuck", "fucker", "fucking", "fucked", "fuckin", "motherfucker", "mofo", "cunt", "cocksucker", "pussy", "whore", "slut",
  "porn", "porno", "pornhub", "xxx", "nudes", "blowjob", "handjob", "boobs", "boob", "tits", "titties", "horny", "sexting",
  "dickhead", "jerkoff", "wanker", "nigger", "nigga", "faggot", "fag", "rapist",
  // Hindi / Hinglish (romanised)
  "madarchod", "maderchod", "madarchot", "bhenchod", "behenchod", "bhenchodd", "benchod", "bhanchod", "chutiya", "chutiye",
  "chutia", "chootiya", "chut", "choot", "lund", "lauda", "lavda", "lawda", "loda", "randi", "randwa", "gaand", "gandu", "bhosdi",
  "bhosdike", "bhosdika", "bhosda", "bhadwa", "bhadve", "jhaat", "jhatu", "chodu", "chudai", "tatte",
  // Hindi (Devanagari)
  "मादरचोद", "बहनचोद", "भेनचोद", "चूतिया", "चुतिया", "चूत", "लंड", "लौड़ा", "लोडा", "रंडी", "गांड", "गाँड", "गांडू", "भोसड़ी",
  "भोसड़ीके", "भड़वा", "झाट", "चोद", "चुदाई", "चोदना",
])
// Milder swearing: a warning, the person can still send.
const MILD = new Set([
  "shit", "bullshit", "bastard", "bitch", "bitches", "ass", "asshole", "arse", "wtf", "stfu", "pissed", "dick", "prick", "retard", "mc", "bc",
  "saala", "saali", "kamina", "kamine", "harami", "haramkhor", "kameena",
  "साला", "साली", "कमीना", "हरामी",
])
// Words that are fine or not depending on the sentence around them.
const STRONG = new Set([
  "sex", "sexy", "sexual", "naked", "nude", "breast", "breasts", "penis", "vagina", "condom", "nipple", "nipples", "orgasm",
  "rape", "raped", "सेक्स", "नंगा", "नंगी",
])
// Harmless on their own; only count when a strong word is in the same sentence ("hot" + "sexy" …).
const WEAK = new Set(["kiss", "bed", "undress", "strip", "hot", "body", "seduce", "lingerie", "panty", "panties", "bra", "pic", "pics"])
// Strong words that get a warning on their own; the medical ones (breast, penis …) pass on their own.
const WARN_ALONE = new Set(["sex", "sexy", "sexual", "naked", "nude", "orgasm", "rape", "raped", "सेक्स", "नंगा", "नंगी"])
// A sensitive word next to these reads as neutral (school, health, news, forms).
const NEUTRAL = new Set([
  "education", "educational", "health", "healthcare", "doctor", "medical", "clinic", "hospital", "cancer", "biology", "chapter",
  "class", "lecture", "syllabus", "exam", "study", "studies", "research", "awareness", "ratio", "gender", "male", "female",
  "form", "survey", "census", "offender", "offence", "case", "court", "police", "news", "report", "victim", "law", "act",
  "ipc", "feeding", "milk", "screening", "self-examination", "safe", "safety", "consent", "therapy", "therapist", "film",
  "movie", "book", "article", "weather", "summer", "coffee", "tea", "water", "food", "spicy", "sale", "deal", "topic",
])
// These next to a sensitive word read as aimed at someone: escalates to a block.
const SOLICIT = [
  /\b(send|show|share)\b.{0,20}\b(pic|pics|photo|photos|video|nude|nudes|body)\b/,
  /\b(with me|wanna|want to|let'?s|tonight|my place|your place|come over|in bed|video call|on cam)\b/,
  /\b(you|your|u|ur|tum|tera|teri|tujhe|aap)\b.{0,15}\b(sex|sexy|naked|nude|body|boobs|breast|kiss)\b/,
  /\b(sex|sexy|naked|nude|kiss|body)\b.{0,15}\b(you|your|u|ur|tum|tera|teri|tujhe)\b/,
  /\b(karna|karoge|karogi|chahiye|chalo)\b/,
  /\b(rape|raped)\b.{0,15}\b(you|u|her|him|tujhe|tumhe|use)\b/,
]
// Whole phrases that are fine even though a word inside looks bad.
const SAFE_PHRASES = [/\bcum laude\b/, /\bhot (water|coffee|tea|weather|day|summer|food|deal|sale|topic)\b/, /\bbed ?(sheet|room|time)\b/]

const LEET: Record<string, string> = { "0": "o", "1": "i", "3": "e", "4": "a", "5": "s", "7": "t", "@": "a", $: "s", "!": "i", "+": "t" }

function normalise(raw: string) {
  let s = raw.normalize("NFKC").replace(/[​-‍﻿]/g, "").toLowerCase()
  // "f.u.c.k", "f u c k", "s-e-x": letters split by single separators are joined back up
  s = s.replace(/\b(?:[a-z][\s.\-_*]){2,}[a-z]\b/g, (m) => m.replace(/[\s.\-_*]/g, ""))
  // "f*ck", "sh!t", "s3x": masks and look-alike digits inside words
  s = s.replace(/[a-z0-9@$!+*]+/g, (w) => (/[a-z]/.test(w) ? w.replace(/[0134578@$!+]/g, (c) => LEET[c] ?? c) : w))
  return s
}
const squeeze = (w: string) => w.replace(/(.)\1+/g, "$1") // "fuuuuck" → "fuck"
const MASKED = [/^f\*+k$/, /^f\*+ck$/, /^fu\*+$/, /^sh\*+t$/, /^b\*+tch$/, /^c\*+nt$/, /^p\*+rn$/]

function words(s: string) {
  return s.match(/[a-z*]+|[ऀ-ॿ]+/g) ?? []
}
const inSet = (set: Set<string>, w: string) => set.has(w) || set.has(squeeze(w))

export function checkMessage(raw: string): { verdict: Verdict; reason?: string } {
  if (!raw.trim()) return { verdict: "ok" }
  let s = normalise(raw)
  for (const p of SAFE_PHRASES) s = s.replace(p, " ")
  const ws = words(s)
  if (ws.some((w) => inSet(SEVERE, w) || MASKED.some((m) => m.test(w)))) return { verdict: "block", reason: "abusive or explicit words" }
  const strong = ws.filter((w) => inSet(STRONG, w))
  if (strong.length && !ws.some((w) => NEUTRAL.has(w))) {
    if (SOLICIT.some((r) => r.test(s))) return { verdict: "block", reason: "sexual content aimed at someone" }
    const others = new Set([...strong.map(squeeze), ...ws.filter((w) => inSet(WEAK, w)).map(squeeze)])
    if (others.size >= 2) return { verdict: "block", reason: "explicit sexual content" }
    if (strong.some((w) => WARN_ALONE.has(squeeze(w)))) return { verdict: "warn", reason: "sensitive words" }
  }
  if (ws.some((w) => inSet(MILD, w))) return { verdict: "warn", reason: "strong language" }
  return { verdict: "ok" }
}
