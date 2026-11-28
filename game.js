const suits = ['spades'];
const ranks = ['A','2','3','4','5','6','7','8','9','10','J','Q','K'];
const rankValue = r => ranks.indexOf(r) + 1;

let columns = [];
let stock = [];
let completed = 0;
let moves = 0;
let elapsed = 0;
let timer;
let selected = null;
let history = [];

const columnsEl = document.getElementById('columns');
const stockEl = document.getElementById('stock');
const completedEl = document.getElementById('completed');

function makeDeck() {
  const deck = [];
  for (let copy = 0; copy < 8; copy++) {
    for (let i = 0; i < ranks.length; i++) deck.push({rank:ranks[i], suit:'♠', faceUp:false, id:`${copy}-${i}`});
  }
  for (let i = deck.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [deck[i], deck[j]] = [deck[j], deck[i]];
  }
  return deck;
}

function snapshot() {
  return JSON.stringify({columns, stock, completed, moves, selected});
}

function restore(s) {
  const state = JSON.parse(s);
  columns = state.columns; stock = state.stock; completed = state.completed; moves = state.moves; selected = state.selected;
  updateStats(); render();
}

function startGame() {
  clearInterval(timer); elapsed = 0; moves = 0; completed = 0; history = []; selected = null;
  const deck = makeDeck();
  columns = Array.from({length:10}, () => []);
  let pos = 0;
  for (let i = 0; i < 54; i++) { columns[i % 10].push(deck[pos++]); }
  stock = deck.slice(pos);
  for (let c = 0; c < 10; c++) {
    columns[c][columns[c].length - 1].faceUp = true;
  }
  timer = setInterval(() => { elapsed++; updateStats(); }, 1000);
  updateStats(); render();
}

function updateStats() {
  document.getElementById('moves').textContent = moves;
  const m = String(Math.floor(elapsed / 60)).padStart(2,'0');
  const s = String(elapsed % 60).padStart(2,'0');
  document.getElementById('time').textContent = `${m}:${s}`;
}

function render() {
  columnsEl.innerHTML = '';
  for (let ci = 0; ci < columns.length; ci++) {
    const col = document.createElement('div');
    col.className = 'column'; col.dataset.col = ci;
    columns[ci].forEach((card, idx) => {
      const el = cardEl(card);
      el.style.top = `${idx * 26}px`; el.dataset.col = ci; el.dataset.idx = idx;
      if (selected && selected.col === ci && idx >= selected.idx) el.classList.add('selected');
      col.appendChild(el);
    });
    col.addEventListener('dragover', e => { e.preventDefault(); col.classList.add('drop-target'); });
    col.addEventListener('dragleave', () => col.classList.remove('drop-target'));
    col.addEventListener('drop', e => { e.preventDefault(); col.classList.remove('drop-target'); moveTo(parseInt(e.currentTarget.dataset.col)); });
    col.addEventListener('click', e => { if (e.target === col) moveTo(ci); });
    columnsEl.appendChild(col);
  }

  stockEl.innerHTML = '';
  if (stock.length) {
    stockEl.className = 'stock';
    for (let i = 0; i < Math.min(5, stock.length); i++) {
      const c = document.createElement('div'); c.className = 'stock-card'; c.style.top = `${i * -3}px`; c.style.left = `${i * 3}px`; stockEl.appendChild(c);
    }
  } else stockEl.className = 'stock empty';

  completedEl.innerHTML = '';
  for (let i = 0; i < 8; i++) {
    const slot = document.createElement('div'); slot.className = 'complete-slot' + (i < completed ? ' done' : ''); completedEl.appendChild(slot);
  }
}

function cardEl(card) {
  const el = document.createElement('div');
  el.className = 'card ' + (card.suit === '♥' || card.suit === '♦' ? 'red' : 'black') + (card.faceUp ? '' : ' face-down');
  el.draggable = card.faceUp;
  if (!card.faceUp) return el;
  el.innerHTML = `<div class="card-top"><span class="rank">${card.rank}</span><span class="corner-suit">${card.suit}</span></div><div class="card-center">${card.suit}</div>`;
  el.addEventListener('click', e => {
    e.stopPropagation();
    const ci = parseInt(el.dataset.col); const idx = parseInt(el.dataset.idx);
    if (selected && selected.col === ci && selected.idx === idx) { selected = null; render(); return; }
    if (selected) { moveTo(ci); return; }
    if (canMoveSequence(ci, idx)) { selected = {col:ci, idx}; render(); }
  });
  el.addEventListener('dragstart', e => {
    const ci = parseInt(el.dataset.col); const idx = parseInt(el.dataset.idx);
    if (!canMoveSequence(ci, idx)) { e.preventDefault(); return; }
    selected = {col:ci, idx};
  });
  return el;
}

function canMoveSequence(ci, idx) {
  const col = columns[ci];
  if (!col[idx] || !col[idx].faceUp) return false;
  for (let i = idx; i < col.length - 1; i++) {
    if (col[i].suit !== col[i+1].suit || rankValue(col[i].rank) !== rankValue(col[i+1].rank) + 1) return false;
  }
  return true;
}

function moveTo(target) {
  if (!selected) return;
  const source = selected.col;
  const idx = selected.idx;
  if (source === target) { selected = null; render(); return; }
  const targetCol = columns[target];
  const movingCard = columns[source][idx];
  if (targetCol.length && rankValue(targetCol[targetCol.length - 1].rank) !== rankValue(movingCard.rank) + 1) {
    toast('Cards descend one rank'); selected = null; render(); return;
  }
  history.push(snapshot());
  columns[target].push(...columns[source].splice(idx));
  if (columns[source].length) columns[source][columns[source].length - 1].faceUp = true;
  moves++; selected = null;
  checkCompleted(); updateStats(); render();
}

function checkCompleted() {
  for (let ci = 0; ci < columns.length; ci++) {
    const col = columns[ci];
    if (col.length < 13) continue;
    const end = col.slice(-13);
    const ordered = end.every(c => c.faceUp && c.suit === '♠');
    if (ordered) {
      let valid = true;
      for (let i = 0; i < 12; i++) if (rankValue(end[i].rank) !== rankValue(end[i+1].rank) + 1) valid = false;
      if (valid && rankValue(end[0].rank) === 13 && rankValue(end[12].rank) === 1) {
        history.push(snapshot()); columns[ci].splice(-13); completed++;
        if (columns[ci].length) columns[ci][columns[ci].length-1].faceUp = true;
        toast(completed === 8 ? 'You won! Beautifully played.' : 'A suit packed away!');
      }
    }
  }
}

function dealStock() {
  if (!stock.length) { toast('No cards left in the stock'); return; }
  if (columns.some(c => c.length === 0)) { toast('Finish every empty column first'); return; }
  history.push(snapshot());
  columns.forEach(col => col.push(stock.shift()));
  columns.forEach(col => { if (col.length) col[col.length-1].faceUp = true; });
  moves++; updateStats(); render();
}

function toast(text) {
  const el = document.getElementById('toast'); el.textContent = text; el.classList.add('show');
  clearTimeout(el._timer); el._timer = setTimeout(() => el.classList.remove('show'), 1800);
}

function findHint() {
  for (let ci = 0; ci < 10; ci++) {
    for (let idx = 0; idx < columns[ci].length; idx++) {
      if (!canMoveSequence(ci, idx)) continue;
      const card = columns[ci][idx];
      for (let ti = 0; ti < 10; ti++) {
        if (ti === ci) continue;
        const target = columns[ti];
        if (!target.length || rankValue(target[target.length-1].rank) === rankValue(card.rank) + 1) {
          const cards = document.querySelectorAll(`.card[data-col="${ci}"][data-idx="${idx}"]`);
          cards.forEach(c => c.classList.add('hint')); setTimeout(() => cards.forEach(c => c.classList.remove('hint')), 1600);
          toast('Try moving this card'); return;
        }
      }
    }
  }
  toast('No useful move found');
}

document.getElementById('newBtn').addEventListener('click', startGame);
document.getElementById('undoBtn').addEventListener('click', () => history.length ? restore(history.pop()) : toast('Nothing to undo'));
document.getElementById('hintBtn').addEventListener('click', findHint);
stockEl.addEventListener('click', dealStock);
startGame();
