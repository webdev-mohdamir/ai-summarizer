import { NextResponse } from "next/server";
import { UrlError, validateUrl } from "@/lib/validateUrl";
import { ScrapeError, scrapePage } from "@/lib/scrape";
import { SummarizeError, summarizeText } from "@/lib/summarize";

export const maxDuration = 30;

const fail = (error: string, status: number) =>
  NextResponse.json({ error }, { status });

export async function POST(req: Request) {
  let body: { url?: unknown };
  try {
    body = await req.json();
  } catch {
    return fail("Invalid request body.", 400);
  }

  if (typeof body.url !== "string" || !body.url.trim()) {
    return fail("A URL is required.", 400);
  }

  try {
    const url = await validateUrl(body.url.trim());
    const { title, text, finalUrl } = await scrapePage(url);
    const summary = await summarizeText(title, text);
    return NextResponse.json({ title, summary, sourceUrl: finalUrl });
  } catch (err) {
    if (err instanceof UrlError) return fail(err.message, 400);
    if (err instanceof ScrapeError) return fail(err.message, err.status);
    if (err instanceof SummarizeError) return fail(err.message, 500);
    console.error(err);
    return fail("Something went wrong.", 500);
  }
}