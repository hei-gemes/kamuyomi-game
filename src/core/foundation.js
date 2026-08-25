"use strict";
/* ═══════════════════════════════════════════════════════════
   KAMUYOMI（神読） ─ 中核データとルールエンジン
   ・数値は 1〜9。実効値も 1〜9 に丸める
   ・base（札の素の値）は絶対に書き換えない
   ・属性補正は「置いた瞬間に確定し、以後変化しない」
═══════════════════════════════════════════════════════════ */

/* ── 属性 ────────────────────────────────── */
const ATTR = {
  kami:{g:"神", label:"神", cls:"a-kami"},
  yo  :{g:"妖", label:"妖", cls:"a-yo"},
  mu  :{g:"・", label:"無", cls:"a-mu"},
};

/* ── 固有効果 ─────────────────────────────
   run(ctx,i,owner) → 裏返した枡の配列
   ・「置いた時」のみ発動（呼び出し側で保証）
   ・ここでの反転は 同/和/連/他効果 の起点にならない
   ・辺の数値には一切触れない
──────────────────────────────────────────── */
const CORNERS = [0,2,6,8], CENTER = 4;

const EFFECTS = {
  /* ── 共通効果（稀） ── */
  nirami:{ mark:"睨", name:"睨み", rare:1,
    text:"置いた時、ナナメに接する相手のカードを1枚ひっくり返す。",
    run:(c,i,o)=> flip(c, weakest(c, diagFoes(c,i,o), 1), o) },

  harai:{ mark:"祓", name:"祓い", rare:1,
    text:"置いた時、となりにある相手のカードのうち、属性がちがうものを1枚ひっくり返す。",
    run:(c,i,o)=> flip(c, weakest(c, adjFoes(c,i,o).filter(x=>c.board[x].card.attr!==c.board[i].card.attr), 1), o) },

  musubi:{ mark:"結", name:"結び", rare:1,
    text:"置いた時、盤に同じ属性の自分のカードがあれば、となりの相手のカードを1枚ひっくり返す。",
    run:(c,i,o)=> c.board.some((s,j)=> s && j!==i && s.owner===o && s.card.attr===c.board[i].card.attr)
                  ? flip(c, weakest(c, adjFoes(c,i,o), 1), o) : [] },

  jin:{ mark:"陣", name:"陣取り", rare:1,
    text:"置いた時、四すみに置いたなら、となりの相手のカードを1枚ひっくり返す。",
    run:(c,i,o)=> CORNERS.includes(i) ? flip(c, weakest(c, adjFoes(c,i,o), 1), o) : [] },

  fu:{ mark:"封", name:"封じ", rare:1, mute:1,
    text:"置いた時、となりにある自分のカードはすべて、この対戦のあいだ「同」「和」でひっくり返らなくなる。",
    run:(c,i,o)=>{ neigh(i).map(n=>n.idx)
                     .filter(x=>c.board[x]&&c.board[x].owner===o)
                     .forEach(x=> c.board[x].sealed = true); return []; } },

  mamori:{ mark:"守", name:"守り", rare:1, mute:1,
    text:"置いた時、このカードはこの対戦のあいだ「同」「和」でひっくり返らなくなる。",
    run:(c,i,o)=>{ c.board[i].sealed = true; return []; } },

  /* ── 固有効果（極） ── */
  iwato:{ mark:"岩", name:"天岩戸", rare:2,
    text:"置いた時、盤の自分のカードが相手より少なければ、となりの相手のカードをすべてひっくり返す。",
    run:(c,i,o)=> c.board.filter(s=>s&&s.owner===o).length < c.board.filter(s=>s&&s.owner!==o).length
                  ? flip(c, adjFoes(c,i,o), o) : [] },

  orochigiri:{ mark:"退", name:"八岐退治", rare:2,
    text:"置いた時、となりに相手のカードが2枚以上あれば、そのすべてをひっくり返す。",
    run:(c,i,o)=>{ const f = adjFoes(c,i,o); return f.length>=2 ? flip(c,f,o) : []; } },

  raijin:{ mark:"雷", name:"雷神", rare:2,
    text:"置いた時、属性が合うマスなら、となりの相手のカードをすべてひっくり返す。",
    run:(c,i,o)=> c.board[i].bonus>0 ? flip(c, adjFoes(c,i,o), o) : [] },

  michibiki:{ mark:"導", name:"導き", rare:2,
    text:"置いた時、四すみに置いたなら、となりとナナメの相手のカードをすべてひっくり返す。",
    run:(c,i,o)=> CORNERS.includes(i) ? flip(c, [...adjFoes(c,i,o), ...diagFoes(c,i,o)], o) : [] },

  yamata:{ mark:"岐", name:"八岐", rare:2,
    text:"置いた時、空きマスが3つ以下なら、ナナメの相手のカードをすべてひっくり返す。",
    run:(c,i,o)=> c.board.filter(s=>!s).length<=3 ? flip(c, diagFoes(c,i,o), o) : [] },

  kesho:{ mark:"化", name:"化生", rare:2,
    text:"置いた時、となりの相手のカードを1枚ひっくり返す。このカードは以後「同」「和」でひっくり返らなくなる。",
    run:(c,i,o)=>{ c.board[i].sealed = true; return flip(c, weakest(c, adjFoes(c,i,o), 1), o); } },

  kikoku:{ mark:"哭", name:"鬼哭", rare:2,
    text:"置いた時、まん中のマスなら、となりの相手のカードをすべてひっくり返す。",
    run:(c,i,o)=> i===CENTER ? flip(c, adjFoes(c,i,o), o) : [] },

  kyubi:{ mark:"尾", name:"九尾", rare:2,
    text:"置いた時、盤の相手のカードが自分より多ければ、となりの相手のカードを2枚までひっくり返す。",
    run:(c,i,o)=> c.board.filter(s=>s&&s.owner!==o).length > c.board.filter(s=>s&&s.owner===o).length
                  ? flip(c, weakest(c, adjFoes(c,i,o), 2), o) : [] },

  rasetsu:{ mark:"羅", name:"羅刹", rare:2,
    text:"置いた時、となりとナナメの相手のカードを、それぞれ1枚ずつひっくり返す。",
    run:(c,i,o)=> flip(c, [...weakest(c, adjFoes(c,i,o),1), ...weakest(c, diagFoes(c,i,o),1)], o) },
};

/* ── 札の定義  [名, 属性, 位, 効果キー, [上,右,下,左]] ── */
const CARDS = [
  /* 小物（位0）── 序盤の相手だけが使う。報酬には出てこない */
  ["火の玉",  "yo",0,null,[3,2,1,3]],
  ["垢嘗",    "yo",0,null,[2,3,3,1]],
  ["送り犬",  "yo",0,null,[3,1,3,2]],
  ["泥人形",  "mu",0,null,[2,2,2,2]],
  ["紙人形",  "mu",0,null,[1,3,2,3]],
  /* 常・位1 */
  ["一反木綿","yo",1,null,[1,4,2,6]],
  ["豆腐小僧","yo",1,null,[5,1,2,4]],
  ["座敷童子","yo",1,null,[2,2,4,6]],
  ["少彦名",  "kami",1,null,[3,4,2,5]],
  ["天鈿女",  "kami",1,null,[5,3,2,3]],
  ["事代主",  "kami",1,null,[2,5,4,2]],
  ["石地蔵",  "mu",1,null,[3,3,3,3]],
  ["案山子",  "mu",1,null,[4,2,4,2]],
  ["古鏡",    "mu",1,null,[2,4,2,4]],
  /* 常・位2 */
  ["河童",    "yo",2,null,[6,2,1,7]],
  ["化け狸",  "yo",2,null,[4,6,3,5]],
  ["砂かけ婆","yo",2,null,[3,6,3,5]],
  ["恵比寿",  "kami",2,null,[4,5,5,4]],
  ["磐長姫",  "kami",2,null,[5,3,6,4]],
  ["木花咲耶姫","kami",2,null,[6,5,3,3]],
  ["鳥居",    "mu",2,null,[4,6,2,5]],
  ["石灯籠",  "mu",2,null,[5,4,5,2]],
  ["藁人形",  "mu",2,null,[6,2,4,5]],
  /* 常・位3 */
  ["猫又",    "yo",3,null,[5,7,2,4]],
  ["雪女",    "yo",3,null,[3,2,7,6]],
  ["見越入道","yo",3,null,[7,3,5,4]],
  ["稲荷神",  "kami",3,null,[5,6,4,5]],
  ["布都御魂","kami",3,null,[4,7,6,2]],
  ["大山津見","kami",3,null,[7,4,4,5]],
  ["空蝉",    "mu",3,null,[3,6,7,3]],
  ["影法師",  "mu",3,null,[6,4,5,4]],
  ["木偶人形","mu",3,null,[7,3,3,6]],
  /* 稀 */
  ["鎌鼬",    "yo",4,"nirami",[6,5,3,6]],
  ["鬼火",    "yo",4,"harai",[7,4,2,5]],
  ["犬神",    "yo",4,"musubi",[6,5,5,3]],
  ["火車",    "yo",4,"jin",[6,3,6,4]],
  ["月読命",  "kami",4,"nirami",[4,6,3,7]],
  ["八咫烏",  "kami",4,"harai",[6,4,6,3]],
  ["大国主",  "kami",4,"musubi",[5,6,5,5]],
  ["天之尾羽張","kami",4,"jin",[7,5,4,4]],
  ["蜃気楼",  "mu",4,"nirami",[5,6,4,5]],
  ["傀儡",    "mu",4,"fu",[5,5,5,5]],
  ["錆刀",    "mu",4,"mamori",[7,3,5,4]],
  ["古井戸",  "mu",4,"harai",[4,7,5,3]],
  /* 極 */
  ["天照大神","kami",5,"iwato",[7,5,4,6]],
  ["須佐之男命","kami",5,"orochigiri",[6,7,4,5]],
  ["建御雷",  "kami",5,"raijin",[7,4,6,4]],
  ["猿田彦",  "kami",5,"michibiki",[5,6,5,6]],
  ["八岐大蛇","yo",5,"yamata",[5,7,4,6]],
  ["玉藻前",  "yo",5,"kesho",[6,6,6,5]],
  ["酒呑童子","yo",5,"kikoku",[7,5,6,5]],
  ["九尾狐",  "yo",5,"kyubi",[6,5,7,4]],
  /* 鬼（ボス専用） */
  ["鬼神羅刹","yo",9,"rasetsu",[8,7,8,7]],
].map(([n,attr,pw,ef,v])=>({n,attr,pw,ef,v,
  rar: pw<=3 ? 0 : pw===4 ? 1 : 2 }));

const START_CARDS = ["河童","砂かけ婆","恵比寿","石地蔵","古鏡"];

/* ── レリック ────────────────────────────── */
const RELICS = {
  omamori:{ g:"守", n:"御守",   t:"選んだカード1枚が、毎回かならず手札の候補に入る。" },
  fukuro: { g:"袋", n:"宝袋",   t:"対戦前に引くカードが1枚増える。" },
  magatama:{g:"勾", n:"勾玉",   t:"かならず後攻になる（相手が先に打つ）。" },
  migawari:{g:"代", n:"身代り", t:"1度だけ、負けてもライフが減らない。" },
  shime:  { g:"注", n:"注連縄", t:"壁の数字が、自分の手札にいちばん多い数になる。" },
  onmyo:  { g:"玉", n:"陰陽玉", t:"属性が合わないマスでも −1 されない。" },
  toishi: { g:"砥", n:"砥石",   t:"焚き火での強化が2枚になる。" },
  juzu:   { g:"数", n:"数珠",   t:"ライフの上限が1増え、1回復する。" },
};

/* ═══════════════════════════════════════════
   盤の基本
═══════════════════════════════════════════ */
const DIRS = [[-1,0],[0,1],[1,0],[0,-1]];   // 上 右 下 左
const OPP  = [2,3,0,1];
const clamp9 = n => n<1 ? 1 : n>9 ? 9 : n;

function neigh(i){
  const r=(i/3)|0, c=i%3, out=[];
  for(let d=0;d<4;d++){
    const nr=r+DIRS[d][0], nc=c+DIRS[d][1];
    if(nr<0||nr>2||nc<0||nc>2) continue;
    out.push({d, idx:nr*3+nc});
  }
  return out;
}
function diagIdx(i){
  const r=(i/3)|0, c=i%3, out=[];
  for(const [dr,dc] of [[-1,-1],[-1,1],[1,-1],[1,1]]){
    const nr=r+dr, nc=c+dc;
    if(nr>=0&&nr<3&&nc>=0&&nc<3) out.push(nr*3+nc);
  }
  return out;
}
function onWall(i,d){
  const r=(i/3)|0, c=i%3;
  const nr=r+DIRS[d][0], nc=c+DIRS[d][1];
  return nr<0||nr>2||nc<0||nc>2;
}

/* ── 属性補正（置いた瞬間に確定させる差分） ── */
function tileBonus(card, tile, owner, ctx){
  if(!tile) return 0;
  if(card.attr === "mu") return 0;          // 無は補正を受けない
  if(card.attr === tile) return +1;
  if(owner === 0 && ctx.relics && ctx.relics.has("onmyo")) return 0;
  return -1;
}
/* ── 実効値 ── */
const eff = (slot,d)=> clamp9(slot.card.v[d] + slot.bonus);
const sumEff = s => eff(s,0)+eff(s,1)+eff(s,2)+eff(s,3);

/* ── 効果用の小道具 ── */
const adjFoes  = (c,i,o)=> neigh(i).map(n=>n.idx).filter(x=> c.board[x] && c.board[x].owner!==o);
const diagFoes = (c,i,o)=> diagIdx(i).filter(x=> c.board[x] && c.board[x].owner!==o);
const weakest  = (c,list,k)=> list.slice().sort((a,b)=> sumEff(c.board[a])-sumEff(c.board[b]) || a-b).slice(0,k);
const flip     = (c,list,o)=>{ list.forEach(x=> c.board[x].owner = o); return list; };
