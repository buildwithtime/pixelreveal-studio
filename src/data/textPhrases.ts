import type { LanguageId, PhraseCollectionId } from '../types.ts';

export interface LanguageDefinition {
  id: LanguageId;
  label: string;
  nativeLabel: string;
  rtl: boolean;
  /** Preferred cross-platform Unicode system font fallback chain (zero external CDN). */
  fontStack: string;
}

export const SUPPORTED_LANGUAGES: LanguageDefinition[] = [
  { id: 'en', label: 'English', nativeLabel: 'English', rtl: false, fontStack: "'Segoe UI', 'Inter', system-ui, sans-serif" },
  { id: 'hi', label: 'Hindi', nativeLabel: 'हिन्दी', rtl: false, fontStack: "'Nirmala UI', 'Kohinoor Devanagari', 'Mangal', 'Noto Sans Devanagari', sans-serif" },
  { id: 'sa', label: 'Sanskrit', nativeLabel: 'संस्कृतम्', rtl: false, fontStack: "'Nirmala UI', 'Kohinoor Devanagari', 'Mangal', 'Noto Sans Devanagari', sans-serif" },
  { id: 'es', label: 'Spanish', nativeLabel: 'Español', rtl: false, fontStack: "'Segoe UI', 'Inter', system-ui, sans-serif" },
  { id: 'fr', label: 'French', nativeLabel: 'Français', rtl: false, fontStack: "'Segoe UI', 'Inter', system-ui, sans-serif" },
  { id: 'de', label: 'German', nativeLabel: 'Deutsch', rtl: false, fontStack: "'Segoe UI', 'Inter', system-ui, sans-serif" },
  { id: 'ja', label: 'Japanese', nativeLabel: '日本語', rtl: false, fontStack: "'Yu Gothic UI', 'Meiryo', 'Hiragino Sans', 'Noto Sans JP', sans-serif" },
  { id: 'ko', label: 'Korean', nativeLabel: '한국어', rtl: false, fontStack: "'Malgun Gothic', 'Apple SD Gothic Neo', 'Noto Sans KR', sans-serif" },
  { id: 'ar', label: 'Arabic', nativeLabel: 'العربية', rtl: true, fontStack: "'Segoe UI', 'Tahoma', 'Geeza Pro', 'Noto Sans Arabic', sans-serif" },
  { id: 'bn', label: 'Bengali', nativeLabel: 'বাংলা', rtl: false, fontStack: "'Nirmala UI', 'Vrinda', 'Kohinoor Bangla', 'Noto Sans Bengali', sans-serif" },
  { id: 'ta', label: 'Tamil', nativeLabel: 'தமிழ்', rtl: false, fontStack: "'Nirmala UI', 'Latha', 'Tamil Sangam MN', 'Noto Sans Tamil', sans-serif" },
  { id: 'te', label: 'Telugu', nativeLabel: 'తెలుగు', rtl: false, fontStack: "'Nirmala UI', 'Gautami', 'Kohinoor Telugu', 'Noto Sans Telugu', sans-serif" },
];

export const TEXT_FONT_PRESETS: { id: string; label: string; stack: string }[] = [
  {
    id: 'unicode-sans',
    label: 'Unicode Clean Sans',
    stack: "'Segoe UI', 'Nirmala UI', 'Yu Gothic UI', 'Malgun Gothic', 'Hiragino Sans', 'Noto Sans', system-ui, sans-serif",
  },
  {
    id: 'editorial-serif',
    label: 'Romantic Serif',
    stack: "'Georgia', 'Palatino Linotype', 'Nirmala UI', 'Yu Mincho', 'Noto Serif', serif",
  },
  {
    id: 'studio-mono',
    label: 'Studio Mono',
    stack: "'JetBrains Mono', 'Cascadia Code', 'Nirmala UI', 'Consolas', monospace",
  },
  {
    id: 'bold-display',
    label: 'Bold Display',
    stack: "'Trebuchet MS', 'Segoe UI Black', 'Nirmala UI', 'Yu Gothic UI', 'Malgun Gothic', sans-serif",
  },
];

export const PHRASE_COLLECTIONS: {
  id: PhraseCollectionId;
  label: string;
  sample: string;
}[] = [
  { id: 'i-love-you', label: 'I LOVE YOU', sample: 'I LOVE YOU' },
  { id: 'i-miss-you', label: 'I MISS YOU', sample: 'I MISS YOU' },
  { id: 'sorry', label: 'SORRY', sample: 'SORRY' },
  { id: 'forever', label: 'FOREVER', sample: 'FOREVER' },
  { id: 'happy-birthday', label: 'HAPPY BIRTHDAY', sample: 'HAPPY BIRTHDAY' },
  { id: 'custom', label: 'Custom Phrases', sample: 'Your message…' },
];

export const COLLECTION_PHRASES: Record<Exclude<PhraseCollectionId, 'custom'>, Record<LanguageId, string>> = {
  'i-love-you': {
    en: 'I LOVE YOU',
    hi: 'मैं तुमसे प्यार करता हूँ',
    sa: 'त्वयि स्निह्यामि',
    es: 'TE AMO',
    fr: 'JE T’AIME',
    de: 'ICH LIEBE DICH',
    ja: '愛してる',
    ko: '사랑해',
    ar: 'أحبك',
    bn: 'আমি তোমায় ভালোবাসি',
    ta: 'நான் உன்னை காதலிக்கிறேன்',
    te: 'నేను నిన్ను ప్రేమిస్తున్నాను',
  },
  'i-miss-you': {
    en: 'I MISS YOU',
    hi: 'मुझे तुम्हारी याद आती है',
    sa: 'त्वां स्मरामि',
    es: 'TE EXTRAÑO',
    fr: 'TU ME MANQUES',
    de: 'ICH VERMISSE DICH',
    ja: '会いたい',
    ko: '보고 싶어',
    ar: 'أشتاق إليك',
    bn: 'তোমাকে মনে পড়ছে',
    ta: 'உன்னை நினைக்கிறேன்',
    te: 'నేను నిన్ను మిస్ అవుతున్నాను',
  },
  sorry: {
    en: 'SORRY',
    hi: 'माफ़ करो',
    sa: 'क्षमस्व',
    es: 'LO SIENTO',
    fr: 'PARDON',
    de: 'ES TUT MIR LEID',
    ja: 'ごめんなさい',
    ko: '미안해',
    ar: 'آسف',
    bn: 'দুঃখিত',
    ta: 'மன்னிக்கவும்',
    te: 'క్షమించండి',
  },
  forever: {
    en: 'FOREVER',
    hi: 'हमेशा के लिए',
    sa: 'सदैव',
    es: 'PARA SIEMPRE',
    fr: 'POUR TOUJOURS',
    de: 'FÜR IMMER',
    ja: '永遠に',
    ko: '영원히',
    ar: 'إلى الأبد',
    bn: 'চিরকাল',
    ta: 'என்றென்றும்',
    te: 'ఎప్పటికీ',
  },
  'happy-birthday': {
    en: 'HAPPY BIRTHDAY',
    hi: 'जन्मदिन मुबारक',
    sa: 'जन्मदिनशुभाशयाः',
    es: 'FELIZ CUMPLEAÑOS',
    fr: 'JOYEUX ANNIVERSAIRE',
    de: 'ALLES GUTE',
    ja: 'お誕生日おめでとう',
    ko: '생일 축하해',
    ar: 'عيد ميلاد سعيد',
    bn: 'শুভ জন্মদিন',
    ta: 'பிறந்தநாள் வாழ்த்துக்கள்',
    te: 'పుట్టినరోజు శుభాకాంక్షలు',
  },
};

export interface ResolvedPhrase {
  text: string;
  lang: LanguageId | 'custom';
  rtl: boolean;
}

const ARABIC_RE = /[\u0600-\u06FF]/;

export function buildPhraseList(
  collection: PhraseCollectionId,
  languages: LanguageId[],
  customText: string,
  mixCustomWithCollection: boolean,
): ResolvedPhrase[] {
  const result: ResolvedPhrase[] = [];

  const parsedCustom = customText
    .split(/[\r\n,]+/)
    .map((s) => s.trim())
    .filter((s) => s.length > 0);

  if (collection !== 'custom') {
    const activeLangs: LanguageId[] = languages.length > 0 ? languages : ['en'];
    for (const lang of activeLangs) {
      const def = SUPPORTED_LANGUAGES.find((l) => l.id === lang);
      const phrase = COLLECTION_PHRASES[collection][lang];
      if (phrase) {
        result.push({ text: phrase, lang, rtl: Boolean(def?.rtl) });
      }
    }
    if (mixCustomWithCollection && parsedCustom.length > 0) {
      for (const txt of parsedCustom) {
        result.push({ text: txt, lang: 'custom', rtl: ARABIC_RE.test(txt) });
      }
    }
  } else {
    for (const txt of parsedCustom) {
      result.push({ text: txt, lang: 'custom', rtl: ARABIC_RE.test(txt) });
    }
  }

  if (result.length === 0) {
    result.push({ text: 'I LOVE YOU', lang: 'en', rtl: false });
  }
  return result;
}
