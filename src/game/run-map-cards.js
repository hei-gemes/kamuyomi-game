"use strict";
/* ═══════════════════════════════════════════
   進行の状態（32階＝16階×2周）
═══════════════════════════════════════════ */
const ROWS = FLOORS;                 // 32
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
function drawTopBar(){
  $("t-hp").innerHTML = hpStr(run.lives, run.maxLives);
  drawRelicBar($("t-rel"));
  const f = bt && $("s-battle").classList.contains("on") ? bt.floor : (run.cur ? run.cur.r+1 : 0);
  $("t-floor").textContent = f ? `${f}層` : "";
}
const hpStr = (l,m) => { let s=""; for(let i=0;i<Math.max(m,l);i++) s += i<l ? "♥" : `<span class="x">♥</span>`; return s; };

/* ═══════════════════════════════════════════
   マップ生成
   1周16階 × 2周。固定配置と連続制限をかける
     各周の 1階目 : かならず通常戦
     各周の 1〜5階: 強敵は出ない
     各周の 9階目 : かならず宝箱
     各周の15階目 : かならず焚き火
     各周の16階目 : ボス
     焚き火と強敵は、同じ種類が2階つづけて繋がらない
═══════════════════════════════════════════ */
function buildMap(){
  const rows=[];
  for(let r=0;r<ROWS;r++){
    const inAct = r % ACT_LEN;            // 0〜15
    let types;
    if(inAct===ACT_LEN-1) types=["boss"];
    else if(inAct===0)    types=["battle","battle"];
    else if(inAct===8)    types=["treasure","treasure"];
    else if(inAct===14)   types=["rest","rest"];
    else{
      const cnt = 2 + (Math.random()<.45?1:0);
      const prev = rows[r-1] || [];
      const prevHas = t => prev.some(n=>n.type===t);
      types=[];
      for(let i=0;i<cnt;i++){
        const q=Math.random();
        if(inAct>=5 && q<.22 && !prevHas("elite")) types.push("elite");
        else if(q<.40 && !prevHas("rest"))         types.push("rest");
        else if(q<.45)                             types.push("treasure");
        else                                       types.push("battle");
      }
      if(!types.includes("battle")) types[rnd(types.length)]="battle";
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

const START_LIVES = 5;
function newRun(){
  run = { rows:buildMap(), cur:null, node:null, lives:START_LIVES, maxLives:START_LIVES,
    coll: START_CARDS.map(n=>inst(CARDS.find(c=>c.n===n))),
    relics:new Set(), charm:null, used:{}, stage:1 };
  toMap();
}
function toMap(){ drawMap(); show("s-map"); }

function isOpen(nd){
  if(nd.done) return false;
  if(!run.cur) return nd.r===0;
  return run.cur.r===nd.r-1 && run.cur.next.includes(nd.i);
}
const GLYPH = {battle:"戦", elite:"強", treasure:"宝", rest:"憩", boss:"鬼"};

function drawMap(){
  drawTopBar();
  renderMapInto($("mapz"), true);
  // 現在地が見えるところまでスクロール
  const z=$("mapz"), here=z.querySelector(".node.here")||z.querySelector(".node.go");
  if(here) z.scrollTop = Math.max(0, here.offsetTop - z.clientHeight*0.62);
  else z.scrollTop = z.scrollHeight;
}
const ROW_H = 62;      // 1階ぶんの高さ(px)
function renderMapInto(z, live){
  const H = ROWS*ROW_H;
  const X=(i,n)=>(i+1)/(n+1)*100, Y=r=>H-28-r*ROW_H;
  let lines="";
  for(let r=0;r<ROWS-1;r++) run.rows[r].forEach((nd,i)=> nd.next.forEach(j=>{
    const lit = nd.done || isOpen(nd);
    lines+=`<line x1="${X(i,run.rows[r].length)}%" y1="${Y(r)}" x2="${X(j,run.rows[r+1].length)}%" y2="${Y(r+1)}"
      stroke="${lit?'rgba(201,162,39,.5)':'rgba(255,255,255,.08)'}" stroke-width="1.4" stroke-linecap="round"/>`;
  }));
  const inner=document.createElement("div");
  inner.className="mapinner"; inner.style.height=H+"px";
  inner.innerHTML=`<svg width="100%" height="${H}">${lines}</svg>`;
  run.rows.forEach((row,r)=>row.forEach((nd,i)=>{
    const open=isOpen(nd);
    const b=document.createElement(open&&live?"button":"div");
    b.className="node"+(nd.done?" done":"")+(run.cur===nd?" here":"")+(open?" go":"");
    b.style.left=X(i,row.length)+"%"; b.style.top=Y(r)+"px";
    b.textContent=GLYPH[nd.type];
    if(open&&live) b.onclick=()=>enterNode(nd);
    inner.appendChild(b);
  }));
  // 周の区切り
  for(let a=1;a<ROWS/ACT_LEN;a++){
    const s=document.createElement("div"); s.className="actline";
    s.style.top=(H-28-(a*ACT_LEN-0.5)*ROW_H)+"px"; s.textContent=(a+1)+"周目";
    inner.appendChild(s);
  }
  z.innerHTML=""; z.appendChild(inner);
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
function decideFirst(){
  const f = run.node ? run.node.r+1 : 1;
  if(run.relics.has("magatama")){ run.first = 1; return; }
  if(f<=2){ run.first = 0; return; }
  run.first = Math.random()<.5 ? 0 : 1;
}

/* ═══════════════════════════════════════════
   カードの描画
═══════════════════════════════════════════ */
function cardEl(card, black, opt={}){
  const d=document.createElement("div");
  d.className="card "+ATTR[card.attr].cls+(black?" k":"");
  const bo = opt.bonus||0;
  const V = d0 => clamp9(card.v[d0]+bo);
  const cls = d0 => bo>0?" up" : bo<0?" dn" : ((card.boost&&card.boost[d0])?" wt":"");
  const gw = card.grow
    ? (card.grow.key==="tokka" ? ATTR[card.grow.attr].g : GROWS[card.grow.key].g) : "";
  d.innerHTML=`<div class="fc"><span class="wm">${ATTR[card.attr].g}</span>
    <span class="n u${cls(0)}">${V(0)}</span><span class="n r${cls(1)}">${V(1)}</span>
    <span class="n d${cls(2)}">${V(2)}</span><span class="n l${cls(3)}">${V(3)}</span></div>
    <div class="nm">${card.n}</div>
    ${gw?`<span class="ef gw">${gw}</span>`:""}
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

/* ═══════════════════════════════════════════
   カードを鍛える
   ・全Lv共通で4回分まで成長できる
   ・1回分ごとに「辺を+1」または「数字を変えずに進める」を選べる
   ・4回分を使い切ると属性強化（1回きり）
═══════════════════════════════════════════ */
const canGrow = c => c.budget>0 || !c.grow;
function openGrow(card, done){
  if(card.budget>0) growEdges(card, done);
  else if(!card.grow) growAttr(card, done);
  else done();
}
function growEdges(card, done){
  let n = rollGrowCount() + (run.relics.has("yata")?1:0);
  n = Math.min(n, card.budget);
  const html=`<h2 style="font-size:20px">き た え る</h2>
    <p class="sub" style="text-align:center;margin-bottom:10px">
      今回進められるのは <b id="g-left">${n}</b> 回分。<br>辺を+1するか、数字を変えずに進められる。</p>
    <div class="growbox"><div class="gcard"></div>
      <button class="gedge gu" data-d="0">上</button>
      <button class="gedge gr" data-d="1">右</button>
      <button class="gedge gd" data-d="2">下</button>
      <button class="gedge gl" data-d="3">左</button>
    </div>
    <button class="gkeep" type="button" style="display:block;margin:10px auto 0;padding:9px 14px;border:1px solid var(--line2);border-radius:3px;background:linear-gradient(180deg,#232A44,#1A2036);font-family:var(--min);font-size:12px;letter-spacing:.08em;color:var(--dim)">数字は変えずに1回分進める</button>
    <p class="sub" style="text-align:center;font-size:10.5px;margin-top:8px">辺は9が上限。どちらを選んでも1回分使う。</p>`;
  veil(html,(el,close)=>{
    const slot=el.querySelector(".gcard");
    const redraw=()=>{ slot.innerHTML=""; slot.appendChild(cardEl(card,false));
      slot.querySelector(".card").style.width="118px";
      el.querySelectorAll(".gedge").forEach(b=>{ b.disabled = card.v[+b.dataset.d]>=9; });
    };
    redraw();
    const useOne=()=>{
      card.budget--; n--;
      $("g-left").textContent=n;
      if(n<=0||card.budget<=0){ close(); done(); return true; }
      return false;
    };
    el.querySelectorAll(".gedge").forEach(b=> b.onclick=()=>{
      const d=+b.dataset.d;
      if(card.v[d]>=9) return;
      card.v[d]++; card.boost[d]++;
      if(!useOne()) redraw();
    });
    el.querySelector(".gkeep").onclick=()=>{
      if(!useOne()) redraw();
    };
  }, false);
}
function growAttr(card, done){
  const opts=growOptions(card);
  let h=`<h2 style="font-size:20px">ぞ く せ い を 決 め る</h2>
    <p class="sub" style="text-align:center;margin-bottom:12px">4回分の強化を終えた。<br>ここから先は戻せない。</p>
    <div class="rlist">`;
  opts.forEach((o,k)=>{
    const g=GROWS[o.key];
    const nm = o.key==="tokka" ? `特化・${ATTR[o.attr].label}` : g.name;
    const t  = o.key==="tokka"
      ? `${ATTR[o.attr].label}マスで四辺 +2。${ATTR[o.attr==="kami"?"yo":"kami"].label}マスでは -2。`
      : g.t;
    h+=`<button class="ritem" data-k="${k}"><span class="rg">${o.key==="tokka"?ATTR[o.attr].g:g.g}</span>
        <span><b>${nm}</b><span>${t}</span></span></button>`;
  });
  h+="</div>";
  veil(h,(el,close)=>{
    el.querySelectorAll(".ritem").forEach(b=> b.onclick=()=>{
      card.grow = opts[+b.dataset.k]; close(); done();
    });
  }, false);
}
/* 鍛える相手を選ぶ画面 */
function pickAndGrow(next){
  const list = sortColl().filter(canGrow);
  if(!list.length){ next(); return; }
  openPick({eye:"き た え る", ttl:"鍛えるカードを選ぶ",
    sub:"進められる回数はランダム。辺を+1するか、数字を変えずに進められる。",
    cards:list,
    onPick:c=> openGrow(c, next),
    cancel:null});
}
