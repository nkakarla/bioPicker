// BioPicker — the mood board: curated public-domain pictures people tap to show the feel they want.
// Copyright (c) 2026 EPerf
import fs from "node:fs";
import path from "node:path";
import { ROOT } from "./util.js";

// public/moodboard/tiles.json: [{ id, label, group, words: [], occasions: [], file, credit: { title, date, artist, url } }]
const FILE = path.join(ROOT, "public", "moodboard", "tiles.json");
let tiles = [];
try {
  tiles = JSON.parse(fs.readFileSync(FILE, "utf8"));
} catch (e) {
  console.warn("[moodboard] no curated tiles:", e.message);
}
export const allTiles = () => tiles;
export const tileById = (id) => tiles.find((t) => t.id === id) || null;

/**
 * A set of `size` pictures to choose from: tiles that suit the occasion first, but at most a few from each group,
 * so the set always spans different feelings. `round` > 0 gives a fresh set leaning toward the groups already liked.
 */
export function moodSet(occasion = "", { size = 15, liked = [], round = 0 } = {}) {
  const likedGroups = new Set(liked.map((id) => tileById(id)?.group).filter(Boolean));
  const seen = new Set(liked);
  const score = (t) =>
    (occasion && t.occasions.includes(occasion) ? 2 : 0) + (likedGroups.has(t.group) ? 3 : 0) + Math.random() * (round ? 2.5 : 1.5);
  const ranked = tiles.filter((t) => !(round && seen.has(t.id))).map((t) => [score(t), t]).sort((a, b) => b[0] - a[0]).map((x) => x[1]);
  const perGroup = {};
  const cap = round && likedGroups.size ? 4 : 2;
  const out = [];
  for (const t of ranked) {
    if (out.length >= size) break;
    if ((perGroup[t.group] || 0) >= cap) continue;
    perGroup[t.group] = (perGroup[t.group] || 0) + 1;
    out.push(t);
  }
  for (const t of ranked) if (out.length < size && !out.includes(t)) out.push(t);
  return out;
}
