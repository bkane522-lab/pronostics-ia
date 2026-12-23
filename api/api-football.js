// Client pour football-data.org (https://www.football-data.org/).
// La clé n'est JAMAIS écrite ici : elle est lue depuis process.env.FOOTBALL_DATA_KEY
// (variable d'environnement Vercel), donc jamais présente dans le code GitHub.
//
// (Le fichier s'appelle encore "api-football.js" pour éviter de renommer et
// re-référencer un fichier sur GitHub, mais il parle bien à football-data.org.)

const API_BASE = "https://api.football-data.org/v4";

// Cache mémoire très simple : vit tant que l'instance serverless reste "chaude".
const CACHE = new Map();
const IN_FLIGHT = new Map();
let cooldownUntil = 0;
const CACHE_TTL_MS = 5 * 60 * 1000; // 5 minutes

function cacheGet(key) {
  const hit = CACHE.get(key);
  if (!hit) return null;
  if (Date.now() - hit.time > CACHE_TTL_MS) { CACHE.delete(key); return null; }
  return hit.value;
}
function cacheSet(key, value) {
  CACHE.set(key, { value, time: Date.now() });
}

async function footballDataFetch(path) {
  const apiKey = process.env.FOOTBALL_DATA_KEY;
  if (!apiKey) {
    const err = new Error("FOOTBALL_DATA_KEY absente. Ajoute-la dans Vercel > Settings > Environment Variables.");
    err.code = "NO_API_KEY";
    throw err;
  }
  const url = API_BASE + path;
  const cached = cacheGet(url);
  if (cached) return cached;

  if(IN_FLIGHT.has(url))return IN_FLIGHT.get(url);
  if(Date.now()<cooldownUntil){const error=new Error('Fournisseur temporairement limité. Réessaie dans un instant.');error.code='HTTP_429';throw error;}
  const pending=(async()=>{
  let res;
  try {
    res = await fetch(url, { headers: { "X-Auth-Token": apiKey }, signal: AbortSignal.timeout(10000) });
  } catch (e) {
    const err = new Error("Impossible de joindre football-data.org (réseau).");
    err.code = "NETWORK_ERROR";
    throw err;
  }
  if (!res.ok) {
    if(res.status===429){
      const retry=res.headers&&res.headers.get('retry-after');
      const seconds=retry!==null&&retry!==undefined&&/^\d+$/.test(retry)?Number(retry):30;
      cooldownUntil=Date.now()+Math.max(1000,Math.min(120000,seconds*1000));
    }
    let detail = "";
    try { const body = await res.json(); detail = body && body.message ? " : " + body.message : ""; } catch (e) {}
    const err = new Error("Erreur football-data.org (HTTP " + res.status + ")" + detail);
    err.code = "HTTP_" + res.status;
    throw err;
  }
  const json = await res.json();
  if(!json||typeof json!=='object'||Array.isArray(json))throw new Error('Réponse fournisseur invalide');
  json.retrievedAt = new Date().toISOString();
  cacheSet(url, json);
  return json;
  })();
  IN_FLIGHT.set(url,pending);
  try{return await pending;}finally{IN_FLIGHT.delete(url);}
}

function statusToLabel(status) {
  if (status === "FINISHED") return "Terminé";
  if (status === "SCHEDULED" || status === "TIMED") return "À venir";
  if (status === "IN_PLAY" || status === "PAUSED") return "En cours";
  if (status === "POSTPONED") return "Reporté";
  if (status === "SUSPENDED" || status === "CANCELLED") return "Annulé";
  return status || "À venir";
}

function mapFixtureRow(m) {
  const date = m.utcDate || "";
  const round = m.matchday ? "Journée " + m.matchday : "";
  const home = m.homeTeam && (m.homeTeam.shortName || m.homeTeam.name) ? (m.homeTeam.shortName || m.homeTeam.name) : "?";
  const away = m.awayTeam && (m.awayTeam.shortName || m.awayTeam.name) ? (m.awayTeam.shortName || m.awayTeam.name) : "?";
  const homeCrest = m.homeTeam && m.homeTeam.crest ? m.homeTeam.crest : "";
  const awayCrest = m.awayTeam && m.awayTeam.crest ? m.awayTeam.crest : "";
  const status = m.status || "";
  const hg = m.score && m.score.fullTime ? m.score.fullTime.home : null;
  const ag = m.score && m.score.fullTime ? m.score.fullTime.away : null;
  const finished = status === "FINISHED";
  return { id: m.id, date, round, home, away, homeCrest, awayCrest, status, hg, ag, finished,
    duration: m.score && m.score.duration,
    regularHg: m.score && m.score.regularTime ? m.score.regularTime.home : null,
    regularAg: m.score && m.score.regularTime ? m.score.regularTime.away : null };
}

async function getSeasonFixtures(leagueCode) {
  // Pas de paramètre "season" : football-data.org renvoie la saison en
  // cours par défaut sur cet endpoint, ce qui règle le blocage qu'on avait
  // avec API-Football (accès saison en cours = payant chez eux).
  const json = await footballDataFetch("/competitions/" + leagueCode + "/matches");
  const fixtures = (json.matches || []).map(mapFixtureRow);
  fixtures.retrievedAt = json.retrievedAt;
  fixtures.competitionLabel=json.competition&&json.competition.name||null;
  return fixtures;
}

// One shared date-window request for the home overview, not one season per league.
async function getGlobalFixtures(period){
 const json=await footballDataFetch('/matches?dateFrom='+encodeURIComponent(period.date_from)+'&dateTo='+encodeURIComponent(period.date_to_exclusive));
 if(!Array.isArray(json.matches)||(json.resultSet&&Number.isInteger(json.resultSet.count)&&json.resultSet.count!==json.matches.length))throw new Error('Calendrier global incomplet');
 const rows=json.matches.map(m=>({...mapFixtureRow(m),competitionCode:m.competition&&m.competition.code||'',competition:m.competition||null}));
 rows.retrievedAt=json.retrievedAt;return rows;
}

// Fonctions pures (pas d'appel réseau) : on leur passe la liste déjà
// récupérée par getSeasonFixtures.
function filterRecentFixtures(allFixtures, count) {
  return allFixtures
    .filter(f => f.finished)
    .sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0))
    .slice(0, count || 30)
    .reverse();
}

function filterUpcomingFixtures(allFixtures, count, now = Date.now()) {
  return allFixtures
    .filter(f => ["SCHEDULED", "TIMED"].includes(f.status) && Number.isFinite(Date.parse(f.date)) && Date.parse(f.date) > now)
    .sort((a, b) => (a.date > b.date ? 1 : a.date < b.date ? -1 : 0))
    .slice(0, count || 15);
}

async function getCompetitions(){
 const json=await footballDataFetch('/competitions');
 if(!Array.isArray(json.competitions))throw new Error('Catalogue invalide');
 return json.competitions;
}

async function getStandings(leagueCode) {
  const json = await footballDataFetch("/competitions/" + leagueCode + "/standings");
  const competitionName = json.competition && json.competition.name ? json.competition.name : "Classement";
  const totalTable = (json.standings || []).find(s => s.type === "TOTAL");
  if (!totalTable) return [];
  const blocks = [{
    label: competitionName,
    teams: (totalTable.table || []).map(row => ({
      team: row.team.shortName || row.team.name,
      crest: row.team.crest || "",
      played: row.playedGames,
      wins: row.won,
      draws: row.draw,
      losses: row.lost,
      gf: row.goalsFor,
      ga: row.goalsAgainst,
      gd: row.goalDifference,
      points: row.points
    }))
  }];
  blocks.retrievedAt = json.retrievedAt;
  return blocks;
}

module.exports = { getCompetitions, getGlobalFixtures, getSeasonFixtures, filterRecentFixtures, filterUpcomingFixtures, getStandings, statusToLabel };
