/**
 * Indian phonetic transliteration engine (English Roman to Devanagari Hindi & Marathi)
 * Converts farm and labourer names automatically when user switches language.
 */

// Dictionary of common farm/labour names, field descriptors, and Indian names
const DICTIONARY = {
  // Common field/farm words
  east: { hi: "पूर्व", mr: "पूर्व" },
  west: { hi: "पश्चिम", mr: "पश्चिम" },
  north: { hi: "उत्तर", mr: "उत्तर" },
  south: { hi: "दक्षिण", mr: "दक्षिण" },
  plot: { hi: "प्लॉट", mr: "प्लॉट" },
  field: { hi: "खेत", mr: "शेत" },
  soil: { hi: "मिट्टी", mr: "माती" },
  black: { hi: "काली", mr: "काळी" },
  red: { hi: "लाल", mr: "लाल" },
  canal: { hi: "नहर", mr: "कालवा" },
  well: { hi: "कुआं", mr: "विहीर" },
  bor: { hi: "बोर", mr: "बोअर" },
  borewell: { hi: "बोरवेल", mr: "बोअरवेल" },
  river: { hi: "नदी", mr: "नदी" },
  mango: { hi: "आम", mr: "आंबा" },
  cotton: { hi: "कपास", mr: "कापूस" },
  home: { hi: "घर", mr: "घर" },
  bada: { hi: "बड़ा", mr: "मोठा" },
  chota: { hi: "छोटा", mr: "लहान" },
  motha: { hi: "बड़ा", mr: "मोठा" },
  laahan: { hi: "छोटा", mr: "लहान" },

  // Common Indian Names and Surnames
  ramesh: { hi: "रमेश", mr: "रमेश" },
  suresh: { hi: "सुरेश", mr: "सुरेश" },
  mahesh: { hi: "महेश", mr: "महेश" },
  rajesh: { hi: "राजेश", mr: "राजेश" },
  dinesh: { hi: "दिनेश", mr: "दिनेश" },
  ganesh: { hi: "गणेश", mr: "गणेश" },
  mukesh: { hi: "मुकेश", mr: "मुकेश" },
  anil: { hi: "अनिल", mr: "अनिल" },
  sunil: { hi: "सुनील", mr: "सुनील" },
  sanjay: { hi: "संजय", mr: "संजय" },
  vijay: { hi: "विजय", mr: "विजय" },
  ajay: { hi: "अजय", mr: "अजय" },
  rahul: { hi: "राहुल", mr: "राहुल" },
  rohit: { hi: "रोहित", mr: "रोहित" },
  amit: { hi: "अमित", mr: "अमित" },
  sita: { hi: "सीता", mr: "सीता" },
  gita: { hi: "गीता", mr: "गीता" },
  radha: { hi: "राधा", mr: "राधा" },
  laxmi: { hi: "लक्ष्मी", mr: "लक्ष्मी" },
  lakshmi: { hi: "लक्ष्मी", mr: "लक्ष्मी" },
  savita: { hi: "सविता", mr: "सविता" },
  sunita: { hi: "सुनीता", mr: "सुनीता" },
  anita: { hi: "अनिता", mr: "अनिता" },
  kavita: { hi: "कविता", mr: "कविता" },
  shobha: { hi: "शोभा", mr: "शोभा" },
  rekha: { hi: "रेखा", mr: "रेखा" },
  devi: { hi: "देवी", mr: "देवी" },
  bai: { hi: "बाई", mr: "बाई" },
  patil: { hi: "पाटील", mr: "पाटील" },
  pawar: { hi: "पवार", mr: "पवार" },
  shinde: { hi: "शिंदे", mr: "शिंदे" },
  jadhav: { hi: "जाधव", mr: "जाधव" },
  gaikwad: { hi: "गायकवाड", mr: "गायकवाड" },
  kadam: { hi: "कदम", mr: "कदम" },
  chavan: { hi: "चव्हाण", mr: "चव्हाण" },
  kale: { hi: "काळे", mr: "काळे" },
  raut: { hi: "राउत", mr: "राऊत" },
  deshmukh: { hi: "देशमुख", mr: "देशमुख" },
  kumar: { hi: "कुमार", mr: "कुमार" },
  singh: { hi: "सिंह", mr: "सिंह" },
  sharma: { hi: "शर्मा", mr: "शर्मा" },
  verma: { hi: "वर्मा", mr: "वर्मा" },
  yadav: { hi: "यादव", mr: "यादव" },
  patel: { hi: "पटेल", mr: "पटेल" },
  ram: { hi: "राम", mr: "राम" },
  kishore: { hi: "किशोर", mr: "किशोर" },
  santosh: { hi: "संतोष", mr: "संतोष" },
  ashok: { hi: "अशोक", mr: "अशोक" },
  mohan: { hi: "मोहन", mr: "मोहन" },
  sohan: { hi: "सोहन", mr: "सोहन" },
  vinod: { hi: "विनोद", mr: "विनोद" },
  pramod: { hi: "प्रमोद", mr: "प्रमोद" },
  prakash: { hi: "प्रकाश", mr: "प्रकाश" },
  bharat: { hi: "भारत", mr: "भारत" },
  deepak: { hi: "दीपक", mr: "दीपक" },
  manoj: { hi: "मनोज", mr: "मनोज" },
  bablu: { hi: "बबलू", mr: "बबलू" },
  raju: { hi: "राजू", mr: "राजू" },
  vikas: { hi: "विकास", mr: "विकास" },
  kamlesh: { hi: "कमलेश", mr: "कमलेश" },
};

// Consonant clusters
const CONSONANTS = [
  { en: "ksha", dev: "क्ष" },
  { en: "ksh", dev: "क्ष्" },
  { en: "tra", dev: "त्र" },
  { en: "gna", dev: "ज्ञ" },
  { en: "shh", dev: "ष्" },
  { en: "kh", dev: "ख्" },
  { en: "gh", dev: "घ्" },
  { en: "ch", dev: "च्" },
  { en: "chh", dev: "छ्" },
  { en: "jh", dev: "झ्" },
  { en: "th", dev: "थ्" },
  { en: "dh", dev: "ध्" },
  { en: "ph", dev: "फ्" },
  { en: "bh", dev: "भ्" },
  { en: "sh", dev: "श्" },
  { en: "k", dev: "क्" },
  { en: "g", dev: "ग्" },
  { en: "c", dev: "क्" },
  { en: "j", dev: "ज्" },
  { en: "t", dev: "त्" },
  { en: "d", dev: "द्" },
  { en: "n", dev: "न्" },
  { en: "p", dev: "प्" },
  { en: "f", dev: "फ्" },
  { en: "b", dev: "ब्" },
  { en: "m", dev: "म्" },
  { en: "y", dev: "य्" },
  { en: "r", dev: "र्" },
  { en: "l", dev: "ल्" },
  { en: "v", dev: "व्" },
  { en: "w", dev: "व्" },
  { en: "s", dev: "स्" },
  { en: "h", dev: "ह्" },
  { en: "z", dev: "ज़्" },
];

// Matras
const MATRAS = [
  { en: "aa", matra: "ा", init: "आ" },
  { en: "ee", matra: "ी", init: "ई" },
  { en: "oo", matra: "ू", init: "ऊ" },
  { en: "ai", matra: "ै", init: "ऐ" },
  { en: "au", matra: "ौ", init: "औ" },
  { en: "a", matra: "", init: "अ" },
  { en: "i", matra: "ि", init: "इ" },
  { en: "u", matra: "ु", init: "उ" },
  { en: "e", matra: "े", init: "ए" },
  { en: "o", matra: "ो", init: "ओ" },
];

function phoneticTransliterateWord(word) {
  if (!word) return "";
  let w = word.toLowerCase();

  // If word is already non-Latin, return as is
  if (!/^[a-z0-9]+$/i.test(w)) return word;

  let out = "";
  let i = 0;
  let lastWasConsonant = false;

  while (i < w.length) {
    // Check digits
    if (/[0-9]/.test(w[i])) {
      out += w[i];
      i++;
      lastWasConsonant = false;
      continue;
    }

    // Try multi-letter vowels first if after consonant
    let foundVowel = false;
    for (const v of MATRAS) {
      if (w.startsWith(v.en, i)) {
        if (lastWasConsonant) {
          // Remove halant from last character and attach matra
          if (out.endsWith("्")) {
            out = out.slice(0, -1);
          }
          out += v.matra;
        } else {
          out += v.init;
        }
        i += v.en.length;
        lastWasConsonant = false;
        foundVowel = true;
        break;
      }
    }
    if (foundVowel) continue;

    // Try consonants
    let foundConsonant = false;
    for (const c of CONSONANTS) {
      if (w.startsWith(c.en, i)) {
        // If previous was also consonant with halant and current is consonant, keep halant (compound)
        out += c.dev;
        i += c.en.length;
        lastWasConsonant = true;
        foundConsonant = true;
        break;
      }
    }
    if (foundConsonant) continue;

    // Fallback unknown char
    out += w[i];
    i++;
    lastWasConsonant = false;
  }

  // Remove trailing halant if word ends on consonant (inherent 'a' in modern Indian names)
  if (out.endsWith("्")) {
    out = out.slice(0, -1);
  }

  return out;
}

/**
 * Main function: Localizes any entity name (farm or labourer) to the current language.
 * @param {string} text - The input name (e.g. "Ramesh Patil", "East Plot", "Mango")
 * @param {string} lang - 'en' | 'hi' | 'mr'
 */
export function localizeName(text, lang = "en") {
  if (!text || typeof text !== "string") return text || "";
  if (lang === "en") return text;

  // Split into tokens/words to translate or transliterate each
  const parts = text.split(/(\s+|[-/])/);
  return parts
    .map((part) => {
      if (!part.trim() || /^[-/]$/.test(part)) return part;

      const clean = part.toLowerCase().replace(/[^a-z0-9]/g, "");
      // 1. Check direct dictionary
      if (DICTIONARY[clean]) {
        return DICTIONARY[clean][lang] || DICTIONARY[clean].hi;
      }

      // 2. Transliterate phonetically
      const transliterated = phoneticTransliterateWord(clean);
      return transliterated || part;
    })
    .join("");
}
