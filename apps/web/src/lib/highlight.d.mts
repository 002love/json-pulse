export type HighlightLanguage = 'tsx' | 'json' | 'trace';

export interface HighlightToken {
  text: string;
  cls: string | null;
}

export function tokenizeLine(line: string, language?: HighlightLanguage): HighlightToken[];
export function highlightToHtml(code: string, language?: HighlightLanguage): string;
