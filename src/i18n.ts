/** Page text for one language. Every language file must have the same keys and placeholders. */
export interface Translation {
  language: {
    code: string;
    name: string;
    direction: 'ltr' | 'rtl';
    /** `needs-review` keeps a draft out of the normal build. */
    status: 'ready' | 'needs-review';
  };
  text: Record<string, string>;
}

function placeholders(text: string): string {
  return [...text.matchAll(/\{(\w+)\}/g)]
    .map((match) => match[1])
    .sort()
    .join();
}

/** Lists what is missing, extra or different when compared with the English text. */
export function compareTranslations(base: Translation, other: Translation): string[] {
  const { code } = other.language;
  const problems: string[] = [];
  for (const [key, text] of Object.entries(base.text)) {
    const translated = other.text[key];
    if (!translated?.trim()) {
      problems.push(`${code}: "${key}" has no text`);
    } else if (placeholders(text) !== placeholders(translated)) {
      problems.push(
        `${code}: "${key}" must keep the placeholders ${placeholders(text) || '(none)'}`,
      );
    }
  }
  for (const key of Object.keys(other.text)) {
    if (!(key in base.text)) problems.push(`${code}: "${key}" is not in the English text`);
  }
  return problems;
}

/** Returns a lookup that fails loudly, so a missing text can never reach the page. */
export function translator(
  translation: Translation,
): (key: string, values?: Record<string, string | number>) => string {
  return (key, values = {}) => {
    const text = translation.text[key];
    if (text === undefined) throw new Error(`${translation.language.code}: no text for "${key}"`);
    return text.replace(/\{(\w+)\}/g, (_whole, name: string) => {
      const value = values[name];
      if (value === undefined) throw new Error(`"${key}" needs a value for {${name}}`);
      return String(value);
    });
  };
}
