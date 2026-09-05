"use strict";
/* ═══════════════════════════════════════════
   覆い（幕・詳細・理）
═══════════════════════════════════════════ */
function veil(html, setup, dismissible=true){
  const v=document.createElement("div"); v.className="veil";
  v.innerHTML=`<div class="box" style="position:relative">${html}</div>`;
  document.body.appendChild(v);
  const close=()=>v.remove();
  if(dismissible) v.addEventListener("pointerdown",e=>{ if(e.target===v) close(); });
  if(setup) setup(v, close);
  return {el:v, close};
}
function openCard(card, slot){
  const bo = slot?slot.bonus:0;
  const rarTag = `<span class="tag r${card.rar}">${RAR_LABEL[card.rar]}</span>`;
  const why = bo>0 ? `属性が合うマスなので 四辺 +${bo}` : bo<0 ? `属性が合わないマスなので 四辺 ${bo}` : "";
  const gw = card.grow ? `<div class="efbox"><b>${card.grow.key==="tokka"?ATTR[card.grow.attr].g:GROWS[card.grow.key].g}　${growLabel(card.grow)}</b><span>${
      card.grow.key==="tokka"
        ? `${ATTR[card.grow.attr].label}マスで四辺 +2。${ATTR[card.grow.attr==="kami"?"yo":"kami"].label}マスでは -2。`
        : GROWS[card.grow.key].t}</span></div>`
    : (card.budget!==undefined && card.budget>0
        ? `<p class="sub" style="text-align:center;padding:6px 0">まだ <b>${card.budget}</b> つ辺を伸ばせる。</p>`
        : `<p class="sub" style="text-align:center;padding:6px 0">四辺を鍛えきった。次は属性を決められる。</p>`);
  const boosted = card.boost && card.boost.some(x=>x)
    ? `<p class="sub">鍛えた分　上+${card.boost[0]} 右+${card.boost[1]} 下+${card.boost[2]} 左+${card.boost[3]}</p>` : "";
  const html=`<button class="close">×</button>
    <div class="dtl"><div class="cslot"></div><div class="meta">
      <h3>${card.n}</h3>
      <span class="tag ${card.attr}">${ATTR[card.attr].label}</span>${rarTag}
      <p class="sub" style="margin-top:6px">いまの数　上${card.v[0]} 右${card.v[1]} 下${card.v[2]} 左${card.v[3]}</p>
      ${boosted}
      ${why?`<p class="sub" style="color:${bo>0?'var(--shu-l)':'#7FB4F0'}">${why}</p>`:""}
      ${slot&&slot.sealed?`<p class="sub" style="color:#7FB4F0">封じられている（同・和でひっくり返らない）</p>`:""}
    </div></div>
    ${gw}`;
  veil(html,(el,close)=>{
    el.querySelector(".close").onclick=close;
    el.querySelector(".cslot").replaceWith(cardEl(card, slot?slot.owner===1:false, {bonus:bo,sealed:slot&&slot.sealed}));
    el.querySelector(".card").style.width="104px";
  });
}
function showRules(){
  const f = bt ? bt.floor : (run&&run.cur?run.cur.r+1:1);
  const stage = bt?bt.stage:1;
  const R = rulesOf(f, stage);
  const on = n => n.f===1 || (n.name==="壁"&&R.wall) || (n.name==="属性"&&R.attr>0);
  let h=`<button class="close">×</button><h2 style="font-size:20px">ル ー ル</h2>
    <p class="sub" style="text-align:center;margin-bottom:12px">${f}層で使われているルール</p>`;
  RULE_NOTE.forEach(n=>{ h+=`<div class="ru${on(n)?"":" off"}"><span class="st">${on(n)?"使用中":"まだ"}</span><b>${n.name}</b>${n.t}</div>`; });
  h+=`<div class="ru"><b>勝敗</b>9マスが埋まったら、盤の上のカードと手札に残ったカードを数える。多いほうの勝ち。</div>
      <div class="ru"><b>コミ</b>9マスは奇数なので、先に打つほうが不利になる。そこで囲碁と同じく、先攻に ＋0.5 のハンデをつけている。だから引き分けは起こらない。</div>
      <div class="ru"><b>成長</b>カードは焚き火や報酬で鍛えられる。1枚につき合わせて4つ辺を伸ばせる。伸ばす本数は運、場所は自分で選ぶ。4つ使い切ると属性を決められる。</div>`;
  veil(h,(el,close)=>{el.querySelector(".close").onclick=close;});
}
function showRelics(){
  let h=`<button class="close">×</button><h2 style="font-size:20px">レリック</h2><div class="rlist" style="margin-top:12px">`;
  [...run.relics].forEach(k=>{ h+=`<div class="ritem" style="cursor:default"><span class="rg">${RELICS[k].g}</span>
    <span><b>${RELICS[k].n}</b><span>${RELICS[k].t}</span></span></div>`; });
  if(!run.relics.size) h+=`<p class="sub" style="text-align:center">まだ何も持っていない。</p>`;
  h+="</div>";
  veil(h,(el,close)=>{el.querySelector(".close").onclick=close;});
}
function showStatus(tab){
  const h=`<button class="close">×</button>
    <h2 style="font-size:19px">持 ち 物</h2>
    <p class="sub" style="text-align:center" id="st-line"></p>
    <div class="tabs">
      <button data-p="card">カード</button>
      <button data-p="relic">レリック</button>
      <button data-p="map">マップ</button>
    </div>
    <div class="pane" data-p="card"><div class="gridc" style="max-height:48dvh"></div></div>
    <div class="pane" data-p="relic"><div class="rlist" style="max-height:48dvh"></div></div>
    <div class="pane" data-p="map"><div class="minimap"></div></div>`;
  veil(h,(el,close)=>{
    el.querySelector(".close").onclick=close;
    const statusFloor = bt ? bt.floor : (run.node && !run.node.done ? run.node.r+1 : (run.cur ? run.cur.r+1 : 0));
    el.querySelector("#st-line").innerHTML =
      `${hpStr(run.lives,run.maxLives)}　カード${run.coll.length}枚　レリック${run.relics.size}個　${statusFloor}層`;
    const g=el.querySelector('.pane[data-p="card"] .gridc');
    sortColl().forEach(c=>{ const e=cardEl(c,false); pressable(e,null,c,null); g.appendChild(e); });
    const rl=el.querySelector('.pane[data-p="relic"] .rlist');
    if(run.relics.size) [...run.relics].forEach(k=>{
      const d=document.createElement("div"); d.className="ritem"; d.style.cursor="default";
      d.innerHTML=`<span class="rg">${RELICS[k].g}</span><span><b>${RELICS[k].n}</b><span>${RELICS[k].t}</span></span>`;
      rl.appendChild(d);
    }); else rl.innerHTML=`<p class="sub" style="text-align:center">まだ持っていない。</p>`;
    const mm=el.querySelector(".minimap");
    mm.style.height="min(420px,48dvh)";
    mm.style.overflowY="auto";
    mm.style.overflowX="hidden";
    mm.style.webkitOverflowScrolling="touch";
    renderMapInto(mm, false);
    const activeNode = run.node && !run.node.done ? run.node : run.cur;
    if(activeNode){
      const flat=run.rows.flat();
      const idx=flat.indexOf(activeNode);
      const nodes=mm.querySelectorAll(".node");
      if(idx>=0 && nodes[idx]){
        nodes[idx].classList.add("here");
        nodes[idx].style.borderColor="var(--kin-l)";
        nodes[idx].style.color="var(--kin-l)";
        nodes[idx].style.boxShadow="0 0 0 3px rgba(201,162,39,.16)";
        nodes[idx].style.animation="none";
      }
    }
    const focusMap=()=>requestAnimationFrame(()=>{
      const here=mm.querySelector(".node.here")||mm.querySelector(".node.go");
      if(here) mm.scrollTop=Math.max(0,here.offsetTop-mm.clientHeight*0.5);
    });
    const sel=p=>{
      el.querySelectorAll(".tabs button").forEach(b=>b.classList.toggle("on",b.dataset.p===p));
      el.querySelectorAll(".pane").forEach(b=>b.classList.toggle("on",b.dataset.p===p));
      if(p==="map") focusMap();
    };
    el.querySelectorAll(".tabs button").forEach(b=>b.onclick=()=>sel(b.dataset.p));
    sel(tab||"card");
  });
}
function showColl(){
  let h=`<button class="close">×</button><h2 style="font-size:20px">手持ちカード</h2>
    <p class="sub" style="text-align:center;margin-bottom:10px">${run.coll.length}枚　長押しで詳細</p>
    <div class="gridc" style="max-height:52dvh"></div>`;
  veil(h,(el,close)=>{
    el.querySelector(".close").onclick=close;
    const g=el.querySelector(".gridc");
    sortColl().forEach(c=>{ const e=cardEl(c,false); pressable(e,null,c,null); g.appendChild(e); });
  });
}
const sortColl = () => run.coll.slice().sort((a,b)=> b.pw-a.pw || sumV(b)-sumV(a));

let drawn=[], picked=[];
function openDraw(){
  const n = 7 + (run.relics.has("ikutachi")?1:0);
  let pool = sh(run.coll), forced=[];
  if(run.charm){
    const c = run.coll.find(x=>x.id===run.charm);
    if(c){ forced=[c]; pool=pool.filter(x=>x!==c); }
  }
  drawn = [...forced, ...pool.slice(0, Math.max(0,n-forced.length))];
  picked=[];
  const nd=run.node, f=nd.r+1;
  const label = nd.type==="boss" ? (run.stage===2?"鬼 第2ラウンド":"鬼 第1ラウンド") : nd.type==="elite" ? "強敵" : "敵";
  $("d-sub").innerHTML = `${f}層 ・ ${label}　／　${drawn.length}枚から5枚<br>`+
    (run.first===0
      ? `<span style="color:var(--shu-l)">先攻　コミ ＋0.5 がつく</span>`
      : `<span style="color:var(--kin-l)">後攻　相手の手を見てから打てる</span>`);
  renderDraw();
  show("s-draw");
}
function renderDraw(){
  const g=$("d-grid"); g.innerHTML="";
  drawn.forEach(c=>{
    const e=cardEl(c,false);
    if(picked.includes(c)) e.classList.add("pick");
    else if(picked.length>=5) e.classList.add("dim");
    pressable(e, ()=>{
      const k=picked.indexOf(c);
      if(k>=0) picked.splice(k,1); else if(picked.length<5) picked.push(c);
      renderDraw();
    }, c, null);
    g.appendChild(e);
  });
  $("d-ttl").textContent=`カードを5枚選ぶ　${picked.length}／5`;
  $("b-fight").disabled = picked.length!==5;
}
