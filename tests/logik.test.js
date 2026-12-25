import test from 'node:test';
import assert from 'node:assert/strict';
import * as L from '../js/logik.js';

const W='2026-12-21', N='2026-12-28', ALT='2026-12-14';
const a=(o)=>({id:'x',name:'Brot',menge:1,laden:'lidl',abt:'brot',art:'normal',notiz:'',woche:W,done:false,ts:1,...o});

test('Montag: Sonntag gehört zur laufenden Woche, Neujahr klappt',()=>{
  assert.equal(L.montag(new Date(2026,11,27,23,59)),W);
  assert.equal(L.montag(new Date(2026,11,28,0,0)),N);
  assert.equal(L.montag(new Date(2027,0,1)),N);
  assert.equal(L.plusWochen(N,1),'2027-01-04');
  assert.equal(L.plusWochen('2027-03-22',1),'2027-03-29');
});
test('Offenes wandert mit, Erledigtes aus alten Wochen nicht',()=>{
  const l=[a({id:'1',woche:ALT}),a({id:'2',woche:ALT,done:true,erlWoche:ALT}),a({id:'3',woche:ALT,done:true,erlWoche:W}),a({id:'4',woche:N}),a({id:'5'})];
  assert.deepEqual(L.artikelDerWoche(l,'diese',W).map(x=>x.id),['1','3','5']);
  assert.deepEqual(L.artikelDerWoche(l,'naechste',W).map(x=>x.id),['4']);
  assert.deepEqual(L.artikelDerWoche(l,'diese',N).map(x=>x.id),['1','4','5']);
});
test('Nur alte Coupons und Angebote gelten als vielleicht abgelaufen',()=>{
  assert.equal(L.istAlt(a({woche:ALT,art:'coupon'}),W),true);
  assert.equal(L.istAlt(a({woche:ALT}),W),false);
  assert.equal(L.istAlt(a({art:'coupon'}),W),false);
});
test('Gruppen folgen der Reihenfolge des Ladens, Unbekanntes landet in Sonstiges',()=>{
  const r=L.reihenfolge({order:['getraenke','brot']});
  assert.deepEqual(r.slice(0,2),['getraenke','brot']);
  assert.equal(r.length,L.ABTEILUNGEN.length);
  const g=L.gruppiere([a({id:'1'}),a({id:'2',abt:'getraenke'}),a({id:'3',abt:'gibtsnicht'})],r);
  assert.deepEqual(g.map(([k,v])=>[k,v.length]),[['getraenke',1],['brot',1],['sonst',1]]);
});
test('Einkauf mischt Laden und Allgemein, aber keine anderen Läden',()=>{
  const l=[a({id:'1'}),a({id:'2',laden:'allgemein'}),a({id:'3',laden:'dm'})];
  assert.deepEqual(L.einkaufsArtikel(l,'lidl').map(x=>x.id),['1','2']);
});
test('Abhaken und wieder öffnen',()=>{
  const d=L.hakeAb(a({laden:'allgemein'}),W,'lidl',99);
  assert.equal(d.done,true);assert.equal(d.erlWoche,W);assert.equal(d.erlLaden,'lidl');assert.equal(d.erlTs,99);assert.equal(d.laden,'allgemein');
  const o=L.machAuf(d);
  assert.equal(o.done,false);assert.equal(o.erlLaden,null);
});
test('Artikel eines gelöschten Ladens zählen zu Allgemein',()=>{
  assert.equal(L.ladenVon(a({laden:'weg'}),[{id:'lidl'}]),'allgemein');
  assert.equal(L.ladenVon(a(),[{id:'lidl'}]),'lidl');
});
test('Sicherung: kaputt wird abgelehnt, gültige bereinigt',()=>{
  for(const s of ['','{','{}','[]','{"artikel":5}','{"app":"gym","artikel":[]}'])assert.equal(L.pruefeSicherung(s),null);
  const s=L.pruefeSicherung(L.macheSicherung([a()],[{id:'lidl',name:'Lidl'}]));
  assert.equal(s.artikel[0].name,'Brot');assert.equal(s.laeden[0].id,'lidl');
  const k=L.pruefeSicherung(JSON.stringify({app:'einkauf',artikel:[{id:'1',name:'Ei',menge:'<b>',art:'xx',woche:'nie'},{id:'2'}],laeden:null}));
  assert.equal(k.artikel.length,1);assert.equal(k.artikel[0].menge,1);assert.equal(k.artikel[0].art,'normal');assert.match(k.artikel[0].woche,/^\d{4}-\d\d-\d\d$/);
});
test('Startläden in der gewünschten Reihenfolge',()=>{
  assert.deepEqual(L.START_LAEDEN.map(l=>l.name),['Netto','Lidl','Aldi','Kaufland']);
});
const eig=[{id:'x1',name:'Aktionsware',laden:'lidl'},{id:'x2',name:'Tierfutter',laden:null},{id:'kuehl',name:'Molkerei',laden:null}];
test('Eigene Abteilungen: nur im passenden Laden, neu vor Sonstiges',()=>{
  const lidl=L.reihenfolge({id:'lidl'},eig), netto=L.reihenfolge({id:'netto'},eig), allg=L.reihenfolge({id:'allgemein'},eig);
  assert.deepEqual(lidl.slice(-3),['x1','x2','sonst']);
  assert.ok(!netto.includes('x1')&&netto.includes('x2'));
  assert.ok(!allg.includes('x1')&&allg.includes('x2'));
  assert.equal(lidl.length,L.ABTEILUNGEN.length+2);
  const eigen=L.reihenfolge({id:'lidl',order:['x1','sonst','brot','weg']},eig);
  assert.equal(eigen[0],'x1');
  assert.deepEqual(eigen.slice(eigen.indexOf('sonst')-1),['x2','sonst','brot']);
  assert.ok(!eigen.includes('weg'));
});
test('Neue Abteilung kommt an den gewünschten Platz',()=>{
  const o=L.setzeNach(L.reihenfolge({id:'lidl'},eig),'x1','obst');
  assert.deepEqual(o.slice(0,3),['obst','x1','brot']);
  assert.equal(L.setzeNach(o,'x1','')[0],'x1');
});
test('Name: eigener vor eingebautem',()=>{
  const t=k=>'T:'+k;
  assert.equal(L.abtName('kuehl',eig,t),'Molkerei');
  assert.equal(L.abtName('x1',eig,t),'Aktionsware');
  assert.equal(L.abtName('brot',eig,t),'T:a_brot');
});
test('Sicherung nimmt eigene Abteilungen mit',()=>{
  const s=L.pruefeSicherung(L.macheSicherung([a({abt:'x1'}),a({id:'y',abt:'fort'})],[{id:'lidl',name:'Lidl',order:['x1','brot']}],eig));
  assert.deepEqual(s.abteilungen,eig);
  assert.deepEqual(s.artikel.map(x=>x.abt),['x1','sonst']);
  assert.equal(s.laeden[0].order[0],'x1');
});
test('Ausverkauft: Ware wandert, der Coupon bleibt nicht dran',()=>{
  const v=L.verlege(a({art:'coupon',notiz:'-30 %',nichtIn:null}),'allgemein','lidl',50);
  assert.equal(v.laden,'allgemein');assert.equal(v.art,'normal');assert.equal(v.notiz,'');assert.equal(v.done,false);
  assert.equal(L.verlege(a({notiz:'große Packung'}),'netto','lidl',50).notiz,'große Packung');
  assert.equal(L.einkaufsArtikel([v],'lidl',40).length,0,'im laufenden Einkauf weg');
  assert.equal(L.einkaufsArtikel([v],'lidl',60).length,1,'beim nächsten Einkauf wieder da');
  assert.equal(L.einkaufsArtikel([v],'netto',40).length,1,'in anderen Läden sofort da');
});
test('Euro-Beträge lesen und zeigen',()=>{
  assert.equal(L.leseEuro('20'),20);assert.equal(L.leseEuro(' 19,99 € '),19.99);assert.equal(L.leseEuro(''),null);
  for(const s of ['abc','-5','0','1,2,3','99999'])assert.equal(L.leseEuro(s),undefined,s);
  assert.equal(L.zeigeEuro(20),'20 €');assert.equal(L.zeigeEuro(19.9),'19,90 €');
});
test('Coupon-Angaben: nur bei Coupon und Gratis, und nicht im anderen Laden',()=>{
  assert.deepEqual(L.couponTeil('coupon',20,true),{ab:20,aktiv:true});
  assert.deepEqual(L.couponTeil('angebot',20,true),{ab:null,aktiv:false});
  const v=L.verlege(a({art:'gratis',ab:30,aktiv:true}),'allgemein','lidl',5);
  assert.equal(v.ab,null);assert.equal(v.aktiv,false);assert.equal(v.art,'normal');
});
test('Kasse trennt aktivierte und nicht aktivierte Coupons',()=>{
  const k=L.kassenCoupons([a({id:'1',art:'coupon',aktiv:true}),a({id:'2',art:'gratis',ab:30}),a({id:'3',art:'angebot'}),a({id:'4'})]);
  assert.deepEqual(k.bereit.map(x=>x.id),['1']);assert.deepEqual(k.fehlt.map(x=>x.id),['2']);
});
test('Sicherung behält Coupon-Angaben und App-Namen',()=>{
  const s=L.pruefeSicherung(L.macheSicherung([a({art:'gratis',ab:30,aktiv:true,spontan:true}),a({id:'z',ab:'x'})],[{id:'lidl',name:'Lidl',app:'Lidl Plus'}],[]));
  assert.deepEqual([s.artikel[0].ab,s.artikel[0].aktiv,s.artikel[0].spontan,s.artikel[1].ab],[30,true,true,null]);
  assert.equal(s.laeden[0].app,'Lidl Plus');
  const b=L.pruefeSicherung(L.macheSicherung([a({bild:'b1'}),a({id:'z',bild:'<x>'})],[],[]));
  assert.deepEqual(b.artikel.map(x=>x.bild),['b1',null]);
});
test('Merkt sich die Abteilung je Laden, die letzte Wahl zählt',()=>{
  const l=[a({id:'1',name:'Milch',laden:'netto',abt:'kuehl',ts:1,done:true}),a({id:'2',name:'Milch',laden:'lidl',abt:'getraenke',ts:2}),a({id:'3',name:'Kerze',laden:'netto',abt:'sonst',ts:3}),a({id:'4',name:'Bohrer',laden:'lidl',abt:'x1',ts:4})];
  const alle=L.ABTEILUNGEN, m=(n,wo,li=l,e=alle)=>L.gemerkteAbt(n,wo,li,e);
  assert.equal(m('Milch','netto'),'kuehl');
  assert.equal(m('  mILCH ','lidl'),'getraenke');
  assert.equal(m('Milch','aldi'),'getraenke','neuer Laden: letzte Wahl irgendwo');
  assert.equal(m('Milch','netto',[...l,a({id:'5',name:'milch',laden:'netto',abt:'fruehstueck',ts:9})]),'fruehstueck');
  assert.equal(m('Milchreis','netto'),null);
  assert.equal(m('','netto'),null);
  assert.equal(m('Kerze','netto'),null,'Sonstiges ist keine Wahl');
  assert.equal(m('Bohrer','netto'),null,'Abteilung gibt es hier nicht');
});
test('Bilder laufen mit ihrer Woche ab',()=>{
  const l=[a({id:'1',bild:'b1',woche:ALT,done:true,erlWoche:ALT}),a({id:'2',bild:'b2',woche:ALT}),a({id:'3',bild:'b3'}),a({id:'4',bild:'b4',woche:N}),a({id:'5',woche:ALT})];
  assert.deepEqual(L.abgelaufeneBilder(l,W).map(x=>x.bild),['b1','b2']);
  assert.deepEqual(L.abgelaufeneBilder(l,N).map(x=>x.bild),['b1','b2','b3']);
});
test('Neue eingebaute Abteilung landet auch bei sortierten Läden vor Sonstiges',()=>{
  assert.deepEqual(L.ABTEILUNGEN.slice(-4),['drogerie','haushalt','nonfood','sonst']);
  const alt=L.ABTEILUNGEN.filter(x=>x!=='nonfood').reverse();
  const r=L.reihenfolge({id:'netto',order:alt});
  assert.equal(r.indexOf('nonfood')+1,r.indexOf('sonst'));
  assert.deepEqual(r.filter(x=>x!=='nonfood'),alt);
});
test('Login-Fehler bekommen die passende Meldung',()=>{
  for(const c of ['invalid-credential','wrong-password','user-not-found','invalid-email'])assert.equal(L.loginFehler('auth/'+c),'loginFalsch',c);
  assert.equal(L.loginFehler('auth/network-request-failed'),'loginNetz');
  // Google schickt die Mengengrenze je nach Dienst unterschiedlich benannt
  for(const c of ['too-many-requests','quota-exceeded',"quota-exceeded-for-quota-metric-'x'-and-limit-'y'",'resource-exhausted'])assert.equal(L.loginFehler('auth/'+c),'loginZu',c);
  assert.equal(L.loginFehler('auth/user-disabled'),'fRechte');
  for(const c of ['auth/operation-not-allowed','auth/internal-error',undefined])assert.equal(L.loginFehler(c),'loginAus',c);
});
test('Preis: eigener Betrag neben der Notiz',()=>{
  assert.equal(L.preisUndNotiz(a({preis:1.99,notiz:'2 für 3 €'})),'1,99 €, 2 für 3 €');
  assert.equal(L.preisUndNotiz(a({preis:2})),'2 €');
  assert.equal(L.preisUndNotiz(a({notiz:'große Packung'})),'große Packung'); // Einträge von früher haben keinen Preis
  // Rabattpreis gilt nur im alten Laden, ein normaler Preis bleibt stehen
  assert.equal(L.verlege(a({art:'angebot',preis:0.99}),'netto','lidl',5).preis,null);
  assert.equal(L.verlege(a({preis:0.99}),'netto','lidl',5).preis,0.99);
  const s=L.pruefeSicherung(L.macheSicherung([a({preis:1.99}),a({id:'y',preis:'<b>'}),a({id:'z',preis:-1}),a({id:'w'})],[],[]));
  assert.deepEqual(s.artikel.map(x=>x.preis),[1.99,null,null,null]);
});
