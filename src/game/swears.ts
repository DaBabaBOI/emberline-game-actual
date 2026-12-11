// Swearing at the King (General mode): he has you executed on the spot.
// Words are checked one by one, whole or by how they start, so ordinary
// words that happen to hold a swear inside them ("class", "assassin",
// "Scunthorpe", "cocktail") never count. Letters swapped for look-alike
// digits and symbols ("sh1t", "a$$") and letters spelled out with spaces
// ("f u c k") don't get round it. Slurs count too (see isOffensive).
import { isOffensive } from "@/lib/names";

const LOOKALIKE: Record<string, string> = { "0": "o", "1": "i", "!": "i", "|": "i", "3": "e", "4": "a", "@": "a", "5": "s", $: "s", "7": "t", "8": "b", "9": "g", "*": "" };

// One word: lower case, look-alikes swapped back, only letters, and long
// runs of a letter cut to two ("fuuuuck" -> "fuuck").
const squash = (word: string) =>
  word
    .toLowerCase()
    .split("")
    .map((c) => LOOKALIKE[c] ?? c)
    .join("")
    .replace(/[^a-z]/g, "")
    .replace(/(.)\1{2,}/g, "$1$1");

// The whole word must be one of these.
const WHOLE = [
  /^f+u+c*k+$/,
  /^f+c+k+$/,
  /^f+k+$/,
  /^f+u+$/,
  /^wtf$/,
  /^stfu$/,
  /^gtfo$/,
  /^a+s+s+$/,
  /^a+r+s+e+$/,
  /^d+i+c+k+s?$/,
  /^c+o+c+k+s?$/,
  /^c+r+a+p+(?:py)?$/,
  /^t+w+a+t+s?$/,
  /^p+r+i+c+k+s?$/,
  /^s+l+u+t+s?$/,
  /^w+h+o+r+e+s?$/,
  /^b+o+l+l+o+c+k+s+$/,
  /^b+u+g+g+e+r+$/,
  /^s+h+i+t+e?$/,
  /^s+h+t+$/,
  /^b+s+$/,
];
// Words starting like this (any ending: "fucking", "shithead", "pissed").
const START = [/^(?:mother)?f+u+c+k/, /^f+u+k+(?:e|i|s|$)/, /^f+c+k/, /^s+h+i+t+(?!ake)/, /^b+i+t+c+h/, /^b+a+s+t+a+r+d/, /^c+u+n+t/, /^p+i+s+s/, /^d+a+m+n/, /^a+s+s+h+o+l+e/, /^a+r+s+e+h+o+l+e/, /^d+i+c+k+h+e+a+d/, /^w+a+n+k/, /^j+a+c+k+a+s+s/, /^d+u+m+b+a+s+s/, /^d+i+c+k+w+a+d/, /^s+c+r+e+w+y+o+u/];
// Words ending like this ("dumbass", "smartass").
const END = [/[a-z]{3,}a+s+s+$/];
// ...but not these ordinary words ending in "ass".
const OK_ENDINGS = ["class", "glass", "grass", "brass", "pass", "mass", "bass", "lass", "sass", "crass", "amass", "harass", "embarrass", "compass", "bypass", "trespass", "surpass", "morass", "carcass", "cutlass", "molass", "biomass", "overpass", "underpass", "hourglass", "sunglass", "eyeglass", "wineglass", "impass", "kvass", "landmass", "encompass"];

function badWord(w: string) {
  if (!w) return false;
  if (WHOLE.some((re) => re.test(w))) return true;
  if (START.some((re) => re.test(w))) return true;
  return END.some((re) => re.test(w)) && !OK_ENDINGS.some((ok) => w.endsWith(ok));
}

export function isSwearing(text: string): boolean {
  if (isOffensive(text)) return true;
  const words = text.split(/[\s,.;:?"()\-_/]+/).filter(Boolean);
  // Letters spelled out one by one ("f u c k") are read as one word.
  const joined: string[] = [];
  let run = "";
  for (const raw of words) {
    const w = squash(raw);
    if (w.length === 1) run += w;
    else {
      if (run.length > 1) joined.push(run);
      run = "";
      joined.push(w);
    }
  }
  if (run.length > 1) joined.push(run);
  return joined.some(badWord) || /\bgo\s+to\s+hell\b/i.test(text);
}
