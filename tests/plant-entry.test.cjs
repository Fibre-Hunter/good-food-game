const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const test = require("node:test");
const vm = require("node:vm");

const html = fs.readFileSync(path.join(__dirname, "..", "index.html"), "utf8");
const inlineScript = html.match(/<script>([\s\S]*?)<\/script>/);
assert.ok(inlineScript, "standalone app should contain its script");
const appModule = { exports: {} };
vm.runInNewContext(inlineScript[1], { module: appModule });

const {
  canonicalPlantName,
  parsePlantEntries,
  parsePlantEntriesPreservingAliases,
  foodGroupForPlant,
  mondayKey,
  uniquePlantsForWeek,
  qualifyingPlantsForWeek,
  foundationGroupCount,
  currentBadgeDates,
  BUILTIN_PLANTS,
  findFood,
  findFoodForState,
  createBackupSnapshot,
  normalizeState,
  ensureUnclassifiedFoods,
  STORAGE_KEY,
  LEGACY_STORAGE_KEY
} = appModule.exports;
const plain = value => JSON.parse(JSON.stringify(value));

test("shows Plant Quest branding with the British English locale", () => {
  assert.match(html, /<html lang="en-GB">/);
  assert.match(html, /<title>Plant Quest — Your weekly plant-diversity challenge<\/title>/);
  assert.match(html, /<span>Plant Quest<\/span><span class="brand-subtitle">Your weekly plant-diversity challenge<\/span>/);
  assert.match(html, /plant-quest-backup-/);
});

test("parses comma-separated ingredients and ignores case and extra spaces", () => {
  assert.deepEqual(plain(parsePlantEntries("  Oats, flaxseed,   CHIA, Walnuts, blueberries ")), [
    "oats", "flaxseed", "chia", "walnuts", "blueberries"
  ]);
});

test("deduplicates repeated names and recognizes common plant variations", () => {
  assert.deepEqual(plain(parsePlantEntries(
    "Flaxseed, ground flaxseed, Ground  Flax Seed, flax seeds, CHIA, chia seeds, WALNUT, walnuts"
  )), ["flaxseed", "chia", "walnuts"]);
  assert.equal(canonicalPlantName("  OATS  "), "oats");
});

test("recognizes common singulars and plurals without adding duplicate diversity", () => {
  const logged = parsePlantEntriesPreservingAliases("tomato, tomatoes, plum, plums");
  assert.equal(logged.length, 4);
  assert.equal(uniquePlantsForWeek({ "2026-12-21": logged }, "2026-12-21").size, 2);
  assert.equal(canonicalPlantName("tomatoes"), canonicalPlantName("tomato"));
  assert.equal(findFood("plum").id, findFood("plums").id);
});

test("singular and plural lookup applies to custom foods while retaining manual aliases", () => {
  const state = normalizeState({
    version: 2,
    days: { "2026-12-21": ["soursop", "soursops", "guanabana"] },
    library: {
      customFoods: [{
        id: "soursop", name: "Soursop", group: "fruit", parentId: "", variety: "",
        aliases: ["guanabana"], status: "counts", tags: [], source: "user-created"
      }],
      overrides: {}
    },
    achievements: {}
  });
  assert.equal(findFoodForState("soursops", state).id, "soursop");
  assert.equal(findFoodForState("guanabana", state).id, "soursop");
  assert.equal(qualifyingPlantsForWeek("2026-12-21", state).size, 1);
});

test("accepts more than 30 different free-text plant names", () => {
  const names = Array.from({ length: 45 }, (_, index) => `plant ${index + 1}`).join(", ");
  const parsed = parsePlantEntries(names);
  assert.equal(parsed.length, 45);
  assert.equal(new Set(parsed).size, 45);
});

test("counts a plant only once within a Monday-based week", () => {
  const state = normalizeState({
    version: 1,
    days: {
      "2026-12-21": ["Oats", "ground flaxseed"],
      "2026-12-27": [" oats ", "flaxseed", "chia"],
      "2026-12-28": ["oats"]
    }
  });
  assert.equal(mondayKey("2026-12-27"), "2026-12-21");
  assert.equal(uniquePlantsForWeek(state.days, "2026-12-21").size, 3);
  assert.equal(uniquePlantsForWeek(state.days, "2026-12-28").size, 1);
});

test("keeps older saved plant IDs readable and retains their weekly progress", () => {
  const migrated = normalizeState({
    version: 1,
    days: { "2026-12-23": ["bell-pepper", "brown-rice", "black-beans"] }
  });
  assert.deepEqual(plain(migrated.days["2026-12-23"]), ["bell pepper", "brown rice", "black beans"]);
  assert.equal(uniquePlantsForWeek(migrated.days, "2026-12-21").size, 3);
});

test("maps free-text ingredients into Fibre Foundations food groups", () => {
  assert.deepEqual(plain([
    foodGroupForPlant("oats"),
    foodGroupForPlant("blueberries"),
    foodGroupForPlant("ground flaxseed"),
    foodGroupForPlant("walnuts"),
    foodGroupForPlant("a plant not in the group guide")
  ]), ["wholegrain", "fruit", "pulse", "pulse", null]);
});

test("keeps alias spellings in the log while resolving shared and variety identities", () => {
  const entries = parsePlantEntriesPreservingAliases(
    "Raisin, grape, linseed, flaxseed, red pepper, roasted red pepper, yellow pepper"
  );
  assert.equal(entries.length, 7);
  const week = uniquePlantsForWeek({ "2026-12-21": entries }, "2026-12-21");
  assert.equal(week.size, 4);
  assert.equal(findFood("raw red pepper").id, "red-pepper");
  assert.equal(findFood("chopped red pepper").id, "red-pepper");
  assert.equal(findFood("red cabbage").id, "red-cabbage");
  assert.equal(findFood("white cabbage").id, "white-cabbage");
  assert.equal(findFood("purple carrot").id, "purple-carrot");
  assert.equal(findFood("green pepper").id, "green-pepper");
  assert.equal(findFood("yellow carrot").id, "yellow-carrot");
  assert.equal(findFood("savoy cabbage").id, "savoy-cabbage");
  assert.equal(findFood("sultana").id, "grapes");
  assert.equal(findFood("dried grape").id, "grapes");
});

test("scores qualifying, excluded, and unclassified foods separately", () => {
  const state = normalizeState({
    version: 2,
    days: {
      "2026-12-21": [
        "red pepper", "red capsicum", "white basmati rice", "white potato", "iceberg lettuce", "unknown root"
      ]
    },
    library: { customFoods: [], overrides: {} },
    achievements: {}
  });
  ensureUnclassifiedFoods(state);
  assert.equal(qualifyingPlantsForWeek("2026-12-21", state).size, 1);
  assert.equal(state.library.customFoods[0].name, "Unknown Root");

  const taught = plain(state);
  taught.library.customFoods[0].group = "fruit";
  taught.library.customFoods[0].status = "counts";
  assert.equal(qualifyingPlantsForWeek("2026-12-21", taught).size, 2);
  assert.equal(currentBadgeDates(taught)["plants-10"], undefined);
});

test("Fibre Foundations combines fruit and vegetables and ignores unclassified foods", () => {
  const state = normalizeState({
    version: 2,
    days: {
      "2026-12-21": ["oats", "chickpeas", "walnuts", "apple", "tomato", "waiting food"]
    },
    library: {
      customFoods: [{
        id: "waiting-food", name: "Waiting Food", group: "unclassified", parentId: "", variety: "",
        aliases: [], status: "unclassified", tags: [], source: "user-created"
      }],
      overrides: {}
    },
    achievements: {}
  });
  assert.equal(foundationGroupCount("2026-12-21", state), 4);
  const withoutNuts = plain(state);
  withoutNuts.days["2026-12-21"] = ["oats", "chickpeas", "apple", "tomato", "waiting food"];
  assert.equal(foundationGroupCount("2026-12-21", withoutNuts), 3);
});

test("Version 1 migration copies logs and leaves the legacy storage value untouched", () => {
  const legacy = JSON.stringify({
    version: 1,
    days: { "2026-12-23": ["brown-rice", "a plant not in the guide"] }
  });
  const values = new Map([[LEGACY_STORAGE_KEY, legacy]]);
  const sandboxModule = { exports: {} };
  vm.runInNewContext(inlineScript[1], {
    module: sandboxModule,
    localStorage: {
      getItem: key => values.get(key) ?? null,
      setItem: (key, value) => values.set(key, value)
    }
  });
  const migrated = JSON.parse(values.get(STORAGE_KEY));
  assert.deepEqual(plain(migrated.days["2026-12-23"]), ["brown rice", "a plant not in the guide"]);
  assert.equal(migrated.library.customFoods[0].status, "unclassified");
  assert.equal(values.get(LEGACY_STORAGE_KEY), legacy);
});

test("rejects malformed Version 2 backups without accepting invalid library records", () => {
  assert.throws(() => normalizeState({
    version: 2, days: { "2026-12-21": ["oats"] },
    library: { customFoods: [{ id: "bad id" }], overrides: {} }, achievements: {}
  }), /invalid food record/i);
});

test("built-in library exceeds 200 foods and includes the required international ingredients", () => {
  assert.ok(BUILTIN_PLANTS.length >= 200);
  for (const name of ["Freekeh", "Bulgur", "Quinoa", "Chickpeas", "Black beans", "Mung beans", "Edamame", "Coriander", "Turmeric", "Cumin", "Sesame seeds"]) {
    assert.ok(BUILTIN_PLANTS.some(food => food.name.toLowerCase() === name.toLowerCase()), `${name} should be included`);
  }
});

test("historical milestone badges remain saved while classification changes recalculate current scores", () => {
  const state = normalizeState({
    version: 2,
    days: { "2026-12-21": ["apple", "banana", "orange", "pear", "mango", "broccoli", "beetroot", "kale", "spinach", "oats"] },
    library: { customFoods: [], overrides: {} },
    achievements: {}
  });
  assert.equal(qualifyingPlantsForWeek("2026-12-21", state).size, 10);
  const historical = currentBadgeDates(state);
  assert.equal(historical["plants-10"], "2026-12-21");

  const corrected = plain(state);
  corrected.library.overrides.pear = {
    id: "pear", name: "Pear", group: "fruit", parentId: "", variety: "", aliases: [],
    status: "counts", tags: [], source: "built-in", aliasTo: "apple"
  };
  assert.equal(qualifyingPlantsForWeek("2026-12-21", corrected).size, 9);
  assert.equal(currentBadgeDates(corrected)["plants-10"], undefined);
  assert.equal({ ...historical, ...currentBadgeDates(corrected) }["plants-10"], "2026-12-21");
});

test("qualifying milestones reach 10, 20, and 30 and start over on Monday", () => {
  const plants = BUILTIN_PLANTS.filter(food => food.status === "counts").slice(0, 30).map(food => food.name);
  const state = normalizeState({
    version: 2,
    days: { "2026-12-21": plants, "2026-12-28": plants.slice(0, 9) },
    library: { customFoods: [], overrides: {} }, achievements: {}
  });
  assert.equal(qualifyingPlantsForWeek("2026-12-21", state).size, 30);
  assert.equal(qualifyingPlantsForWeek("2026-12-28", state).size, 9);
  const badges = currentBadgeDates(state);
  assert.equal(badges["plants-10"], "2026-12-21");
  assert.equal(badges["plants-20"], "2026-12-21");
  assert.equal(badges["plants-30"], "2026-12-21");
});

test("removed aliases leave previously logged names available for classification", () => {
  const state = normalizeState({
    version: 2,
    days: { "2026-12-21": ["raisin"] },
    library: {
      customFoods: [],
      overrides: {
        grapes: {
          id: "grapes", name: "Grapes", group: "fruit", parentId: "", variety: "",
          aliases: [], status: "counts", tags: [], source: "built-in"
        }
      }
    },
    achievements: {}
  });
  ensureUnclassifiedFoods(state);
  assert.equal(state.library.customFoods[0].name, "Raisin");
  assert.equal(state.library.customFoods[0].status, "unclassified");
});

test("Version 2 backups retain food changes, logs, achievements, streaks and recalculated history", () => {
  const state = normalizeState({
    version: 2,
    days: { "2026-12-21": ["grape", "raisin", "new leaf"] },
    library: {
      customFoods: [{
        id: "new-leaf", name: "New Leaf", group: "vegetables", parentId: "lettuce", variety: "Green",
        aliases: ["leafy mystery"], status: "excluded", tags: ["user-added"],
        source: "user-created"
      }],
      overrides: {
        grapes: {
          id: "grapes", name: "Grapes", group: "fruit", parentId: "", variety: "",
          aliases: ["grape", "raisin"], status: "counts", tags: ["corrected"],
          source: "built-in"
        }
      }
    },
    achievements: { "streak-3": "2026-12-21" }
  });
  const backup = createBackupSnapshot(state);
  const restored = normalizeState(backup);
  assert.deepEqual(plain(restored.days), plain(state.days));
  assert.deepEqual(plain(restored.library), plain(state.library));
  assert.deepEqual(plain(restored.achievements), plain(state.achievements));
  assert.equal(backup.weeklyHistory["2026-12-21"], 1);
  assert.equal(backup.streaks.best, 1);
  assert.equal(backup.personalBests.qualifyingPlants, 1);
});

test("rejects corrupt derived backup data rather than restoring partially", () => {
  const base = {
    app: "The Good Food Game", version: 2, days: {},
    library: { customFoods: [], overrides: {} }, achievements: {},
    weeklyHistory: { "2026-12-22": -1 }
  };
  assert.throws(() => normalizeState(base), /invalid weekly history/i);
});
