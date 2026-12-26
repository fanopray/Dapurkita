'use strict';
// ====== Data ======
const ING = {
  telur:['🥚','Telur'], bawang:['🧅','Bawang'], nasi:['🍚','Nasi'], daging:['🥩','Daging'],
  selada:['🥬','Selada'], tomat:['🍅','Tomat'], roti:['🍞','Roti'], ayam:['🍗','Ayam'],
  wortel:['🥕','Wortel'], kentang:['🥔','Kentang'], tepung:['🌾','Tepung'], susu:['🥛','Susu'],
  keju:['🧀','Keju'], jamur:['🍄','Jamur'], cabai:['🌶️','Cabai'], ikan:['🐟','Ikan']
};
const RECIPES = [
  {name:'Telur Dadar', emoji:'🍳', ing:['telur','bawang'],                 chop:['bawang']},
  {name:'Nasi Goreng', emoji:'🍛', ing:['nasi','telur','bawang','cabai'],  chop:['bawang','cabai']},
  {name:'Burger',      emoji:'🍔', ing:['roti','daging','selada','tomat'], chop:['selada','tomat']},
  {name:'Sup Ayam',    emoji:'🍲', ing:['ayam','wortel','kentang'],        chop:['wortel','kentang']},
  {name:'Pancake',     emoji:'🥞', ing:['tepung','telur','susu'],          chop:[]},
  {name:'Pizza',       emoji:'🍕', ing:['tepung','tomat','keju','jamur'],  chop:['tomat','jamur']},
  {name:'Ikan Bakar',  emoji:'🍣', ing:['ikan','cabai','bawang'],          chop:['cabai','bawang']}
];
const CUSTOMERS = ['🙂','😋','🧑‍🦱','👵','👨‍🦰','👩‍🦳','🧔','👧','🧑‍🎓','🤠'];
const PER_DAY = 5, CHOPS = 5;

const $ = id => document.getElementById(id);
const save = JSON.parse(localStorage.getItem('dapurkita') || '{"coins":0,"day":0,"best":0}');
let S = { day: save.day || 1, served: 0, running: false };
let timer = null, raf = null;

function persist(){ localStorage.setItem('dapurkita', JSON.stringify(save)); }
function hud(){
  $('hDay').textContent = 'Hari ' + (S.day || 1);
  $('hCust').textContent = 'Pelanggan ' + (S.served || 0) + '/' + PER_DAY;
  $('hCoin').textContent = '🪙 ' + save.coins;
}
function toast(msg){ const t=$('toast'); t.textContent=msg; t.classList.add('on'); clearTimeout(toast.h); toast.h=setTimeout(()=>t.classList.remove('on'),1100); }
function shuffle(a){ a=a.slice(); for(let i=a.length-1;i>0;i--){const j=Math.random()*(i+1)|0;[a[i],a[j]]=[a[j],a[i]];} return a; }
function overlay(html){ $('card').innerHTML = html; $('ov').hidden = false; }
function closeOv(){ $('ov').hidden = true; }
function stopLoops(){ clearInterval(timer); timer=null; cancelAnimationFrame(raf); raf=null; }

// ====== Suara ======
let ac;
function beep(f=520,d=.08,type='sine'){
  try{
    ac = ac || new (window.AudioContext||window.webkitAudioContext)();
    const o=ac.createOscillator(), g=ac.createGain();
    o.type=type;o.frequency.value=f;g.gain.value=.07;
    o.connect(g);g.connect(ac.destination);o.start();o.stop(ac.currentTime+d);
  }catch(e){}
}
function vib(ms){ if(navigator.vibrate) navigator.vibrate(ms); }

// ====== Render dapur ======
function renderShelf(){
  $('shelf').innerHTML = (S.shelf||[]).map(k =>
    `<div class="ing${S.taken[k]?' taken':''}" data-from="shelf" data-k="${k}">${ING[k][0]}<small>${ING[k][1]}</small></div>`).join('');
}
function renderBoard(){
  $('boardItems').innerHTML = S.board.map((it,i) => {
    const badge = it.chopped ? (S.r.chop.includes(it.k)?'✔':'') : `${it.hits}/${CHOPS}`;
    return `<div class="tok ${it.chopped?'ok':'raw'}" data-from="board" data-idx="${i}" data-k="${it.k}">${ING[it.k][0]}${badge?`<span class="b">${badge}</span>`:''}</div>`;
  }).join('');
}
function renderStove(){
  const pan = $('pan');
  pan.innerHTML = S.pan.map(k => ING[k][0]).join('');
  pan.classList.toggle('cooking', S.cook==='cooking');
  $('fire').classList.toggle('on', S.cook==='cooking');
  const b = $('stoveBtn');
  const full = S.r && S.pan.length === S.r.ing.length;
  if (S.cook==='cooking'){ b.textContent='✋ Angkat!'; b.className='green'; b.disabled=false; }
  else { b.textContent='🔥 Nyalakan'; b.className='red'; b.disabled = !(full && S.cook==='idle'); }
}
function renderPlate(){
  $('plate').textContent = S.plateReady ? S.r.emoji : '';
  $('serveBtn').classList.toggle('hide', !S.plateReady);
}
function hint(){
  let t = '';
  if (!S.running) t = '';
  else if (S.plateReady) t = '🛎️ Sajikan ke pelanggan sebelum dia pergi!';
  else if (S.cook==='cooking') t = 'Ketuk ✋ Angkat! saat jarum putih ada di area hijau.';
  else if (S.pan.length === S.r.ing.length) t = '🔥 Semua bahan sudah di wajan. Nyalakan kompor!';
  else if (S.board.some(i=>!i.chopped)) t = '🔪 Ketuk bahan bergaris merah di talenan untuk memotong.';
  else if (Object.keys(S.taken).length < S.r.ing.length) t = 'Seret bahan dari rak ke talenan (atau ke wajan kalau tidak perlu dipotong).';
  else t = 'Seret bahan yang sudah dipotong dari talenan ke wajan.';
  $('hint').textContent = t;
}
function renderAll(){ renderShelf(); renderBoard(); renderStove(); renderPlate(); hint(); hud(); }

function setOrder(){
  const r = S.r;
  $('orderText').innerHTML = `Aku mau <b>${r.emoji} ${r.name}</b>!<small>Bahan: ${r.ing.map(k=>ING[k][0]+' '+ING[k][1]).join(', ')}</small>`;
}
function updPat(){
  const el=$('pat'); if(!el||!S.patienceMax) return;
  const f = Math.max(0,S.patience/S.patienceMax);
  el.style.width = (f*100)+'%';
  el.style.background = f>.5?'#4caf50':f>.25?'#ffb300':'#e53935';
  if (S.running) $('cust').textContent = f>.5 ? S.cust : f>.25 ? '😐' : '😠';
}

// ====== Alur permainan ======
function title(){
  stopLoops();
  S = { day: save.day || 1, served: 0, running: false, shelf: [], taken: {}, board: [], pan: [], cook: 'idle', r: RECIPES[0] };
  $('cust').textContent = '👨‍🍳'; $('orderText').textContent = 'Dapur sedang tutup...';
  $('pat').style.width = '0';
  renderAll();
  overlay(`<div class="big">👨‍🍳</div>
    <h1>Dapur Kita</h1>
    <p>Pelanggan datang, kamu yang masak! Seret bahan ke talenan, potong, masak di wajan, lalu sajikan.</p>
    <button id="play">▶ Buka Dapur</button>
    <p>Hari terakhir: ${save.day} • Skor terbaik: ${save.best}</p>
    <button id="reset" class="red" style="font-size:12px;padding:6px 12px">Reset progres</button>`);
  $('play').onclick = () => { beep(660); startDay(); };
  $('reset').onclick = () => { if(confirm('Hapus semua progres?')){ save.coins=0;save.day=0;save.best=0;persist();title(); } };
}

function startDay(){
  save.day += 1; persist();
  S = { day: save.day, served: 0, stars: 0, earned: 0, running: false };
  closeOv();
  nextCustomer();
}

function nextCustomer(){
  stopLoops();
  closeOv();
  if (S.served >= PER_DAY) return endDay();
  const r = RECIPES[Math.random()*RECIPES.length|0];
  Object.assign(S, {
    r, cust: CUSTOMERS[Math.random()*CUSTOMERS.length|0],
    patienceMax: Math.max(35, 80 - S.day*4), mistakes: 0,
    taken: {}, board: [], pan: [], cook: 'idle', cookQ: 1, plateReady: false,
    h: 0, last: 0, paused: false, running: true, cookLabel: '',
    dur: Math.max(2.2, 4.5 - S.day*.25), zs: 55, ze: 80 - Math.min(S.day,5)*2
  });
  S.patience = S.patienceMax;
  const extra = shuffle(Object.keys(ING).filter(k=>!r.ing.includes(k))).slice(0, 8 - r.ing.length);
  S.shelf = shuffle(r.ing.concat(extra));
  $('cust').textContent = S.cust;
  $('zone').style.left = S.zs+'%'; $('zone').style.width = (S.ze-S.zs)+'%';
  $('heat').style.width = '0'; $('needle').style.left = '0';
  setOrder(); updPat(); renderAll();
  timer = setInterval(tick, 100);
}

function tick(){
  if (S.paused || !S.running) return;
  S.patience -= .1;
  updPat();
  if (S.patience <= 0){
    stopLoops(); S.running = false; S.served++; hud();
    beep(180,.4,'sawtooth');
    overlay(`<div class="big">😡</div><h2>Pelanggan pergi karena kelamaan!</h2><button id="nx">Lanjut</button>`);
    $('nx').onclick = nextCustomer;
  }
}

// ====== Interaksi: seret & ketuk ======
let drag = null;
function wrong(el){
  S.mistakes++;
  el.classList.remove('shake'); void el.offsetWidth; el.classList.add('shake');
  beep(160,.2,'square'); vib(60); toast('Bukan bahan resep ini!');
}
function act(d, target, dragged){
  if (!S.running || S.paused) return;
  if (S.cook === 'cooking'){ toast('Fokus ke kompor!'); return; }
  if (S.plateReady){ toast('Sajikan dulu masakannya!'); return; }
  let popIdx = -1;
  if (d.from === 'shelf'){
    const k = d.k;
    if (!S.r.ing.includes(k)) return wrong(d.el);
    const needChop = S.r.chop.includes(k);
    if (!dragged || target === 'board'){
      S.board.push({k, chopped: !needChop, hits: 0}); S.taken[k] = true; popIdx = S.board.length-1; beep(600);
    } else if (target === 'pan'){
      if (needChop) return toast('Potong dulu di talenan!');
      S.pan.push(k); S.taken[k] = true; beep(500);
    } else return;
  } else if (d.from === 'board'){
    const it = S.board[d.idx]; if (!it) return;
    if (!it.chopped){
      if (!dragged){
        it.hits++; popIdx = d.idx; beep(300+it.hits*60,.05,'triangle'); vib(15);
        if (it.hits >= CHOPS){ it.chopped = true; toast('Sudah dipotong!'); beep(900,.12); }
      } else if (target === 'pan') return toast('Potong dulu di talenan!');
      else return;
    } else if (!dragged || target === 'pan'){
      S.board.splice(d.idx,1); S.pan.push(it.k); beep(500);
    } else return;
  }
  renderAll();
  if (popIdx >= 0){ const el = document.querySelector(`#boardItems [data-idx="${popIdx}"]`); if (el) el.classList.add('pop'); }
}

document.addEventListener('pointerdown', e => {
  const el = e.target.closest('[data-from]');
  if (!el || !S.running || S.paused || el.classList.contains('taken') || !$('ov').hidden) return;
  drag = { el, from: el.dataset.from, k: el.dataset.k, idx: +el.dataset.idx, x: e.clientX, y: e.clientY, moved: false, ghost: null };
});
document.addEventListener('pointermove', e => {
  if (!drag) return;
  if (!drag.moved && Math.hypot(e.clientX-drag.x, e.clientY-drag.y) > 10){
    drag.moved = true;
    const g = document.createElement('div'); g.className = 'ghost'; g.textContent = ING[drag.k][0];
    document.body.appendChild(g); drag.ghost = g; drag.el.style.opacity = .35;
  }
  if (drag.moved){
    drag.ghost.style.left = e.clientX+'px'; drag.ghost.style.top = e.clientY+'px';
    document.querySelectorAll('.dropok').forEach(n=>n.classList.remove('dropok'));
    const t = document.elementFromPoint(e.clientX, e.clientY), z = t && t.closest('[data-drop]');
    if (z) z.classList.add('dropok');
  }
});
function endDrag(e, cancel){
  if (!drag) return;
  const d = drag; drag = null;
  document.querySelectorAll('.dropok').forEach(n=>n.classList.remove('dropok'));
  if (d.ghost) d.ghost.remove();
  d.el.style.opacity = '';
  if (cancel) return;
  if (d.moved){
    const t = document.elementFromPoint(e.clientX, e.clientY), z = t && t.closest('[data-drop]');
    if (z) act(d, z.dataset.drop, true);
  } else act(d, null, false);
}
document.addEventListener('pointerup', e => endDrag(e, false));
document.addEventListener('pointercancel', e => endDrag(e, true));
document.addEventListener('gesturestart', e => e.preventDefault());
document.addEventListener('dblclick', e => e.preventDefault());
document.addEventListener('contextmenu', e => e.preventDefault());

// ====== Kompor ======
function paintMeter(){
  const h = Math.min(S.h,100);
  $('heat').style.width = h+'%';
  $('needle').style.left = `calc(${h}% - 2px)`;
}
function cookLoop(t){
  if (S.cook !== 'cooking') return;
  if (!S.last) S.last = t;
  if (!S.paused) S.h += (t-S.last)/1000/S.dur*100;
  S.last = t;
  paintMeter();
  if (S.h >= 100) return finishCook();
  raf = requestAnimationFrame(cookLoop);
}
function finishCook(){
  cancelAnimationFrame(raf);
  const h = S.h, zs = S.zs, ze = S.ze;
  let label;
  if (h >= zs && h <= ze){ S.cookQ = 1; label='Matang sempurna! 👌'; beep(880,.2); }
  else if (h >= zs-10 && h < zs){ S.cookQ = .6; label='Agak mentah'; beep(400); }
  else if (h > ze && h <= ze+10){ S.cookQ = .6; label='Agak gosong'; beep(400); }
  else if (h < zs){ S.cookQ = .25; label='Masih mentah! 🥶'; beep(200,.3,'square'); }
  else { S.cookQ = .25; label='Gosong! 🔥'; beep(150,.4,'sawtooth'); }
  S.cookLabel = label; S.cook = 'done'; S.pan = []; S.plateReady = true;
  toast(label); vib(40);
  renderAll();
}
$('stoveBtn').onclick = () => {
  if (!S.running || S.paused) return;
  if (S.cook === 'idle' && S.pan.length === S.r.ing.length){
    S.cook = 'cooking'; S.h = 0; S.last = 0; beep(500);
    raf = requestAnimationFrame(cookLoop); renderAll();
  } else if (S.cook === 'cooking') finishCook();
};

// ====== Sajikan ======
$('serveBtn').onclick = () => {
  if (!S.running || !S.plateReady) return;
  stopLoops(); S.running = false;
  const pf = Math.max(0, S.patience/S.patienceMax);
  const q = Math.max(0, S.cookQ - S.mistakes*.1);
  const stars = q >= .85 ? 3 : q >= .5 ? 2 : 1;
  const coins = stars*10 + Math.round(pf*10);
  S.served++; S.stars += stars; S.earned += coins;
  save.coins += coins; persist();
  $('cust').textContent = stars===3?'🤩':stars===2?'🙂':'😕';
  beep(stars===3?988:stars===2?700:300,.3);
  hud();
  overlay(`<div class="big">${S.r.emoji}</div>
    <h2>${'⭐'.repeat(stars)}${'☆'.repeat(3-stars)}</h2>
    <p>${S.cookLabel}${S.mistakes?` • ${S.mistakes}x salah ambil bahan`:''}</p>
    <p>+${coins} koin (bonus cepat: ${Math.round(pf*10)})</p>
    <button id="nx" class="green">${S.served>=PER_DAY?'Selesai hari ini':'Pelanggan berikutnya'}</button>`);
  $('nx').onclick = () => { beep(660); nextCustomer(); };
};

// ====== Akhir hari ======
function endDay(){
  stopLoops(); S.running = false;
  const score = S.stars*10 + S.earned;
  const rec = score > save.best;
  if (rec){ save.best = score; persist(); }
  const avg = S.stars/PER_DAY;
  const rank = avg>=2.6?'Chef Bintang 5 👨‍🍳':avg>=2?'Koki Handal':avg>=1.4?'Koki Magang':'Perlu latihan lagi';
  overlay(`<div class="big">🏁</div>
    <h1>Hari ${S.day} selesai</h1>
    <p>Bintang: ${S.stars}/${PER_DAY*3} • Koin hari ini: ${S.earned}</p>
    <h2>${rank}</h2>
    <p>Skor: ${score}${rec?' 🏆 Rekor baru!':''}</p>
    <button id="nx">Hari berikutnya (lebih sulit)</button>
    <button id="home" class="red" style="font-size:12px;padding:6px 12px">Menu utama</button>`);
  $('nx').onclick = startDay;
  $('home').onclick = title;
}

title();
