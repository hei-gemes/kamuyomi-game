"use strict";
/* ═══════════════════════════════════════════
   UIイベント結線
═══════════════════════════════════════════ */
$("b-start").onclick=newRun;
$("b-help").onclick=showRules;
$("t-rules").onclick=showRules;
$("t-status").onclick=()=>showStatus("card");
$("b-fight").onclick=startBattle;

$("rl-skip").onclick=()=>afterRelic();
$("b-heal").onclick=()=>{ run.lives=Math.min(run.maxLives,run.lives+1); finishRest(); };
$("b-whet").onclick=()=>{
  let left = run.relics.has("ikuyumiya")?2:1;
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
    $("b-whet").textContent = run.relics.has("ikuyumiya") ? "カードを強化する　四辺 ＋1（2枚）" : "カードを強化する　四辺 ＋1";
  }
});
restObserver.observe($("s-rest"),{attributes:true,attributeFilter:["class"]});
