"use strict";
/* ═══════════════════════════════════════════
   配置の解決
   戻り値 steps: [{kind, idx:[...], mark?}]
   kind: basic / same / plus / combo / effect
═══════════════════════════════════════════ */
function placeSlot(ctx, i, card, owner){
  ctx.board[i] = {card, owner, bonus: tileBonus(card, ctx.tiles[i], owner, ctx), sealed:false};
  return ctx.board[i];
}

function resolvePlace(ctx, i, owner){
  const B = ctx.board, me = B[i], steps = [];
  const adj  = neigh(i).filter(n => B[n.idx]);
  const orig = {}; adj.forEach(n => orig[n.idx] = B[n.idx].owner);

  /* ── 同 ── 壁も判定に加わる（壁は裏返らない） ── */
  const sameHit = [];
  adj.forEach(n => { if(eff(me,n.d) === eff(B[n.idx],OPP[n.d])) sameHit.push(n.idx); });
  let wallHit = 0;
  if(ctx.rules.wall){
    for(let d=0;d<4;d++) if(onWall(i,d) && eff(me,d) === ctx.walls[d]) wallHit++;
  }
  const sameSet = new Set();
  if(sameHit.length + wallHit >= 2)
    sameHit.forEach(x => { if(orig[x] !== owner && !B[x].sealed) sameSet.add(x); });

  /* ── 和 ── 壁は関与しない ── */
  const bag = {};
  adj.forEach(n => { const s = eff(me,n.d)+eff(B[n.idx],OPP[n.d]); (bag[s]=bag[s]||[]).push(n.idx); });
  const plusSet = new Set();
  Object.values(bag).forEach(g => {
    if(g.length >= 2) g.forEach(x => { if(orig[x] !== owner && !B[x].sealed) plusSet.add(x); });
  });
  sameSet.forEach(x => plusSet.delete(x));

  const special = new Set([...sameSet, ...plusSet]);

  /* ── 通常の奪取 ── */
  const basic = [];
  adj.forEach(n => {
    if(special.has(n.idx) || orig[n.idx] === owner) return;
    if(eff(me,n.d) > eff(B[n.idx],OPP[n.d])) basic.push(n.idx);
  });

  if(basic.length){    basic.forEach(x=>B[x].owner=owner);            steps.push({kind:"basic", idx:basic}); }
  if(sameSet.size){    sameSet.forEach(x=>B[x].owner=owner);          steps.push({kind:"same",  idx:[...sameSet]}); }
  if(plusSet.size){    plusSet.forEach(x=>B[x].owner=owner);          steps.push({kind:"plus",  idx:[...plusSet]}); }

  /* ── 連 ── 同/和で反転したカードからのみ伝播 ── */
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

  /* ── 固有効果 ── 最後に1度だけ。ここからは何も連鎖しない ── */
  if(me.card.ef){
    const def = EFFECTS[me.card.ef];
    const got = def.run(ctx, i, owner) || [];
    if(got.length || def.mute) steps.push({kind:"effect", idx:got, mark:def.mark});
  }
  return steps;
}

/* ═══════════════════════════════════════════
   思考ルーチン
═══════════════════════════════════════════ */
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


/* ═══════════════════════════════════════════════════════════
   画面まわり
═══════════════════════════════════════════════════════════ */
var ANIM = 1;               /* 0 にすると演出を飛ばす（検証用） */
const $ = s => document.getElementById(s);
const rnd = n => Math.floor(Math.random()*n);
const sh = a => { a=a.slice(); for(let i=a.length-1;i>0;i--){const j=rnd(i+1);[a[i],a[j]]=[a[j],a[i]];} return a; };
const sleep = ms => new Promise(r=>setTimeout(r,ms));
const sumV = c => c.v.reduce((a,b)=>a+b,0);
let uid = 0;
const inst = base => ({...base, v:base.v.slice(), id:++uid, whet:0});

const P  = n => CARDS.filter(c=>c.pw===n);
const ONI = CARDS.find(c=>c.pw===9);
const KOMONO = P(0);                       /* 1層の相手 */

/* ── 層ごとの設計 ────────────────────────── */
const ENEMY  = {1:[1],2:[1],3:[1],4:[1],5:[1,2],6:[2],7:[2]};
const REWARD = {1:[2],2:[2,3],3:[3],4:[3,4],5:[4],6:[4,5],7:[5],8:[5]};
const RANDRATE = {1:1, 2:.55, 3:.25, 4:.1, 5:0, 6:0, 7:0};

/* プールが少なくても必ず n 枚の手札を組む（尽きたら引き直す） */
function takeHand(pool, n){
  const out=[]; let bag=[];
  while(out.length<n){ if(!bag.length) bag=sh(pool); out.push(inst(bag.pop())); }
  return out;
}
function enemyDeck(f, type, stage){
  if(type==="boss") return stage===2 ? [...P(4),ONI] : [...P(2),...P(3)];
  if(f===1) return KOMONO;
  if(f===2) return [...KOMONO,...P(1)];
  let t = (ENEMY[Math.min(f,7)]||[3]).slice();
  if(type==="elite") t = t.map(x=>Math.min(5,x+1));
  return t.flatMap(P);
}
function rewardDeck(f, type){
  let t = (REWARD[Math.min(f,8)]||[5]).slice();
  if(type==="elite"||type==="treasure") t = t.map(x=>Math.min(5,x+1));
  return t.flatMap(P);
}
/* ── 層ごとに解禁されるルール ── */
function rulesOf(f, stage){
  if(f<=2) return {wall:false, attr:0};
  if(f<=4) return {wall:true,  attr:0};
  if(f<=6) return {wall:true,  attr:2};
  if(f<=7) return {wall:true,  attr:3};
  return stage===2 ? {wall:true, attr:4} : {wall:true, attr:3};
}
const RULE_NOTE = [
  {f:1, name:"取る", t:"置いたカードの数が、となりのカードの向かい合う数より大きければ、そのカードをもらえる。"},
  {f:1, name:"同",   t:"2辺以上で数がぴったり同じになったとき、そのとなりの相手カードをまとめてもらえる。"},
  {f:1, name:"和",   t:"2辺以上で「自分の数＋相手の数」の合計が等しいとき、まとめてもらえる。"},
  {f:1, name:"連",   t:"「同」「和」でもらったカードが、さらにそのとなりを普通に取っていく。連鎖する。"},
  {f:3, name:"壁",   t:"盤の外側4辺に同じ数字がある。壁も「同」の判定に数えられる（壁自体はもらえない）。"},
  {f:5, name:"属性", t:"属性マスに同じ属性のカードを置くと四辺 +1、ちがう属性なら -1。無属性はどちらの影響も受けない。"},
];
