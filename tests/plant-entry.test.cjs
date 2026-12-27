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
  foodGroupForPlant,
  mondayKey,
  uniquePlantsForWeek,
  normalizeState
} = appModule.exports;
const plain = value => JSON.parse(JSON.stringify(value));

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
