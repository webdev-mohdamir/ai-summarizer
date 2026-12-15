# Page Summarizer

Paste a webpage URL and get a short AI-generated summary with key points.
Built with Next.js, Tailwind CSS and the Groq API.

## Tech stack

- Next.js (App Router, TypeScript): frontend and backend in one app
- Tailwind CSS: styling
- `cheerio`: HTML scraping
- Groq API (`openai/gpt-oss-20b`, free tier): summarization

## Prerequisites

- Node.js 18.18 or newer
- A free Groq API key from https://console.groq.com/keys

## Run locally

The frontend and backend are the same Next.js app, so one command runs both.

```bash
git clone https://github.com/webdev-mohdamir/ai-summarizer
cd ai-summarizer
npm install
cp .env.example .env.local
```

Open `.env.local` (in the **project root**, next to `package.json`) and add your key:

```
GROQ_API_KEY=your_key_here
```

Then start the app:

```bash
npm run dev
```

Open http://localhost:3000. The frontend is served there and the API is at `http://localhost:3000/api/summarize`.

## Environment variables

| Variable | Required | Description |
|---|---|---|
| `GROQ_API_KEY` | Yes | Groq API key. Read server-side only, never sent to the browser. |
| `GROQ_MODEL` | No | Groq model ID. Defaults to `openai/gpt-oss-20b`. |

## API

`POST /api/summarize`

Request:
```json
{ "url": "https://example.com" }
```

Success (`200`):
```json
{ "title": "Page title", "summary": "…", "sourceUrl": "https://example.com" }
```

Errors return `{ "error": "message" }`:

| Status | Cause |
|---|---|
| 400 | Invalid or blocked URL |
| 422 | Page fetched but no readable text found |
| 502 | Site unreachable, non-HTML, or non-2xx response |
| 504 | Site took too long (8s timeout) |
| 500 | AI service failure or missing API key |

## How it works

1. Validates the URL (http/https only, blocks localhost and private IP ranges, re-checked on every redirect).
2. Fetches the page with an 8s timeout and a 2 MB size cap.
3. Extracts text from `<article>`, `<main>` or `<body>`, stripping scripts, nav, footer and similar.
4. Truncates to 12,000 characters and sends it to Groq for a summary.

## Limitations

- Pages that need JavaScript to render are not supported.
- Very long pages are truncated to 12,000 characters.
- Sites with bot protection may block the request.

## Deployment

Deployed on Vercel. Import the GitHub repo, add `GROQ_API_KEY` under
Project Settings → Environment Variables, and deploy.