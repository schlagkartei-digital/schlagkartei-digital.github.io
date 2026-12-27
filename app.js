/* Eigenständige Schlagkartei: Anmeldung, Datenzugang und Karte rund um kartei.js.
   Jeder Betrieb liegt getrennt unter betriebe/<kennung>/ in einem eigenen Firebase-Projekt. */
const VIEW="kartei",ICH={rechte:{kartei:"schreiben"}};
const $id=x=>document.getElementById(x);
let SKDB=null,skLaeuft=null;
const datei=b=>String(b&&b.name||"betrieb").toLowerCase().replace(/ä/g,"ae").replace(/ö/g,"oe").replace(/ü/g,"ue").replace(/ß/g,"ss").replace(/[^a-z0-9]+/g,"-").replace(/^-|-$/g,"")||"betrieb";
/* pfad wird erst nach der Anmeldung gesetzt; skDb() stellt ihn jedem Zugriff voran */
window.KARTEI_CFG={eigen:true,pfad:"",datei,status:"Gespeichert",anwenderFest:"",anwender:[],maschinen:[],
  betriebNeu:b=>{const n=b.name||"Schlagkartei";$id("hofname").textContent=n;document.title=b.name?n+" · Schlagkartei":n}};

/* ── Flächen und Dateien ── */
function haVon(pts){if(!pts||pts.length<3)return 0;const R=6378137,r=Math.PI/180;let a=0;
  for(let i=0;i<pts.length;i++){const p=pts[i],q=pts[(i+1)%pts.length];a+=(q.lng-p.lng)*r*(2+Math.sin(p.lat*r)+Math.sin(q.lat*r))}
  return Math.abs(a*R*R/2)/10000}
/* Agrarantrags-Exporte liegen meist in UTM (EPSG:25832/25833) vor → WGS 84 */
function utmNachWgs(x,y,zone){const a=6378137,f=1/298.257222101,k0=.9996,e2=f*(2-f),ep=e2/(1-e2),e1=(1-Math.sqrt(1-e2))/(1+Math.sqrt(1-e2));
  const m=y/k0,mu=m/(a*(1-e2/4-3*e2**2/64-5*e2**3/256));
  const p=mu+(3*e1/2-27*e1**3/32)*Math.sin(2*mu)+(21*e1**2/16-55*e1**4/32)*Math.sin(4*mu)+(151*e1**3/96)*Math.sin(6*mu);
  const s=Math.sin(p),c=Math.cos(p),t=Math.tan(p),C=ep*c*c,T=t*t,N=a/Math.sqrt(1-e2*s*s),R=a*(1-e2)/(1-e2*s*s)**1.5,D=(x-5e5)/(N*k0);
  const lat=p-(N*t/R)*(D*D/2-(5+3*T+10*C-4*C*C-9*ep)*D**4/24+(61+90*T+298*C+45*T*T-252*ep-3*C*C)*D**6/720);
  const lng=(D-(1+2*T+C)*D**3/6+(5-2*C+28*T-3*C*C+8*ep+24*T*T)*D**5/120)/c;
  return {lat:lat*180/Math.PI,lng:lng*180/Math.PI+zone*6-183}}
function ringWgs(pts,zone){pts=pts.map(p=>{let {lng:x,lat:y}=p;if(Math.abs(x)<=180&&Math.abs(y)<=90)return p;
    let z=zone;if(x>=31e6&&x<34e6){z=Math.floor(x/1e6);x-=z*1e6}
    if(x<1e5||x>9e5||y<5e6||y>62e5)throw new Error("Unbekanntes Koordinatensystem. Bitte als WGS 84 oder UTM (EPSG:25832) exportieren.");return utmNachWgs(x,y,z)})
  .map(p=>({lat:+p.lat.toFixed(7),lng:+p.lng.toFixed(7)}));
  const a=pts[0],z=pts[pts.length-1];if(pts.length>3&&a.lat===z.lat&&a.lng===z.lng)pts.pop();return pts}
async function zipLesen(buf){const d=new DataView(buf),u=new Uint8Array(buf),out={};let e=buf.byteLength-22;
  while(e>=0&&d.getUint32(e,true)!==0x06054b50)e--;if(e<0)throw new Error("Das ist keine ZIP-Datei. Beim Shapefile bitte alle Dateien zusammen als ZIP einlesen.");
  const n=d.getUint16(e+10,true);let p=d.getUint32(e+16,true);
  for(let i=0;i<n;i++){const meth=d.getUint16(p+10,true),cs=d.getUint32(p+20,true),fl=d.getUint16(p+28,true),xl=d.getUint16(p+30,true),cl=d.getUint16(p+32,true),lo=d.getUint32(p+42,true);
    const name=new TextDecoder().decode(u.subarray(p+46,p+46+fl));p+=46+fl+xl+cl;if(name.endsWith("/"))continue;
    const st=lo+30+d.getUint16(lo+26,true)+d.getUint16(lo+28,true),raw=u.subarray(st,st+cs);
    out[name.split("/").pop().toLowerCase()]=meth===0?raw:new Uint8Array(await new Response(new Blob([raw]).stream().pipeThrough(new DecompressionStream("deflate-raw"))).arrayBuffer())}
  return out}
function dbfLesen(b,enc){const d=new DataView(b.buffer,b.byteOffset,b.byteLength),n=d.getUint32(4,true),hl=d.getUint16(8,true),rl=d.getUint16(10,true),td=new TextDecoder(enc),fs=[];
  for(let o=32;b[o]!==0x0D&&o<hl;o+=32){let nm="";for(let k=0;k<11&&b[o+k];k++)nm+=String.fromCharCode(b[o+k]);fs.push([nm,b[o+16]])}
  const r=[];for(let i=0;i<n;i++){let q=hl+i*rl+1;const x={};for(const[nm,l]of fs){x[nm]=td.decode(b.subarray(q,q+l)).trim();q+=l}r.push(x)}return r}
/* Nur Außenringe (im Shapefile im Uhrzeigersinn); Löcher werden weggelassen */
function shpLesen(b){const d=new DataView(b.buffer,b.byteOffset,b.byteLength),r=[];let o=100;
  while(o+8<=b.byteLength){const cl=d.getInt32(o+4,false)*2;o+=8;const t=d.getInt32(o,true);
    if(t===5||t===15||t===25){const np=d.getInt32(o+36,true),nP=d.getInt32(o+40,true),parts=[];for(let k=0;k<np;k++)parts.push(d.getInt32(o+44+4*k,true));const pb=o+44+4*np;
      const ringe=parts.map((s,k)=>{const e=k+1<np?parts[k+1]:nP,pts=[];for(let j=s;j<e;j++)pts.push({lng:d.getFloat64(pb+16*j,true),lat:d.getFloat64(pb+16*j+8,true)});return pts});
      const uhr=q=>q.reduce((s,p,i)=>{const n=q[(i+1)%q.length];return s+(n.lng-p.lng)*(n.lat+p.lat)},0)>0,aussen=ringe.filter(uhr);r.push(aussen.length?aussen:ringe.slice(0,1))}else r.push(null);
    o+=cl}return r}
function eigenschaften(x,i){const K=Object.keys(x||{}),g=re=>{const k=K.find(k=>re.test(k)&&String(x[k]??"").trim()!=="");return k?String(x[k]).trim():""};
  return {name:(g(/^(field_?name|schlag_?(name|bez.*)|bezeichn.*|name|flurname|lage)$/i)||g(/name/i)||g(/^schlag(_?nr)?$/i)||"Schlag "+(i+1)).replace(/~\d+$/,"").trim().slice(0,80),
    nr:g(/^(schlag_?nr|schlagnummer|lfd_?nr)$/i),flik:(g(/^flik/i)||g(/flik/i)).toUpperCase(),kultur:((k)=>/^\d+$/.test(k)?"":k)(g(/^(kultur|frucht|fruchtart|hauptkultur|nutzung_?bez.*)$/i))}}
async function felderLesen(file){const buf=await file.arrayBuffer(),F=[];
  const dazu=(x,i,ringe,zone)=>{const e=eigenschaften(x,i);ringe.forEach((g,k)=>{const p=ringWgs(g,zone);if(p.length>=3)F.push({...e,name:e.name+(ringe.length>1?` (${k+1})`:""),punkte:p})})};
  if(/json$/i.test(file.name)){let g;try{g=JSON.parse(new TextDecoder().decode(buf))}catch(_){throw new Error("Die Datei ist kein gültiges GeoJSON.")}
    const z=/258?33|32633/.test(JSON.stringify(g.crs||""))?33:32;
    (g.features||[]).forEach((f,i)=>{const m=f.geometry;if(!m)return;const P=m.type==="Polygon"?[m.coordinates]:m.type==="MultiPolygon"?m.coordinates:[];if(P.length)dazu(f.properties,i,P.map(c=>c[0].map(([lng,lat])=>({lng,lat}))),z)})}
  else{const z=await zipLesen(buf),S=Object.keys(z).filter(n=>n.endsWith(".shp"));if(!S.length)throw new Error("In der ZIP ist keine .shp-Datei.");
    for(const shp of S){const b=shp.slice(0,-4),txt=n=>z[b+n]?new TextDecoder().decode(z[b+n]):"";
      const rec=z[b+".dbf"]?dbfLesen(z[b+".dbf"],/utf/i.test(txt(".cpg"))?"utf-8":"windows-1252"):[],zone=/33N|Meridian",15/i.test(txt(".prj"))?33:32;
      shpLesen(z[shp]).forEach((r,i)=>{if(r)dazu(rec[i],i,r,zone)})}}
  if(!F.length)throw new Error("In der Datei sind keine Feldgrenzen.");return F}

/* ── Karte (Luftbild Esri, wahlweise OpenStreetMap) ── */
function leaf(el){const map=L.map(el,{zoomControl:true});
  const sat=L.tileLayer("https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}",{maxZoom:21,maxNativeZoom:19,attribution:"Luftbild © Esri"}).addTo(map);
  const osm=L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png",{maxZoom:21,maxNativeZoom:19,attribution:"© OpenStreetMap"});
  L.control.layers({"Luftbild":sat,"Karte":osm},null,{position:"topleft"}).addTo(map);return map}
function karte(el){const map=leaf(el),st=o=>({color:o.rand||o.farbe,weight:o.dick||2,fillColor:o.farbe,fillOpacity:o.fuell??.22});setTimeout(()=>map.invalidateSize(),150);
  return {poly:(p,o)=>{const g=L.polygon(p,st(o)).addTo(map);if(o.click)g.on("click",o.click);return {stil:o=>g.setStyle(st(o))}},
    view:(c,z)=>map.setView(c,z),fit:p=>map.fitBounds(p.map(q=>[q.lat,q.lng]),{padding:[30,30],maxZoom:18}),center:()=>map.getCenter(),zoom:()=>map.getZoom(),resize:()=>map.invalidateSize()}}
let MAL=null;
function zeichnen(start,andere,fertig){$id("malen").hidden=false;const map=leaf($id("malkarte"));
  MAL={map,p:start.map(q=>({lat:q.lat,lng:q.lng})),fertig,g:L.layerGroup().addTo(map)};
  andere.forEach(p=>L.polygon(p,{color:"#fff",weight:1.5,fillOpacity:.15,interactive:false}).addTo(map));
  const alle=MAL.p.length?MAL.p:andere.flat();if(alle.length)map.fitBounds(alle.map(q=>[q.lat,q.lng]),{padding:[40,40],maxZoom:18});else map.setView([51.2,10.2],6);
  map.on("click",e=>{MAL.p.push({lat:+e.latlng.lat.toFixed(7),lng:+e.latlng.lng.toFixed(7)});malNeu()});malNeu()}
function malNeu(){const {g,p}=MAL;g.clearLayers();if(p.length>1)L.polygon(p,{color:"#f2c230",weight:3,fillOpacity:.25,interactive:false}).addTo(g);
  p.forEach((q,i)=>{const m=L.marker(q,{draggable:true,icon:L.divIcon({className:"",html:'<div style="width:20px;height:20px;border-radius:50%;background:#f2c230;border:3px solid #23331f"></div>',iconSize:[20,20],iconAnchor:[10,10]})}).addTo(g);
    m.on("dragend",()=>{const l=m.getLatLng();p[i]={lat:+l.lat.toFixed(7),lng:+l.lng.toFixed(7)};malNeu()})});
  $id("malha").textContent=p.length<3?(p.length?p.length+(p.length>1?" Ecken":" Ecke"):"Ecken antippen"):haVon(p).toLocaleString("de-DE",{minimumFractionDigits:2,maximumFractionDigits:2})+" ha";
  document.querySelector('[data-mal="ok"]').disabled=p.length<3}
document.addEventListener("click",e=>{const b=e.target.closest("[data-mal]");if(!b||!MAL)return;const a=b.dataset.mal;
  if(a==="zurueck"){MAL.p.pop();malNeu();return}
  if(a==="ort"){b.disabled=true;navigator.geolocation.getCurrentPosition(o=>{b.disabled=false;if(MAL)MAL.map.setView([o.coords.latitude,o.coords.longitude],17)},()=>{b.disabled=false;$id("malha").textContent="Standort nicht freigegeben"},{enableHighAccuracy:true,timeout:10000});return}
  const {map,p,fertig}=MAL;MAL=null;map.remove();$id("malen").hidden=true;if(a==="ok")fertig(p)});

window.KARTEI_APP={db:()=>SKDB,felderOk:()=>false,ha:haVon,nutz:()=>"acker",view:()=>VIEW,oldt:()=>[],masch:()=>[],gmap:async el=>karte(el),einlesen:felderLesen,zeichnen};

/* ── Datenzugang ── */
/* Probelauf: verhält sich wie Firestore, speichert aber nur in diesem Browser */
function probeDb(){const K="sk_probe";let D={};try{D=JSON.parse(localStorage.getItem(K)||"{}")}catch(_){}
  const H=new Set(),kl=o=>JSON.parse(JSON.stringify(o));
  const doc=p=>({exists:p in D,id:p.split("/").pop(),data:()=>kl(D[p]),metadata:{fromCache:false}});
  const snap=(p,col)=>col?{docs:Object.keys(D).filter(k=>k.startsWith(p+"/")&&!k.slice(p.length+1).includes("/")).map(doc),metadata:{fromCache:false}}:doc(p);
  const ref=(p,col)=>({p,onSnapshot(f){const h=()=>f(snap(p,col));H.add(h);setTimeout(()=>H.has(h)&&h(),0);return ()=>H.delete(h)}});
  return {doc:p=>ref(p,false),collection:p=>ref(p,true),batch:()=>{const O=[];return {
    set:(r,d,o)=>O.push(()=>{D[r.p]=o&&o.merge?{...(D[r.p]||{}),...kl(d)}:kl(d)}),delete:r=>O.push(()=>{delete D[r.p]}),
    commit:async()=>{O.forEach(f=>f());localStorage.setItem(K,JSON.stringify(D));setTimeout(()=>H.forEach(h=>h()),0)}}}}}
/* Firestore, fest auf den eigenen Betrieb begrenzt. Ohne Netz wartet das Speichern nicht auf den Server:
   Die Änderung liegt dann schon auf dem Gerät und wird später übertragen. */
function betriebDb(fs,betrieb){const v="betriebe/"+betrieb+"/";let offen=0;
  const zeig=()=>{const el=$id("netz"),off=!navigator.onLine;el.hidden=!off&&!offen;el.textContent=off?"Offline – Einträge werden auf dem Gerät gespeichert und später übertragen.":"Einträge werden übertragen …"};
  addEventListener("online",zeig);addEventListener("offline",zeig);zeig();
  return {doc:p=>fs.doc(v+p),collection:p=>fs.collection(v+p),batch:()=>{const b=fs.batch(),c=b.commit.bind(b);
    return {set:(...a)=>b.set(...a),delete:r=>b.delete(r),commit:()=>new Promise((ok,no)=>{let t=setTimeout(()=>{t=0;offen++;zeig();ok()},navigator.onLine?4000:250);
      c().then(()=>{if(t){clearTimeout(t);ok()}else{offen--;zeig()}},e=>{if(t){clearTimeout(t);no(e)}else{offen--;zeig();alert("Eine offline gespeicherte Änderung wurde vom Server abgelehnt. Bitte den letzten Eintrag prüfen.")}})})}}}}

/* ── Start ── */
function kartenStart(db){SKDB=db;$id("login").hidden=true;$id("lade").hidden=true;$id("vKartei").hidden=false;if(skLaeuft)skLaeuft();skLaeuft=KarteiStart();KarteiRender()}
function kartenStopp(){if(skLaeuft)skLaeuft();skLaeuft=null;SKDB=null;$id("vKartei").hidden=true;$id("tally").innerHTML="";$id("aus").hidden=true;$id("lade").hidden=true}
function probelauf(){$id("probe").hidden=false;ICH.rechte.kartei="schreiben";kartenStart(probeDb())}
function skStart(){
  if("serviceWorker" in navigator)navigator.serviceWorker.register("sw.js").catch(()=>{});
  const cfg=self.SK_FIREBASE||{};
  $id("probeAn").onclick=()=>{try{sessionStorage.setItem("sk_probelauf","1")}catch(_){}location.reload()};
  let probe=false;try{probe=sessionStorage.getItem("sk_probelauf")==="1"}catch(_){}
  if(probe){$id("aus").hidden=false;$id("aus").textContent="Probelauf beenden";$id("aus").onclick=()=>{try{sessionStorage.removeItem("sk_probelauf")}catch(_){}location.reload()}}
  if(!cfg.apiKey||cfg.apiKey.includes("HIER")){$id("aus").hidden=true;probelauf();return}
  if(probe){probelauf();return}
  if(!window.firebase){$id("lade").textContent="Keine Verbindung. Bitte mit Internet neu laden.";return}
  firebase.initializeApp(cfg);const auth=firebase.auth(),fs=firebase.firestore();
  try{fs.settings({experimentalForceLongPolling:true,merge:true})}catch(_){}
  fs.enablePersistence({synchronizeTabs:true}).catch(()=>{});
  const text=t=>{$id("loginTxt").textContent=t};
  $id("gLogin").onclick=async()=>{const p=new firebase.auth.GoogleAuthProvider();p.setCustomParameters({prompt:"select_account"});
    try{await auth.signInWithPopup(p)}catch(e){const c=e&&e.code||"";if(!/popup-closed|cancelled-popup/.test(c))text(c==="auth/unauthorized-domain"?"Diese Adresse ist in Firebase noch nicht als Domain eingetragen.":c==="auth/popup-blocked"?"Der Browser hat das Anmeldefenster blockiert. Bitte Pop-ups erlauben.":"Die Anmeldung hat nicht geklappt. Bitte die Internetverbindung prüfen.")}};
  $id("aus").onclick=()=>auth.signOut().then(()=>location.reload());
  auth.onAuthStateChanged(async u=>{
    if(!u){kartenStopp();$id("login").hidden=false;return}
    const mail=String(u.email||"").toLowerCase();let f=null,fehler=null;
    try{const d=await fs.doc("freigabe/"+mail).get();if(d.exists)f=d.data()}catch(e){fehler=e}
    if(f&&/^[\w-]+$/.test(f.betrieb||"")&&["lesen","schreiben"].includes(f.recht)){ICH.rechte.kartei=f.recht;$id("aus").hidden=false;kartenStart(betriebDb(fs,f.betrieb));return}
    kartenStopp();$id("aus").hidden=false;$id("login").hidden=false;
    text(fehler&&fehler.code!=="permission-denied"?"Die Freigabe konnte nicht geprüft werden. Bitte mit Internet neu laden.":mail+" ist noch keinem Betrieb zugeordnet. Bitte bei dem melden, der dir die Schlagkartei eingerichtet hat.")})}
