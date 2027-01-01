import type { ReactNode } from "react";

// Renders the approved copy's inline markdown — links and bold emphasis —
// as real elements instead of leaving markdown punctuation in the prose.
// linkPaths (optional) maps site routes named bare in the copy to readable
// link labels, so the prose links to sibling pages without ever showing an
// internal path to the visitor.
function pushPlain(
  parts: ReactNode[],
  text: string,
  key: { n: number },
  linkPaths?: Record<string, string>,
) {
  if (!linkPaths || !Object.keys(linkPaths).length) {
    parts.push(text);
    return;
  }
  const source = `(${Object.keys(linkPaths)
    .map((p) => p.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"))
    .join("|")})`;
  const re = new RegExp(source, "g");
  let last = 0;
  let match: RegExpExecArray | null;
  while ((match = re.exec(text))) {
    if (match.index > last) parts.push(text.slice(last, match.index));
    parts.push(
      <a key={key.n++} href={match[0]}>
        {linkPaths[match[0]]}
      </a>,
    );
    last = match.index + match[0].length;
  }
  if (last < text.length) parts.push(text.slice(last));
}

export function InlineText({
  text,
  linkPaths,
}: {
  text: string;
  linkPaths?: Record<string, string>;
}) {
  const parts: ReactNode[] = [];
  const re = /\*\*[^*]+\*\*|\[[^\]]+\]\([^)\s]+\)/g;
  let last = 0;
  const key = { n: 0 };
  let match: RegExpExecArray | null;
  while ((match = re.exec(text))) {
    if (match.index > last) pushPlain(parts, text.slice(last, match.index), key, linkPaths);
    const token = match[0];
    if (token.startsWith("**")) {
      parts.push(<strong key={key.n++}>{token.slice(2, -2)}</strong>);
    } else {
      const link = /^\[([^\]]+)\]\(([^)\s]+)\)$/.exec(token);
      if (link) {
        parts.push(
          <a key={key.n++} href={link[2]}>
            {link[1]}
          </a>,
        );
      }
    }
    last = match.index + token.length;
  }
  if (last < text.length) pushPlain(parts, text.slice(last), key, linkPaths);
  return <>{parts}</>;
}
