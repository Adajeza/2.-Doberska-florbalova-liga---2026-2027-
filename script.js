let data = null;
const esc = v => String(v ?? '').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
(async()=>{try {const {data:row,error}=await db.from('dfl_season').select('data').eq('id',1).single();if(error)throw error;data=row.data;setupTabs();renderAll();renderHistory(data);}catch(e){document.body.insertAdjacentHTML('afterbegin','<p role="alert">Data ligy se nepodařilo načíst. Obnovte stránku.</p>');console.error(e);}})();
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
  el.innerHTML = '<h2>Ligová tabulka</h2><p class="sub">Pořadí týmů v sezóně 2026/2027</p>'; 

  // init stats
  const stats = {};
  data.teams.forEach(t => {
    stats[t.name] = { played:0, win:0, otWin:0, draw:0, otLoss:0, loss:0, points:0, gf:0, ga:0 };
  });

  data.matches.forEach(m => {
    if (!m.played) return;
    const home = m.home, away = m.away;
    const hg = Number(m.homeGoals), ag = Number(m.awayGoals);
    if (!(home in stats) || !(away in stats)) return;

    stats[home].played++; stats[away].played++;
    stats[home].gf += hg; stats[home].ga += ag;
    stats[away].gf += ag; stats[away].ga += hg;

   if (m.resultType === 'shootout') {
  if (hg > ag) {
    stats[home].otWin++;
    stats[home].points += 2;
    stats[away].otLoss++;
    stats[away].points += 1;
  } else if (hg < ag) {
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

  let html = '<table><thead><tr><th>Poř.</th><th>Tým</th><th>Zápasy</th><th>V</th><th>VpN</th><th>R</th><th>PpN</th><th>P</th><th>Body</th><th>Skóre</th></tr></thead><tbody>';
  arr.forEach((r,i) => {
    html += `<tr><td>${i+1}</td><td>${teamLabel(r.name)}</td><td>${r.played}</td><td>${r.win}</td><td>${r.otWin}</td><td>${r.draw}</td><td>${r.otLoss}</td><td>${r.loss}</td><td>${r.points}</td><td>${r.gf}:${r.ga}</td></tr>`;
  });
  html += '</tbody></table>';
  el.insertAdjacentHTML('beforeend', '<div class="table-scroll" tabindex="0">'+html+'</div>');
  const toggle = document.createElement('button');
  toggle.className = 'mobile-table-note';
  toggle.textContent = 'Zobrazit všechny sloupce';
  toggle.setAttribute('aria-expanded','false');
  toggle.addEventListener('click',()=>{const full=el.classList.toggle('full-table');toggle.textContent=full?'Zobrazit stručnou tabulku':'Zobrazit všechny sloupce';toggle.setAttribute('aria-expanded',String(full));});
  el.appendChild(toggle);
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
    let section = `<details class="roster ${teamColor(team.name)==='#FFFFFF'?'all-stars':''}" style="--team:${teamColor(team.name)}"><summary>${teamLabel(team.name)} <span>${team.players.length} hráčů</span></summary><div class="table-scroll" tabindex="0">`;
    section += '<table><thead><tr><th>Číslo</th><th>Příjmení a jméno</th><th>Pozice</th><th>Zápasy</th><th>Góly / Obdržené</th></tr></thead><tbody>';
    team.players.forEach(p => {
      const isG = p.position && p.position.toUpperCase() === 'G';
      const num = p.number === null ? '' : p.number;
      const matches = ('matches' in p) ? p.matches : 0;
      const goals = ('goals' in p) ? p.goals : 0;
      const ga = ('goalsAgainst' in p) ? p.goalsAgainst : 0;
      section += `<tr><td>${esc(num)}</td><td>${esc(p.name)}</td><td class="${isG? 'gk':''}">${esc(p.position || '')}</td><td>${matches}</td><td>${isG? ga : goals}</td></tr>`;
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
  list.forEach((p,i) => html += `<tr><td>${i+1}</td><td>${esc(p.name)}</td><td>${teamLabel(p.team)}</td><td>${p.matches}</td><td>${p.goals}</td></tr>`);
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
  list.forEach((g,i) => html += `<tr><td>${i+1}</td><td class="gk">${esc(g.name)}</td><td>${teamLabel(g.team)}</td><td>${g.matches}</td><td>${g.goalsAgainst}</td><td>${g.avg.toFixed(2)}</td></tr>`);
  html += '</tbody></table>';
  el.insertAdjacentHTML('beforeend', '<div class="table-scroll" tabindex="0">'+html+'</div>');
}


function teamColor(name){return ({'homolkovi vepři':'#FF33CC','vepři':'#FF33CC','ybalgyn team':'#F79646','kohouti studnice':'#FFFF00','hroši':'#92D050','skalka':'#FF0000','vratné lahve':'#000000','all-stars':'#FFFFFF','pop a šrot':'#7030A0'})[String(name).toLowerCase()]||'#94a3b8';}
function teamLabel(name){return `<span class="team-label"><i class="${teamColor(name)==='#FFFFFF'?'all-stars':''}" style="--team:${teamColor(name)}"></i><span>${esc(name)}</span></span>`;}
function dateLabel(date){const d=new Date(date+'T12:00:00');return isNaN(d)?esc(date):d.toLocaleDateString('cs-CZ',{weekday:'long',day:'numeric',month:'long',year:'numeric'});}
function matchCard(m){return `<article class="match" style="--home:${teamColor(m.home)};--away:${teamColor(m.away)}"><div>${teamLabel(m.home)}</div><div class="score">${m.played?esc(m.homeGoals)+':'+esc(m.awayGoals):'VS'}${m.played&&m.resultType==='shootout'?'<small>po nájezdech</small>':''}</div><div>${teamLabel(m.away)}</div></article>`;}
function matchGroups(matches){const groups=new Map();matches.forEach(m=>{if(!groups.has(m.date))groups.set(m.date,[]);groups.get(m.date).push(m);});return [...groups].map(([d,ms])=>`<div class="match-day"><h3>${dateLabel(d)}</h3>${ms.map(matchCard).join('')}</div>`).join('');}
function renderNextDay(){const el=document.getElementById('next-day');const future=data.matches.filter(m=>!m.played).sort((a,b)=>a.date.localeCompare(b.date));if(!future.length){el.hidden=true;return;}const d=future[0].date;el.innerHTML=`<div class="eyebrow">ZÁPASOVÉ CENTRUM</div><h2>Nejbližší hrací den</h2><div class="next-date">${dateLabel(d)}</div><div class="next-matches">${future.filter(m=>m.date===d).map(matchCard).join('')}</div>`;}
function podium(list,goalie){return `<div class="podium">${list.slice(0,3).map((p,i)=>`<article class="leader rank-${i+1}"><div class="medal">${['🥇','🥈','🥉'][i]} ${i+1}. místo</div><strong>${esc(p.name)}</strong>${teamLabel(p.team)}<div class="leader-value">${goalie?p.avg.toFixed(2):p.goals}</div><small>${goalie?'obdržených na zápas':'gólů'} · ${p.matches} záp.</small></article>`).join('')}</div>`;}
