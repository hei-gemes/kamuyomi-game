"use strict";
/* ═══════════════════════════════════════════
   焚火・カード選択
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
