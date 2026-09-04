"use strict";
/* ═══════════════════════════════════════════
   報酬
   ・カードは毎回もらえる（3枚提示 → 1枚 / 受け取らないも可）
   ・そのあと一定確率で「鍛える」機会が別枠で出る
═══════════════════════════════════════════ */
const GROW_CHANCE = 0.35;              // 天之尾羽張があれば倍
function openReward(type, bossMid){
  const f = run.node.r+1;
  const n = 3 + (run.relics.has("habakiri")?1:0);
  const cand = drawRewards(f, bossMid ? "bossMid" : type, n);
  const extra = (type==="elite" || bossMid);
  $("r-eye").textContent = "ほ う し ゅ う";
  $("r-sub").textContent = bossMid ? "ボスの力が落ちた。次の一戦の前に、カードとレリックを1つずつ。"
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
  const go = () => {
    const rate = GROW_CHANCE * (run.relics.has("ohabari")?2:1);
    if(Math.random() < rate && run.coll.some(canGrow)){
      pickAndGrow(finishReward.bind(null,bossMid));
    } else finishReward(bossMid);
  };
  if(extra) openRelicChoice("ほ う し ゅ う", go);
  else go();
}
function finishReward(bossMid){
  if(bossMid){ decideFirst(); openDraw(); }
  else { run.cur=run.node; run.node.done=true; toMap(); }
}
