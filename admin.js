const $=id=>document.getElementById(id), status=t=>$('status').textContent=t;
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
let season,version,busy=false,selectedSeason=2;
const seasonTable=()=>selectedSeason===3?'dfl_draft':'dfl_season';
async function load(){const {data,error}=await db.from(seasonTable()).select('data,updated_at').eq('id',1).single();if(error)throw error;season=data.data;version=data.updated_at;}
async function save(next){if(busy)return false;busy=true;$('seasonChoice').disabled=true;try{const {data,error}=await db.from(seasonTable()).update({data:next,updated_at:new Date().toISOString()}).eq('id',1).eq('updated_at',version).select('updated_at').maybeSingle();if(error)throw error;if(!data)throw Error('Data se mezitím změnila nebo nemáš oprávnění. Obnov stránku.');season=next;version=data.updated_at;status(selectedSeason===3?'Koncept uložen. Není veřejný.':'Uloženo. Veřejný web zobrazí změny po obnovení.');return true;}finally{busy=false;$('seasonChoice').disabled=false;}}
function run(fn){return async ev=>{ev?.preventDefault();if(busy)return;try{await fn(ev);}catch(e){status(e.message||String(e));}}}
async function init(){const {data:{session}}=await db.auth.getSession();if(!session||session.user.id!==DFL_ADMIN){$('login').hidden=false;$('app').hidden=true;return;}await load();$('login').hidden=true;$('app').hidden=false;showMatches();}
$('login').onsubmit=run(async()=>{const {data,error}=await db.auth.signInWithPassword({email:$('email').value,password:$('password').value});$('password').value='';if(error)throw error;if(data.user.id!==DFL_ADMIN){await db.auth.signOut();throw Error('Tento účet není administrátor.');}status('Přihlášeno.');await init();});
$('logout').onclick=run(async()=>{await db.auth.signOut();season=null;$('view').innerHTML='';await init();status('Odhlášeno.');});
$('seasonChoice').onchange=run(async()=>{const old=selectedSeason;selectedSeason=Number($('seasonChoice').value);$('view').innerHTML='';try{await load();showMatches();status(selectedSeason===3?'Neveřejný koncept 2027/2028':'Aktuální ročník');}catch(e){selectedSeason=old;$('seasonChoice').value=String(old);await load();showMatches();throw e;}});
$('matches').onclick=()=>{if(!busy)showMatches();};$('players').onclick=()=>{if(!busy)showPlayers();};$('backup').onclick=()=>{const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([JSON.stringify(season,null,2)],{type:'application/json'}));a.download='DFL-zaloha-'+selectedSeason+'.json';a.click();URL.revokeObjectURL(a.href);};
const options=(arr,selected)=>arr.map(([v,n])=>`<option value="${esc(v)}" ${v===selected?'selected':''}>${esc(n)}</option>`).join('');
function showMatches(){const teams=season.teams.map(t=>[t.name,t.name]);$('view').innerHTML=`<form id="newMatch"><h2>Přidat zápas</h2><label>Datum<input type="date" id="date" required></label><label>Domácí<select id="home">${options(teams)}</select></label><label>Hosté<select id="away">${options(teams,teams[1]?.[0])}</select></label><button>Přidat</button></form><h2>Zápasy</h2><label>Filtr<select id="filter"><option value="future">Neodehrané</option><option value="played">Odehrané</option><option value="all">Všechny</option></select></label><div id="list"></div>`;
$('newMatch').onsubmit=run(async()=>{if($('home').value===$('away').value)throw Error('Vyber dva různé týmy.');const n=structuredClone(season);n.matches.push({id:crypto.randomUUID(),date:$('date').value,home:$('home').value,away:$('away').value,played:false,homeGoals:0,awayGoals:0,legacy:false});if(await save(n))showMatches();});
function list(){const f=$('filter').value;$('list').innerHTML=season.matches.filter(m=>f==='all'||(f==='played')===m.played).sort((a,b)=>a.date.localeCompare(b.date)).map(m=>`<article><b>${esc(m.date)} · ${esc(m.home)} – ${esc(m.away)}</b><p>${m.played?`${m.homeGoals}:${m.awayGoals}${m.resultType==='shootout'?' po nájezdech':''}`:'Neodehráno'}</p>${m.legacy?'<small>Historický zápas – individuální statistiky jsou již zahrnuté v importu.</small>':`<button data-match="${esc(m.id)}">${m.played?'Opravit výsledek':'Zadat výsledek'}</button>`}</article>`).join('');$('list').querySelectorAll('[data-match]').forEach(b=>b.onclick=()=>editMatch(b.dataset.match));} $('filter').onchange=list;list();}
function editMatch(id){const m=season.matches.find(m=>m.id===id);if(!m||m.legacy)return;const e=m.entry;const sideHtml=side=>{const t=season.teams.find(t=>t.name===m[side]);const old=e?.[side];return `<article><h3>${esc(t.name)}</h3><label>Brankář<select id="${side}Keeper" required><option value="">Vyber</option>${options(t.players.filter(p=>p.position==='G').map(p=>[p.id,p.name]),old?.keeper)}${options([["guest-keeper","Zapůjčený brankář – bez statistik"]],old?.keeper)}</select></label><div class="roster-head"><span>Účast / hráč</span><span>Góly</span></div>${t.players.filter(p=>p.position!=='G').map(p=>`<div class="line"><input aria-label="Účast ${esc(p.name)}" type="checkbox" id="p-${esc(p.id)}" ${old?.players.includes(p.id)?'checked':''}><label for="p-${esc(p.id)}">${esc(p.name)}</label><div class="goal-step"><button type="button" data-step="-1" aria-label="Odebrat gól ${esc(p.name)}">−</button><input aria-label="Góly ${esc(p.name)}" id="g-${esc(p.id)}" type="number" min="0" step="1" value="${old?.goals[p.id]||0}" required><button type="button" data-step="1" aria-label="Přidat gól ${esc(p.name)}">+</button></div></div>`).join('')}<label>Góly zapůjčených hráčů (bez osobních statistik)</label><div class="goal-step"><button type="button" data-guest="${side}" data-delta="-1" aria-label="Odebrat gól hostujícího hráče">−</button><input id="${side}Guest" aria-label="Góly zapůjčených hráčů" type="number" min="0" step="1" required value="${old?.guestGoals??0}"><button type="button" data-guest="${side}" data-delta="1" aria-label="Přidat gól zapůjčeného hráče">+</button></div><p class="team-total" data-side="${side}" aria-live="polite"></p></article>`;};
$('view').innerHTML=`<button id="back">Zpět</button><form id="result"><h2>${esc(m.home)} – ${esc(m.away)}</h2><label>Datum<input id="matchDate" type="date" value="${esc(m.date)}" required></label><div class="cols"><label>Domácí – konečné góly<input id="hg" type="number" min="0" step="1" value="${m.homeGoals}" required></label><label>Hosté – konečné góly<input id="ag" type="number" min="0" step="1" value="${m.awayGoals}" required></label></div><label><input id="shoot" type="checkbox" ${m.resultType==='shootout'?'checked':''}> Po nájezdech</label><p><small>Rozhodující nájezd zahrň do konečného skóre i do gólů střelce.</small></p><label id="shootLabel">Střelec rozhodujícího nájezdu<select id="shootScorer"><option value="">Vyber</option>${options(season.teams.filter(t=>[m.home,m.away].includes(t.name)).flatMap(t=>t.players.filter(p=>p.position!=='G').map(p=>[p.id,`${t.name}: ${p.name}`])),e?.shootoutScorer)}${options([['guest-home',`${m.home}: zapůjčený hráč`],['guest-away',`${m.away}: zapůjčený hráč`]],e?.shootoutScorer)}</select></label><div class="cols">${sideHtml('home')}${sideHtml('away')}</div><button>Uložit výsledek</button></form>`;
const refreshTotals=()=>{for(const side of ['home','away']){const t=season.teams.find(t=>t.name===m[side]);const ps=t.players.filter(p=>p.position!=='G');const count=ps.filter(p=>$('p-'+p.id).checked).length;const sum=ps.reduce((a,p)=>a+(Number($('g-'+p.id).value)||0),0)+(Number($(side+'Guest').value)||0);const expected=Number($(side==='home'?'hg':'ag').value);const el=document.querySelector(`[data-side="${side}"]`);el.textContent=`Hráči v poli: ${count} · Góly: ${sum} / ${expected}`;el.classList.toggle('mismatch',sum!==expected);}};
$('result').querySelectorAll('.line').forEach(row=>{const check=row.querySelector('input[type=checkbox]'),goal=row.querySelector('input[type=number]');const sync=()=>{if(Number(goal.value)>0)check.checked=true;refreshTotals();};goal.addEventListener('input',sync);check.addEventListener('change',()=>{if(!check.checked)goal.value='0';refreshTotals();});row.querySelectorAll('[data-step]').forEach(b=>b.onclick=()=>{goal.value=Math.max(0,(Number(goal.value)||0)+Number(b.dataset.step));sync();});});$('result').querySelectorAll('[data-guest]').forEach(b=>b.onclick=()=>{const g=$(b.dataset.guest+'Guest');g.value=Math.max(0,(Number(g.value)||0)+Number(b.dataset.delta));refreshTotals();});for(const id of ['hg','ag','homeGuest','awayGuest'])$(id).addEventListener('input',refreshTotals);refreshTotals();
$('back').onclick=showMatches;const toggle=()=>{$('shootLabel').hidden=!$('shoot').checked;};$('shoot').onchange=toggle;toggle();$('result').onsubmit=run(async()=>{const n=structuredClone(season),x=n.matches.find(x=>x.id===id);applyMatch(n,x,-1);x.date=$('matchDate').value;x.homeGoals=Number($('hg').value);x.awayGoals=Number($('ag').value);x.resultType=$('shoot').checked?'shootout':'regular';const entry={shootoutScorer:$('shoot').checked?$('shootScorer').value:null};for(const side of ['home','away']){const t=n.teams.find(t=>t.name===x[side]);const ps=t.players.filter(p=>p.position!=='G');entry[side]={keeper:$(side+'Keeper').value,guestGoals:Number($(side+'Guest').value),players:ps.filter(p=>$('p-'+p.id).checked).map(p=>p.id),goals:Object.fromEntries(ps.map(p=>[p.id,Number($('g-'+p.id).value)]).filter(([,g])=>g!==0))};}validateEntry(x,entry);x.entry=entry;x.played=true;applyMatch(n,x,1);if(await save(n))showMatches();});}
function showPlayers(){ $('view').innerHTML=`${selectedSeason===2?'<button id="keeperFix">Oprava statistik brankářů</button>':''}${selectedSeason===3?'<form id="addTeam"><h2>Přidat tým</h2><label>Název<input id="teamName" required maxlength="100"></label><button>Přidat tým</button></form>':''}<form id="addPlayer"><h2>Přidat hráče</h2><label>Tým<select id="team">${options(season.teams.map(t=>[t.id,t.name]))}</select></label><label>Jméno a příjmení<input id="name" required maxlength="100"></label><label>Číslo dresu<input id="number" type="number" min="0" step="1"></label><label>Pozice<select id="position"><option value="P">Hráč v poli</option><option value="G">Brankář</option></select></label><button>Přidat hráče</button></form>${season.teams.map(t=>`<article><h3>${esc(t.name)}</h3>${t.players.map(p=>`<p>${esc(p.number)} · ${esc(p.name)} · ${esc(p.position)} · Z: ${p.matches||0} · ${p.position==='G'?'IG: '+(p.goalsAgainst||0):'G: '+(p.goals||0)}</p>`).join('')}</article>`).join('')}`;if($('keeperFix'))$('keeperFix').onclick=()=>{if(!busy)keeperEditor()};if($('addTeam'))$('addTeam').onsubmit=run(async()=>{const name=$('teamName').value.trim(),n=structuredClone(season);if(!name||n.teams.some(t=>t.name.toLowerCase()===name.toLowerCase()))throw Error('Zadej nový unikátní název týmu.');n.teams.push({id:crypto.randomUUID(),name,players:[]});if(await save(n))showPlayers();});$('addPlayer').onsubmit=run(async()=>{const n=structuredClone(season),t=n.teams.find(t=>t.id===$('team').value),name=$('name').value.trim();if(!name)throw Error('Zadej jméno.');t.players.push({id:crypto.randomUUID(),name,number:$('number').value===''?null:Number($('number').value),position:$('position').value,matches:0,goals:0,goalsAgainst:0});if(await save(n))showPlayers();});}
run(init)();

function keeperStats(s,t,p){
 const old=[];
 let z=0,ga=0;
 for(const m of s.matches){
  if(!m.played||![m.home,m.away].includes(t.name))continue;
  const side=m.home===t.name?'home':'away',e=m.entry?.[side];
  const n=Number(side==='home'?m.awayGoals:m.homeGoals);
  const against=n-Number(m.resultType==='shootout'&&n>Number(m[side+'Goals']));
  if(!e)old.push({m,against});
  else if(e.keeper===p.id){z++;ga+=Number(e.against??against);}
 }
 return {old,z,ga,legacyZ:Number(p.matches||0)-z,legacyGA:Number(p.goalsAgainst||0)-ga};
}
function keeperEditor(){
 if(selectedSeason!==2)return;
 const keepers=season.teams.flatMap(t=>t.players.filter(p=>p.position==='G').map(p=>({p,t})));
 $('view').innerHTML=`<button id="backPlayers">← Soupisky</button><h2>Oprava statistik brankářů</h2>
 <label>Brankář<select id="chooseKeeper">${keepers.map(({t,p},i)=>`<option value="${i}">${esc(t.name)} · ${esc(p.name)}</option>`).join('')}</select></label><div id="keeperValues"></div>`;
 $('backPlayers').onclick=()=>{if(!busy)showPlayers()};
 function render(){
  const {p,t}=keepers[+$('chooseKeeper').value];
  const {old,z,ga,legacyZ,legacyGA}=keeperStats(season,t,p);
  const total=old.reduce((a,b)=>a+b.against,0);
  $('keeperValues').innerHTML=`<article><h3>${esc(p.name)} · 2. ročník</h3>
  <p>Celkem nyní · ${Number(p.matches)} zápasů, obdržených gólů ${Number(p.goalsAgainst)}</p>
  <p>Podrobné zápisy · ${z} zápasů, obdržených gólů ${ga}. Tyto hodnoty se přičtou automaticky.</p>
  <h3>Starší zápasy bez zápisu</h3>
  <p>Celý tým · ${old.length} zápasů, obdržených gólů bez rozhodujících nájezdů ${total}.</p>
  ${old.map(({m,against})=>`<p>${esc(m.date)} · ${esc(m.home)} ${esc(m.homeGoals)}:${esc(m.awayGoals)} ${esc(m.away)} · obdrženo ${against}</p>`).join('')}
  ${old.length?`<form id="correctKeeper"><p>Zadej jen starší zápasy, které tento brankář skutečně chytal. Vynech zapůjčené brankáře a rozhodující nájezdy.</p>
  <label>Starší zápasy<input type="number" min="0" max="${old.length}" required id="oldZ" value="${legacyZ}"></label>
  <label>Starší obdržené góly<input type="number" min="0" max="${total}" required id="oldGA" value="${legacyGA}"></label>
  <p id="afterFix"></p><button>Uložit opravu</button></form>`:'<p>Podrobné zápisy uprav přímo v zápasech.</p>'}</article>`;
  if(!old.length)return;
  const preview=()=>{$('afterFix').textContent=`Celkem po opravě · ${z+Number($('oldZ').value)} zápasů, obdržených gólů ${ga+Number($('oldGA').value)}`};
  preview();$('correctKeeper').oninput=preview;
  $('correctKeeper').onsubmit=run(async()=>{
   if(selectedSeason!==2||!season.teams.includes(t))throw Error('Otevři znovu soupisky.');
   const matches=Number($('oldZ').value),goals=Number($('oldGA').value);
   if(!matches&&goals)throw Error('Bez účasti nelze připsat góly.');
   if(!confirm(p.name+' · '+$('afterFix').textContent+'\nUložit změnu?'))return;
   const next=structuredClone(season),player=next.teams.find(x=>x.id===t.id).players.find(x=>x.id===p.id);
   player.matches=z+matches;player.goalsAgainst=ga+goals;
   if(await save(next))showPlayers();
  });
 }
 $('chooseKeeper').onchange=render;render();
}
