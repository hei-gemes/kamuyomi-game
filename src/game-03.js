"use strict";
/* ═══════════════════════════════════════════
   進行の状態
═══════════════════════════════════════════ */
const ROWS = 8;
let run = null, bt = null;
const SCR = ["s-title","s-map","s-draw","s-battle","s-reward","s-relic","s-rest","s-pick"];
function show(id){
  SCR.forEach(s => $(s).classList.toggle("on", s===id));
  const bar=$("topbar");
  bar.hidden = (id==="s-title") || !run;
  $("t-sc").hidden = (id!=="s-battle");
  if(run) drawTopBar();
  window.scrollTo(0,0);
}
/* どの画面でも見える帯 */
function drawTopBar(){
  $("t-hp").innerHTML = hpStr(run.lives, run.maxLives);
  drawRelicBar($("t-rel"));
  const f = bt && $("s-battle").classList.contains("on") ? bt.floor : (run.cur ? run.cur.r+1 : 0);
  $("t-floor").textContent = f ? `${f}層` : "";
}
const hpStr = (l,m) => { let s=""; for(let i=0;i<Math.max(m,l);i++) s += i<l ? "♥" : `<span class="x">♥</span>`; return s; };

/* ── マップの生成 ── */
function buildMap(){
  const rows=[];
  for(let r=0;r<ROWS;r++){
    let types;
    if(r===0) types=["battle","battle"];
    else if(r===ROWS-1) types=["boss"];
    else{
      const cnt = 2 + (Math.random()<.45?1:0);
      types=[];
      for(let i=0;i<cnt;i++){
        const q=Math.random();
        if(r>=3 && q<.16) types.push("elite");
        else if(q<.36) types.push("rest");
        else if(q<.52) types.push("treasure");
        else types.push("battle");
      }
      if(r===ROWS-2 && !types.includes("rest")) types[rnd(types.length)]="rest";
      if(r===1 && !types.includes("battle")) types[0]="battle";
    }
    rows.push(types.map((t,i)=>({r,i,type:t,next:[],done:false})));
  }
  for(let r=0;r<ROWS-1;r++){
    const cur=rows[r], nxt=rows[r+1];
    cur.forEach((nd,i)=>{
      const j = cur.length===1 ? rnd(nxt.length) : Math.round(i*(nxt.length-1)/(cur.length-1));
      nd.next.push(j);
      if(Math.random()<.45){
        const k=j+(Math.random()<.5?-1:1);
        if(k>=0&&k<nxt.length&&!nd.next.includes(k)) nd.next.push(k);
      }
    });
    nxt.forEach((_,j)=>{
      if(cur.some(n=>n.next.includes(j))) return;
      let bi=0,bd=99;
      cur.forEach((n,i)=>{
        const tgt = cur.length===1?0:i*(nxt.length-1)/(cur.length-1);
        if(Math.abs(tgt-j)<bd){bd=Math.abs(tgt-j);bi=i;}
      });
      cur[bi].next.push(j);
    });
  }
  return rows;
}

function newRun(){
  run = { rows:buildMap(), cur:null, node:null, lives:3, maxLives:3,
    coll: START_CARDS.map(n=>inst(CARDS.find(c=>c.n===n))),
    relics:new Set(), charm:null, used:{}, stage:1 };
  toMap();
}
function toMap(){ drawMap(); show("s-map"); }

/* ── マップの描画 ── */
function isOpen(nd){
  if(nd.done) return false;
  if(!run.cur) return nd.r===0;
  return run.cur.r===nd.r-1 && run.cur.next.includes(nd.i);
}
const GLYPH = {battle:"戦", elite:"強", treasure:"宝", rest:"憩", boss:"鬼"};
function drawMap(){
  drawTopBar();
  renderMapInto($("mapz"), true);
}
function renderMapInto(z, live){
  const X=(i,n)=>(i+1)/(n+1)*100, Y=r=>93-(r/(ROWS-1))*86;
  let lines="";
  for(let r=0;r<ROWS-1;r++) run.rows[r].forEach((nd,i)=> nd.next.forEach(j=>{
    const lit = nd.done || isOpen(nd);
    lines+=`<line x1="${X(i,run.rows[r].length)}" y1="${Y(r)}" x2="${X(j,run.rows[r+1].length)}" y2="${Y(r+1)}"
      stroke="${lit?'rgba(201,162,39,.5)':'rgba(255,255,255,.08)'}" stroke-width="1.4"
      vector-effect="non-scaling-stroke" stroke-linecap="round"/>`;
  }));
  z.innerHTML=`<svg viewBox="0 0 100 100" preserveAspectRatio="none">${lines}</svg>`;
  run.rows.forEach((row,r)=>row.forEach((nd,i)=>{
    const open=isOpen(nd);
    const b=document.createElement(open&&live?"button":"div");
    b.className="node"+(nd.done?" done":"")+(run.cur===nd?" here":"")+(open?" go":"");
    b.style.left=X(i,row.length)+"%"; b.style.top=Y(r)+"%";
    b.textContent=GLYPH[nd.type];
    if(open&&live) b.onclick=()=>enterNode(nd);
    z.appendChild(b);
  }));
}
function drawRelicBar(el){
  el.innerHTML="";
  [...run.relics].forEach(k=>{
    const d=document.createElement("span"); d.className="rg"; d.textContent=RELICS[k].g;
    d.title=RELICS[k].n; el.appendChild(d);
  });
  el.onclick = run.relics.size ? showRelics : null;
}
function enterNode(nd){
  run.node=nd;
  if(nd.type==="rest"){ show("s-rest"); return; }
  if(nd.type==="treasure"){ openRelicChoice("た か ら ば こ"); return; }
  run.stage=1;
  decideFirst();
  openDraw();
}
/* 手番を決める。0=自分が先手 / 1=相手が先手
   勾玉があれば必ず後の先（＝相手が先手） */
function decideFirst(){
  const f = run.node ? run.node.r+1 : 1;
  if(f<=2){ run.first = 0; return; }              /* 序盤は必ず先手（適当に打つ相手には先手が有利） */
  run.first = run.relics.has("magatama") ? 1 : (Math.random()<.5 ? 0 : 1);
}

/* ═══════════════════════════════════════════
   札の描画
═══════════════════════════════════════════ */
function cardEl(card, black, opt={}){
  const d=document.createElement("div");
  d.className="card "+ATTR[card.attr].cls+(black?" k":"");
  const bo = opt.bonus||0;
  const cls = bo>0?" up" : bo<0?" dn" : (card.whet?" wt":"");
  const V = d0 => clamp9(card.v[d0]+bo);
  d.innerHTML=`<div class="fc"><span class="wm">${ATTR[card.attr].g}</span>
    <span class="n u${cls}">${V(0)}</span><span class="n r${cls}">${V(1)}</span>
    <span class="n d${cls}">${V(2)}</span><span class="n l${cls}">${V(3)}</span></div>
    <div class="nm">${card.n}</div>
    ${card.ef?`<span class="ef">${EFFECTS[card.ef].mark}</span>`:""}
    ${opt.sealed?`<span class="sl">封</span>`:""}`;
  return d;
}
function pressable(el, tap, card, slot){
  let t=null, long=false;
  el.addEventListener("pointerdown",()=>{ long=false; t=setTimeout(()=>{long=true;t=null;openCard(card,slot);},430); });
  const kill=()=>{ if(t){clearTimeout(t);t=null;} };
  el.addEventListener("pointerup",e=>{ kill(); if(!long&&tap) tap(e); });
  el.addEventListener("pointercancel",kill);
  el.addEventListener("pointerleave",kill);
  el.addEventListener("contextmenu",e=>e.preventDefault());
}
