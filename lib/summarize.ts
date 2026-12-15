import Groq from "groq-sdk";

export class SummarizeError extends Error { }

const SYSTEM_PROMPT = `You summarize web pages. Reply in plain text only, no markdown symbols other than the hyphens below.
Format:
A 3-5 sentence summary of the page.

Key points:
- point one
- point two
- point three
Only use information from the provided page text.`;

export async function summarizeText(title: string, text: string): Promise<string> {
  const apiKey = process.env.GROQ_API_KEY;
  if (!apiKey) throw new SummarizeError("Server is missing GROQ_API_KEY.");

  const groq = new Groq({ apiKey });
  const model = process.env.GROQ_MODEL || "openai/gpt-oss-20b";

  try {
    const res = await groq.chat.completions.create({
      model,
      temperature: 0.3,
      max_tokens: 2048,
      ...({ reasoning_effort: "low" } as object),
      messages: [
        { role: "system", content: SYSTEM_PROMPT },
        { role: "user", content: `Title: ${title}\n\nPage text:\n${text}` },
      ],
    });
    const out = res.choices[0]?.message?.content?.trim();
    if (!out) throw new Error("Empty response");
    return out;
  } catch (err) {
    console.error("Groq error:", err);
    throw new SummarizeError("The AI service failed. Please try again.");
  }
}