// Souhrny historických zápasů zůstávají nedotčené. Nové zápisy lze odečíst a nahradit.
function applyMatch(data,m,sign){
 if(!m.played||!m.entry)return;
 for(const side of ['home','away']){
  const t=data.teams.find(t=>t.name===m[side]);const e=m.entry[side];
  for(const p of t.players){if(e.players.includes(p.id)||e.keeper===p.id)p.matches=(Number(p.matches)||0)+sign;
   p.goals=(Number(p.goals)||0)+sign*(e.goals[p.id]||0);
   if(e.keeper===p.id)p.goalsAgainst=(Number(p.goalsAgainst)||0)+sign*e.against;
  }
 }
}
function validateEntry(m,e){
 const h=m.homeGoals,a=m.awayGoals;
 if(![h,a].every(x=>Number.isSafeInteger(x)&&x>=0))throw Error('Neplatné skóre.');
 const shoot=m.resultType==='shootout';if(shoot&&Math.abs(h-a)!==1)throw Error('Po nájezdech musí být rozdíl právě jeden gól.');
 for(const side of ['home','away']){const x=e[side],score=side==='home'?h:a,opp=side==='home'?a:h;
 if(!x.keeper)throw Error('Vyber brankáře obou týmů.');
 if(Object.values(x.goals).some(n=>!Number.isSafeInteger(n)||n<0)||Object.values(x.goals).reduce((a,b)=>a+b,0)!==score)throw Error('Součet gólů musí odpovídat skóre včetně rozhodujícího nájezdu.');
 if(Object.keys(x.goals).some(id=>x.goals[id]>0&&!x.players.includes(id)))throw Error('Střelec musí mít označenou účast.');
 x.against=opp-(shoot&&opp>score?1:0);
 }
 if(shoot){const w=h>a?'home':'away';if(!e[w].goals[e.shootoutScorer])throw Error('Vyber střelce rozhodujícího nájezdu, který má alespoň jeden gól.');}
}
