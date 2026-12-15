import * as cheerio from "cheerio";
import { validateUrl } from "./validateUrl";

export class ScrapeError extends Error {
  constructor(message: string, public status: number) {
    super(message);
  }
}

const TIMEOUT_MS = 8000;
const MAX_BYTES = 2 * 1024 * 1024;
const MAX_CHARS = 12000;
const MIN_CHARS = 200;
const MAX_REDIRECTS = 3;

async function readCapped(res: Response): Promise<string> {
  if (!res.body) return "";
  const reader = res.body.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    total += value.length;
    chunks.push(value);
    if (total >= MAX_BYTES) {
      await reader.cancel();
      break;
    }
  }
  return new TextDecoder("utf-8").decode(Buffer.concat(chunks));
}

async function fetchHtml(startUrl: URL, signal: AbortSignal) {
  let current = startUrl;
  for (let i = 0; i <= MAX_REDIRECTS; i++) {
    await validateUrl(current.toString()); // re-check every hop (SSRF)
    const res = await fetch(current, {
      signal,
      redirect: "manual",
      headers: {
        "User-Agent": "Mozilla/5.0 (compatible; PageSummarizer/1.0)",
        Accept: "text/html,application/xhtml+xml",
      },
    });

    if (res.status >= 300 && res.status < 400) {
      const loc = res.headers.get("location");
      if (!loc) throw new ScrapeError("Redirect without a location.", 502);
      current = new URL(loc, current);
      continue;
    }

    if (!res.ok) {
      throw new ScrapeError(`The site responded with status ${res.status}.`, 502);
    }
    const type = res.headers.get("content-type") ?? "";
    if (!type.includes("text/html")) {
      throw new ScrapeError("The URL did not return an HTML page.", 502);
    }
    return { html: await readCapped(res), finalUrl: current.toString() };
  }
  throw new ScrapeError("Too many redirects.", 502);
}

export async function scrapePage(url: URL) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);

  let html: string;
  let finalUrl: string;
  try {
    ({ html, finalUrl } = await fetchHtml(url, controller.signal));
  } catch (err) {
    if (err instanceof ScrapeError) throw err;
    if (err instanceof Error && err.name === "AbortError") {
      throw new ScrapeError("The site took too long to respond.", 504);
    }
    if (err instanceof Error && err.constructor.name === "UrlError") throw err;
    throw new ScrapeError("Could not reach the site.", 502);
  } finally {
    clearTimeout(timer);
  }

  const $ = cheerio.load(html);
  const title =
    $("title").first().text().trim() ||
    $('meta[property="og:title"]').attr("content")?.trim() ||
    finalUrl;

  $("script, style, noscript, nav, footer, header, aside, form, svg").remove();

  const textOf = (sel: string) => $(sel).first().text().replace(/\s+/g, " ").trim();
  let text = textOf("article");
  if (text.length < MIN_CHARS) text = textOf("main");
  if (text.length < MIN_CHARS) text = textOf("body");

  if (text.length < MIN_CHARS) {
    throw new ScrapeError(
      "No readable text found. The page may need JavaScript to render.",
      422
    );
  }

  return { title, text: text.slice(0, MAX_CHARS), finalUrl };
}