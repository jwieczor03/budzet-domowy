import { test } from "node:test";
import assert from "node:assert/strict";
import { emptyActivity, applyActivityAction } from "../server/activity.mjs";
import { exportActivityBackup } from "../server/activity-backup.mjs";
test("osobna kopia przywraca wyłącznie stan Aktywności i odrzuca złą strukturę", () => {
  let source = applyActivityAction(
    emptyActivity(),
    { type: "measurement", date: "2027-01-01", weight: 80, fat: null },
    "2027-01-01",
  );
  const backup = exportActivityBackup(source);
  const restored = applyActivityAction(
    emptyActivity(),
    { type: "restoreBackup", backup },
    "2027-01-01",
  );
  assert.equal(restored.measurements[0].weight, 80);
  const broken = structuredClone(backup);
  broken.state.entries.push({ id: "invalid" });
  assert.throws(() =>
    applyActivityAction(
      emptyActivity(),
      { type: "restoreBackup", backup: broken },
      "2027-01-01",
    ),
  );
});
