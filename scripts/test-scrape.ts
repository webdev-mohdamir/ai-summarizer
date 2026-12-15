import { validateUrl } from "../lib/validateUrl";
import { scrapePage } from "../lib/scrape";

(async () => {
  const url = await validateUrl(process.argv[2]);
  const { title, text } = await scrapePage(url);
  console.log(title, "\n", text.length, "chars\n", text.slice(0, 300));
})().catch((e) => console.error("ERR:", e.constructor.name, e.message));