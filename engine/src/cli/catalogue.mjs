#!/usr/bin/env node
// Categorise every episode: node src/cli/catalogue.mjs  ->  output/catalogue.csv + output/catalogue.json
import { writeCatalogue } from "../pipeline/tags.mjs";
const rows = writeCatalogue();
for (const r of rows) console.log(`${String(r.episode).padStart(2)}  ${r.title.padEnd(20)} ${r.cast.padEnd(32)} A${r.absurdity ?? "?"} D${r.darkness ?? "?"}  ${r.mechanism.padEnd(22)} ${r.dynamic}`);
console.log(`✔ ${rows.length} episodes -> output/catalogue.csv, output/catalogue.json`);
