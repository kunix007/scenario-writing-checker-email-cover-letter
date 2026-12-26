import type { ReactNode } from "react";

// Renders the approved copy's inline markdown — links and bold emphasis —
// as real elements instead of leaving markdown punctuation in the prose.
export function InlineText({ text }: { text: string }) {
  const parts: ReactNode[] = [];
  const re = /\*\*[^*]+\*\*|\[[^\]]+\]\([^)\s]+\)/g;
  let last = 0;
  let key = 0;
  let match: RegExpExecArray | null;
  while ((match = re.exec(text))) {
    if (match.index > last) parts.push(text.slice(last, match.index));
    const token = match[0];
    if (token.startsWith("**")) {
      parts.push(<strong key={key++}>{token.slice(2, -2)}</strong>);
    } else {
      const link = /^\[([^\]]+)\]\(([^)\s]+)\)$/.exec(token);
      if (link) {
        parts.push(
          <a key={key++} href={link[2]}>
            {link[1]}
          </a>,
        );
      }
    }
    last = match.index + token.length;
  }
  if (last < text.length) parts.push(text.slice(last));
  return <>{parts}</>;
}
