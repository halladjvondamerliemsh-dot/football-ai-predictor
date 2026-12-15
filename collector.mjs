// Collecteur Football AI Predictor – Node 18+, aucune dépendance.
// Produit data/today.json à partir d'API-Football (api-sports.io).
// Coût : 2 requêtes (hier + aujourd'hui) + 1 requête par championnat joué aujourd'hui.
import { writeFileSync, mkdirSync } from "node:fs";

const KEY = process.env.API_FOOTBALL_KEY;
if (!KEY) { console.error("API_FOOTBALL_KEY manquante"); process.exit(1); }
const BASE = "https://v3.football.api-sports.io";
const MAX = Number(process.env.MAX_REQUESTS) || 90;                 // plan gratuit : 100/jour
const ONLY = (process.env.LEAGUES || "").split(",").filter(Boolean).map(Number); // vide = tous
let used = 0;

async function api(path) {
  if (used >= MAX) throw new Error("budget de requêtes atteint");
  used++;
  const r = await fetch(BASE + path, { headers: { "x-apisports-key": KEY } });
  if (!r.ok) throw new Error("HTTP " + r.status);
  const j = await r.json();
  const n = j.errors && (Array.isArray(j.errors) ? j.errors.length : Object.keys(j.errors).length);
  if (n) throw new Error(JSON.stringify(j.errors));
  return j.response;
}

const day = (d) => d.toISOString().slice(0, 10);
const now = new Date();
const today = day(now), yesterday = day(new Date(now - 864e5));
const num = (v) => (typeof v === "number" ? v : null);

// Buts par mi-temps (temps réglementaire). null si l'API ne fournit pas les scores à la mi-temps.
function halves(f) {
  const h1 = num(f.score.halftime.home), a1 = num(f.score.halftime.away);
  const hf = num(f.score.fulltime.home), af = num(f.score.fulltime.away);
  if ([h1, a1, hf, af].includes(null)) return null;
  return { h1, a1, h2: hf - h1, a2: af - a1 };
}

const skipped = [], results = [];
let todayFx = [];
for (const d of [yesterday, today]) {
  try {
    const list = await api("/fixtures?date=" + d);
    if (d === today) todayFx = list;
    for (const f of list) {
      if (f.fixture.status.short !== "FT") continue;
      const s = halves(f);
      if (s) results.push({ fid: f.fixture.id, ...s });
    }
  } catch (e) {
    if (d === today) { console.error("Matchs du jour indisponibles :", e.message); process.exit(1); } // l'ancien fichier reste en place
    skipped.push({ league: "résultats " + d, reason: e.message });
  }
}

const upcoming = todayFx.filter((f) => f.fixture.status.short === "NS" && (!ONLY.length || ONLY.includes(f.league.id)));
const leagues = new Map();
for (const f of upcoming) leagues.set(f.league.id + "-" + f.league.season, { id: f.league.id, season: f.league.season, name: f.league.name });

const hist = new Map(), okLeagues = new Set();
const push = (id, x) => { if (!hist.has(id)) hist.set(id, []); hist.get(id).push(x); };

for (const [key, L] of leagues) {
  try {
    for (const f of await api(`/fixtures?league=${L.id}&season=${L.season}`)) {
      if (f.fixture.status.short !== "FT") continue;
      const s = halves(f);
      if (!s) continue;
      const b = { id: f.fixture.id, d: f.fixture.date.slice(0, 10), t: f.fixture.timestamp };
      push(f.teams.home.id, { ...b, v: "H", gf1: s.h1, ga1: s.a1, gf2: s.h2, ga2: s.a2 });
      push(f.teams.away.id, { ...b, v: "A", gf1: s.a1, ga1: s.h1, gf2: s.a2, ga2: s.h2 });
    }
    okLeagues.add(key);
  } catch (e) { skipped.push({ league: L.name, reason: e.message }); }
}

const last = (id) => (hist.get(id) || []).sort((x, y) => y.t - x.t).slice(0, 10).map(({ t, ...x }) => x);
const matches = upcoming
  .filter((f) => okLeagues.has(f.league.id + "-" + f.league.season))
  .map((f) => ({
    fid: f.fixture.id,
    league: f.league.country + " – " + f.league.name,
    kickoff: f.fixture.date,
    h: { id: f.teams.home.id, name: f.teams.home.name, last: last(f.teams.home.id) },
    a: { id: f.teams.away.id, name: f.teams.away.name, last: last(f.teams.away.id) },
  }));

mkdirSync("data", { recursive: true });
writeFileSync("data/today.json", JSON.stringify({
  source: "API-Football v3 (api-sports.io)", generated: now.toISOString(), date: today,
  requestsUsed: used, skipped, matches, results,
}));
console.log(`OK : ${matches.length} matchs, ${results.length} résultats, ${used} requêtes, ${skipped.length} ignoré(s)`);
