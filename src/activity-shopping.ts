type Ingredient = {
  id: string;
  name: string;
  amount: number;
  unit: string;
};

// Match frozen and shelf-stable variants before their fresh counterparts.
const departments: [string, RegExp][] = [
  ["Mrożonki", /\b(mrozon\w*|mrozk\w*|lody|paluszki rybne)\b/],
  [
    "Produkty suche i przetwory",
    /\b(puszk\w*|konserw\w*|susz\w*|kiszon\w*|marynowan\w*|passat\w*|przecier\w*|koncentrat\w*|dzem\w*|sos\w*|oliwa|olej\w*|ocet|bulion\w*|platki|kasza|ryz|makaron\w*|maka|orzech\w*|migdal\w*|pestki|nasiona|siemie|miod|cukier|sol|pieprz|przypraw\w*|cynamon|oregano|kurkum\w*|chia|kakao|panierk\w*|bulka tarta|nerkow\w*|pistacj\w*|curry|papryka\b.*\bmielona|granulowan\w*|mleko (?:kokosowe|w proszku)|soczewic\w*|ciecierzyc\w*)\b/,
  ],
  ["Napoje", /\b(woda|sok\w*|napoj\w*|kawa|herbat\w*|cola)\b/],
  [
    "Pieczywo",
    /\b(chleb\w*|bulk\w*|bagiet\w*|kajzer\w*|tortill\w*|pita|pieczyw\w*|tost\w*|rogal\w*)\b/,
  ],
  [
    "Mięso, ryby i wędliny",
    /\b(kurcz\w*|indyk\w*|wolow\w*|wieprz\w*|mieso|piers|schab\w*|szynk\w*|kielbas\w*|boczek|losos\w*|dorsz\w*|tunczyk\w*|mintaj\w*|pstrag\w*|makrel\w*|sardyn\w*|krewetk\w*|filet\w*|wedlin\w*)\b/,
  ],
  [
    "Nabiał, jajka i produkty chłodzone",
    /\b(mleko|jaj\w*|jogurt\w*|skyr\w*|kefir\w*|maslank\w*|twarog\w*|twaroz\w*|serek\w*|serk\w*|ser\b|sery|mozzarell\w*|feta|parmezan\w*|cheddar\w*|maslo|smietan\w*|tofu|hummus\w*|ricott\w*)\b/,
  ],
  [
    "Warzywa, owoce i świeże zioła",
    /\b(jabl\w*|banan\w*|gruszk\w*|pomarancz\w*|cytryn\w*|limonk\w*|kiwi|awokado|borow\w*|truskaw\w*|malin\w*|mango|ananas\w*|winogron\w*|brzoskwin\w*|mandaryn\w*|jagod\w*|sliwk\w*|arbuz\w*|melon\w*|pomidor\w*|ogor\w*|papryk\w*|marchew\w*|marchwi\w*|cebula|cebul\w*|czosnek|czosnk\w*|ziemniak\w*|batat\w*|salat\w*|rukol\w*|szpinak\w*|brokul\w*|kalafior\w*|cukini\w*|baklazan\w*|pieczar\w*|boczniak\w*|kapust\w*|burak\w*|seler\w*|por|pietrusz\w*|kop(?:e|r)\w*|szczypior\w*|imbir\w*|rzodkiew\w*|dyni\w*|fasolk\w*|groszek|kukurydz\w*|bazyl\w*|kolendr\w*|miet\w*)\b/,
  ],
  [
    "Przekąski i słodycze",
    /\b(czekolad\w*|baton\w*|chips\w*|ciastk\w*|krakers\w*|wafl\w*)\b/,
  ],
];

// A typical route from fresh produce to the freezers.
const route = [
  "Warzywa, owoce i świeże zioła",
  "Pieczywo",
  "Mięso, ryby i wędliny",
  "Nabiał, jajka i produkty chłodzone",
  "Produkty suche i przetwory",
  "Przekąski i słodycze",
  "Napoje",
  "Mrożonki",
  "Pozostałe",
];

export function shoppingDepartments(items: Iterable<Ingredient>) {
  const groups = new Map<string, Ingredient[]>();
  for (const item of items) {
    const name = item.name
      .toLocaleLowerCase("pl")
      .normalize("NFD")
      .replace(/\p{M}/gu, "")
      .replace(/ł/g, "l");
    const department =
      departments.find(([, pattern]) => pattern.test(name))?.[0] ?? "Pozostałe";
    const group = groups.get(department) ?? [];
    group.push(item);
    groups.set(department, group);
  }
  return route.flatMap((department) => {
    const group = groups.get(department);
    return group
      ? [
          {
            department,
            items: group.sort((a, b) => a.name.localeCompare(b.name, "pl")),
          },
        ]
      : [];
  });
}

export type ShoppingAction = {
  type: "shopping";
  week: string;
  ingredientId: string;
  unit: string;
  checked: boolean;
};

export type ShoppingOperation = {
  operationId: string;
  action: ShoppingAction;
};

export const shoppingStoragePrefix = "activity-shopping-pending-v1:";

export function shoppingKey(week: string, ingredientId: string, unit: string) {
  return JSON.stringify([week, ingredientId, unit]);
}

export function readShoppingQueue(storage: Storage) {
  const queue = new Map<string, ShoppingOperation>();
  for (let i = 0; i < storage.length; i++) {
    const key = storage.key(i);
    if (!key?.startsWith(shoppingStoragePrefix)) continue;
    try {
      const entry = JSON.parse(storage.getItem(key) ?? "null");
      if (entry?.operationId && entry.action?.type === "shopping")
        queue.set(key.slice(shoppingStoragePrefix.length), entry);
    } catch {
      // Ignore an invalid entry so it cannot block other items.
    }
  }
  return queue;
}

export async function syncShoppingOperation<
  Snapshot extends { revision: number },
>(
  operation: ShoppingOperation,
  revision: number,
  isCurrent: () => boolean,
  refresh: () => Promise<Snapshot>,
  request = fetch,
): Promise<Snapshot | undefined> {
  for (let attempt = 0; attempt < 2 && isCurrent(); attempt++) {
    const response = await request("/api/activity/actions", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-Activity-Request": "1",
      },
      body: JSON.stringify({ ...operation, revision }),
      signal: AbortSignal.timeout(7000),
    });
    if (
      response.redirected ||
      !response.headers.get("Content-Type")?.includes("application/json")
    )
      throw Error(
        "Połącz się z aplikacją i zaloguj ponownie, jeśli sesja wygasła.",
      );
    const data = await response.json();
    if (response.ok) return data;
    if (response.status !== 409 || data.code !== "CONFLICT" || attempt > 0)
      throw Error(data.error || "Nie udało się zsynchronizować zakupów.");
    revision = (await refresh()).revision;
  }
}
