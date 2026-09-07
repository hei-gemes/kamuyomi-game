"use strict";
/* ═══════════════════════════════════════════
   配置の解決
   戻り値 steps: [{kind, idx:[...]}]
   kind: basic / same / plus / combo
   ※カード固有効果は廃止したので effect ステップは無い
═══════════════════════════════════════════ */
function placeSlot(ctx, i, card, owner){
  ctx.board[i] = {card, owner, bonus: tileBonus(card, ctx.tiles[i], owner, ctx), sealed:false};
  return ctx.board[i];
}

function resolvePlace(ctx, i, owner){
  const B = ctx.board, me = B[i], steps = [];
  const adj  = neigh(i).filter(n => B[n.idx]);
  const orig = {}; adj.forEach(n => orig[n.idx] = B[n.idx].owner);

  const sameHit = [];
  adj.forEach(n => { if(eff(me,n.d) === eff(B[n.idx],OPP[n.d])) sameHit.push(n.idx); });
  let wallHit = 0;
  if(ctx.rules.wall){
    for(let d=0;d<4;d++) if(onWall(i,d) && eff(me,d) === ctx.walls[d]) wallHit++;
  }
  const sameSet = new Set();
  if(sameHit.length + wallHit >= 2)
    sameHit.forEach(x => { if(orig[x] !== owner && !B[x].sealed) sameSet.add(x); });

  const bag = {};
  adj.forEach(n => { const s = eff(me,n.d)+eff(B[n.idx],OPP[n.d]); (bag[s]=bag[s]||[]).push(n.idx); });
  const plusSet = new Set();
  Object.values(bag).forEach(g => {
    if(g.length >= 2) g.forEach(x => { if(orig[x] !== owner && !B[x].sealed) plusSet.add(x); });
  });
  sameSet.forEach(x => plusSet.delete(x));

  const special = new Set([...sameSet, ...plusSet]);
  const basic = [];
  adj.forEach(n => {
    if(special.has(n.idx) || orig[n.idx] === owner) return;
    if(eff(me,n.d) > eff(B[n.idx],OPP[n.d])) basic.push(n.idx);
  });

  if(basic.length){ basic.forEach(x=>B[x].owner=owner); steps.push({kind:"basic", idx:basic}); }
  if(sameSet.size){ sameSet.forEach(x=>B[x].owner=owner); steps.push({kind:"same", idx:[...sameSet]}); }
  if(plusSet.size){ plusSet.forEach(x=>B[x].owner=owner); steps.push({kind:"plus", idx:[...plusSet]}); }

  let src = [...special];
  while(src.length){
    const next = [];
    for(const s of src){
      const sc = B[s];
      for(const n of neigh(s)){
        const t = B[n.idx];
        if(!t || t.owner === owner) continue;
        if(eff(sc,n.d) > eff(t,OPP[n.d])){ t.owner = owner; next.push(n.idx); }
      }
    }
    if(next.length) steps.push({kind:"combo", idx:next});
    src = next;
  }
  return steps;
}

const cloneCtx = c => ({...c, board: c.board.map(s => s ? {...s} : null)});
const own = (b,o) => b.reduce((s,x)=> s + (x && x.owner===o ? 1:0), 0);

function bestMove(ctx, myHand, oppHand, me, depth){
  let best=null, bs=-Infinity;
  for(let h=0;h<myHand.length;h++){
    for(let i=0;i<9;i++){
      if(ctx.board[i]) continue;
      const c = cloneCtx(ctx);
      placeSlot(c, i, myHand[h], me);
      resolvePlace(c, i, me);
      let sc;
      const full = c.board.every(x=>x);
      if(depth<=1 || full || !oppHand.length){
        sc = own(c.board,me) - own(c.board,1-me);
      }else{
        const rest = myHand.slice(); rest.splice(h,1);
        const rep = bestMove(c, oppHand, rest, 1-me, depth-1);
        sc = rep ? -rep.score : own(c.board,me)-own(c.board,1-me);
      }
      sc += Math.random()*0.01;
      if(sc>bs){ bs=sc; best={h,i,score:sc}; }
    }
  }
  return best;
}
function randomMove(ctx, hand){
  const open=[]; for(let i=0;i<9;i++) if(!ctx.board[i]) open.push(i);
  if(!open.length||!hand.length) return null;
  return {h:Math.floor(Math.random()*hand.length), i:open[Math.floor(Math.random()*open.length)], score:0};
}

var ANIM = 1;
const $ = s => document.getElementById(s);
const rnd = n => Math.floor(Math.random()*n);
const sh = a => { a=a.slice(); for(let i=a.length-1;i>0;i--){const j=rnd(i+1);[a[i],a[j]]=[a[j],a[i]];} return a; };
const sleep = ms => new Promise(r=>setTimeout(r,ms));
const sumV = c => c.v.reduce((a,b)=>a+b,0);
let uid = 0;
const growBudgetForLv = pw => {
  const lv = pw===9 ? 6 : pw;
  if(lv<=2) return GROW_BUDGET;
  if(lv<=4) return Math.min(GROW_BUDGET,3);
  return Math.min(GROW_BUDGET,2);
};
const inst = base => ({...base, v:base.v.slice(), id:++uid,
                       budget:growBudgetForLv(base.pw), boost:[0,0,0,0], grow:null});

const P = n => CARDS.filter(c=>c.pw===n);
const ONI = CARDS.find(c=>c.pw===9);
const KOMONO = P(0);

/* ═══════════════════════════════════════════
   32階（16階×2周）の進行表
   敵のLvは、報酬のLvのおよそ2段下に置いている
═══════════════════════════════════════════ */
const FLOORS = 32;
const ACT_LEN = 16;

function enemyTiers(f){
  if(f<=6)  return [0];
  if(f<=12) return [0,1];
  if(f<=18) return [1];
  if(f<=24) return [1,2];
  if(f<=30) return [2];
  return [2,3];
}
function rewardTiers(f){
  if(f<=4)  return [1];
  if(f<=8)  return [1,2];
  if(f<=12) return [2];
  if(f<=16) return [2,3];
  if(f<=20) return [3];
  if(f<=24) return [3,4];
  if(f<=28) return [4];
  return [4,5];
}
/* 敵の手加減：序盤ほどランダムに打つ。終盤もわずかに残す */
function randRate(f){
  if(f<=2) return .90;
  if(f<=4) return .60;
  if(f<=6) return .40;
  if(f<=9) return .25;
  if(f<=13) return .12;
  return .08;
}

/* 手札を引く。★の重み（★1 10 : ★2 4 : ★3 1）はプレイヤーの報酬と共通 */
function weightedPick(pool){
  let tot=0; for(const c of pool) tot += RAR_WEIGHT[c.rar];
  let x=Math.random()*tot;
  for(const c of pool){ const w=RAR_WEIGHT[c.rar]; if(x<w) return c; x-=w; }
  return pool[pool.length-1];
}
function takeHand(pool, n){
  const out=[];
  for(let i=0;i<n;i++) out.push(inst(weightedPick(pool)));
  return out;
}
function enemyDeck(f, type, stage){
  if(type==="boss"){
    const top = Math.max(...enemyTiers(f));
    return stage===2 ? [...P(Math.min(5,top+2)), ONI] : P(Math.min(5,top+1));
  }
  let t = enemyTiers(f).slice();
  if(type==="elite") t = t.map(x=>Math.min(5,x+1));
  const deck = t.flatMap(P);
  return deck.length ? deck : P(1);
}
/* ★で重みをつけて報酬候補を引く（★1 10 : ★2 4 : ★3 1） */
function drawRewards(f, type, n){
  let t = rewardTiers(f).slice();
  if(type==="elite" || type==="treasure" || type==="bossMid") t = t.map(x=>Math.min(5,x+1));
  const pool = t.flatMap(P);
  const out=[], used=new Set();
  while(out.length<n && used.size<pool.length){
    let tot=0; for(const c of pool) if(!used.has(c)) tot += RAR_WEIGHT[c.rar];
    if(!tot) break;
    let x=Math.random()*tot, pickd=null;
    for(const c of pool){ if(used.has(c)) continue; const w=RAR_WEIGHT[c.rar];
      if(x<w){ pickd=c; break; } x-=w; }
    if(!pickd) break;
    used.add(pickd); out.push(pickd);
  }
  return out.map(inst);
}
/* ルール解禁 */
function rulesOf(f, stage){
  if(f<=4)  return {wall:false, attr:0};
  if(f<=8)  return {wall:true,  attr:0};
  if(f<=14) return {wall:true,  attr:3};
  if(f<=22) return {wall:true,  attr:4};
  return {wall:true, attr:5};
}
const RULE_NOTE = [
  {f:1, name:"取る", t:"置いたカードの数が、となりのカードの向かい合う数より大きければ、そのカードをもらえる。"},
  {f:1, name:"同",   t:"2辺以上で数がぴったり同じになったとき、そのとなりの相手カードをまとめてもらえる。"},
  {f:1, name:"和",   t:"2辺以上で「自分の数＋相手の数」の合計が等しいとき、まとめてもらえる。"},
  {f:1, name:"連",   t:"「同」「和」でもらったカードが、さらにそのとなりを普通に取っていく。連鎖する。"},
  {f:5, name:"壁",   t:"盤の外側4辺に同じ数字がある。壁も「同」の判定に数えられる（壁自体はもらえない）。"},
  {f:9, name:"属性", t:"属性マスに同じ属性のカードを置くと四辺 +1、ちがう属性なら -1。無属性はどちらの影響も受けない。"},
];
