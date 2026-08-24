"use strict";
/* ═══════════════════════════════════════════
   対戦
═══════════════════════════════════════════ */
const WALLV = [4,5,6];
function wallValue(hand){
  if(run.relics.has("shime") && hand && hand.length){
    const cnt={};
    hand.forEach(c=>c.v.forEach(v=>cnt[v]=(cnt[v]||0)+1));
    return +Object.keys(cnt).sort((a,b)=>cnt[b]-cnt[a]||b-a)[0];
  }
  return WALLV[rnd(WALLV.length)];
}
function makeBoardCtx(f, stage, hand){
  const R=rulesOf(f,stage);
  const tiles=Array(9).fill(null);
  if(R.attr>0){
    const cells=sh([0,1,2,3,4,5,6,7,8]).slice(0,R.attr);
    cells.forEach((c,i)=> tiles[c] = i%2 ? "yo" : "kami");
  }
  const v=wallValue(hand);
  return {board:Array(9).fill(null), tiles, walls:[v,v,v,v], rules:{wall:R.wall, attr:R.attr>0}, relics:run.relics};
}
function startBattle(){
  const nd=run.node, f=nd.r+1;
  const deck=enemyDeck(f, nd.type, run.stage);
  const eHand=takeHand(deck,5);
  if(nd.type==="boss" && run.stage===2) eHand[0]=inst(ONI);
  bt={
    ctx: makeBoardCtx(f, run.stage, picked),
    pHand: picked.map(c=>({...c, v:c.v.slice()})),
    eHand,
    rand: nd.type==="battle" ? (RANDRATE[Math.min(f,7)]??0) : 0,
    floor:f, stage:run.stage, node:nd,
    turn: run.first, first: run.first,
    sel:null, busy:false, over:false,
  };
  drawBattle();
  show("s-battle");
  setInfo();
  if(bt.turn===1) setTimeout(enemyTurn, 800*ANIM);
}
function drawBattle(){
  drawTopBar();
  const b=$("board"); b.innerHTML="";
  const g=document.createElement("div"); g.className="grid9";
  const selCard = bt.sel!==null ? bt.pHand[bt.sel] : null;
  for(let i=0;i<9;i++){
    const t=bt.ctx.tiles[i];
    const cell=document.createElement(!bt.ctx.board[i]&&selCard&&!bt.busy&&bt.turn===0&&!bt.over?"button":"div");
    cell.className="cell"+(t?" t-"+t:"");
    cell.dataset.i=i;
    if(t) cell.innerHTML=`<span class="tg">${ATTR[t].g}</span>`;
    const s=bt.ctx.board[i];
    if(s){
      const e=cardEl(s.card, s.owner===1, {bonus:s.bonus, sealed:s.sealed});
      pressable(e,null,s.card,s);
      cell.appendChild(e);
    }else if(selCard&&!bt.busy&&bt.turn===0&&!bt.over){
      cell.classList.add("ok");
      if(t && selCard.attr!=="mu" && selCard.attr===t) cell.classList.add("good");
      cell.onclick=()=>place(bt.sel,i,0);
    }
    g.appendChild(cell);
  }
  b.appendChild(g);
  const W=bt.ctx.walls, off=bt.ctx.rules.wall?"":" off";
  b.insertAdjacentHTML("beforeend",
    `<span class="wall wu${off}">${bt.ctx.rules.wall?W[0]:"─"}</span>
     <span class="wall wr${off}">${bt.ctx.rules.wall?W[1]:"─"}</span>
     <span class="wall wd${off}">${bt.ctx.rules.wall?W[2]:"─"}</span>
     <span class="wall wl${off}">${bt.ctx.rules.wall?W[3]:"─"}</span>`);
  drawHands();
  updateScore();
}
function drawHands(){
  const ph=$("p-hand"); ph.innerHTML="";
  for(let i=0;i<5;i++){
    if(bt.pHand[i]){
      const e=cardEl(bt.pHand[i],false); e.classList.add("me");
      if(bt.sel===i) e.classList.add("pick");
      pressable(e, ()=>{ if(bt.busy||bt.over||bt.turn!==0) return;
        bt.sel = bt.sel===i?null:i; drawBattle(); setInfo(); }, bt.pHand[i], null);
      ph.appendChild(e);
    }else ph.insertAdjacentHTML("beforeend",'<div class="slotx"></div>');
  }
  const eh=$("e-hand"); eh.innerHTML="";
  for(let i=0;i<5;i++){
    if(bt.eHand[i]){ const e=cardEl(bt.eHand[i],true); pressable(e,()=>openCard(bt.eHand[i],null),bt.eHand[i],null); eh.appendChild(e); }
    else eh.insertAdjacentHTML("beforeend",'<div class="slotx"></div>');
  }
}
function score(o){
  const hand = o===0 ? bt.pHand.length : bt.eHand.length;
  return own(bt.ctx.board,o) + hand + (bt.first===o ? 0.5 : 0);
}
const fmt = n => Number.isInteger(n) ? String(n) : n.toFixed(1);
function updateScore(){
  $("sc-w").textContent=fmt(score(0));
  $("sc-b").textContent=fmt(score(1));
  const k=$("komi");
  if(k) k.textContent = bt.first===0 ? "白先" : "黒先";
}
function setInfo(){
  const el=$("b-info");
  if(bt.over){ el.className="info"; el.innerHTML=""; return; }
  const c = bt.sel!==null ? bt.pHand[bt.sel] : null;
  if(c && c.ef){
    el.className="info";
    el.innerHTML=`<span class="k">${EFFECTS[c.ef].mark}</span><span>${EFFECTS[c.ef].text}</span>`;
  }else{
    el.className="info turn";
    el.innerHTML = bt.turn===0 ? `<span class="dotw"></span>あ な た の 番` : `<span class="dotb"></span>相 手 の 番`;
  }
}
async function showSeal(ch){
  const b=$("board");
  const s=document.createElement("div"); s.className="seal"; s.innerHTML=`<span>${ch}</span>`;
  b.appendChild(s); await sleep(540*ANIM); s.remove();
}
const SEALCH={same:"同", plus:"和", combo:"連"};

async function place(handIdx, cellIdx, owner){
  if(bt.busy||bt.over) return;
  bt.busy=true;
  const hand = owner===0?bt.pHand:bt.eHand;
  const card = hand.splice(handIdx,1)[0];
  placeSlot(bt.ctx, cellIdx, card, owner);
  bt.sel=null;
  drawBattle(); setInfo();
  const el=document.querySelector(`.cell[data-i="${cellIdx}"] .card`);
  if(el) el.classList.add("drop");
  await sleep(230*ANIM);

  const steps = resolvePlace(bt.ctx, cellIdx, owner);
  for(const st of steps){
    if(st.kind!=="basic") await showSeal(st.kind==="effect" ? st.mark : SEALCH[st.kind]);
    if(st.idx.length){
      st.idx.forEach(i=>{ const e=document.querySelector(`.cell[data-i="${i}"] .card`); if(e) e.classList.add("flip"); });
      await sleep(200*ANIM);
      drawBattle();
      await sleep(210*ANIM);
    }else{ drawBattle(); }
  }
  bt.busy=false;
  if(bt.ctx.board.every(x=>x)){ await sleep(300*ANIM); finish(); return; }
  bt.turn=1-bt.turn;
  if(!(bt.turn===0?bt.pHand:bt.eHand).length){
    if(!(bt.pHand.length+bt.eHand.length)){ await sleep(300*ANIM); finish(); return; }
    bt.turn=1-bt.turn;
  }
  drawBattle(); setInfo();
  if(bt.turn===1) setTimeout(enemyTurn, 560*ANIM);
}
function enemyTurn(){
  if(bt.over||!bt.eHand.length) return;
  const mv = Math.random()<bt.rand ? randomMove(bt.ctx,bt.eHand)
           : bestMove(bt.ctx, bt.eHand, bt.pHand, 1, 1);
  if(mv) place(mv.h, mv.i, 1);
}

function finish(){
  bt.over=true; setInfo();
  const w=score(0), b=score(1);
  const nd=bt.node;
  if(w>b){
    if(nd.type==="boss" && bt.stage===1){
      run.stage=2;
      result("win","勝",`${fmt(w)} 対 ${fmt(b)}　あと1勝でクリア。`,"次へ",()=>openReward("elite",true));
    }else if(nd.type==="boss"){
      run.cur=nd; nd.done=true;
      result("win","終",`${fmt(w)} 対 ${fmt(b)}　鬼を倒した。クリア。`,"もう一度あそぶ",()=>newRun());
    }else{
      result("win","勝",`${fmt(w)} 対 ${fmt(b)}`,"報酬をもらう",()=>openReward(nd.type));
    }
  }else{
    if(run.relics.has("migawari") && !run.used.migawari){
      run.used.migawari=true;
      result("win","代",`${fmt(w)} 対 ${fmt(b)}　身代りが砕けて、ライフは減らなかった。`,"マップへ",()=>toMap());
      return;
    }
    run.lives--;
    if(run.lives<=0) result("lose","敗",`${fmt(w)} 対 ${fmt(b)}　ライフが尽きた。`,"最初から",()=>newRun());
    else if(nd.type==="boss") result("lose","敗",`${fmt(w)} 対 ${fmt(b)}　ライフが1減った。`,"もう一度挑む",()=>{decideFirst();openDraw();});
    else result("lose","敗",`${fmt(w)} 対 ${fmt(b)}　ライフが1減った。`,"マップへ",()=>toMap());
  }
}
function result(kind,big,msg,label,cb){
  veil(`<h2 class="${kind}">${big}</h2><p class="sub" style="text-align:center;margin-bottom:18px">${msg}</p>
        <button class="btn pri" style="width:100%">${label}</button>`,
    (el,close)=>{ const b=el.querySelector(".btn"); b.onclick=()=>{close();cb();}; b.focus(); });
}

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
