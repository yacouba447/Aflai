import { fr, type UIStrings } from "./i18n/fr";
import { en } from "./i18n/en";

export type Lang = "fr" | "en";

let lang: Lang =
  (localStorage.getItem("aflai.lang") as Lang | null) ??
  (navigator.language.startsWith("fr") ? "fr" : "en");

document.documentElement.lang = lang;

export function strings(): UIStrings {
  return lang === "fr" ? fr : en;
}

export function getLang(): Lang {
  return lang;
}

export function setLang(l: Lang) {
  lang = l;
  localStorage.setItem("aflai.lang", l);
  document.documentElement.lang = l;
}
