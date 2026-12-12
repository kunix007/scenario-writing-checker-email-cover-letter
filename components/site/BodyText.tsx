// A section body: the copy's paragraphs, split on blank lines, so a long
// explanation reads as more than one scannable block instead of one wall.
// One paragraph renders exactly as before; several render inside the same
// .ss-body measure with tighter paragraph spacing.

import { InlineText } from "@/components/site/InlineText";

export function BodyText({ text, className = "ss-body" }: { text: string; className?: string }) {
  const paragraphs = text
    .split("\n\n")
    .map((p) => p.trim())
    .filter(Boolean);
  if (paragraphs.length <= 1) {
    return (
      <p className={className}>
        <InlineText text={text.trim()} />
      </p>
    );
  }
  return (
    <div className={`${className} ss-body-multi`}>
      {paragraphs.map((p) => (
        <p key={p.slice(0, 24)}>
          <InlineText text={p} />
        </p>
      ))}
    </div>
  );
}

export default BodyText;
