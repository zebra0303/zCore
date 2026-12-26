/**
 * Strip HTML tags in linear time without quadratic regex backtracking on unclosed `<`.
 */
function stripHtmlTagsLinear(input: string): string {
  // Match only valid HTML open/close/comment tags using negated `<` to keep matching O(n)
  let text = input.replace(/<!--[\s\S]*?-->/g, "");
  let prev: string;
  let guard = 0;
  do {
    prev = text;
    text = text.replace(/<\/?[a-zA-Z][a-zA-Z0-9-]*(?:\s+[^<>]*)?\/?>/g, "");
    guard++;
  } while (text !== prev && guard < 10);
  return text;
}

/**
 * Strip markdown images `![alt](url)` and links `[text](url)` in linear time while
 * supporting balanced parentheses inside URLs without O(n^2) scanning on unclosed `(`.
 */
function stripMarkdownLinks(input: string): string {
  let result = "";
  let i = 0;
  const len = input.length;

  while (i < len) {
    const isImage = input[i] === "!" && input[i + 1] === "[";
    const bracketStart = isImage ? i + 1 : input[i] === "[" ? i : -1;

    if (bracketStart !== -1) {
      const bracketEnd = input.indexOf("]", bracketStart + 1);
      if (bracketEnd !== -1 && input[bracketEnd + 1] === "(") {
        // Scan balanced parentheses for URL destination; break on whitespace/newlines to stay O(n)
        let depth = 1;
        let j = bracketEnd + 2;
        const maxEnd = Math.min(len, bracketEnd + 2050);
        while (j < maxEnd && depth > 0) {
          const ch = input[j];
          if (ch === "\n" || ch === "\r" || ch === " " || ch === "\t") break;
          if (ch === "(") depth++;
          else if (ch === ")") depth--;
          j++;
        }
        if (depth === 0) {
          const label = input.slice(bracketStart + 1, bracketEnd);
          // For links require non-empty label; images may have empty alt
          if (isImage || label.length > 0) {
            result += label;
            i = j;
            continue;
          }
        }
      }
    }

    result += input[i] ?? "";
    i++;
  }

  return result;
}

/**
 * Linear-time Markdown stripper for generating plain text excerpts.
 * Removes HTML tags, code blocks, images, links, and common Markdown syntax safely without ReDoS.
 */
export function stripMarkdown(content: string): string {
  if (!content) return "";

  let text = content;

  // Remove fenced code blocks (```...```)
  text = text.replace(/```[\s\S]*?```/g, "");

  // Protect inline code spans with placeholders so generics like `Array<string>` survive HTML stripping
  const inlineCodeSpans: string[] = [];
  text = text.replace(/`([^`\n]+)`/g, (_match, code: string) => {
    const idx = inlineCodeSpans.length;
    inlineCodeSpans.push(code);
    return `ZCORECODEPLACEHOLDER${idx}END`;
  });

  // Remove horizontal rules (---, ***, ___) BEFORE bold/italic so ___ and *** are not partially consumed
  text = text.replace(/^[ \t]*([-*_])(?:[ \t]*\1){2,}[ \t]*$/gm, "");

  // Remove HTML tags linearly without corrupting prose comparisons like `3 < 5 && 7 > 2`
  text = stripHtmlTagsLinear(text);

  // Remove images and links linearly (avoids O(n^2) backtracking on unclosed parentheses)
  text = stripMarkdownLinks(text);

  // Remove headers (# Header)
  text = text.replace(/^#{1,6}\s+/gm, "");

  // Remove blockquotes (> Quote)
  text = text.replace(/^>\s+/gm, "");

  // Remove GitHub alerts ([!NOTE], [!TIP], etc.)
  text = text.replace(/\[!(NOTE|TIP|IMPORTANT|WARNING|CAUTION)\]/gi, "");

  // Remove strikethrough (~~text~~)
  text = text.replace(/~~([^~\n]+)~~/g, "$1");

  // Remove bold/italic without corrupting snake_case identifiers or spaced math expressions (2 * 3 * 4)
  text = text.replace(/(\*\*|__)([^\s*_](?:[^\n]*?[^\s*_])?)\1/g, "$2");
  text = text.replace(/\*([^\s*](?:[^*\n]*?[^\s*])?)\*/g, "$1");
  text = text.replace(/(?<!\w)_([^\s_](?:[^_\n]*?[^\s_])?)_(?!\w)/g, "$1");

  // Remove list markers (- item, * item, + item, 1. item)
  text = text.replace(/^\s*[-+*]\s+/gm, "");
  text = text.replace(/^\s*\d+\.\s+/gm, "");

  // Remove table rows (lines starting with |)
  text = text.replace(/^\s*\|.*$/gm, "");

  // Restore inline code text after markdown/HTML stripping
  if (inlineCodeSpans.length > 0) {
    text = text.replace(/ZCORECODEPLACEHOLDER(\d+)END/g, (_m, idxStr: string) => {
      return inlineCodeSpans[Number(idxStr)] ?? "";
    });
  }

  // Normalize whitespace
  text = text.replace(/\s+/g, " ");

  return text.trim();
}
