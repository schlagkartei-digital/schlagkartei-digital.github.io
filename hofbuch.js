/* Hofbuch: Ämter und Kontakte (eigene, je Betrieb gespeichert), Auflagen, Fristen und Druckvorlagen.
   Inhalt aus hofbuch.json, offline aus dem letzten Stand. Punkte mit [HE] bzw. he:true erscheinen nur für Hessen. */
(()=>{
let HB=null,ST={k:'',q:''},KF=null;
const e=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const md=t=>e(t).replace(/\*\*(.+?)\*\*/g,'<b>$1</b>'),p2=n=>String(n).padStart(2,'0');
const datum=s=>{const m=/^(\d{4})-(\d\d)-(\d\d)$/.exec(s||'');return m?`${+m[3]}.${+m[2]}.${m[1]}`:''};
const B=()=>KarteiBetrieb.get(),he=()=>B().land==='Hessen',zeig=x=>!x.he||he(),darf=()=>KarteiBetrieb.darf();
const kontakte=()=>B().kontakte||[];
const punkte=a=>a.p.filter(x=>!x.startsWith('[HE]')||he()).map(x=>x.replace(/^\[HE\]/,''));
const kapitel=()=>HB.kapitel.map(k=>({...k,artikel:k.artikel.filter(zeig)})).filter(k=>k.artikel.length);
try{const j=JSON.parse(localStorage.getItem('sk_hofbuch')||'null');if(j&&j.kapitel&&j.fristen)HB=j}catch(_){}
fetch('hofbuch.json',{cache:'no-cache'}).then(r=>r.ok?r.json():null).then(j=>{if(!j||!j.kapitel)return;HB=j;try{localStorage.setItem('sk_hofbuch',JSON.stringify(j))}catch(_){}if(document.getElementById('hbq'))KarteiRender()}).catch(()=>{});

/* Nächster Termin; laufende Zeiträume zählen als „gilt gerade“ */
function termine(){const n=new Date(),t=new Date(n.getFullYear(),n.getMonth(),n.getDate()),out=[];
  for(const f of HB.fristen.filter(zeig))for(const y of f.y?[f.y]:[t.getFullYear()-1,t.getFullYear(),t.getFullYear()+1]){
    const von=new Date(y,f.m-1,f.d),bis=f.m2?new Date(f.m2<f.m?y+1:y,f.m2-1,f.d2):von;if(bis<t)continue;
    out.push({...f,von,bis,jetzt:von<=t&&f.m2});break}
  return out.sort((a,b)=>(b.jetzt?1:0)-(a.jetzt?1:0)||a.von-b.von)}
const dt=d=>`${p2(d.getDate())}.${p2(d.getMonth()+1)}.${d.getFullYear()}`;
const frHtml=f=>`<div class="hbf"><i>${f.jetzt?'Gilt gerade, bis '+dt(f.bis):dt(f.von)+(f.m2?' bis '+dt(f.bis):'')}</i><b>${e(f.t)}</b><small>${e(f.b)}${f.i?' · '+e(f.i):''}${f.u?` · <a href="${e(f.u)}" target="_blank" rel="noopener">Quelle</a>`:''}</small></div>`;

const quellen=a=>a.q.filter(([t])=>!t.startsWith('[HE]')||he()).map(([t,u])=>[t.replace(/^\[HE\]/,''),u]);
function artikel(a){const qu=quellen(a),fr=(a.frist||[]).map(id=>termine().find(f=>f.id===id)).filter(Boolean),vl=(a.vorlage||[]).map(id=>HB.vorlagen.find(v=>v.id===id)).filter(Boolean);
  return `<article class="hbart" id="hb-${e(a.id)}"><h3>${e(a.t)}</h3>${a.uns?`<div class="hbuns">${md(a.uns)}</div>`:''}
<ul class="hbp">${punkte(a).map(p=>`<li>${md(p)}</li>`).join('')}</ul>
${fr.length?`<div class="hbfr"><b>Termine:</b> ${fr.map(f=>`<span>${p2(f.d)}.${p2(f.m)}.${f.m2?`–${p2(f.d2)}.${p2(f.m2)}.`:''} ${e(f.t)}</span>`).join('')}</div>`:''}
${vl.length?`<div class="hbvl">${vl.map(v=>`<button data-hbdruck="${e(v.id)}">${e(v.t)} drucken</button>`).join('')}</div>`:''}
${qu.length?`<details class="hbq"><summary>Quellen (${qu.length})</summary><ul>${qu.map(([t,u])=>`<li><a href="${e(u)}" target="_blank" rel="noopener">${e(t)}</a></li>`).join('')}</ul></details>`:''}</article>`}
const kontakt=k=>`<div class="hbk"><div><b>${e(k.n)}</b>${k.f?`<small>${e(k.f)}</small>`:''}${k.adr?`<small>${e(k.adr)}</small>`:''}${k.tel?`<a href="tel:${e(k.tel.replace(/[^\d+]/g,''))}">${e(k.tel)}</a>`:''}${k.mail?`<a href="mailto:${e(k.mail)}">${e(k.mail)}</a>`:''}</div>${darf()?`<button class="ghost small" data-hbedit="${e(k.id)}">Bearbeiten</button>`:''}</div>`;
function vKontakte(){const L=kontakte(),da=n=>L.some(k=>k.n.toLowerCase()===n.toLowerCase());
  if(KF)return `<div class="card"><h3>${KF.id?'Kontakt bearbeiten':'Kontakt eintragen'}</h3><div class="row"><label>Amt, Firma oder Person<input data-hbk1="n" list="dl-hb" value="${e(KF.n)}" maxlength="120"></label><datalist id="dl-hb">${HB.stellen.map(s=>`<option value="${e(s.n)}">${e(s.f)}</option>`).join('')}</datalist><label>Zuständig für<input data-hbk1="f" value="${e(KF.f)}" maxlength="200"></label></div>
<div class="row"><label>Telefon<input type="tel" data-hbk1="tel" value="${e(KF.tel)}"></label><label>E-Mail<input type="email" data-hbk1="mail" value="${e(KF.mail)}"></label></div><label>Adresse<input data-hbk1="adr" value="${e(KF.adr)}" maxlength="200"></label>
<div class="acts"><button data-hbx="ok">Speichern</button><button class="ghost" data-hbx="weg">Abbrechen</button>${KF.id?'<button class="danger" data-hbx="del">Löschen</button>':''}</div></div>`;
  const offen=HB.stellen.filter(s=>!da(s.n)),kr=HB.kreise.filter(k=>k.land===B().land&&!k.kontakte.every(x=>da(x.n)));
  return `<div class="card">${L.length?[...L].sort((a,b)=>a.n.localeCompare(b.n,'de')).map(kontakt).join(''):'<p class="note" style="margin:0">Noch keine Kontakte. Trag hier ein, wer für deinen Betrieb zuständig ist, dann hast du Telefonnummern und Adressen an einer Stelle.</p>'}</div>
${darf()?`<div class="acts" style="margin-bottom:16px"><button data-hbx="neu">+ Kontakt</button>${kr.map(k=>`<button class="ghost" data-hbkreis="${e(k.n)}">Ämter im ${e(k.n)} übernehmen</button>`).join('')}</div>
${offen.length?`<p class="hbinfo">Diese Stellen brauchen die meisten Betriebe. Antippen und Nummer ergänzen:</p><div class="acts">${offen.map(s=>`<button class="ghost small" data-hbstelle="${e(s.n)}">${e(s.n)}</button>`).join('')}</div>`:''}`:''}`}
const vk=v=>`<button class="hbvk" data-hbdruck="${e(v.id)}"><b>${e(v.t)}</b><small>${e(v.g)}</small><span>${e(v.h)}</span></button>`;
const zur='<button class="hbzur" data-hbkap="">‹ Übersicht</button>';
window.HofbuchHtml=()=>{if(!HB)return '<h1>Hofbuch</h1><p class="hbleer" id="hbq">Wird geladen …</p>';
  const q=ST.q.trim().toLowerCase(),hat=t=>q.split(/\s+/).every(w=>t.toLowerCase().includes(w));let h='';
  if(q){const ks=kontakte().filter(k=>hat([k.n,k.f,k.adr,k.tel,k.mail].join(' '))),as=kapitel().flatMap(k=>k.artikel.filter(a=>hat([a.t,a.uns,k.t,...punkte(a)].join(' ')))),fs=termine().filter(f=>hat([f.t,f.i,f.b].join(' '))),vs=HB.vorlagen.filter(v=>hat([v.t,v.g,v.h].join(' ')));
    h=`<p class="hbinfo">${ks.length+as.length+fs.length+vs.length} Treffer</p>${ks.length?`<h2>Kontakte</h2><div class="card">${ks.map(kontakt).join('')}</div>`:''}${as.map(artikel).join('')}${fs.length?`<h2>Fristen</h2><div class="card">${fs.map(frHtml).join('')}</div>`:''}${vs.length?`<h2>Vorlagen</h2><div class="hbvlist">${vs.map(vk).join('')}</div>`:''}`}
  else if(ST.k==='kontakte')h=zur+'<h2>Ämter & Kontakte</h2>'+vKontakte();
  else if(ST.k==='fristen')h=zur+`<h2>Fristen</h2><div class="card">${termine().map(frHtml).join('')}</div>`;
  else if(ST.k==='vorlagen')h=zur+`<h2>Vorlagen zum Ausdrucken</h2><p class="hbinfo">Name und Adresse des Betriebs werden eingesetzt. In der Druckansicht geht auch „Als PDF speichern“.</p><div class="hbvlist">${HB.vorlagen.map(vk).join('')}</div>`;
  else if(ST.k){const k=kapitel().find(x=>x.id===ST.k);h=zur+(k?`<h2>${e(k.t)}</h2>${k.artikel.map(artikel).join('')}`:'')}
  else{const K=(id,i,t,s,n)=>`<button class="hbkap" data-hbkap="${id}"><span class="hbi">${i}</span><b>${e(t)}</b><small>${e(s)}</small><em>${n}</em></button>`,nx=termine().find(f=>!f.jetzt),n=kontakte().length;
    h=`<div class="hbgrid">${K('kontakte','📞','Ämter & Kontakte','Wer ist zuständig: Ämter, Handel, Werkstatt.',n?n+(n===1?' Kontakt':' Kontakte'):'jetzt eintragen')}${K('fristen','📅','Fristen','Anträge, Sperrzeiten und Verbote.',nx?'nächster: '+dt(nx.von):'')}${kapitel().map(k=>K(k.id,k.i,k.t,k.kurz,k.artikel.length+(k.artikel.length===1?' Thema':' Themen'))).join('')}${K('vorlagen','🖨️','Vorlagen','Nachweise zum Ausdrucken.',HB.vorlagen.length+' Vorlagen')}</div>`}
  return `<h1>Hofbuch</h1><input id="hbq" class="hbsuche" type="search" aria-label="Hofbuch durchsuchen" placeholder="Suchen, z. B. Gülle oder Diesel" value="${e(ST.q)}" autocomplete="off">${h}
<p class="hbstand">Stand ${datum(HB.stand)}. ${e(HB.hinweis)}${he()?' Landesregeln: Hessen.':` Bundesweite Regeln. Zusätzliche Vorschriften ${B().land?'für '+e(B().land):'deines Bundeslands'} sind nicht enthalten.`}</p>`};

function drucken(id){const v=HB.vorlagen.find(x=>x.id===id);if(!v)return;let d=document.getElementById('hbdruck');if(!d){d=document.createElement('div');d.id='hbdruck';document.body.append(d)}
  d.className=v.quer?'quer':'';d.innerHTML=`<div class="dkopf"><div><b>${e(v.t)}</b><small>${e(v.g)}</small></div><div class="dhof">${e(B().name)}<br>${e(B().adr||'')}</div></div>${v.kopf.length?`<div class="dfelder">${v.kopf.map(k=>`<div class="dk"><span>${e(k)}:</span><i></i></div>`).join('')}</div>`:''}<table><thead><tr>${v.sp.map(s=>`<th>${e(s)}</th>`).join('')}</tr></thead><tbody>${`<tr>${v.sp.map(()=>'<td></td>').join('')}</tr>`.repeat(v.z)}</tbody></table><p class="dhinweis">${e(v.h)}</p><p class="dfuss">Seite ____</p>`;
  let s=document.getElementById('hbdruckstil');if(!s){s=document.createElement('style');s.id='hbdruckstil';document.head.append(s)}s.textContent=`@page{size:A4 ${v.quer?'landscape':'portrait'};margin:12mm}`;
  document.body.classList.add('hbdrucken');const aus=()=>{document.body.classList.remove('hbdrucken');removeEventListener('afterprint',aus)};addEventListener('afterprint',aus);setTimeout(()=>{print();setTimeout(aus,1500)},60)}
const uid=()=>Math.random().toString(36).slice(2,10),leer=()=>({id:'',n:'',f:'',tel:'',mail:'',adr:''});
const sichern=(L,msg)=>{const alt=kontakte();KarteiBetrieb.set({...B(),kontakte:L},msg,()=>KarteiBetrieb.set({...B(),kontakte:alt},'Rückgängig gemacht'))};
const oben=()=>document.getElementById('vKartei').scrollIntoView({block:'start'});
document.addEventListener('click',ev=>{const t=ev.target.closest('[data-hbkap],[data-hbdruck],[data-hbedit],[data-hbx],[data-hbkreis],[data-hbstelle]');if(!t||!HB)return;const d=t.dataset;
  if(d.hbdruck){drucken(d.hbdruck);return}
  if('hbkap' in d){ST={k:d.hbkap,q:''};KF=null;KarteiRender();oben();return}
  if(!darf())return;
  if(d.hbedit){KF={...leer(),...kontakte().find(k=>k.id===d.hbedit)};ST={k:'kontakte',q:''}}
  if(d.hbstelle){const s=HB.stellen.find(x=>x.n===d.hbstelle);KF={...leer(),n:s.n,f:s.f}}
  if(d.hbkreis){const k=HB.kreise.find(x=>x.n===d.hbkreis),L=kontakte();sichern([...L,...k.kontakte.filter(x=>!L.some(y=>y.n.toLowerCase()===x.n.toLowerCase())).map(x=>({id:uid(),...x}))],'Ämter übernommen');return}
  if(d.hbx==='neu')KF=leer();if(d.hbx==='weg')KF=null;
  if(d.hbx==='del'){const id=KF.id;KF=null;sichern(kontakte().filter(k=>k.id!==id),'Kontakt gelöscht');return}
  if(d.hbx==='ok'){const k=Object.fromEntries(Object.entries(KF).map(([a,b])=>[a,String(b||'').trim()]));if(!k.n){document.querySelector('[data-hbk1="n"]').focus();return}
    KF=null;sichern(k.id?kontakte().map(x=>x.id===k.id?k:x):[...kontakte(),{...k,id:uid()}],'Kontakt gespeichert');return}
  KarteiRender();oben()});
/* Reiter „Hofbuch“ führt immer zur Übersicht */
document.addEventListener('click',ev=>{if(ev.target.closest('[data-kv="hofbuch"]')){ST={k:'',q:''};KF=null}},true);
document.addEventListener('input',ev=>{const t=ev.target;
  if(t.dataset.hbk1&&KF){KF[t.dataset.hbk1]=t.value;if(t.dataset.hbk1==='n'&&!KF.f){const s=HB.stellen.find(x=>x.n===t.value);if(s){KF.f=s.f;document.querySelector('[data-hbk1="f"]').value=s.f}}return}
  if(t.id==='hbq'){ST.q=t.value;const p=t.selectionStart;KarteiRender();const i=document.getElementById('hbq');i.focus();try{i.setSelectionRange(p,p)}catch(_){}}});
})();
