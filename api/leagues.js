const LEAGUES = [
  { slug: "ligue1", label: "Ligue 1", live: true, code: "FL1" },
  { slug: "premier-league", label: "Premier League", live: true, code: "PL" },
  { slug: "liga", label: "Liga", live: true, code: "PD" },
  { slug: "serie-a", label: "Serie A", live: true, code: "SA" },
  { slug: "bundesliga", label: "Bundesliga", live: true, code: "BL1" },
  { slug: "champions-league", label: "Ligue des Champions", live: true, code: "CL" },
  { slug: "championship", label: "Championship", live: true, code: "ELC" },
  { slug: "eredivisie", label: "Eredivisie", live: true, code: "DED" },
  { slug: "primeira-liga", label: "Primeira Liga", live: true, code: "PPL" },
  { slug: "brasileirao", label: "Brasileirão", live: true, code: "BSA" }
];

// Common additional divisions remain explicit when not included in the authenticated catalogue.
const EXTRA_LEAGUES=[
 {slug:'ligue2',label:'Ligue 2',code:'FL2',country:'France',live:true},
 {slug:'bundesliga-2',label:'2. Bundesliga',code:'BL2',country:'Germany',live:true},
 {slug:'serie-b',label:'Serie B',code:'SB',country:'Italy',live:true},
 {slug:'segunda-division',label:'Segunda División',code:'SD',country:'Spain',live:true},
 {slug:'eerste-divisie',label:'Eerste Divisie',code:'DJL',country:'Netherlands',live:true},
 {slug:'brasileirao-b',label:'Brasileirão Série B',code:'BSB',country:'Brazil',live:true},
 {slug:'world-cup',label:'Coupe du monde',code:'WC',country:'World',live:true},
 {slug:'euro',label:'Euro',code:'EC',country:'Europe',live:true}
];
function competitionLeague(c){
 if(!c||!Number.isSafeInteger(c.id)||c.id<=0||typeof c.name!=='string'||!c.name.trim())return null;
 const known=[...LEAGUES,...EXTRA_LEAGUES].find(l=>l.code===c.code);
 return {...(known||{slug:'fd-'+c.id,code:String(c.id),live:true}),label:known?known.label:c.name.trim().slice(0,120),country:c.area&&c.area.name||known&&known.country||'',available:true};
}
function buildCatalogue(competitions=null){
 const confirmed=Array.isArray(competitions),bySlug=new Map([...LEAGUES,...EXTRA_LEAGUES].map(l=>[l.slug,{...l,available:confirmed?false:null}]));
 if(confirmed)for(const c of competitions){const l=competitionLeague(c);if(l)bySlug.set(l.slug,l);}
 return [...bySlug.values()];
}
function resolveLeague(slug){
 const normalized=normalizeSlug(slug);
 const known=[...LEAGUES,...EXTRA_LEAGUES].find(l=>l.slug===normalized);
 if(known)return {...known};
 if(normalized==='trophee-des-champions')return {slug:normalized,label:'Trophée des Champions',live:false,code:'FL1'};
 const dynamic=normalized.match(/^fd-([1-9][0-9]{0,7})$/);
 return dynamic?{slug:normalized,label:'Compétition '+dynamic[1],code:dynamic[1],live:true}:null;
}

const DEFAULT_LEAGUE = "ligue1";

function normalizeSlug(v) {
  return String(v || "")
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[’']/g, "")
    .replace(/\s+/g, "-")
    .trim();
}

function findLeague(slug) {
  const normalized = normalizeSlug(slug);

  // Cas particulier : le Trophée des Champions n'est pas une compétition
  // à part entière côté API, elle réutilise le contexte Ligue 1.
  if (normalized === "trophee-des-champions" || normalized === "trophee des champions") {
    return { slug: "trophee-des-champions", label: "Trophée des Champions", live: false, code: "FL1" };
  }

  const found = LEAGUES.find(l => l.slug === normalized);
  if (found) return found;

  return LEAGUES.find(l => l.slug === DEFAULT_LEAGUE) || LEAGUES[0];
}

module.exports = { LEAGUES, EXTRA_LEAGUES, DEFAULT_LEAGUE, findLeague, resolveLeague, competitionLeague, buildCatalogue };
