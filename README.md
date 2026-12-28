# Plant Quest

Your weekly plant-diversity challenge.

A standalone, mobile-friendly plant-diversity tracker. Log comma-separated foods; the built-in plant library recognises common foods, aliases, and varieties, while unfamiliar foods wait in **My Plant Library** until classified. Weekly qualifying scores, daily streaks, achievements, and personal bests are calculated locally in the browser.

The approximately 200 built-in foods and counting statuses are editable game rules, not a medical database or a reproduction of any proprietary scoring method. The app has no external data, scripts, accounts, or network services. Open `index.html` in a browser. Version 2 uses a separate localStorage key and copies Version 1 logs into it on first launch without changing the original Version 1 data. Download a JSON backup regularly; clearing browser data can erase local progress.

The compact dashboard shows weekly qualifying plants, daily streaks, badges, and a garden that grows at 5, 10, 20, and 30 plants. Logged foods awaiting classification have a one-click shortcut; the searchable, editable food library stays collapsed until opened. Backup reminders appear inline after seven days and can be snoozed for three days. JSON backup compatibility is unchanged.

Run the food library, scoring, migration, and backup validation tests with:

```sh
node --test tests/plant-entry.test.cjs
```