# The Good Food Game

A standalone, mobile-friendly plant-diversity tracker. Enter comma-separated plant ingredients; the app normalizes names, counts each unique plant once per Monday-based week, and keeps daily streaks, badges, personal bests, and JSON backups in this browser.

No install or external service is required. Open `index.html` in a browser.

Run the built-in free-text and duplicate-handling tests with:

```sh
node --test tests/plant-entry.test.cjs
```