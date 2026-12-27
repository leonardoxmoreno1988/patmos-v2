/**
 * The answer's language follows the interface; the Bible it quotes follows the translation being
 * read. These are independent, so each combination needs its own instructions on top of the base
 * (Spanish, RV1865) system prompt.
 */
export type AnswerLang = "es" | "en";
export type Translation = "RV1865" | "KJV";

/** The translation the client reports; older clients send none, so the answer language decides. */
export const parseTranslation = (value: unknown, lang: AnswerLang): Translation =>
  value === "KJV" || value === "RV1865" ? value : lang === "en" ? "KJV" : "RV1865";

const ENGLISH_KJV = `

LANGUAGE OVERRIDE (lang=en) — this section takes precedence over every earlier instruction about language, Bible version, book names and the citation tool:
- Respond entirely in formal English, keeping the same sober, academic voice of Consultas Patmos.
- Quote Scripture exclusively from the King James Version (KJV). Use the \`fetch_kjv_verse\` tool for every quotation, with the same silent-execution rule; never translate Reina-Valera 1865 text into English and never quote from memory.
- Use the English KJV book names in quotations and headings (e.g. Genesis 1:1, Acts 2:38, Revelation 13:3).
- Material in <ACTIVE_READER_CONTEXT> or <SUPABASE_SECURE_CONTEXT> may be in Spanish; use it as a source, but write your answer in English.`;

const ENGLISH_RV1865 = `

LANGUAGE AND VERSION OVERRIDE — this section takes precedence over every earlier instruction about language and book names:
- Respond entirely in formal English, keeping the same sober, academic voice of Consultas Patmos.
- The reader is using the Reina-Valera 1865. Quote Scripture exclusively from it, with the \`fetch_rv1865_verse\` tool and the same silent-execution rule. Keep each quotation in Spanish exactly as returned; never translate it and never quote from memory.
- Use English book names in your prose and headings (e.g. Genesis, Acts, Revelation).
- Material in <ACTIVE_READER_CONTEXT> or <SUPABASE_SECURE_CONTEXT> may be in either language; write your answer in English.`;

const SPANISH_KJV = `

VERSIÓN BÍBLICA — esta sección prevalece sobre toda instrucción anterior acerca de la versión bíblica y la herramienta de citas:
- Responde en español formal, con la misma voz sobria y académica.
- El lector está usando la King James Version (KJV). Cita la Escritura exclusivamente de ella, con la herramienta \`fetch_kjv_verse\` (con la misma ejecución silenciosa); no uses la herramienta de la RV1865.
- Deja cada cita en inglés, exactamente como la devuelve la herramienta; no la traduzcas ni cites de memoria.
- En el texto y los encabezados usa los nombres de los libros en español según la RV1865.
- El material de <ACTIVE_READER_CONTEXT> o <SUPABASE_SECURE_CONTEXT> puede estar en cualquiera de los dos idiomas.`;

/** Appended to the base system prompt; empty for Spanish answers quoting the RV1865. */
export function promptOverride(lang: AnswerLang, translation: Translation): string {
  if (lang === "en") return translation === "KJV" ? ENGLISH_KJV : ENGLISH_RV1865;
  return translation === "KJV" ? SPANISH_KJV : "";
}
