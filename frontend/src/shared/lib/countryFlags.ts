/// <reference lib="es2021.intl" />

import countries from "flag-icons/country.json";

const flags = import.meta.glob<string>("/node_modules/flag-icons/flags/4x3/*.svg", {
  eager: true,
  import: "default",
  query: "?url&no-inline"
});

function normalizeCountry(name: string) {
  return name.normalize("NFKC").trim().toLowerCase().replace(/ё/g, "е").replace(/\s+/g, " ");
}

const names = new Map<string, string>();
const displayNames = ["ru", "en"].map(
  (locale) =>
    new Intl.DisplayNames([locale], {
      type: "region",
      fallback: "none"
    })
);
for (const { code, name } of countries) {
  names.set(normalizeCountry(code), code.toLowerCase());
  names.set(normalizeCountry(name), code.toLowerCase());
  if (!/^[a-z]{2}$/i.test(code)) continue;
  for (const localized of displayNames) {
    const label = localized.of(code.toUpperCase());
    if (label) names.set(normalizeCountry(label), code.toLowerCase());
  }
}

const aliases: Record<string, string> = {
  сша: "us",
  оаэ: "ae",
  великобритания: "gb",
  англия: "gb",
  usa: "us",
  uae: "ae",
  uk: "gb"
};

export function countryCode(country: string) {
  const name = normalizeCountry(country);
  return (
    names.get(name) ??
    (Object.prototype.hasOwnProperty.call(aliases, name) ? aliases[name] : undefined)
  );
}

export function countryFlagUrl(country: string) {
  const code = countryCode(country);
  return code ? flags[`/node_modules/flag-icons/flags/4x3/${code}.svg`] : undefined;
}

const nationalityCodes = new Map<string, string>([
  ["австралиец", "au"],
  ["американец", "us"],
  ["болгарин", "bg"],
  ["бразилец", "br"],
  ["британец", "gb"],
  ["египтянин", "eg"],
  ["испанец", "es"],
  ["итальянец", "it"],
  ["канадец", "ca"],
  ["китаец", "cn"],
  ["мексиканец", "mx"],
  ["немец", "de"],
  ["нидерландец", "nl"],
  ["новозеландец", "nz"],
  ["француз", "fr"],
  ["чех", "cz"],
  ["швед", "se"],
  ["швейцарец", "ch"],
  ["южнокореец", "kr"],
  ["японец", "jp"]
]);

export function nationalityFlagUrl(nationality: string) {
  return countryFlagUrl(nationalityCodes.get(normalizeCountry(nationality)) ?? nationality);
}
