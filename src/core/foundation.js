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
   ・mute:1 は「1枚も裏返さないことがある効果」の印
──────────────────────────────────────────── */
const CORNERS = [0,2,6,8], CENTER = 4;
const TOPROW = [0,1,2], BOTROW = [6,7,8];

const EFFECTS = {
  /* ══ 共通効果（稀）10種 ══ */
  nirami:{ mark:"睨", name:"睨み", rare:1,
    text:"置いた時、ナナメに接する相手のカードを1枚ひっくり返す。",
    run:(c,i,o)=> flip(c, weakest(c, diagFoes(c,i,o), 1), o) },

  harai:{ mark:"祓", name:"祓い", rare:1,
    text:"置いた時、となりにある相手のカードのうち、属性がちがうもので、いちばん強い1枚をひっくり返す。",
    run:(c,i,o)=> flip(c, strongest(c, adjFoes(c,i,o).filter(x=>c.board[x].card.attr!==c.board[i].card.attr), 1), o) },

  kage:{ mark:"影", name:"影踏み", rare:1,
    text:"置いた時、ナナメに接する相手のカードのうち、属性が同じものを1枚ひっくり返す。",
    run:(c,i,o)=> flip(c, weakest(c, diagFoes(c,i,o).filter(x=>c.board[x].card.attr===c.board[i].card.attr), 1), o) },

  musubi:{ mark:"結", name:"結び", rare:1,
    text:"置いた時、盤に同じ属性の自分のカードがあれば、となりのいちばん強い相手のカードを1枚ひっくり返す。",
    run:(c,i,o)=> c.board.some((s,j)=> s && j!==i && s.owner===o && s.card.attr===c.board[i].card.attr)
                  ? flip(c, strongest(c, adjFoes(c,i,o), 1), o) : [] },

  jin:{ mark:"陣", name:"陣取り", rare:1,
    text:"置いた時、四すみに置いたなら、となりのいちばん強い相手のカードを1枚ひっくり返す。",
    run:(c,i,o)=> CORNERS.includes(i) ? flip(c, strongest(c, adjFoes(c,i,o), 1), o) : [] },

  za:{ mark:"座", name:"座取り", rare:1,
    text:"置いた時、まん中のマスなら、ナナメの相手のカードを1枚ひっくり返す。",
    run:(c,i,o)=> i===CENTER ? flip(c, weakest(c, diagFoes(c,i,o), 1), o) : [] },

  arabi:{ mark:"荒", name:"荒ぶり", rare:1,
    text:"置いた時、盤の相手のカードが自分より多ければ、となりのいちばん強い相手のカードを1枚ひっくり返す。",
    run:(c,i,o)=> c.board.filter(s=>s&&s.owner!==o).length > c.board.filter(s=>s&&s.owner===o).length
                  ? flip(c, strongest(c, adjFoes(c,i,o), 1), o) : [] },

  kizashi:{ mark:"芽", name:"きざし", rare:1,
    text:"置いた時、空きマスが4つ以上なら、となりのいちばん強い相手のカードを1枚ひっくり返す。",
    run:(c,i,o)=> c.board.filter(s=>!s).length>=4 ? flip(c, strongest(c, adjFoes(c,i,o), 1), o) : [] },

  fu:{ mark:"封", name:"封じ", rare:1, mute:1,
    text:"置いた時、となりにある自分のカードはすべて、この対戦のあいだ「同」「和」でひっくり返らなくなる。",
    run:(c,i,o)=>{ neigh(i).map(n=>n.idx)
                     .filter(x=>c.board[x]&&c.board[x].owner===o)
                     .forEach(x=> c.board[x].sealed = true); return []; } },

  mamori:{ mark:"守", name:"守り", rare:1, mute:1,
    text:"置いた時、このカードはこの対戦のあいだ「同」「和」でひっくり返らなくなる。",
    run:(c,i,o)=>{ c.board[i].sealed = true; return []; } },

  /* ══ 固有効果（極）20種 ══ */
  iwato:{ mark:"岩", name:"天岩戸", rare:2,
    text:"置いた時、盤の自分のカードが相手より少なければ、となりとナナメの相手のカードをすべてひっくり返す。",
    run:(c,i,o)=> c.board.filter(s=>s&&s.owner===o).length < c.board.filter(s=>s&&s.owner!==o).length
                  ? flip(c, [...adjFoes(c,i,o), ...diagFoes(c,i,o)], o) : [] },

  orochigiri:{ mark:"退", name:"八岐退治", rare:2,
    text:"置いた時、ナナメに接する相手のカードをすべてひっくり返す。",
    run:(c,i,o)=> flip(c, diagFoes(c,i,o), o) },

  misogi:{ mark:"禊", name:"禊", rare:2,
    text:"置いた時、となりとナナメにある相手のカードのうち、属性がちがうものをすべてひっくり返す。",
    run:(c,i,o)=> flip(c, [...adjFoes(c,i,o),...diagFoes(c,i,o)].filter(x=>c.board[x].card.attr!==c.board[i].card.attr), o) },

  yomotsu:{ mark:"黄", name:"黄泉比良坂", rare:2,
    text:"置いた時、盤のいちばん下の段なら、となりとナナメの相手のカードをすべてひっくり返す。",
    run:(c,i,o)=> BOTROW.includes(i) ? flip(c, [...adjFoes(c,i,o),...diagFoes(c,i,o)], o) : [] },

  amakudari:{ mark:"降", name:"天降り", rare:2,
    text:"置いた時、盤のいちばん上の段なら、となりとナナメの相手のカードをすべてひっくり返す。",
    run:(c,i,o)=> TOPROW.includes(i) ? flip(c, [...adjFoes(c,i,o),...diagFoes(c,i,o)], o) : [] },

  kunizukuri:{ mark:"国", name:"国造り", rare:2,
    text:"置いた時、盤に自分のカードが3枚以上あれば、ナナメの相手のカードをすべてひっくり返す。",
    run:(c,i,o)=> c.board.filter(s=>s&&s.owner===o).length>=3 ? flip(c, diagFoes(c,i,o), o) : [] },

  raijin:{ mark:"雷", name:"雷神", rare:2,
    text:"置いた時、属性が合うマスなら、となりとナナメの相手のカードをすべてひっくり返す。",
    run:(c,i,o)=> c.board[i].bonus>0 ? flip(c, [...adjFoes(c,i,o), ...diagFoes(c,i,o)], o) : [] },

  kusanagi:{ mark:"草", name:"草薙", rare:2,
    text:"置いた時、となりとナナメにある妖のカードをすべてひっくり返す。このカードは以後「同」「和」でひっくり返らなくなる。",
    run:(c,i,o)=>{ c.board[i].sealed = true;
                   return flip(c, [...adjFoes(c,i,o),...diagFoes(c,i,o)].filter(x=>c.board[x].card.attr==="yo"), o); } },

  michibiki:{ mark:"導", name:"導き", rare:2,
    text:"置いた時、四すみに置いたなら、となりとナナメの相手のカードをすべてひっくり返す。",
    run:(c,i,o)=> CORNERS.includes(i) ? flip(c, [...adjFoes(c,i,o), ...diagFoes(c,i,o)], o) : [] },

  issun:{ mark:"寸", name:"一寸の智", rare:2,
    text:"置いた時、となりにある相手のカードのうち、四辺の合計がいちばん大きいものを1枚ひっくり返す。",
    run:(c,i,o)=> flip(c, strongest(c, adjFoes(c,i,o), 1), o) },

  yamata:{ mark:"岐", name:"八岐", rare:2,
    text:"置いた時、空きマスが3つ以下なら、ナナメの相手のカードをすべてひっくり返す。",
    run:(c,i,o)=> c.board.filter(s=>!s).length<=3 ? flip(c, diagFoes(c,i,o), o) : [] },

  kesho:{ mark:"化", name:"化生", rare:2,
    text:"置いた時、となりの相手のカードを1枚ひっくり返す。このカードは以後「同」「和」でひっくり返らなくなる。",
    run:(c,i,o)=>{ c.board[i].sealed = true; return flip(c, weakest(c, adjFoes(c,i,o), 1), o); } },

  kikoku:{ mark:"哭", name:"鬼哭", rare:2,
    text:"置いた時、まん中のマスなら、となりとナナメの相手のカードをすべてひっくり返す。",
    run:(c,i,o)=> i===CENTER ? flip(c, [...adjFoes(c,i,o), ...diagFoes(c,i,o)], o) : [] },

  kyubi:{ mark:"尾", name:"九尾", rare:2,
    text:"置いた時、盤の相手のカードが自分より多ければ、ナナメの相手のカードをすべてひっくり返す。",
    run:(c,i,o)=> c.board.filter(s=>s&&s.owner!==o).length > c.board.filter(s=>s&&s.owner===o).length
                  ? flip(c, diagFoes(c,i,o), o) : [] },

  rasetsu:{ mark:"羅", name:"羅刹", rare:2,
    text:"置いた時、となりとナナメの相手のカードを、それぞれ1枚ずつひっくり返す。",
    run:(c,i,o)=> flip(c, [...weakest(c, adjFoes(c,i,o),1), ...weakest(c, diagFoes(c,i,o),1)], o) },

  ruikotsu:{ mark:"骸", name:"累骸", rare:2,
    text:"置いた時、盤に相手のカードが4枚以上あれば、ナナメの相手のカードをすべてひっくり返す。",
    run:(c,i,o)=> c.board.filter(s=>s&&s.owner!==o).length>=4 ? flip(c, diagFoes(c,i,o), o) : [] },

  shikigami:{ mark:"式", name:"式神", rare:2, mute:1,
    text:"置いた時、ナナメの相手のカードを1枚ひっくり返し、となりの自分のカードをすべて「封」にする。",
    run:(c,i,o)=>{ neigh(i).map(n=>n.idx).filter(x=>c.board[x]&&c.board[x].owner===o)
                     .forEach(x=> c.board[x].sealed = true);
                   return flip(c, weakest(c, diagFoes(c,i,o), 1), o); } },

  shitenno:{ mark:"四", name:"四天王", rare:2,
    text:"置いた時、盤に自分の無のカードが2枚以上あれば、ナナメの相手のカードをすべてひっくり返す。",
    run:(c,i,o)=> c.board.filter(s=>s&&s.owner===o&&s.card.attr==="mu").length>=2
                  ? flip(c, diagFoes(c,i,o), o) : [] },

  hassou:{ mark:"跳", name:"八艘跳び", rare:2,
    text:"置いた時、ナナメの相手のカードを2枚までひっくり返す。",
    run:(c,i,o)=> flip(c, weakest(c, diagFoes(c,i,o), 2), o) },

  kunibiki:{ mark:"曳", name:"国曳き", rare:2,
    text:"置いた時、盤の四すみがすべて埋まっていれば、四すみにある相手のカードをすべてひっくり返す。",
    run:(c,i,o)=> CORNERS.every(x=>c.board[x]) ? flip(c, CORNERS.filter(x=>c.board[x].owner!==o), o) : [] },
};

/* ── 札の定義  [名, 属性, 位, レア, 効果キー, [上,右,下,左]] ──
   レア  0=常（効果なし） 1=稀（共通効果） 2=極（固有効果）
   位    0=小物（敵専用・報酬に出ない） 1〜5 / 9=鬼（ボス専用）
── */
const CARDS = [
  /* ══ 小物（位0）── 序盤の相手だけが使う。報酬には出てこない ══ */
  ["火の玉",      "yo",  0,0,null,[3,2,1,3]],
  ["送り犬",      "yo",  0,0,null,[3,1,3,2]],
  ["垢嘗",        "yo",  0,0,null,[2,3,3,1]],
  ["泥田坊",      "yo",  0,0,null,[2,3,2,2]],
  ["化け草履",    "mu",  0,0,null,[1,3,2,3]],

  /* ══ 位1（常のみ・1〜2層） ══ */
  ["ヤガミヒメ",  "kami",1,0,null,[3,4,3,4]],
  ["ウマシアシカビヒコジ","kami",1,0,null,[3,3,4,4]],
  ["フトダマ",    "kami",1,0,null,[4,3,4,3]],
  ["タマヨリヒメ","kami",1,0,null,[3,4,4,3]],
  ["ホデリ",      "kami",1,0,null,[4,4,3,3]],
  ["子泣き爺",    "yo",  1,0,null,[3,3,5,3]],
  ["河童",        "yo",  1,0,null,[3,4,4,3]],
  ["一反木綿",    "yo",  1,0,null,[3,5,3,3]],
  ["八十神",      "yo",  1,0,null,[3,4,3,3]],
  ["クマソタケル","yo",  1,0,null,[4,3,3,3]],
  ["砂かけ婆",    "mu",  1,0,null,[3,4,4,3]],
  ["小豆洗い",    "mu",  1,0,null,[3,4,3,4]],
  ["ぬっぺふほふ","mu",  1,0,null,[4,3,3,3]],
  ["唐傘小僧",    "mu",  1,0,null,[4,3,3,3]],
  ["提灯お化け",  "mu",  1,0,null,[3,3,4,3]],
  ["常世長鳴鳥",  "mu",  1,0,null,[4,3,3,3]],

  /* ══ 位2 ══ */
  ["ホオリ",      "kami",2,0,null,[4,5,4,4]],
  ["トヨタマヒメ","kami",2,0,null,[4,4,5,4]],
  ["ニギハヤヒ",  "kami",2,0,null,[5,3,5,4]],
  ["ウガヤフキアエズ","kami",2,0,null,[4,5,4,4]],
  ["オオゲツヒメ","kami",2,0,null,[3,5,5,4]],
  ["アメノワカヒコ","kami",2,0,null,[6,3,3,4]],
  ["タカクラジ",  "kami",2,0,null,[3,5,4,4]],
  ["イツセ",      "kami",2,0,null,[5,4,3,4]],
  ["アメノコヤネ","kami",2,0,null,[4,4,5,4]],
  ["クシナダヒメ","kami",2,1,"mamori",[4,5,3,5]],
  ["オトタチバナヒメ","kami",2,1,"fu",[3,5,5,4]],
  ["スクナビコナ","kami",2,2,"issun",[3,4,3,5]],
  ["烏天狗",      "yo",  2,0,null,[5,4,4,4]],
  ["ろくろ首",    "yo",  2,0,null,[6,4,3,4]],
  ["ナガスネヒコ","yo",  2,0,null,[5,4,3,5]],
  ["鎌鼬",        "yo",  2,0,null,[4,6,3,4]],
  ["見越入道",    "yo",  2,0,null,[7,3,3,4]],
  ["天探女",      "yo",  2,0,null,[3,5,5,4]],
  ["八尋白智鳥",  "mu",  2,0,null,[5,4,3,4]],
  ["琵琶牧々",    "mu",  2,0,null,[4,5,4,4]],
  ["のっぺらぼう","mu",  2,0,null,[4,4,4,4]],
  ["木霊",        "mu",  2,0,null,[4,4,5,4]],
  ["山彦",        "mu",  2,0,null,[4,5,4,4]],
  ["因幡の白兎",  "mu",  2,0,null,[3,5,4,5]],

  /* ══ 位3 ══ */
  ["イワレビコ",  "kami",3,0,null,[6,5,3,5]],
  ["タカミムスビ","kami",3,0,null,[6,5,4,5]],
  ["カミムスビ",  "kami",3,0,null,[4,5,6,5]],
  ["ウカノミタマ","kami",3,0,null,[5,5,4,6]],
  ["アメノミナカヌシ","kami",3,0,null,[6,4,5,4]],
  ["アメノウズメ","kami",3,1,"za",[4,7,4,5]],
  ["オモイカネ",  "kami",3,1,"kizashi",[4,6,4,6]],
  ["コトシロヌシ","kami",3,1,"mamori",[5,4,6,5]],
  ["タケミナカタ","kami",3,1,"jin",[7,4,3,6]],
  ["スセリビメ",  "kami",3,1,"fu",[4,6,5,5]],
  ["コノハナサクヤヒメ","kami",3,1,"harai",[6,5,4,5]],
  ["イワナガヒメ","kami",3,1,"mamori",[3,6,6,5]],
  ["セオリツヒメ","kami",3,1,"harai",[4,6,5,4]],
  ["アヂスキタカヒコネ","kami",3,1,"nirami",[7,4,3,5]],
  ["猫又",        "yo",  3,0,null,[5,6,4,5]],
  ["輪入道",      "yo",  3,0,null,[6,4,6,4]],
  ["大百足",      "yo",  3,0,null,[7,4,4,5]],
  ["ヤクサノイカヅチ","yo",3,0,null,[7,4,4,5]],
  ["鞍馬天狗",    "yo",  3,1,"nirami",[6,5,4,5]],
  ["海坊主",      "yo",  3,1,"mamori",[4,5,7,4]],
  ["雪女",        "yo",  3,1,"fu",[5,6,4,5]],
  ["ぬらりひょん","yo",  3,1,"kizashi",[4,6,5,5]],
  ["夜刀神",      "yo",  3,1,"fu",[6,5,5,4]],
  ["黄泉醜女",    "yo",  3,1,"arabi",[6,5,3,6]],
  ["八咫烏",      "mu",  3,0,null,[5,5,4,6]],
  ["云外鏡",      "mu",  3,0,null,[5,5,5,4]],
  ["面霊気",      "mu",  3,0,null,[4,6,5,4]],
  ["俵藤太",      "mu",  3,1,"nirami",[7,4,4,5]],
  ["源頼政",      "mu",  3,1,"nirami",[6,5,4,5]],
  ["渡辺綱",      "mu",  3,1,"harai",[6,6,3,5]],
  ["鈴鹿御前",    "mu",  3,1,"kage",[5,6,4,5]],
  ["座敷童子",    "mu",  3,1,"musubi",[5,4,5,5]],
  ["牛若丸",      "mu",  3,2,"hassou",[6,5,3,5]],

  /* ══ 位4 ══ */
  ["アメノタヂカラオ","kami",4,1,"jin",[9,4,4,5]],
  ["ツクヨミ",    "kami",4,1,"kage",[5,7,6,4]],
  ["フツヌシ",    "kami",4,1,"nirami",[7,6,4,5]],
  ["カグツチ",    "kami",4,1,"harai",[8,5,3,6]],
  ["ワタツミ",    "kami",4,1,"musubi",[5,6,7,4]],
  ["吉備津彦命",  "kami",4,1,"harai",[8,5,4,5]],
  ["神功皇后",    "kami",4,1,"arabi",[6,6,4,5]],
  ["イザナミ",    "kami",4,2,"yomotsu",[4,7,8,4]],
  ["タケミカヅチ","kami",4,2,"raijin",[9,5,4,5]],
  ["ヤマトタケル","kami",4,2,"kusanagi",[8,6,4,5]],
  ["ニニギ",      "kami",4,2,"amakudari",[7,5,4,7]],
  ["サルタヒコ",  "kami",4,2,"michibiki",[6,8,4,4]],
  ["茨木童子",    "yo",  4,1,"nirami",[7,5,4,6]],
  ["愛宕山太郎坊","yo",  4,1,"jin",[8,4,5,5]],
  ["鵺",          "yo",  4,1,"kage",[6,6,5,5]],
  ["牛鬼",        "yo",  4,1,"arabi",[7,5,6,3]],
  ["土蜘蛛",      "yo",  4,1,"fu",[5,6,4,7]],
  ["伊吹山の神",  "yo",  4,1,"harai",[8,4,4,6]],
  ["玉藻前",      "yo",  4,2,"kesho",[5,8,4,6]],
  ["温羅",        "yo",  4,2,"rasetsu",[7,4,7,5]],
  ["大嶽丸",      "yo",  4,2,"kyubi",[6,7,4,6]],
  ["がしゃどくろ","yo",  4,2,"ruikotsu",[9,3,3,8]],
  ["坂上田村麻呂","mu",  4,1,"jin",[7,5,5,5]],
  ["武蔵坊弁慶",  "mu",  4,1,"fu",[6,5,5,6]],
  ["安倍晴明",    "mu",  4,2,"shikigami",[5,7,5,6]],
  ["源頼光",      "mu",  4,2,"shitenno",[7,6,4,6]],
  ["ダイダラボッチ","mu",4,2,"kunibiki",[8,5,5,5]],

  /* ══ 位5（極のみ） ══ */
  ["アマテラス",  "kami",5,2,"iwato",[8,6,4,7]],
  ["スサノオ",    "kami",5,2,"orochigiri",[9,6,7,3]],
  ["イザナギ",    "kami",5,2,"misogi",[8,5,6,6]],
  ["オオクニヌシ","kami",5,2,"kunizukuri",[6,7,5,7]],
  ["八岐大蛇",    "yo",  5,2,"yamata",[9,7,5,4]],

  /* ══ 鬼（位9・ボス専用） ══ */
  ["酒呑童子",    "yo",  9,2,"kikoku",[8,7,6,7]],
].map(([n,attr,pw,rar,ef,v])=>({n,attr,pw,rar,ef,v}));

const START_CARDS = ["河童","砂かけ婆","ホオリ","唐傘小僧","ヤガミヒメ"];

/* ── レリック ──────────────────────────────
   16種。キーはコード各所から参照されるので、変更時は全ファイル要確認
──────────────────────────────────────────── */
const RELICS = {
  /* 手札・抽選 */
  norigoto:  { g:"琴", n:"天詔琴",   t:"選んだカード1枚が、毎回かならず手札の候補に入る。" },
  ikutachi:  { g:"大", n:"生大刀",   t:"対戦前に引くカードが1枚増える。" },
  ikuyumiya: { g:"弓", n:"生弓矢",   t:"焚き火での強化が2枚になる。" },
  /* 手番・生存 */
  magatama:  { g:"勾", n:"八尺瓊勾玉", t:"かならず後攻になる（相手が先に打つ）。" },
  futsunomitama:{g:"布", n:"布都御魂", t:"1度だけ、負けてもライフが減らない。" },
  yomotsumomo:{g:"桃", n:"黄泉の桃", t:"ライフの上限が1増え、1回復する。" },
  sakate:    { g:"逆", n:"天の逆手", t:"毎戦、自分が最初に置いたカードは「同」「和」でひっくり返らない。" },
  /* 盤面 */
  amanoiwato:{ g:"岩", n:"天岩戸",   t:"属性が合わないマスでも −1 されない。" },
  kusanagi:  { g:"草", n:"草薙剣",   t:"妖のカードは、属性が合わないマスでも −1 されない。" },
  nuboko:    { g:"矛", n:"天沼矛",   t:"属性マスが出る対戦では、属性マスが1つ増える。" },
  shiomitsu: { g:"盈", n:"潮盈珠",   t:"壁の数字が、自分の手札にいちばん多い数になる。" },
  shiohiru:  { g:"乾", n:"潮乾珠",   t:"壁の数字が使われなくなる。" },
  /* 手持ち強化（取得時に1回だけ） */
  yata:      { g:"鏡", n:"八咫鏡",   t:"手に入れた時、手持ちの「常」のカードすべての四辺が +1。" },
  habakiri:  { g:"羽", n:"天羽々斬", t:"手に入れた時、手持ちの妖のカードすべての四辺が +1。" },
  ohabari:   { g:"尾", n:"天之尾羽張", t:"手に入れた時、手持ちの神のカードすべての四辺が +1。" },
  /* 報酬 */
  torifune:  { g:"船", n:"アメノトリフネ", t:"宝箱で選べるレリックが1つ増える。" },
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
  if(owner === 0 && ctx.relics){
    if(ctx.relics.has("amanoiwato")) return 0;
    if(ctx.relics.has("kusanagi") && card.attr === "yo") return 0;
  }
  return -1;
}
/* ── 実効値 ── */
const eff = (slot,d)=> clamp9(slot.card.v[d] + slot.bonus);
const sumEff = s => eff(s,0)+eff(s,1)+eff(s,2)+eff(s,3);

/* ── 効果用の小道具 ── */
const adjFoes  = (c,i,o)=> neigh(i).map(n=>n.idx).filter(x=> c.board[x] && c.board[x].owner!==o);
const diagFoes = (c,i,o)=> diagIdx(i).filter(x=> c.board[x] && c.board[x].owner!==o);
const weakest  = (c,list,k)=> list.slice().sort((a,b)=> sumEff(c.board[a])-sumEff(c.board[b]) || a-b).slice(0,k);
const strongest= (c,list,k)=> list.slice().sort((a,b)=> sumEff(c.board[b])-sumEff(c.board[a]) || a-b).slice(0,k);
const flip     = (c,list,o)=>{ list.forEach(x=> c.board[x].owner = o); return list; };
