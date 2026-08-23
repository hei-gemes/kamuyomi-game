const app=document.getElementById('app');
const runStatus=document.getElementById('runStatus');
const rulesDialog=document.getElementById('rulesDialog');
document.getElementById('rulesButton').addEventListener('click',()=>rulesDialog.showModal());
document.getElementById('closeRules').addEventListener('click',()=>rulesDialog.close());

const ATTR={GOD:'神',SPIRIT:'妖',VOID:'無'};
const DIRS=[
  {key:'top',dr:-1,dc:0,opposite:'bottom'},
  {key:'right',dr:0,dc:1,opposite:'left'},
  {key:'bottom',dr:1,dc:0,opposite:'top'},
  {key:'left',dr:0,dc:-1,opposite:'right'}
];

const CARD_LIBRARY=[
  {id:'amaterasu',name:'アマテラス',attr:ATTR.GOD,rarity:'L',top:7,right:7,bottom:5,left:6},
  {id:'susanoo',name:'スサノオ',attr:ATTR.GOD,rarity:'L',top:5,right:8,bottom:7,left:5},
  {id:'tsukuyomi',name:'ツクヨミ',attr:ATTR.GOD,rarity:'R',top:7,right:5,bottom:6,left:5},
  {id:'inari',name:'イナリ',attr:ATTR.GOD,rarity:'R',top:5,right:6,bottom:5,left:7},
  {id:'hachiman',name:'ハチマン',attr:ATTR.GOD,rarity:'N',top:6,right:4,bottom:5,left:5},
  {id:'tenjin',name:'テンジン',attr:ATTR.GOD,rarity:'N',top:5,right:5,bottom:6,left:4},
  {id:'raijin',name:'ライジン',attr:ATTR.GOD,rarity:'R',top:6,right:7,bottom:4,left:6},
  {id:'fujin',name:'フウジン',attr:ATTR.GOD,rarity:'N',top:4,right:6,bottom:5,left:5},
  {id:'shuten',name:'シュテン',attr:ATTR.SPIRIT,rarity:'L',top:8,right:5,bottom:6,left:6},
  {id:'tamamo',name:'タマモ',attr:ATTR.SPIRIT,rarity:'L',top:6,right:7,bottom:7,left:6},
  {id:'tengu',name:'テング',attr:ATTR.SPIRIT,rarity:'R',top:6,right:6,bottom:5,left:6},
  {id:'kappa',name:'カッパ',attr:ATTR.SPIRIT,rarity:'N',top:5,right:4,bottom:6,left:5},
  {id:'nue',name:'ヌエ',attr:ATTR.SPIRIT,rarity:'R',top:5,right:7,bottom:6,left:5},
  {id:'yuki-onna',name:'ユキオンナ',attr:ATTR.SPIRIT,rarity:'N',top:6,right:5,bottom:4,left:5},
  {id:'hitotsume',name:'ヒトツメ',attr:ATTR.SPIRIT,rarity:'N',top:4,right:6,bottom:5,left:5},
  {id:'jorogumo',name:'ジョロウグモ',attr:ATTR.SPIRIT,rarity:'R',top:7,right:4,bottom:6,left:6},
  {id:'magatama',name:'マガタマ',attr:ATTR.VOID,rarity:'R',top:6,right:6,bottom:6,left:5},
  {id:'haniwa',name:'ハニワ',attr:ATTR.VOID,rarity:'N',top:5,right:5,bottom:5,left:5},
  {id:'komainu',name:'コマイヌ',attr:ATTR.VOID,rarity:'N',top:6,right:5,bottom:5,left:4},
  {id:'kagami',name:'ヤタノカガミ',attr:ATTR.VOID,rarity:'L',top:7,right:6,bottom:7,left:6}
];

const STARTING_IDS=['hachiman','tenjin','fujin','kappa','yuki-onna','hitotsume','haniwa'];
const STAGES=[
  {name:'通常戦',enemy:'山路の札師',difficulty:1,reward:'normal'},
  {name:'エリート戦',enemy:'鳥居の番人',difficulty:2,reward:'elite'},
  {name:'ボス戦',enemy:'九重の主',difficulty:3,reward:'legend'}
];

const state={phase:'title',stage:0,collection:[...STARTING_IDS],selectedDeck:[],board:[],playerHand:[],enemyHand:[],selectedCardId:null,turn:'player',locked:false,lastResult:null,rewards:[]};

const getCard=id=>CARD_LIBRARY.find(c=>c.id===id);
const cloneCard=(card,owner)=>({...card,instanceId:`${card.id}-${Math.random().toString(36).slice(2)}`,owner});
const clamp=(v,min,max)=>Math.max(min,Math.min(max,v));
const pick=arr=>arr[Math.floor(Math.random()*arr.length)];
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
function shuffle(arr){const a=[...arr];for(let i=a.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]]}return a}

function updateStatus(){
  if(state.phase==='title'){runStatus.innerHTML='<strong>PROTOTYPE</strong><br>Core Battle Test';return}
  const s=Math.min(state.stage,STAGES.length-1);
  runStatus.innerHTML=`<strong>${STAGES[s]?.name??'RUN COMPLETE'}</strong><br>所持 ${state.collection.length}枚 ・ ${Math.min(state.stage+1,3)}/3`;
}

function render(){
  updateStatus();
  if(state.phase==='title')renderTitle();
  else if(state.phase==='deck')renderDeckSelect();
  else if(state.phase==='battle')renderBattle();
  else if(state.phase==='reward')renderReward();
  else if(state.phase==='loss')renderLoss();
  else if(state.phase==='complete')renderComplete();
}

function renderTitle(){
  app.innerHTML=`<section class="screen hero">
    <div class="hero-mark" aria-hidden="true"></div>
    <p class="eyebrow">FIRST PLAYABLE PROTOTYPE</p>
    <h2>九つのマスを、奪い合え。</h2>
    <p class="hero-copy">3×3の盤面、四辺の数字、神・妖・無の属性。カードを5枚選び、CPUとの三連戦を突破するKOKONOEの最初のプレイアブル版です。</p>
    <div class="actions"><button class="primary-button" id="startRun" type="button">新しいランを始める</button></div>
  </section>`;
  document.getElementById('startRun').addEventListener('click',startNewRun);
}

function startNewRun(){state.stage=0;state.collection=[...STARTING_IDS];state.selectedDeck=[];state.phase='deck';render()}

function renderDeckSelect(){
  const cards=state.collection.map(getCard),selected=new Set(state.selectedDeck);
  app.innerHTML=`<section class="screen">
    <div class="section-head"><div><p class="eyebrow">DECK PREPARATION</p><h2>${STAGES[state.stage].name} — ${STAGES[state.stage].enemy}</h2><p>所持カードから5枚を選択してください。属性と四辺の数字の噛み合わせが重要です。</p></div></div>
    <div class="deck-layout">
      <div class="card-grid">${cards.map(card=>cardHtml(card,{clickable:true,selected:selected.has(card.id)})).join('')}</div>
      <aside class="panel deck-side"><p class="eyebrow">BATTLE DECK</p><div class="counter">${state.selectedDeck.length}<span style="font-size:18px;color:var(--muted)"> / 5</span></div><p>クリックで選択・解除。5枚揃うと戦闘を開始できます。</p><div class="selected-list">${state.selectedDeck.length?state.selectedDeck.map((id,i)=>`<div class="selected-chip"><span>${i+1}. ${getCard(id).name}</span><span class="attr-${getCard(id).attr}">${getCard(id).attr}</span></div>`).join(''):'<div class="selected-chip"><span>まだ選択されていません</span></div>'}</div><div class="actions"><button class="primary-button" id="beginBattle" ${state.selectedDeck.length===5?'':'disabled'}>戦闘開始</button><button class="secondary-button" id="autoPick">おまかせ</button></div></aside>
    </div>
  </section>`;
  document.querySelectorAll('[data-card-id]').forEach(el=>el.addEventListener('click',()=>toggleDeckCard(el.dataset.cardId)));
  document.getElementById('beginBattle').addEventListener('click',beginBattle);
  document.getElementById('autoPick').addEventListener('click',()=>{state.selectedDeck=shuffle(state.collection).slice(0,5);render()});
}

function toggleDeckCard(id){
  const i=state.selectedDeck.indexOf(id);
  if(i>=0)state.selectedDeck.splice(i,1);
  else if(state.selectedDeck.length<5)state.selectedDeck.push(id);
  else toast('戦闘に持ち込めるのは5枚までです');
  render();
}

function createBoard(){
  const board=Array.from({length:9},(_,i)=>({index:i,element:ATTR.VOID,card:null}));
  const spots=shuffle([0,1,2,3,4,5,6,7,8]).slice(0,2);
  board[spots[0]].element=ATTR.GOD;board[spots[1]].element=ATTR.SPIRIT;
  return board;
}

function enemyPoolForStage(stage){
  const rarities=stage===0?['N']:stage===1?['N','R']:['R','L'];
  let pool=CARD_LIBRARY.filter(c=>rarities.includes(c.rarity));
  if(stage===2)pool=pool.filter(c=>!STARTING_IDS.includes(c.id));
  return pool;
}

function beginBattle(){
  if(state.selectedDeck.length!==5)return;
  state.board=createBoard();
  state.playerHand=state.selectedDeck.map(id=>cloneCard(getCard(id),'player'));
  state.enemyHand=shuffle(enemyPoolForStage(state.stage)).slice(0,5).map(c=>cloneCard(c,'enemy'));
  state.selectedCardId=null;
  state.turn=state.stage===1&&Math.random()<.5?'enemy':'player';
  state.locked=false;state.phase='battle';render();
  if(state.turn==='enemy')enemyTurn();
}

function renderBattle(message=''){
  const ps=state.board.filter(x=>x.card?.owner==='player').length,es=state.board.filter(x=>x.card?.owner==='enemy').length;
  app.innerHTML=`<section class="screen"><div class="battle-layout">
    <aside class="panel hand-panel enemy-panel"><div class="hand-title">ENEMY — ${STAGES[state.stage].enemy}</div><div class="hand-stack enemy-hand">${state.enemyHand.map(c=>cardHtml(c,{compact:true})).join('')||'<p>手札なし</p>'}</div></aside>
    <section class="panel board-wrap"><div class="battle-head"><div><p class="eyebrow">${STAGES[state.stage].name}</p><div class="battle-label">属性マス：同属性 +1 / 異属性 -1 / 無属性カードは影響なし</div></div><div class="turn-pill ${state.turn==='player'?'turn-player':'turn-enemy'}">${state.turn==='player'?'あなたの手番':'CPUの手番'}</div></div><div class="board">${state.board.map(boardCellHtml).join('')}</div><div class="scorebar"><div class="score-side">YOU <span class="score-num" style="color:var(--player)">${ps}</span></div><div class="score-vs">CONTROL</div><div class="score-side"><span class="score-num" style="color:var(--enemy)">${es}</span> CPU</div></div><p class="battle-message">${message}</p></section>
    <aside class="panel hand-panel player-panel"><div class="hand-title">YOUR HAND</div><div class="hand-stack player-hand">${state.playerHand.map(c=>cardHtml(c,{clickable:state.turn==='player'&&!state.locked,selected:state.selectedCardId===c.instanceId,compact:true,instance:true})).join('')||'<p>手札なし</p>'}</div></aside>
  </div></section>`;
  if(state.turn==='player'&&!state.locked){
    document.querySelectorAll('[data-instance-id]').forEach(el=>el.addEventListener('click',()=>{state.selectedCardId=el.dataset.instanceId;renderBattle('置くマスを選んでください')}));
    document.querySelectorAll('[data-cell-index]').forEach(el=>el.addEventListener('click',()=>playerPlace(Number(el.dataset.cellIndex))));
  }
}

function boardCellHtml(cell){
  const can=!cell.card&&state.turn==='player'&&!!state.selectedCardId&&!state.locked;
  return `<div class="board-cell element-${cell.element} ${can?'can-place':''}" ${can?`data-cell-index="${cell.index}"`:''}><span class="cell-element attr-${cell.element}">${cell.element}</span>${cell.card?cardHtml(cell.card,{compact:true,modified:modifierFor(cell.card,cell.element)!==0}):''}</div>`;
}

function modifierFor(card,element){if(card.attr===ATTR.VOID||element===ATTR.VOID)return 0;return card.attr===element?1:-1}
function effectiveSide(card,side,element){return clamp(card[side]+modifierFor(card,element),1,9)}

async function playerPlace(index){
  if(state.turn!=='player'||state.locked||state.board[index].card)return;
  const hi=state.playerHand.findIndex(c=>c.instanceId===state.selectedCardId);
  if(hi<0){toast('先にカードを選んでください');return}
  state.locked=true;
  state.board[index].card=state.playerHand.splice(hi,1)[0];state.selectedCardId=null;
  const flips=resolveCaptures(index);renderBattle(flips?`${flips}枚を奪取！`:'カードを配置しました');
  await sleep(450);if(checkBattleEnd())return;
  state.turn='enemy';state.locked=false;renderBattle('CPUが考えています…');enemyTurn();
}

async function enemyTurn(){
  state.locked=true;await sleep(600);
  if(!state.enemyHand.length){state.locked=false;return}
  const move=chooseEnemyMove();
  state.board[move.cellIndex].card=state.enemyHand.splice(move.handIndex,1)[0];
  const flips=resolveCaptures(move.cellIndex);renderBattle(flips?`CPUが${flips}枚を奪取`:'CPUがカードを配置しました');
  await sleep(500);if(checkBattleEnd())return;
  state.turn='player';state.locked=false;renderBattle('カードを選んでください');
}

function chooseEnemyMove(){
  const empty=state.board.filter(c=>!c.card).map(c=>c.index),candidates=[];
  state.enemyHand.forEach((card,handIndex)=>empty.forEach(cellIndex=>{
    const cell=state.board[cellIndex],row=Math.floor(cellIndex/3),col=cellIndex%3;let score=Math.random()*1.3+modifierFor(card,cell.element)*1.1;
    if((row===0||row===2)&&(col===0||col===2))score+=.45;
    for(const d of DIRS){const nr=row+d.dr,nc=col+d.dc;if(nr<0||nr>2||nc<0||nc>2)continue;const n=state.board[nr*3+nc];if(!n.card)continue;if(n.card.owner==='player'){const a=effectiveSide(card,d.key,cell.element),b=effectiveSide(n.card,d.opposite,n.element);score+=a>b?3+(a-b)*.16:-.22}}
    candidates.push({handIndex,cellIndex,score});
  }));
  candidates.sort((a,b)=>b.score-a.score);
  const breadth=state.stage===0?Math.min(4,candidates.length):state.stage===1?Math.min(2,candidates.length):1;
  return pick(candidates.slice(0,breadth));
}

function resolveCaptures(startIndex){
  const q=[startIndex],visited=new Set();let flips=0;
  while(q.length){const index=q.shift(),source=state.board[index];if(!source.card)continue;const key=`${index}:${source.card.owner}:${source.card.instanceId}`;if(visited.has(key))continue;visited.add(key);const row=Math.floor(index/3),col=index%3;
    for(const d of DIRS){const nr=row+d.dr,nc=col+d.dc;if(nr<0||nr>2||nc<0||nc>2)continue;const ni=nr*3+nc,target=state.board[ni];if(!target.card||target.card.owner===source.card.owner)continue;const a=effectiveSide(source.card,d.key,source.element),b=effectiveSide(target.card,d.opposite,target.element);if(a>b){target.card.owner=source.card.owner;flips++;q.push(ni)}}
  }
  return flips;
}

function checkBattleEnd(){
  if(state.board.some(c=>!c.card))return false;
  state.locked=true;
  const player=state.board.filter(x=>x.card?.owner==='player').length,enemy=state.board.filter(x=>x.card?.owner==='enemy').length;state.lastResult={player,enemy};
  setTimeout(()=>{if(player>enemy){if(state.stage===STAGES.length-1){state.rewards=generateRewards('legend');state.phase='complete'}else{state.rewards=generateRewards(STAGES[state.stage].reward);state.phase='reward'}}else state.phase='loss';render()},500);
  return true;
}

function weightedRarity(){const r=Math.random();return r<.07?'L':r<.34?'R':'N'}
function generateRewards(type){
  const rarities=type==='elite'?Array.from({length:3},()=>Math.random()<.22?'L':'R'):type==='legend'?['L','L','L']:Array.from({length:3},weightedRarity),chosen=[];
  for(const rarity of rarities){let pool=CARD_LIBRARY.filter(c=>c.rarity===rarity&&!chosen.includes(c.id));if(!pool.length)pool=CARD_LIBRARY.filter(c=>!chosen.includes(c.id));chosen.push(pick(pool).id)}
  return chosen;
}

function renderReward(){
  app.innerHTML=`<section class="screen reward-wrap"><div class="result-mark result-win">勝</div><p class="eyebrow">BATTLE CLEAR</p><h2>${STAGES[state.stage].enemy}に勝利</h2><p style="color:var(--muted)">カードを1枚獲得するか、スキップして次へ進みます。</p><div class="reward-cards">${state.rewards.map(id=>cardHtml(getCard(id),{clickable:true,reward:true})).join('')}</div><div class="actions" style="justify-content:center"><button class="secondary-button" id="skipReward">スキップ</button></div></section>`;
  document.querySelectorAll('[data-reward-id]').forEach(el=>el.addEventListener('click',()=>takeReward(el.dataset.rewardId)));
  document.getElementById('skipReward').addEventListener('click',nextStage);
}
function takeReward(id){if(!state.collection.includes(id))state.collection.push(id);else toast('同名カードは今回は1枚所持として扱います');nextStage()}
function nextStage(){state.stage++;state.selectedDeck=[];state.phase='deck';render()}

function renderLoss(){
  app.innerHTML=`<section class="screen reward-wrap"><div class="result-mark result-loss">敗</div><p class="eyebrow">RUN ENDED</p><h2>${STAGES[state.stage].name}で敗北</h2><p style="color:var(--muted)">盤面支配 ${state.lastResult.player} - ${state.lastResult.enemy}。デッキや置く順番を変えると展開が大きく変わります。</p><div class="panel summary-box"><div class="summary-row"><span>到達</span><strong>${state.stage+1} / 3戦</strong></div><div class="summary-row"><span>最終所持カード</span><strong>${state.collection.length}枚</strong></div></div><div class="actions" style="justify-content:center"><button class="primary-button" id="retryRun">最初から再挑戦</button><button class="secondary-button" id="backTitle">タイトルへ</button></div></section>`;
  document.getElementById('retryRun').addEventListener('click',startNewRun);document.getElementById('backTitle').addEventListener('click',()=>{state.phase='title';render()});
}

function renderComplete(){
  app.innerHTML=`<section class="screen reward-wrap"><div class="result-mark result-win">九</div><p class="eyebrow">RUN COMPLETE</p><h2>九重の主を退けた</h2><p style="color:var(--muted)">3戦突破です。最後にレジェンドカードを1枚、今回のランの戦利品として選べます。</p><div class="reward-cards">${state.rewards.map(id=>cardHtml(getCard(id),{clickable:true,trophy:true})).join('')}</div><div class="actions" style="justify-content:center"><button class="secondary-button" id="finishNoTrophy">選ばず終了</button></div></section>`;
  document.querySelectorAll('[data-trophy-id]').forEach(el=>el.addEventListener('click',()=>finishRun(el.dataset.trophyId)));document.getElementById('finishNoTrophy').addEventListener('click',()=>finishRun(null));
}

function finishRun(id){
  if(id&&!state.collection.includes(id))state.collection.push(id);const name=id?getCard(id).name:'なし';
  app.innerHTML=`<section class="screen reward-wrap"><div class="result-mark result-win">✓</div><p class="eyebrow">PROTOTYPE CLEAR</p><h2>ラン踏破！</h2><p style="color:var(--muted)">この試作では、コア戦闘・属性マス・デッキ選択・報酬の流れまで遊べます。</p><div class="panel summary-box"><div class="summary-row"><span>戦績</span><strong>3 / 3 勝利</strong></div><div class="summary-row"><span>最終所持カード</span><strong>${state.collection.length}枚</strong></div><div class="summary-row"><span>ボス戦利品</span><strong>${name}</strong></div></div><div class="actions" style="justify-content:center"><button class="primary-button" id="anotherRun">もう一度遊ぶ</button><button class="secondary-button" id="finishTitle">タイトルへ</button></div></section>`;
  document.getElementById('anotherRun').addEventListener('click',startNewRun);document.getElementById('finishTitle').addEventListener('click',()=>{state.phase='title';render()});updateStatus();
}

function cardHtml(card,opts={}){
  const ownerClass=card.owner==='player'?'player-owned':card.owner==='enemy'?'enemy-owned':'',attrs=opts.instance?`data-instance-id="${card.instanceId}"`:opts.reward?`data-reward-id="${card.id}"`:opts.trophy?`data-trophy-id="${card.id}"`:opts.clickable?`data-card-id="${card.id}"`:'';
  return `<article class="card ${opts.compact?'compact':''} ${opts.clickable?'clickable':''} ${opts.selected?'selected':''} ${ownerClass} ${opts.modified?'modified':''}" ${attrs}><span class="card-rarity">${card.rarity}</span><span class="card-attr attr-${card.attr}">${card.attr}</span><div class="card-numbers"><span class="card-num top">${card.top}</span><span class="card-num right">${card.right}</span><span class="card-num bottom">${card.bottom}</span><span class="card-num left">${card.left}</span><div class="card-sigil">${card.attr}</div></div><div class="card-name">${card.name}</div></article>`;
}

function toast(message){const el=document.createElement('div');el.className='toast';el.textContent=message;document.body.appendChild(el);setTimeout(()=>el.remove(),1800)}
render();
