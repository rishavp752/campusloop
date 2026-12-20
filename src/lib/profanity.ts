/**
 * Server-side profanity masking filter for public campus posts, polls, and comments.
 * NOTE: Intentionally NOT applied to private 1-on-1 messaging.
 * Masks abusive/vulgar words in English, Hindi/Hinglish (transliterated + Devanagari),
 * and common obfuscations (leetspeak, dots/dashes/spaces, stretched repeats) with "*******",
 * keeping the rest of the post completely intact.
 */

const MASK = "*******";

const BANNED_EXACT_WORDS = new Set([
  // English profanity / vulgarity / severe slurs
  "fuck",
  "fucker",
  "fucking",
  "fucked",
  "fucks",
  "motherfucker",
  "mf",
  "mofo",
  "shit",
  "shitty",
  "bullshit",
  "bitch",
  "bitches",
  "bitchy",
  "bastard",
  "asshole",
  "dumbass",
  "jackass",
  "dipshit",
  "dick",
  "dickhead",
  "cock",
  "cocksucker",
  "pussy",
  "cunt",
  "slut",
  "whore",
  "hoe",
  "skank",
  "wanker",
  "twat",
  "prick",
  "blowjob",
  "handjob",
  "boobs",
  "boobies",
  "tits",
  "titties",
  "nudes",
  "porn",
  "pornhub",
  "xxx",
  "rapist",
  "rape",
  "raping",
  "faggot",
  "fag",
  "nigger",
  "nigga",
  "retard",
  "retarded",
  "kys",

  // Hindi / Hinglish abusive & vulgar terms (transliterated)
  "bc",
  "mc",
  "bkl",
  "bsdk",
  "bhosdike",
  "bhosdi",
  "bhosda",
  "bhosdiwala",
  "bhosdiwale",
  "bhosdika",
  "bhenchod",
  "behenchod",
  "behnchod",
  "banchod",
  "madarchod",
  "madharchod",
  "maderchod",
  "mdrchd",
  "chutiya",
  "chutiye",
  "chutiyapa",
  "chut",
  "choot",
  "lund",
  "loda",
  "lauda",
  "lawda",
  "laude",
  "lode",
  "lavda",
  "lavde",
  "gaand",
  "gand",
  "gandu",
  "gaandu",
  "gandmara",
  "harami",
  "haramkhor",
  "haramzada",
  "haramzadi",
  "randi",
  "randwa",
  "raand",
  "rnd",
  "kamina",
  "kamine",
  "kaminey",
  "kamini",
  "kutta",
  "kutte",
  "kutti",
  "kutiya",
  "suar",
  "suwar",
  "jhatu",
  "jhaatu",
  "jhaat",
  "jhant",
  "tatti",
  "hijda",
  "chakka",
  "saala",
  "saali",
  "sali",
  "ullu",
  "bhadwa",
  "bhadwe",
  "bhadve",
  "bhadwi",
  "chinal",
  "chodu",
  "chod",
  "chodna",
  "chudai",
  "chud",
  "chudwa",
  "mutthal",
  "muth",
  "muthmare",
  "muthmar",
  "balatkar",
  "tharki",
  "besharam",
  "chutmarika",
  "gaandfat",
  "bklol",
  "lodu",
  "loduchand",
  "lauduchand",
]);

// Multi-word vulgar/abusive phrases masked as a unit
const BANNED_PHRASES = [
  "fuck you",
  "fuck off",
  "shut the fuck",
  "son of a bitch",
  "piece of shit",
  "suck my dick",
  "eat shit",
  "kill yourself",
  "go die",
  "bhen ke lode",
  "behen ke lode",
  "maa ki chut",
  "ma ki chut",
  "maa ka bhosda",
  "ma ka bhosda",
  "bhen ki chut",
  "teri maa",
  "teri ma",
  "terimaa",
  "teri bhen",
  "teri behen",
  "gand mara",
  "gaand mara",
  "muth mar",
  "send nudes",
];

// Strong unambiguous abusive substrings (even inside glued tokens)
const BANNED_STRONG_SUBSTRINGS = [
  "motherfuck",
  "madarchod",
  "madharchod",
  "maderchod",
  "bhenchod",
  "behenchod",
  "behnchod",
  "bhosdike",
  "bhosdiwal",
  "chutiyap",
  "chutiya",
  "chutiye",
  "gandmara",
  "haramkhor",
  "haramzad",
  "dickhead",
  "cocksuck",
  "asshole",
  "bullshit",
  "pornhub",
];

const DEVANAGARI_BANNED = [
  "मादरचोद",
  "भेनचोद",
  "बहनचोद",
  "भोसड़ी",
  "भोसडी",
  "भोसड़ा",
  "चूतिया",
  "चूत",
  "लंड",
  "लौड़ा",
  "लौडा",
  "गांडू",
  "गांड",
  "रंडी",
  "हरामी",
  "भड़वा",
  "चोदू",
  "चोदना",
  "चूदाई",
];

const PHRASE_REGEXES = BANNED_PHRASES.map((phrase) => {
  const escaped = phrase
    .split(" ")
    .map((part) => part.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"))
    .join("\\s+");
  return new RegExp(`(^|[^a-zA-Z0-9])${escaped}(?=$|[^a-zA-Z0-9])`, "gi");
});

const DEVANAGARI_REGEXES = DEVANAGARI_BANNED.map(
  (word) => new RegExp(word, "g")
);

function stripZeroWidth(str: string): string {
  return str.replace(/[\u200B-\u200F\u202A-\u202E\u2060-\u206F\uFEFF]/g, "");
}

function normalizeLeet(str: string): string {
  return str
    .toLowerCase()
    .replace(/@/g, "a")
    .replace(/4/g, "a")
    .replace(/0/g, "o")
    .replace(/1/g, "i")
    .replace(/!/g, "i")
    .replace(/\|/g, "i")
    .replace(/3/g, "e")
    .replace(/\$/g, "s")
    .replace(/5/g, "s")
    .replace(/7/g, "t")
    .replace(/\*/g, "");
}

function collapseRepeats(str: string, maxRepeat = 1): string {
  const re = new RegExp(`([a-z])\\1{${maxRepeat},}`, "g");
  return str.replace(re, "$1".repeat(maxRepeat));
}

function isTokenProfane(token: string): boolean {
  const norm = normalizeLeet(token).replace(/[^a-z]/g, "");
  if (!norm || norm.length < 2) return false;

  const c1 = collapseRepeats(norm, 1);
  const c2 = collapseRepeats(norm, 2);

  if (
    BANNED_EXACT_WORDS.has(norm) ||
    BANNED_EXACT_WORDS.has(c1) ||
    BANNED_EXACT_WORDS.has(c2)
  ) {
    return true;
  }

  for (let i = 0; i < BANNED_STRONG_SUBSTRINGS.length; i++) {
    const sub = BANNED_STRONG_SUBSTRINGS[i];
    if (norm.includes(sub) || c2.includes(sub)) {
      return true;
    }
  }
  return false;
}

/**
 * Replaces vulgar/abusive words and phrases with "*******" while leaving
 * all normal text, punctuation, emojis, and formatting intact.
 */
export function maskProfanity(raw: string): { text: string; maskedCount: number } {
  if (!raw || typeof raw !== "string") {
    return { text: "", maskedCount: 0 };
  }

  let out = stripZeroWidth(raw);
  let maskedCount = 0;

  // 1. Devanagari slurs
  for (let i = 0; i < DEVANAGARI_REGEXES.length; i++) {
    out = out.replace(DEVANAGARI_REGEXES[i], () => {
      maskedCount++;
      return MASK;
    });
  }

  // 2. Multi-word abusive phrases (direct case-insensitive match)
  for (let i = 0; i < PHRASE_REGEXES.length; i++) {
    out = out.replace(PHRASE_REGEXES[i], (_match, prefix) => {
      maskedCount++;
      return `${prefix}${MASK}`;
    });
  }

  // 3. Dotted/dashed/starred/underscored single-letter obfuscations (e.g. "f.u.c.k", "b.s.d.k", "b-c")
  out = out.replace(
    /(^|[^a-zA-Z0-9@$!|*])([a-zA-Z0-9@$!|](?:[._\-,*]+[a-zA-Z0-9@$!|])+)(?=$|[^a-zA-Z0-9@$!|*])/g,
    (full, prefix, seq) => {
      if (isTokenProfane(seq)) {
        maskedCount++;
        return `${prefix}${MASK}`;
      }
      return full;
    }
  );

  // 4. Spaced single-letter obfuscations (e.g. "f u c k", "b c", "m c", "b s d k")
  out = out.replace(
    /(^|[^a-zA-Z0-9])([a-zA-Z0-9@$!|](?:[ \t]+[a-zA-Z0-9@$!|])+)(?=$|[^a-zA-Z0-9])/g,
    (full, prefix, seq) => {
      const joined = normalizeLeet(seq).replace(/[^a-z]/g, "");
      if (joined.length >= 2 && BANNED_EXACT_WORDS.has(joined)) {
        maskedCount++;
        return `${prefix}${MASK}`;
      }
      return full;
    }
  );

  // 5. Individual word tokens (including leetspeak, stretched repeats, and "*"-split words like "f*ck")
  out = out.replace(/[a-zA-Z0-9@$!|*]+/g, (token) => {
    // Skip already-masked tokens ("*******")
    if (/^\*+$/.test(token)) return token;
    // Separate trailing/leading '!' punctuation so "fuuuuck!" becomes "*******!" instead of "fuuuucki"
    const match = token.match(/^(!*)(.+?)(!*)$/);
    if (!match) return token;
    const [, leadBang, core, trailBang] = match;
    if (!core || /^\*+$/.test(core)) return token;
    if (isTokenProfane(core)) {
      maskedCount++;
      return `${leadBang}${MASK}${trailBang}`;
    }
    if (isTokenProfane(token)) {
      maskedCount++;
      return MASK;
    }
    return token;
  });

  return { text: out, maskedCount };
}

export function containsProfanity(text: string): boolean {
  return maskProfanity(text).maskedCount > 0;
}
