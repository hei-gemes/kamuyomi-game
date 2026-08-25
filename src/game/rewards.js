"use strict";
/* ═══════════════════════════════════════════
   報酬
═══════════════════════════════════════════ */
function openReward(type, bossMid){
  const f = run.node.r+1;
  const pool = rewardDeck(f, type);
  const cand = sh(pool).slice(0,3).map(inst);
  const extra = (type==="elite" || bossMid);
  $("r-eye").textContent = "ほ う し ゅ う";
  $("r-sub").textContent = bossMid ? "ボスの力が落ちた。第2ラウンドの前に、カードとレリックを1つずつ。"
    : extra ? "強敵を倒した。カードとレリックを1つずつ受け取れる。"
    : "倒した敵がカードになった。1枚もらえる。";
  const g=$("r-grid"); g.innerHTML="";
  cand.forEach(c=>{
    const e=cardEl(c,false);
    pressable(e, ()=>{ run.coll.push(c); afterReward(bossMid, extra); }, c, null);
    g.appendChild(e);
  });
  $("r-skip").onclick=()=>afterReward(bossMid, extra);
  show("s-reward");
}
function afterReward(bossMid, extra){
  const go = () => { if(bossMid){ decideFirst(); openDraw(); } else { run.cur=run.node; run.node.done=true; toMap(); } };
  if(extra) openRelicChoice("ほ う し ゅ う", go);
  else go();
}
