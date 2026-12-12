"use client";

import { useEffect, useState, type FormEvent } from "react";
import { useSearchParams } from "next/navigation";
import { useT } from "@/lib/i18n";
import { requestNewsletterUnsubscribeLink } from "@/lib/newsletter";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";

export function UnsubscribePage() {
  const t = useT();
  const searchParams = useSearchParams();
  const [email, setEmail] = useState(searchParams.get("email") ?? "");
  const [submitting, setSubmitting] = useState(false);
  const [requested, setRequested] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Keep the prefilled address out of later analytics and shared links.
  useEffect(() => {
    const url = new URL(window.location.href);
    if (!url.searchParams.has("email")) return;
    url.searchParams.delete("email");
    window.history.replaceState(window.history.state, "", url);
  }, []);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSubmitting(true);
    setError(null);
    try {
      await requestNewsletterUnsubscribeLink(email);
      setRequested(true);
    } catch {
      setError(t("Something went wrong. Please try again."));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-md flex-col justify-center gap-3 px-4 py-8">
      <h1 className="text-lg font-semibold text-white">
        {t("Ejector - Unsubscribe")}
      </h1>
      {requested ? (
        <p role="status" className="text-sm text-white/80">
          {t("Check your inbox and open the link to finish unsubscribing.")}
        </p>
      ) : (
        <form className="flex flex-col gap-2" onSubmit={handleSubmit}>
          <p className="text-sm text-white/80">
            {t(
              "We’ll email you a link to confirm you want to stop receiving Kassel Labs marketing emails.",
            )}
          </p>
          <div className="flex flex-wrap gap-2">
            <Input
              type="email"
              autoComplete="email"
              disabled={submitting}
              required
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              placeholder={t("Your email")}
              aria-label={t("Your email")}
            />
            <Button type="submit" disabled={submitting}>
              {t("Email me a link")}
            </Button>
          </div>
          {error && (
            <p role="alert" className="text-sm text-destructive">
              {error}
            </p>
          )}
        </form>
      )}
    </div>
  );
}
