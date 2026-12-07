"use client";

// The contact form. It posts to the site's own Worker, which stores the
// message in its D1 table and answers; the status line says whether the
// message was stored. Every word comes from lib/ui-strings.ts.

import { useState, type FormEvent } from "react";
import { formatMessage, type UiStrings } from "@/lib/ui-strings";

export function ContactForm({ t }: { t: UiStrings }) {
  const [status, setStatus] = useState<string>("");
  const [busy, setBusy] = useState(false);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    setBusy(true);
    setStatus("");
    try {
      const response = await fetch("/api/_site/contact", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: data.get("email"), message: data.get("message") }),
      });
      if (response.ok) {
        setStatus(formatMessage(t.contactStored, { email: String(data.get("email") ?? "") }));
        form.reset();
      } else {
        setStatus(t.contactError);
      }
    } catch {
      setStatus(t.contactError);
    } finally {
      setBusy(false);
    }
  }

  return (
    <form className="contact-form" data-shipsite-contact noValidate onSubmit={onSubmit}>
      <label>
        <span>{t.contactEmailLabel}</span>
        <input className="input" type="email" name="email" required autoComplete="email" />
      </label>
      <label>
        <span>{t.contactMessageLabel}</span>
        <textarea className="textarea" name="message" required />
      </label>
      <div>
        <button className="btn btn-primary" type="submit" aria-busy={busy}>
          {busy ? t.contactSending : t.contactSend}
        </button>
      </div>
      <p className="contact-status" data-shipsite-status role="status" aria-live="polite">
        {status}
      </p>
    </form>
  );
}
