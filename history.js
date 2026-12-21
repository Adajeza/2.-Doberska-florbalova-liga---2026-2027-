function historicalRows(seasons,goalie){
 const map=new Map();
 for(const [year,s] of seasons)for(const t of s.teams)for(const p of t.players){
  if((p.position==='G')!==goalie||!(Number(p.matches)>0))continue;
  let name=p.name.trim().normalize('NFC');
  if(year===2&&t.name==='Skalka'&&Number(p.number)===4&&name==='Matěj Stodůlka')name='Jakub Stodůlka';
  if(year===2&&t.name==='Pop a Šrot'&&goalie&&name==='Filip Matějů')name='Filip Matějů II.';
  const key=name.toLocaleLowerCase('cs');const r=map.get(key)||{name,matches:0,goals:0,goalsAgainst:0,years:new Set()};
  r.matches+=Number(p.matches)||0;r.goals+=Number(p.goals)||0;r.goalsAgainst+=Number(p.goalsAgainst)||0;r.years.add(year);map.set(key,r);
 }
 return [...map.values()].map(r=>({...r,avg:r.goalsAgainst/r.matches})).sort((a,b)=>goalie?a.avg-b.avg||b.matches-a.matches||a.name.localeCompare(b.name,'cs'):b.goals-a.goals||a.matches-b.matches||a.name.localeCompare(b.name,'cs'));
}
async function renderHistory(current){const el=document.getElementById('tab-history');el.innerHTML='<h2>Historie DFL</h2><p>Načítání archivu…</p>';try{
 const res=await fetch('archiv-1/data.json');if(!res.ok)throw Error('Archiv nedostupný');const first=await res.json();archive=first;refreshProfile();
 const table=(goalie)=>{const rows=historicalRows([[1,first],[2,current]],goalie);return '<div class="table-scroll"><table><thead><tr><th>Poř.</th><th>Jméno</th><th>Ročníky</th><th>Zápasy</th>'+ (goalie?'<th>Obdržené</th><th>Průměr</th>':'<th>Góly</th>')+'</tr></thead><tbody>'+rows.map((r,i)=>`<tr><td>${i+1}</td><td>${playerLink(r.name,goalie)}</td><td>${r.years.size}</td><td>${r.matches}</td>${goalie?`<td>${r.goalsAgainst}</td><td>${r.avg.toFixed(2)}</td>`:`<td>${r.goals}</td>`}</tr>`).join('')+'</tbody></table></div>';};
 el.innerHTML='<h2>Historie DFL</h2><p class="sub">Od sezóny 2025/2026 · včetně aktuálního ročníku</p><div class="history-nav"><button data-h="sc">Historická tabulka střelců</button><button data-h="gk">Historie brankářů</button><button data-h="ar">Archiv ročníků</button></div><div id="history-body"></div>';
 const views={sc:()=>'<h3>Historická tabulka střelců</h3>'+table(false),gk:()=>'<h3>Historie brankářů</h3>'+table(true),ar:()=>'<h3>Archiv ročníků</h3><article class="history-archive"><h3>1. ročník · 2025/2026</h3><p>Ukončený ročník</p><a href="archiv-1/index.html">Otevřít tabulku, výsledky, soupisky a statistiky</a></article>'};
 const show=k=>{document.getElementById('history-body').innerHTML=views[k]();el.querySelectorAll('[data-h]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.h===k)));};el.querySelectorAll('[data-h]').forEach(b=>b.onclick=()=>show(b.dataset.h));show('sc');
 }catch(e){archive=false;refreshProfile();el.innerHTML='<h2>Historie DFL</h2><p>Archiv se nepodařilo načíst. Obnovte stránku.</p>';}}
