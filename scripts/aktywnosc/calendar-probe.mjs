// Isolated calendar interoperability probe. It contains no budget or health data.
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { randomBytes } from "node:crypto";
import { pathToFileURL } from "node:url";

import { renderCalendar } from "../../server/activity-calendar.mjs";
export { renderCalendar } from "../../server/activity-calendar.mjs";

async function main() {
  const file = process.argv[2];
  if (!file)
    throw new Error(
      "Użycie: node scripts/aktywnosc/calendar-probe.mjs plik.json",
    );
  const token = randomBytes(32).toString("hex");
  const server = createServer(async (req, res) => {
    if (req.method !== "GET" || req.url !== `/${token}.ics`) {
      res.writeHead(404);
      res.end();
      return;
    }
    try {
      const ics = renderCalendar(JSON.parse(await readFile(file, "utf8")));
      res.writeHead(200, {
        "Content-Type": "text/calendar; charset=utf-8",
        "Cache-Control": "no-store",
        "X-Content-Type-Options": "nosniff",
      });
      res.end(ics);
    } catch {
      res.writeHead(500, { "Cache-Control": "no-store" });
      res.end("Niepoprawny plik próby.");
    }
  });
  server.listen(8799, "127.0.0.1", () =>
    console.log(
      `Lokalny adres próby (sekret): http://127.0.0.1:8799/${token}.ics`,
    ),
  );
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href)
  main().catch((e) => {
    console.error(e.message);
    process.exitCode = 1;
  });
