/* Shared display rules; never turn an old snapshot into fresh data. */
(function(root){
  function dateLabel(value) {
    if (!value) return 'Date non communiquée';
    // Legacy dates without an ISO year are displayed without inventing one.
    if (!/^\d{4}-\d{2}-\d{2}/.test(String(value))) return String(value);
    var date = new Date(value);
    if (!Number.isFinite(date.getTime())) return 'Date non communiquée';
    var options = { day:'2-digit', month:'2-digit', year:'numeric' };
    if (String(value).indexOf('T') >= 0) { options.hour='2-digit'; options.minute='2-digit'; }
    return date.toLocaleString('fr-FR', options);
  }
  function upcoming(rows, now) {
    now = now === undefined ? Date.now() : now;
    return (rows || []).filter(function(row){
      var time = Date.parse(row.date);
      return Number.isFinite(time) && time > now && (!row.status || ['À venir','SCHEDULED','TIMED'].indexOf(row.status)>=0);
    }).sort(function(a,b){ return Date.parse(a.date)-Date.parse(b.date); });
  }
  function freshness(data, cached, now) {
    now = now === undefined ? Date.now() : now;
    var stamp = Date.parse(data && data.retrieved_at);
    var known = Number.isFinite(stamp) && stamp <= now + 60000;
    var stale = cached || !known || now-stamp>10*60*1000;
    return { stale:stale, label:cached?'Copie enregistrée':!known?'Date de récupération inconnue':stale?'Données à actualiser':'Données récupérées',
      detail:(known?'Récupérées le '+dateLabel(data.retrieved_at)+'. ':'')+(data && data.source?'Source : '+data.source+'. ':'')+'Heures affichées dans ton fuseau local.' };
  }
  var api = { dateLabel:dateLabel, upcoming:upcoming, freshness:freshness };
  if (typeof module !== 'undefined' && module.exports) module.exports=api;
  else root.DashboardUtils=api;
})(typeof window !== 'undefined' ? window : globalThis);
