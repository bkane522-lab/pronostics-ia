// Availability facts, not synthetic confidence scores. No change to the forecast model.
function validTimestamp(value) {
  const time = typeof value === 'string' ? Date.parse(value) : NaN;
  return Number.isFinite(time) ? new Date(time).toISOString() : null;
}
function teamFacts(name,stats,official) {
  const count=Number.isInteger(stats && stats.played) && stats.played>=0 ? stats.played : null;
  function mean(value) { return count>0 && Number.isFinite(value) && value>=0 ? value : null; }
  return {name,matches:count,scope:official?'season_standings':'recent_results',
    average_scored:mean(stats && stats.avgGF),average_conceded:mean(stats && stats.avgGA)};
}
function buildDataContext({home,away,statsHome,statsAway,officialHome=false,officialAway=false,live=false,
  receivedAt=null,forecast=null,editorialHome=false,editorialAway=false,evidence=null,now=Date.now()}) {
  const teams=[teamFacts(home,statsHome,officialHome),teamFacts(away,statsAway,officialAway)];
  const retrieved=validTimestamp(receivedAt),age=retrieved?now-Date.parse(retrieved):null;
  const freshness=age===null||age < -60000?'unknown':age<=900000?'recent':'stale';
  const dataState=teams.every(t=>t.matches!==null&&t.matches>=5)?'available':teams.some(t=>t.matches>0)?'limited':'unavailable';
  return {source:live?'football-data.org':'Données statiques',retrieved_at:retrieved,freshness,teams,evidence,
    model_version:forecast && forecast.model_version || null,
    inputs_used:forecast?'Moyennes de buts marqués et encaissés des deux équipes.':'Pas de probabilités Poisson admissibles ; données insuffisantes ou lecture contextuelle.',
    availability:[
      {key:'statistics',label:'Statistiques des équipes',state:dataState,
       detail:teams.map(t=>t.name+' : '+(t.matches===null?'nombre de matchs inconnu':t.matches+' match(s) dans '+(t.scope==='season_standings'?'le classement de saison':'les résultats récents disponibles'))).join(' · ')},
      {key:'recency',label:'Récupération des données',state:freshness,
       detail:freshness==='unknown'?'Date de récupération non confirmée.':freshness==='stale'?'Dernière récupération supérieure à 15 minutes.':'Récupération effectuée depuis moins de 15 minutes ; la date ne certifie pas chaque donnée du fournisseur.'},
      {key:'tactics',label:'Contexte tactique',state:editorialHome||editorialAway?'editorial':'unavailable',
       detail:editorialHome||editorialAway?'Profils éditoriaux de saison ; formations et joueurs à confirmer. Ce contexte ne sert pas au calcul Poisson 1X2.':'Aucun profil tactique disponible pour cette analyse.'},
      ...(evidence?[{key:'observed_form',label:'Forme et domicile / extérieur',state:evidence.teams.every(t=>t.total.matches>=5)?'available':evidence.teams.some(t=>t.total.matches>0)?'limited':'unavailable',detail:'Calculs sur les résultats achevés reçus : '+evidence.teams.map(t=>t.name+' : '+t.total.matches+' match(s)').join(' · ')}]:[]),
      {key:'lineups',label:'Compositions officielles',state:'unavailable',detail:'Aucune composition officielle du jour intégrée à cette analyse.'},
      {key:'injuries',label:'Blessures et absences',state:'unavailable',detail:'Aucun flux de blessures ou d’absences confirmé dans cette version.'}
    ],
    limits:['Modèle 1X2 expérimental, non calibré.','Les noms de buteurs proviennent de profils éditoriaux, pas des compositions du jour.',
      'Les simulations sont des hypothèses et ne sont pas incluses dans le bilan public 1X2.']};
}
module.exports={buildDataContext};
