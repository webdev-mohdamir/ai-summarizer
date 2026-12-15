"use client";

import { FormEvent, useState } from "react";

type Result = { title: string; summary: string; sourceUrl: string };

function normalizeUrl(input: string): string | null {
  const trimmed = input.trim();
  if (!trimmed) return null;
  const withScheme = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
  try {
    const u = new URL(withScheme);
    return u.hostname.includes(".") ? u.toString() : null;
  } catch {
    return null;
  }
}

function splitSummary(text: string) {
  const [main, rest = ""] = text.split(/key points:?/i);
  const points = rest
    .split("\n")
    .map((l) => l.replace(/^[-•*]\s*/, "").trim())
    .filter(Boolean);
  return { main: main.trim(), points };
}

export default function Home() {
  const [url, setUrl] = useState("");
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<Result | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    if (loading) return;

    const normalized = normalizeUrl(url);
    if (!normalized) {
      setError("Please enter a valid URL.");
      return;
    }

    setLoading(true);
    setError(null);
    setResult(null);

    try {
      const res = await fetch("/api/summarize", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ url: normalized }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok) throw new Error(data?.error ?? "Something went wrong.");
      setResult(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong.");
    } finally {
      setLoading(false);
    }
  }

  const parsed = result ? splitSummary(result.summary) : null;

  return (
    <main className="mx-auto max-w-2xl px-4 py-16 sm:py-24">
      <header className="mb-10">
        <h1 className="text-3xl font-semibold tracking-tight">Page Summarizer</h1>
        <p className="mt-2 text-slate-400">
          Paste a URL and get a short AI summary of the page.
        </p>
      </header>

      <form onSubmit={onSubmit} className="flex flex-col gap-3 sm:flex-row">
        <input
          type="text"
          value={url}
          onChange={(e) => setUrl(e.target.value)}
          placeholder="https://example.com/article"
          aria-label="Page URL"
          className="flex-1 rounded-lg border border-slate-700 bg-slate-800 px-4 py-2.5 text-slate-100 placeholder:text-slate-500 focus:border-indigo-400 focus:outline-none focus:ring-2 focus:ring-indigo-400/40"
        />
        <button
          type="submit"
          disabled={loading}
          className="inline-flex items-center justify-center gap-2 rounded-lg bg-indigo-400 px-5 py-2.5 font-medium text-slate-900 transition hover:bg-indigo-300 focus:outline-none focus:ring-2 focus:ring-indigo-400/60 disabled:cursor-not-allowed disabled:opacity-60"
        >
          {loading && (
            <span className="h-4 w-4 animate-spin rounded-full border-2 border-slate-900/30 border-t-slate-900" />
          )}
          {loading ? "Summarizing…" : "Summarize"}
        </button>
      </form>

      {error && (
        <div
          role="alert"
          className="mt-6 rounded-lg border border-red-900/60 bg-red-950/40 px-4 py-3 text-sm text-red-300"
        >
          {error}
        </div>
      )}

      {loading && (
        <div className="mt-6 animate-pulse space-y-3 rounded-xl border border-slate-700 bg-slate-800 p-6">
          <div className="h-5 w-2/3 rounded bg-slate-700" />
          <div className="h-3 w-1/3 rounded bg-slate-700" />
          <div className="h-3 w-full rounded bg-slate-700" />
          <div className="h-3 w-11/12 rounded bg-slate-700" />
          <div className="h-3 w-4/5 rounded bg-slate-700" />
        </div>
      )}

      {result && parsed && !loading && (
        <article className="mt-6 rounded-xl border border-slate-700 bg-slate-800 p-6">
          <h2 className="text-lg font-semibold">{result.title}</h2>
          <a
            href={result.sourceUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="mt-1 block truncate text-sm text-indigo-400 hover:underline"
          >
            {result.sourceUrl}
          </a>

          <p className="mt-4 leading-relaxed text-slate-200">{parsed.main}</p>

          {parsed.points.length > 0 && (
            <>
              <h3 className="mt-5 text-sm font-medium uppercase tracking-wide text-slate-400">
                Key points
              </h3>
              <ul className="mt-2 list-disc space-y-1.5 pl-5 text-slate-200">
                {parsed.points.map((p, i) => (
                  <li key={i}>{p}</li>
                ))}
              </ul>
            </>
          )}
        </article>
      )}
    </main>
  );
}