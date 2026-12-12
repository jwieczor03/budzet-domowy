import { writeFileSync } from "node:fs";
import { z } from "zod";
import { planSchema } from "../../server/activity-plan.mjs";
import { partSchema } from "../../server/activity-parts.mjs";
import { analysisSchema } from "../../server/activity-export.mjs";
import { backupSchema } from "../../server/activity-backup.mjs";
for (const [name, schema] of Object.entries({
  "plan-1.0": planSchema,
  "czesci-1.0": partSchema,
  "analysis-1.0": analysisSchema,
  "backup-1.0": backupSchema,
})) {
  writeFileSync(
    new URL(
      `../../docs/aktywnosc/formaty/${name}.schema.json`,
      import.meta.url,
    ),
    JSON.stringify(
      z.toJSONSchema(schema, { unrepresentable: "any" }),
      null,
      2,
    ) + "\n",
  );
}
