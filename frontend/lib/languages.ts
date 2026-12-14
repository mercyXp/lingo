export const languages = [
  { code: "en", name: "English", nativeName: "English", flag: "🇬🇧", speechLocale: "en-US" },
  { code: "ru", name: "Russian", nativeName: "Русский", flag: "🇷🇺", speechLocale: "ru-RU" },
  { code: "fr", name: "French", nativeName: "Français", flag: "🇫🇷", speechLocale: "fr-FR" },
  { code: "de", name: "German", nativeName: "Deutsch", flag: "🇩🇪", speechLocale: "de-DE" },
  { code: "es", name: "Spanish", nativeName: "Español", flag: "🇪🇸", speechLocale: "es-ES" },
] as const;

export type LanguageCode = (typeof languages)[number]["code"];

export function getLanguage(code: LanguageCode) {
  return languages.find((language) => language.code === code) ?? languages[0];
}