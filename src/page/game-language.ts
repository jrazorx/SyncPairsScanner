// The eight languages of the game: what each one calls itself, and the words that the game writes on the way to the two
// tabs that the scanner reads.
export const GAME_LANGUAGES = {
  en: { name: 'English', way: ['Sync Pairs', 'Upgrades'], exRole: 'EX Role', syncGrid: 'Sync Grid' },
  fr: { name: 'Français', way: ['Duos', 'Renforcement'], exRole: 'Rôle EX', syncGrid: 'Plateau Duo-Gemme' },
  de: { name: 'Deutsch', way: ['Gefährten', 'Verstärken'], exRole: 'EX-Rolle', syncGrid: 'Gefährtensteinbrett' },
  es: { name: 'Español', way: ['Compis', 'Mejorar'], exRole: 'Función EX', syncGrid: 'Tablero' },
  it: { name: 'Italiano', way: ['Unità', 'Rinforzo'], exRole: 'Ruolo EX', syncGrid: 'Teca' },
  ja: { name: '日本語', way: ['バディーズ', '強化'], exRole: 'EXロール', syncGrid: 'ボード' },
  ko: { name: '한국어', way: ['버디즈', '강화'], exRole: 'EX롤', syncGrid: '보드' },
  'zh-Hant': { name: '繁體中文', way: ['拍檔組合', '強化'], exRole: 'EX體系', syncGrid: '拍檔石盤' },
};

/** A language of the game, by the code that a browser gives it. */
export type GameLanguage = keyof typeof GAME_LANGUAGES;

/** The first of a browser's languages that the game has, and English without any. The game has no Simplified Chinese. */
export function startingLanguage(languages: readonly string[]): GameLanguage {
  const codes = languages.map((language) => (/^zh-(?:Hant|TW|HK|MO)\b/.test(language) ? 'zh-Hant' : language.split('-')[0]));
  return (codes.find((code) => code in GAME_LANGUAGES) ?? 'en') as GameLanguage;
}
