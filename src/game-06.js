"use strict";
/* ═══════════════════════════════════════════
   レリック
═══════════════════════════════════════════ */
function openRelicChoice(eye, next){
  relicNext = next || null;
  $("rl-eye").textContent = eye || "た か ら ば こ";
  const avail=Object.keys(RELICS).filter(k=>!run.relics.has(k));
  const cand=sh(avail).slice(0,3);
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
function takeRelic(k){
  run.relics.add(k);
  if(k==="juzu"){ run.maxLives++; run.lives++; }
  if(k==="omamori"){
    openPick({eye:"お ま も り", ttl:"1枚選ぶ", sub:"このカードは毎回かならず手札の候補に入る。",
      cards:sortColl(), onPick:c=>{ run.charm=c.id; afterRelic(); }, cancel:null});
    return;
  }
  afterRelic();
}

/* ═══════════════════════════════════════════
   焚火
═══════════════════════════════════════════ */
function finishRest(){ run.cur=run.node; run.node.done=true; toMap(); }
function openPick(o){
  $("p-eye").textContent=o.eye; $("p-ttl").textContent=o.ttl; $("p-sub").textContent=o.sub;
  const g=$("p-grid"); g.innerHTML="";
  o.cards.forEach(c=>{ const e=cardEl(c,false); pressable(e,()=>o.onPick(c),c,null); g.appendChild(e); });
  $("p-cancel").style.display=o.cancel?"":"none";
  $("p-cancel").onclick=o.cancel||null;
  show("s-pick");
}

/* ═══════════════════════════════════════════
   結線
═══════════════════════════════════════════ */
$("b-start").onclick=newRun;
$("b-help").onclick=showRules;
$("t-rules").onclick=showRules;
$("t-status").onclick=()=>showStatus("card");
$("b-fight").onclick=startBattle;

$("rl-skip").onclick=()=>afterRelic();
$("b-heal").onclick=()=>{ run.lives=Math.min(run.maxLives,run.lives+1); finishRest(); };
$("b-whet").onclick=()=>{
  let left = run.relics.has("toishi")?2:1;
  const step=()=>openPick({eye:"き ょ う か", ttl:`強化するカードを選ぶ（あと${left}枚）`, sub:"四辺すべてが +1 される（9が上限）。",
    cards:sortColl(),
    onPick:c=>{ c.v=c.v.map(x=>Math.min(9,x+1)); c.whet=(c.whet||0)+1; left--; left>0?step():finishRest(); },
    cancel:()=>show("s-rest")});
  step();
};
$("b-burn").onclick=()=>openPick({eye:"す て る", ttl:"捨てるカードを選ぶ", sub:"手札に来るカードが絞られて、狙いが通りやすくなる。",
  cards:sortColl(),
  onPick:c=>{ if(run.coll.length<=5){ finishRest(); return; }
    run.coll=run.coll.filter(x=>x!==c); if(run.charm===c.id) run.charm=null; finishRest(); },
  cancel:()=>show("s-rest")});

const restObserver=new MutationObserver(()=>{
  if($("s-rest").classList.contains("on")){
    $("b-heal").disabled = run.lives>=run.maxLives;
    $("b-heal").textContent = run.lives>=run.maxLives ? "ライフは満タン" : "ライフを回復する　♥ ＋1";
    $("b-burn").disabled = run.coll.length<=5;
    $("b-whet").textContent = run.relics.has("toishi") ? "カードを強化する　四辺 ＋1（2枚）" : "カードを強化する　四辺 ＋1";
  }
});
restObserver.observe($("s-rest"),{attributes:true,attributeFilter:["class"]});
