let data = null;
const esc = v => String(v ?? '').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
(async()=>{try {const {data:row,error}=await db.from('dfl_season').select('data').eq('id',1).single();if(error)throw error;data=row.data;fixNames();setupTabs();renderAll();renderHistory(data);}catch(e){document.body.insertAdjacentHTML('afterbegin','<p role="alert">Data ligy se nepodařilo načíst. Obnovte stránku.</p>');console.error(e);}})();
// ---- UI: záložky ----
function setupTabs(){
  const buttons = document.querySelectorAll('.tab-button');
  buttons.forEach(btn => {
    btn.addEventListener('click', () => {
      buttons.forEach(b => b.classList.remove('active'));
      document.querySelectorAll('.tab-content').forEach(s => s.style.display = 'none');
      btn.classList.add('active');document.getElementById('next-day').style.display=btn.dataset.tab==='tab-history'?'none':'';
      const id = btn.dataset.tab;
      const el = document.getElementById(id);
      if (el) el.style.display = 'block';
    });
  });
  // zobrazit první
  document.querySelectorAll('.tab-content').forEach(s=>s.style.display='none');
  const first = document.querySelector('.tab-button.active');
  if (first) {
    const el = document.getElementById(first.dataset.tab);
    if (el) el.style.display = 'block';
  }
}

// ---- Všechny render funkce ----
function renderAll(){
  renderNextDay();
  renderTable();
  renderResults();
  renderSchedule();
  renderRosters();
  renderScorers();
  renderGoalies();
}

// --- TABULKA ---
function renderTable(){
  const el = document.getElementById('tab-tabulka');
  if (!data || !el) return;
  el.innerHTML = '<h2>Ligová tabulka</h2><p class="sub">Sezóna 2026/2027 · Kliknutím na tým zobrazíš jeho historii.</p>'; 

  const arr=standings(data);
  let html = '<table><thead><tr><th>Poř.</th><th>Tým</th><th>Zápasy</th><th>V</th><th>VpN</th><th>R</th><th>PpN</th><th>P</th><th>Body</th><th>Skóre</th><th>Forma</th></tr></thead><tbody>';
  arr.forEach((r,i) => {
    html += `<tr><td>${i+1}</td><td>${teamLabel(r.name)}<div class="compact">${form(r.name)}</div></td><td>${r.played}</td><td>${r.win}</td><td>${r.otWin}</td><td>${r.draw}</td><td>${r.otLoss}</td><td>${r.loss}</td><td>${r.points}</td><td>${r.gf}:${r.ga}</td><td>${form(r.name)}</td></tr>`;
  });
  html += '</tbody></table>';
  el.insertAdjacentHTML('beforeend', '<div class="table-scroll" tabindex="0">'+html+'</div>');
  const toggle = document.createElement('button');
  toggle.className = 'mobile-table-note';
  toggle.textContent = 'Zobrazit všechny sloupce';
  toggle.setAttribute('aria-expanded','false');
  toggle.addEventListener('click',()=>{const full=el.classList.toggle('full-table');toggle.textContent=full?'Zobrazit stručnou tabulku':'Zobrazit všechny sloupce';toggle.setAttribute('aria-expanded',String(full));});
  el.appendChild(toggle);el.insertAdjacentHTML('beforeend',legend());
}

// --- VÝSLEDKY (odehrané) ---
function renderResults(){
  const el = document.getElementById('tab-vysledky');
  if (!data || !el) return;
  el.innerHTML = '<h2>Výsledky</h2>';

  const played = data.matches.filter(m => m.played).sort((a,b) => new Date(b.date) - new Date(a.date));
  if (!played.length) el.insertAdjacentHTML('beforeend','<p class="small">Žádné odehrané zápasy</p>');

  el.insertAdjacentHTML('beforeend', matchGroups(played));
}
function renderSchedule(){
  const el=document.getElementById('tab-rozpis');
  const future=data.matches.filter(m=>!m.played).sort((a,b)=>a.date.localeCompare(b.date));
  el.innerHTML='<h2>Rozpis zápasů</h2>'+ (future.length?matchGroups(future):'<p>Žádné naplánované zápasy</p>');
}

// --- SOUPISKY ---
function renderRosters(){
  const el = document.getElementById('tab-soupisky');
  if (!data || !el) return;
  el.innerHTML = '<h2>Soupisky</h2>';

  data.teams.forEach(team => {
    let section = `<details class="roster ${teamColor(team.name)==='#FFFFFF'?'all-stars':''}" style="--team:${teamColor(team.name)}"><summary>${teamLabel(team.name,false)} <span>${team.players.length} hráčů</span></summary><div class="table-scroll" tabindex="0">`;
    section += '<table><thead><tr><th>Číslo</th><th>Příjmení a jméno</th><th>Pozice</th><th>Zápasy</th><th>Góly / Obdržené</th></tr></thead><tbody>';
    team.players.forEach(p => {
      const isG = p.position && p.position.toUpperCase() === 'G';
      const num = p.number === null ? '' : p.number;
      const matches = ('matches' in p) ? p.matches : 0;
      const goals = ('goals' in p) ? p.goals : 0;
      const ga = ('goalsAgainst' in p) ? p.goalsAgainst : 0;
      section += `<tr><td>${esc(num)}</td><td>${playerLink(p.name,isG)}</td><td class="${isG? 'gk':''}">${esc(p.position || '')}</td><td>${matches}</td><td>${isG? ga : goals}</td></tr>`;
    });
    section += '</tbody></table></div></details>';
    el.insertAdjacentHTML('beforeend', section);
  });
}

// --- STŘELCI ---
function renderScorers(){
  const el = document.getElementById('tab-strelci');
  if (!data || !el) return;
  el.innerHTML = '<h2>Střelci</h2>';

  const list = [];
  data.teams.forEach(team => {
  team.players.forEach(p => {
    if (p.position && p.position.toUpperCase() === 'G') return;

    const matches = Number(p.matches) || 0;

    // Do střelců pouze hráči, kteří odehráli alespoň 1 zápas
    if (matches < 1) return;

    list.push({
      name: p.name,
      team: team.name,
      goals: Number(p.goals) || 0,
      matches: matches
    });
  });
});

  list.sort((a, b) =>
  b.goals - a.goals ||
  a.matches - b.matches ||
  a.name.localeCompare(b.name, 'cs')
);
  el.insertAdjacentHTML('beforeend', podium(list, false));
  let html = '<table><thead><tr><th>Poř.</th><th>Jméno</th><th>Tým</th><th>Zápasy</th><th>Góly</th></tr></thead><tbody>';
  list.forEach((p,i) => html += `<tr><td>${i+1}</td><td>${playerLink(p.name,false)}</td><td>${teamLabel(p.team)}</td><td>${p.matches}</td><td>${p.goals}</td></tr>`);
  html += '</tbody></table>';
  el.insertAdjacentHTML('beforeend', '<div class="table-scroll" tabindex="0">'+html+'</div>');
}

// --- GÓLMANI ---
function renderGoalies(){
  const el = document.getElementById('tab-golmani');
  if (!data || !el) return;
  el.innerHTML = '<h2>Statistika gólmanů</h2>';

  const list = [];
  data.teams.forEach(team => {
  team.players.forEach(p => {
    if (!p.position || p.position.toUpperCase() !== 'G') return;

    const matches = Number(p.matches) || 0;
    const goalsAgainst = Number(p.goalsAgainst) || 0;

    // Do statistik pouze brankáři, kteří odehráli alespoň 1 zápas
    if (matches < 1) return;

    list.push({
      name: p.name,
      team: team.name,
      matches: matches,
      goalsAgainst: goalsAgainst,
      avg: goalsAgainst / matches
    });
  });
});

  list.sort((a, b) =>
  a.avg - b.avg ||
  b.matches - a.matches ||
  a.name.localeCompare(b.name, 'cs')
);

  el.insertAdjacentHTML('beforeend', podium(list, true));
  let html = '<table><thead><tr><th>Poř.</th><th>Jméno</th><th>Tým</th><th>Zápasy</th><th>Obdržené</th><th>Průměr</th></tr></thead><tbody>';
  list.forEach((g,i) => html += `<tr><td>${i+1}</td><td class="gk">${playerLink(g.name,true)}</td><td>${teamLabel(g.team)}</td><td>${g.matches}</td><td>${g.goalsAgainst}</td><td>${g.avg.toFixed(2)}</td></tr>`);
  html += '</tbody></table>';
  el.insertAdjacentHTML('beforeend', '<div class="table-scroll" tabindex="0">'+html+'</div>');
}


function teamColor(name){return ({'homolkovi vepři':'#FF33CC','vepři':'#FF33CC','ybalgyn team':'#F79646','kohouti studnice':'#FFFF00','hroši':'#92D050','skalka':'#FF0000','vratné lahve':'#000000','all-stars':'#FFFFFF','pop a šrot':'#7030A0'})[String(name).toLowerCase()]||'#94a3b8';}
function teamLabel(name,clickable=true){
 if(clickable)return `<button type="button" class="team-link" data-team="${esc(name)}">${teamLabel(name,false)}</button>`;
 return `<span class="team-label"><i class="${teamColor(name)==='#FFFFFF'?'all-stars':''}" style="--team:${teamColor(name)}"></i><span>${esc(name)}</span></span>`;}
function dateLabel(date){const d=new Date(date+'T12:00:00');return isNaN(d)?esc(date):d.toLocaleDateString('cs-CZ',{weekday:'long',day:'numeric',month:'long',year:'numeric'});}
function matchCard(m,details=true){return `<article class="match" style="--home:${teamColor(m.home)};--away:${teamColor(m.away)}"><div>${teamLabel(m.home,!details||!m.played)}${m.played&&details?`<button class="open-game" data-game="${data.matches.indexOf(m)}" aria-label="Detail utkání ${esc(m.home)} – ${esc(m.away)}">Detail ›</button>`:''}</div><div class="score">${m.played?esc(m.homeGoals)+':'+esc(m.awayGoals):'VS'}${m.played&&m.resultType==='shootout'?'<small>po nájezdech</small>':''}</div><div>${teamLabel(m.away,!details||!m.played)}</div></article>`;}
function matchGroups(matches){const groups=new Map();matches.forEach(m=>{if(!groups.has(m.date))groups.set(m.date,[]);groups.get(m.date).push(m);});return [...groups].map(([d,ms])=>`<div class="match-day"><h3>${dateLabel(d)}</h3>${ms.map(m=>matchCard(m)).join('')}</div>`).join('');}
function renderNextDay(){const el=document.getElementById('next-day');const future=data.matches.filter(m=>!m.played).sort((a,b)=>a.date.localeCompare(b.date));if(!future.length){el.hidden=true;return;}const d=future[0].date;el.innerHTML=`<div class="eyebrow">ZÁPASOVÉ CENTRUM</div><h2>Nejbližší hrací den</h2><div class="next-date">${dateLabel(d)}</div><div class="next-matches">${future.filter(m=>m.date===d).map(matchCard).join('')}</div>`;}
function podium(list,goalie){return `<div class="podium">${list.slice(0,3).map((p,i)=>`<article class="leader rank-${i+1}"><div class="medal">${['🥇','🥈','🥉'][i]} ${i+1}. místo</div><strong>${playerLink(p.name,goalie)}</strong>${teamLabel(p.team)}<div class="leader-value">${goalie?p.avg.toFixed(2):p.goals}</div><small>${goalie?'obdržených na zápas':'gólů'} · ${p.matches} záp.</small></article>`).join('')}</div>`;}

let archive;
function fixNames(){
 for(const t of data.teams)for(const p of t.players){
  if(t.name==='Skalka'&&+p.number===4&&p.name==='Matěj Stodůlka')p.name='Jakub Stodůlka';
  if(t.name==='Pop a Šrot'&&p.position==='G'&&p.name==='Filip Matějů')p.name='Filip Matějů II.';
 }
}
const labels={V:'Výhra',VN:'Výhra po nájezdech',R:'Remíza',PN:'Prohra po nájezdech',P:'Prohra'};
function result(m,team){
 const diff=(m.homeGoals-m.awayGoals)*(team===m.home?1:-1);
 return !diff?'R':(diff>0?'V':'P')+(m.resultType==='shootout'?'N':'');
}
function form(team){
 const today=new Date().toLocaleDateString('sv-SE',{timeZone:'Europe/Prague'});
 const games=data.matches.filter(m=>m.played&&m.date<=today&&[m.home,m.away].includes(team))
  .sort((a,b)=>a.date.localeCompare(b.date)).slice(-5).reverse();
 return '<div class="strip">'+games.map(m=>{
  const k=result(m,team),desc=esc(`${labels[k]} · ${dateLabel(m.date)} · ${m.home} ${m.homeGoals}:${m.awayGoals} ${m.away}`);
  return `<button data-game="${data.matches.indexOf(m)}" class="chip ${k}" title="${desc}" aria-label="${desc}">${k}</button>`;
 }).join('')+'</div>';
}
function legend(){
 return '<p class="hint"><b>Forma</b> · Posledních 5 zápasů do dneška, nejnovější vlevo. Kliknutím otevřeš detail.</p><div class="legend">'+Object.entries(labels).map(([k,label])=>`<span><b class="chip ${k}">${k}</b> ${label}</span>`).join('')+'</div>';
}
const key=name=>name.trim().normalize('NFC').toLocaleLowerCase('cs');
function playerLink(name,goalie){
 return `<button class="person" data-profile="${esc(name)}" data-role="${goalie?'G':'P'}">${esc(name)}</button>`;
}
function conceded(m,side){
 const other=side==='home'?'away':'home', goals=Number(m[other+'Goals']);
 return m.entry[side].against??(goals-Number(m.resultType==='shootout'&&goals>Number(m[side+'Goals'])));
}
function lineup(m,side){
 const t=data.teams.find(t=>t.name===m[side]),e=m.entry[side],winner=m.entry.shootoutScorer;
 const link=id=>{
  const p=t?.players.find(p=>p.id===id);
  return p?playerLink(p.name,p.position==='G'):'Jméno nedostupné';
 };
 const guests=e.guestGoals||0;
 const keeper=e.keeper==='guest-keeper'?'Zapůjčený brankář · bez statistik':e.keeper?link(e.keeper)+' · obdržel '+esc(conceded(m,side)):'Neuveden';
 const row=(name,n,decisive)=>`<div class="lineup"><span>${name}${decisive?'<small>Rozhodující nájezd</small>':''}</span><b>${esc(n)}</b></div>`;
 const goals=id=>Number(e.goals?.[id])||0;
 const ids=[...new Set([...(e.players||[]),...Object.keys(e.goals||{})])].sort((a,b)=>goals(b)-goals(a));
 return `<section><h3>${teamLabel(t?.name||m[side])}</h3><div class="lineup"><b>Hráči</b><b>Góly</b></div>
 ${ids.map(id=>row(link(id),goals(id),id===winner)).join('')}
 ${guests?row('Zapůjčení hráči',guests,winner==='guest-'+side):''}
 <p><b>Brankář</b><br>${keeper}</p></section>`;
}
function game(m){
 return `<div class="eyebrow">2. ROČNÍK</div><h2 id="headline">${dateLabel(m.date)}</h2>${matchCard(m,false)}
 ${m.entry?.home&&m.entry.away?'<div class="pair">'+lineup(m,'home')+lineup(m,'away')+'</div>':'<p>K tomuto výsledku není k dispozici podrobný zápis.</p>'}
 ${m.resultType==='shootout'?'<p class="hint">Rozhodující nájezd je ve skóre i v gólech střelce. Brankáři se nepočítá jako obdržený gól.</p>':''}`;
}
function profile(name,g){
 let total=0,sum=0,rows='',games=[];
 const avg=(n,z)=>z?(n/z).toFixed(2).replace('.',','):'–';
 for(const [year,s] of [['2026/27',data],['2025/26',archive]]){
  if(!s)continue;
  for(const t of s.teams)for(const p of t.players){
   if((p.position==='G')!==g||key(p.name)!==key(name))continue;
   const z=Number(p.matches)||0,n=Number(g?p.goalsAgainst:p.goals)||0;
   total+=z;sum+=n;
   rows+=`<tr><td>${year}<br>${teamLabel(t.name)} ${p.number!=null?'#'+esc(p.number):''}</td><td>${z}</td><td>${n}</td><td>${avg(n,z)}</td></tr>`;
   if(!p.id)continue;
   for(const m of s.matches){
    if(!m.played||!m.entry)continue;
    const side=m.home===t.name?'home':m.away===t.name?'away':null,e=m.entry[side];
    if(!e||!(g?e.keeper===p.id:e.players?.includes(p.id)))continue;
    const n=g?conceded(m,side):e.goals?.[p.id]||0;
    games.push({m,n,decisive:m.entry.shootoutScorer===p.id});
   }
  }
 }
 return `<div class="eyebrow">${g?'BRANKÁŘ':'HRÁČ'} · DFL</div><h2 id="headline">${esc(name)}</h2>
 ${!archive?'<p>'+(archive===false?'Archiv nedostupný. Pouze aktuální ročník.':'Načítání archivu…')+'</p>':''}
 <div class="table-scroll"><table><thead><tr><th>Ročník a tým</th><th>Zápasy</th><th>${g?'Obdržené':'Góly'}</th><th>Na zápas</th></tr></thead><tbody>${rows}</tbody>
 <tfoot><tr><td>Celkem</td><td>${total}</td><td>${sum}</td><td>${avg(sum,total)}</td></tr></tfoot></table></div>
 <h3>Zápasy s podrobným zápisem</h3><p class="hint">Součty zahrnují i utkání bez podrobného zápisu.</p>
 ${games.sort((a,b)=>b.m.date.localeCompare(a.m.date)).map(({m,n,decisive})=>`<button class="appearance" data-game="${data.matches.indexOf(m)}"><small>${dateLabel(m.date)} · ${g?'Obdržené góly':'Góly'} ${esc(n)}${decisive?' · Rozhodující nájezd':''}</small>${esc(m.home)} ${esc(m.homeGoals)}:${esc(m.awayGoals)} ${esc(m.away)} ${m.resultType==='shootout'?'po nájezdech':''} ›</button>`).join('')||'<p>Zatím žádný podrobný zápis.</p>'}`;
}
const modal=document.getElementById('detail'),stack=[];
function showDetail(){
 const item=stack.at(-1);
 document.getElementById('previous').hidden=stack.length<2;
 document.getElementById('sheet').innerHTML=item.team?teamProfile(item.team):item.profile?profile(item.profile,item.role==='G'):game(data.matches[item.game]);
 if(!modal.open)modal.showModal();
 document.getElementById('dismiss').focus();
 modal.scrollTop=0;
}
function refreshProfile(){if(stack.at(-1)?.profile||stack.at(-1)?.team)showDetail();}
document.addEventListener('click',event=>{
 const button=event.target.closest('[data-game],[data-profile],[data-team]');
 if(button){stack.push({...button.dataset});showDetail();}
});
document.getElementById('previous').onclick=()=>{stack.pop();showDetail();};
document.getElementById('dismiss').onclick=()=>modal.close();
modal.onclose=()=>{stack.length=0;};

function standings(season){
  // init stats
  const stats = {};
  season.teams.forEach(t => {
    stats[t.name] = { played:0, win:0, otWin:0, draw:0, otLoss:0, loss:0, points:0, gf:0, ga:0 };
  });

  season.matches.forEach(m => {
    if (!m.played) return;
    const home = m.home, away = m.away;
    const hg = Number(m.homeGoals), ag = Number(m.awayGoals);
    if (!(home in stats) || !(away in stats)) return;

    stats[home].played++; stats[away].played++;
    stats[home].gf += hg; stats[home].ga += ag;
    stats[away].gf += ag; stats[away].ga += hg;

   if (m.resultType === 'shootout' || m.resultType==='overtime') {
  if (season===archive ? m.winner===home : hg > ag) {
    stats[home].otWin++;
    stats[home].points += 2;
    stats[away].otLoss++;
    stats[away].points += 1;
  } else if (season===archive ? m.winner!==home : hg < ag) {
    stats[away].otWin++;
    stats[away].points += 2;
    stats[home].otLoss++;
    stats[home].points += 1;
  }
} else if (hg > ag) {
  stats[home].win++;
  stats[home].points += 3;
  stats[away].loss++;
} else if (hg < ag) {
  stats[away].win++;
  stats[away].points += 3;
  stats[home].loss++;
} else {
  stats[home].draw++;
  stats[away].draw++;
  stats[home].points += 1;
  stats[away].points += 1;
}
  });

  const arr = Object.keys(stats).map(name => {
    const s = stats[name];
    return { name, ...s, diff: s.gf - s.ga };
  });

  arr.sort((a,b) => b.points - a.points || b.diff - a.diff || b.gf - a.gf);

 return arr;
}
function teamProfile(name){
 let html=`<div class="eyebrow">HISTORIE TÝMU</div><h2 id="headline">${teamLabel(name,false)}</h2>`;
 for(const [year,s] of [['2026/2027',data],['2025/2026',archive]]){
  if(!s){html+=s===false?'<p>Archiv se nepodařilo načíst.</p>':'<p>Načítání archivu…</p>';continue;}
  const rows=standings(s),i=rows.findIndex(t=>key(t.name)===key(name)),r=rows[i];
  if(!r){html+=`<p>${year} · Tým se nezúčastnil.</p>`;continue;}
  const games=s.matches.filter(m=>m.played&&[m.home,m.away].includes(r.name)).reverse().sort((a,b)=>b.date.localeCompare(a.date));
  const stats=[['Zápasy',r.played],['Body',r.points],['Skóre',r.gf+':'+r.ga],['Výhry',r.win],['Výhry po nájezdech',r.otWin],['Remízy',r.draw],['Prohry po nájezdech',r.otLoss],['Prohry',r.loss],['Rozdíl skóre',(r.diff>0?'+':'')+r.diff]];
  html+=`<section class="season"><div class="eyebrow">${year} · ${s===data?'PRŮBĚŽNĚ':'KONEČNÉ POŘADÍ'}</div>
  <h3>${r.played?(i+1)+'. místo z '+rows.length+' týmů':'Bez odehraného zápasu'}</h3>
  <dl>${stats.map(([label,n])=>`<div><dt>${label}</dt><dd>${n}</dd></div>`).join('')}</dl>
  ${games.length?`<details><summary>Výsledky (${games.length})</summary>${games.map(m=>{
   const tag=s===data?'button':'div';
   return `<${tag} class="appearance" ${s===data?'data-game="'+data.matches.indexOf(m)+'"':''}><small>${dateLabel(m.date)}</small>${esc(m.home)} ${esc(m.homeGoals)}:${esc(m.awayGoals)} ${esc(m.away)}${m.resultType==='shootout'?' po nájezdech':''}</${tag}>`;
  }).join('')}</details>`:''}</section>`;
 }
 return html;
}
