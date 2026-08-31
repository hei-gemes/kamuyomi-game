"use strict";
/* ═══════════════════════════════════════════
   レリック
═══════════════════════════════════════════ */
function openRelicChoice(eye, next){
  relicNext = next || null;
  $("rl-eye").textContent = eye || "た か ら ば こ";
  const avail=Object.keys(RELICS).filter(k=>!run.relics.has(k));
  const cand=sh(avail).slice(0, run.relics.has("torifune")?4:3);
  const L=$("rl-list"); L.innerHTML="";
  cand.forEach(k=>{
    const b=document.createElement("button"); b.className="ritem";
    b.innerHTML=`<span class="rg">${RELICS[k].g}</span><span><b>${RELICS[k].n}</b><span>${RELICS[k].t}</span></span>`;
    b.onclick=()=>takeRelic(k);
    L.appendChild(b);
  });
  if(!cand.length) L.innerHTML=`<p class="sub" style="text-align:center">もう手に入るレリックがない。</p>`;
  show("s-relic");
}
let relicNext=null;
function afterRelic(){
  const n=relicNext; relicNext=null;
  if(n) n(); else { run.cur=run.node; run.node.done=true; toMap(); }
}
const bumpColl = f => run.coll.forEach(c=>{ if(f(c)){ c.v=c.v.map(x=>Math.min(9,x+1)); c.whet=(c.whet||0)+1; } });
function takeRelic(k){
  run.relics.add(k);
  if(k==="yomotsumomo"){ run.maxLives++; run.lives++; }
  if(k==="yata")     bumpColl(c=>c.rar===0);
  if(k==="habakiri") bumpColl(c=>c.attr==="yo");
  if(k==="ohabari")  bumpColl(c=>c.attr==="kami");
  if(k==="norigoto"){
    openPick({eye:"お ま も り", ttl:"1枚選ぶ", sub:"このカードは毎回かならず手札の候補に入る。",
      cards:sortColl(), onPick:c=>{ run.charm=c.id; afterRelic(); }, cancel:null});
    return;
  }
  afterRelic();
}
