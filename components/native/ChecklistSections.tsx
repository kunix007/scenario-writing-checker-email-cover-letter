"use client";

import { useEffect, useRef, useState } from "react";
import { Cards, Section } from "@/components/Layout";
import { BodyText } from "@/components/site/BodyText";
import { InlineText } from "@/components/site/InlineText";
import type { PageSection } from "@/lib/content";

type SectionItem = NonNullable<PageSection["items"]>[number];


/** The 15 checks as equal-width cards, each with its own pass/fail mark and a running count. */
export function ChecksGallery({ section }: { section: PageSection }) {
  const items = section.items ?? [];
  const [done, setDone] = useState<Record<string, boolean>>({});
  const complete = items.filter((item) => done[item.title ?? ""]).length;

  return (
    <Section id={section.id} title={section.title}>
      {section.body ? <BodyText text={section.body} /> : null}
      <div className="checklist-progress">
        <p aria-live="polite">{complete} of {items.length} checks marked done</p>
        {complete > 0 ? (
          <button className="checklist-text-button" type="button" onClick={() => setDone({})}>
            Clear marks
          </button>
        ) : null}
      </div>
      <Cards>
        {items.map((item) => {
          const key = item.title ?? "";
          return (
            <div key={key} className="ss-card checklist-card" data-done={done[key] ? "" : undefined}>
              <label className="checklist-check">
                <input
                  type="checkbox"
                  checked={Boolean(done[key])}
                  onChange={() => setDone((current) => ({ ...current, [key]: !current[key] }))}
                />
                <span className="checklist-card-title">{item.title}</span>
              </label>
              {item.body ? <p className="checklist-card-body"><InlineText text={item.body} /></p> : null}
            </div>
          );
        })}
      </Cards>
    </Section>
  );
}

type TemplateKey = "original" | "revised";

const TEMPLATES: { key: TemplateKey; label: string }[] = [
  { key: "original", label: "Original draft" },
  { key: "revised", label: "Revised draft" },
];

/** The worked example's editable sample: a quiet template switch beside the preset,
    unsaved-edit protection, and Back returning to the same card and the same
    visible action. Everything else stays plain cards. */
function DraftCard({ item }: { item: SectionItem }) {
  const original = item.body ?? "";
  const [open, setOpen] = useState(false);
  const [template, setTemplate] = useState<TemplateKey>("original");
  const [saved, setSaved] = useState<{ original: string; revised: string }>({ original, revised: "" });
  const [drafts, setDrafts] = useState(saved);
  const [notice, setNotice] = useState("");
  const dirty = drafts.original !== saved.original || drafts.revised !== saved.revised;
  const editButtonRef = useRef<HTMLButtonElement>(null);
  const areaRef = useRef<HTMLTextAreaElement>(null);

  // Protect unsaved edits: the browser warns before leaving with changes in the editor.
  useEffect(() => {
    if (!open || !dirty) return;
    const guard = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = "";
    };
    window.addEventListener("beforeunload", guard);
    return () => window.removeEventListener("beforeunload", guard);
  }, [open, dirty]);

  const returnToCard = () => {
    setOpen(false);
    // Back to the same visible action, focusable once the fonts have settled.
    (document.fonts?.ready ?? Promise.resolve()).then(() => editButtonRef.current?.focus());
  };

  const closeEditor = () => {
    if (dirty && !window.confirm("This draft has unsaved edits. Discard them and go back to the card?")) return;
    if (dirty) setDrafts(saved);
    setNotice("");
    returnToCard();
  };

  if (!open) {
    return (
      <div className="ss-card checklist-card checklist-draft">
        <h3>{item.title}</h3>
        <pre className="checklist-letter">{saved.original}</pre>
        {saved.revised ? (
          <>
            <h4 className="checklist-letter-label">Revised draft</h4>
            <pre className="checklist-letter">{saved.revised}</pre>
          </>
        ) : null}
        <div className="checklist-editor-actions">
          <button
            ref={editButtonRef}
            className="btn checklist-edit-button"
            type="button"
            onClick={() => {
              setOpen(true);
              setNotice("");
              requestAnimationFrame(() => areaRef.current?.focus());
            }}
          >
            Open the editor
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="ss-card checklist-card checklist-draft checklist-editor">
      <h3>{item.title}</h3>
      <div className="checklist-editor-head">
        <span className="checklist-preset">Preset · worked-example sample</span>
        <label className="checklist-template">
          <span>Template</span>
          <select value={template} onChange={(event) => setTemplate(event.target.value as TemplateKey)}>
            {TEMPLATES.map((entry) => (
              <option key={entry.key} value={entry.key}>{entry.label}</option>
            ))}
          </select>
        </label>
        {dirty ? <span className="checklist-unsaved">Unsaved edits</span> : null}
      </div>
      <textarea
        ref={areaRef}
        className="checklist-field"
        rows={14}
        aria-label={`${TEMPLATES.find((entry) => entry.key === template)?.label} text`}
        value={drafts[template]}
        onChange={(event) => setDrafts((current) => ({ ...current, [template]: event.target.value }))}
      />
      <p className="checklist-hint" aria-live="polite">
        {notice || (dirty ? "Edits are unsaved. Back asks before discarding them." : "Edits stay on this card until you apply them.")}
      </p>
      <div className="checklist-editor-actions">
        <button className="btn checklist-back" type="button" onClick={closeEditor}>Back to card</button>
        <button className="btn btn-primary checklist-apply" type="button" onClick={() => { setSaved(drafts); setNotice("Edits applied to this card."); }}>
          Apply to card
        </button>
      </div>
    </div>
  );
}

/** The worked example: its cards, with the sample draft as the one editable card. */
export function WorkedExample({ section }: { section: PageSection }) {
  const items = section.items ?? [];
  const draftItem = items.find((item) => item.title?.startsWith("Editable sample draft"));
  const others = items.filter((item) => item !== draftItem);
  return (
    <Section id={section.id} title={section.title}>
      {section.body ? <BodyText text={section.body} /> : null}
      <Cards>
        {draftItem ? <DraftCard key="draft" item={draftItem} /> : null}
        {others.map((item) => (
          <div key={item.title ?? ""} className="ss-card checklist-sample">
            <h3>{item.title}</h3>
            {item.body ? <p className="checklist-card-body"><InlineText text={item.body} /></p> : null}
          </div>
        ))}
      </Cards>
    </Section>
  );
}
