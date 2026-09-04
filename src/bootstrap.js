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

/* 休む */
$("b-heal").onclick=()=>{ run.lives=Math.min(run.maxLives,run.lives+1); finishRest(); };
/* 鍛える（生弓矢があれば2回） */
$("b-whet").onclick=()=>{
  let left = run.relics.has("ikuyumiya")?2:1;
  const step=()=>{
    if(left<=0 || !run.coll.some(canGrow)){ finishRest(); return; }
    left--;
    pickAndGrow(step);
  };
  step();
};
/* 手放す */
$("b-burn").onclick=()=>openPick({eye:"て ば な す", ttl:"手放すカードを選ぶ",
  sub:"手札に来るカードが絞られて、育てた札を引きやすくなる。",
  cards:sortColl(),
  onPick:c=>{ if(run.coll.length<=5){ finishRest(); return; }
    run.coll=run.coll.filter(x=>x!==c); if(run.charm===c.id) run.charm=null; finishRest(); },
  cancel:()=>show("s-rest")});

const restObserver=new MutationObserver(()=>{
  if($("s-rest").classList.contains("on")){
    $("b-heal").disabled = run.lives>=run.maxLives;
    $("b-heal").textContent = run.lives>=run.maxLives ? "ライフは満タン" : "休む　♥ ＋1";
    $("b-burn").disabled = run.coll.length<=5;
    $("b-whet").disabled = !run.coll.some(canGrow);
    $("b-whet").textContent = run.relics.has("ikuyumiya") ? "鍛える　（2枚）" : "鍛える";
  }
});
restObserver.observe($("s-rest"),{attributes:true,attributeFilter:["class"]});
