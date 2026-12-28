# The Good Food Game

A standalone, mobile-friendly plant-diversity tracker. Log comma-separated foods; the built-in plant library recognises common foods, aliases, and varieties, while unfamiliar foods wait in **My Plant Library** until classified. Weekly qualifying scores, daily streaks, achievements, and personal bests are calculated locally in the browser.

The approximately 200 built-in foods and counting statuses are editable game rules, not a medical database or a reproduction of any proprietary scoring method. The app has no external data, scripts, accounts, or network services. Open `index.html` in a browser. Version 2 uses a separate localStorage key and copies Version 1 logs into it on first launch without changing the original Version 1 data. Download a JSON backup regularly; clearing browser data can erase local progress.

Run the food library, scoring, migration, and backup validation tests with:

```sh
node --test tests/plant-entry.test.cjs
```