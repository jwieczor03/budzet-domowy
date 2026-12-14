import test from "node:test";
import assert from "node:assert/strict";
import {
  readShoppingQueue,
  shoppingDepartments,
  shoppingKey,
  shoppingStoragePrefix,
  syncShoppingOperation,
} from "../src/activity-shopping.ts";

const operation = {
  operationId: "shopping-change",
  action: {
    type: "shopping",
    week: "2026-12-13",
    ingredientId: "borowki",
    unit: "g",
    checked: false,
  },
};

test("zakupy grupują świeże, przetworzone i mrożone produkty według trasy", () => {
  const names = [
    "Nieznany składnik",
    "Borówki mrożone",
    "Płatki owsiane",
    "Pomidory z puszki",
    "Żółty ser",
    "Pierś z kurczaka",
    "Chleb żytni",
    "Borówki",
    "Awokado",
  ];
  const items = names.map((name) => ({ id: name, name, amount: 1, unit: "g" }));
  assert.deepEqual(
    shoppingDepartments(items).map(({ items }) =>
      items.map(({ name }) => name),
    ),
    [
      ["Awokado", "Borówki"],
      ["Chleb żytni"],
      ["Pierś z kurczaka"],
      ["Żółty ser"],
      ["Płatki owsiane", "Pomidory z puszki"],
      ["Borówki mrożone"],
      ["Nieznany składnik"],
    ],
  );
});

test("lokalne odznaczenie przetrwa ponowny odczyt i dotyczy właściwego tygodnia i jednostki", () => {
  const { week, ingredientId, unit } = operation.action;
  const key = shoppingKey(week, ingredientId, unit);
  const values = new Map([
    [shoppingStoragePrefix + key, JSON.stringify(operation)],
    ["activity-pending-v1", "[]"],
  ]);
  const storage = {
    length: values.size,
    key: (index) => [...values.keys()][index],
    getItem: (key) => values.get(key) ?? null,
  };
  const pending = readShoppingQueue(storage);
  assert.equal(pending.get(key).action.checked, false);
  assert.equal(
    pending.has(shoppingKey("2026-12-20", ingredientId, unit)),
    false,
  );
  assert.equal(pending.has(shoppingKey(week, ingredientId, "kg")), false);
});

test("synchronizacja po konflikcie używa aktualnej rewizji i zachowuje identyfikator operacji", async () => {
  const sent = [];
  const snapshot = { revision: 5, state: {} };
  const result = await syncShoppingOperation(
    operation,
    2,
    () => true,
    async () => ({ revision: 4 }),
    async (_url, request) => {
      sent.push(JSON.parse(request.body));
      return sent.length === 1
        ? Response.json({ code: "CONFLICT" }, { status: 409 })
        : Response.json(snapshot);
    },
  );
  assert.deepEqual(sent, [
    { ...operation, revision: 2 },
    { ...operation, revision: 4 },
  ]);
  assert.deepEqual(result, snapshot);
});

test("synchronizacja po konflikcie pomija odhaczenie zastąpione nowszym kliknięciem", async () => {
  let current = true;
  let sent = 0;
  const result = await syncShoppingOperation(
    operation,
    2,
    () => current,
    async () => {
      current = false;
      return { revision: 4 };
    },
    async () => {
      sent++;
      return Response.json({ code: "CONFLICT" }, { status: 409 });
    },
  );
  assert.equal(sent, 1);
  assert.equal(result, undefined);
});
