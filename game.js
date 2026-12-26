'use strict';
// ====== Data ======
const ING = {
  telur:['🥚','Telur'], bawang:['🧅','Bawang'], nasi:['🍚','Nasi'], daging:['🥩','Daging'],
  selada:['🥬','Selada'], tomat:['🍅','Tomat'], roti:['🍞','Roti'], ayam:['🍗','Ayam'],
  wortel:['🥕','Wortel'], kentang:['🥔','Kentang'], tepung:['🌾','Tepung'], susu:['🥛','Susu'],
  keju:['🧀','Keju'], jamur:['🍄','Jamur'], cabai:['🌶️','Cabai'], ikan:['🐟','Ikan']
};
const RECIPES = [
  {name:'Telur Dadar',  emoji:'🍳', ing:['telur','bawang'],                 chop:['bawang']},
  {name:'Nasi Goreng',  emoji:'🍛', ing:['nasi','telur','bawang','cabai'],  chop:['bawang','cabai']},
  {name:'Burger',       emoji:'🍔', ing:['roti','daging','selada','tomat'], chop:['selada','tomat']},
  {name:'Sup Ayam',     emoji:'🍲', ing:['ayam','wortel','kentang'],        chop:['wortel','kentang']},
  {name:'Pancake',      emoji:'🥞', ing:['tepung','telur','susu'],          chop:[]},
  {name:'Pizza',        emoji:'🍕', ing:['tepung','tomat','keju','jamur'],  chop:['tomat','jamur']},
  {name:'Ikan Bakar',   emoji:'🍣', ing:['ikan','cabai','bawang'],          chop:['cabai','bawang']}
];
const CUSTOMERS = ['🙂','😋','🧑‍🦱','👵','👨‍🦰','👩‍🦳','🧔','👧','🧑‍🎓','🤠'];
const PER_DAY = 5;

// ====== State ======
const $ = id => document.getElementById(id);
const stage = $('stage');
const save = JSON.parse(localStorage.getItem('dapurkita') || '{"coins":0,"day":0,"best":0}');
let S = {};          // sesi
let timer = null;    // interval utama
let raf = null;

function persist(){ localStorage.setItem('dapurkita', JSON.stringify(save)); }
function hud(){
  $('hDay').textContent = 'Hari ' + (S.day || save.day || 1);
  $('hCust').textContent = 'Pelanggan ' + (S.served || 0) + '/' + PER_DAY;
  $('hCoin').textContent = '🪙 ' + (save.coins);
}
function toast(msg){ const t=$('toast'); t.textContent=msg; t.classList.add('on'); clearTimeout(toast.h); toast.h=setTimeout(()=>t.classList.remove('on'),900); }
function shuffle(a){ a=a.slice(); for(let i=a.length-1;i>0;i--){const j=Math.random()*(i+1)|0;[a[i],a[j]]=[a[j],a[i]];} return a; }

// ====== Audio ======
let ac;
function beep(f=520,d=.08,type='sine'){
  try{
    ac = ac || new (window.AudioContext||window.webkitAudioContext)();
    const o=ac.createOscillator(), g=ac.createGain();
    o.type=type;o.frequency.value=f;g.gain.value=.08;
    o.connect(g);g.connect(ac.destination);o.start();o.stop(ac.currentTime+d);
  }catch(e){}
}
function vib(ms){ if(navigator.vibrate) navigator.vibrate(ms); }

// ====== Layar ======
function title(){
  stopLoops();
  $('order').hidden = true;
  S = {};
  hud();
  stage.innerHTML = `
    <div class="big steam">👨‍🍳</div>
    <h1>Dapur Kita</h1>
    <p>Layani pelanggan: pilih bahan, potong, masak, sajikan!</p>
    <button id="play">▶ Main</button>
    <p>Hari terakhir: ${save.day} &nbsp;•&nbsp; Skor terbaik: ${save.best}</p>
    <button id="reset" class="red" style="font-size:14px;padding:8px 16px">Reset progres</button>`;
  $('play').onclick = () => { beep(660); startDay(); };
  $('reset').onclick = () => { if(confirm('Hapus semua progres?')){ save.coins=0;save.day=0;save.best=0;persist();title(); } };
}

function startDay(){
  save.day += 1; persist();
  S = { day: save.day, served: 0, stars: 0, earned: 0 };
  hud();
  nextCustomer();
}

function nextCustomer(){
  stopLoops();
  if (S.served >= PER_DAY) return endDay();
  const r = RECIPES[Math.random()*RECIPES.length|0];
  S.r = r;
  S.cust = CUSTOMERS[Math.random()*CUSTOMERS.length|0];
  S.patienceMax = Math.max(30, 70 - S.day*4);
  S.patience = S.patienceMax;
  S.mistakes = 0;
  S.picked = [];
  S.cookQ = 1;
  $('order').hidden = false;
  $('cust').textContent = S.cust;
  setOrder(`Aku mau <b>${r.emoji} ${r.name}</b>!`, '');
  hud();
  pickStage();
  timer = setInterval(tick, 100);
}

function setOrder(html, sub){
  $('orderText').innerHTML = html + (sub?`<small>${sub}</small>`:'') +
    `<div class="bar"><div id="pat"></div></div>`;
  updPat();
}
function updPat(){
  const el=$('pat'); if(!el) return;
  const f = Math.max(0,S.patience/S.patienceMax);
  el.style.width = (f*100)+'%';
  el.style.background = f>.5?'#4caf50':f>.25?'#ffb300':'#e53935';
}
function tick(){
  if (S.paused) return;
  S.patience -= .1;
  updPat();
  const f = S.patience/S.patienceMax;
  $('cust').textContent = f>.5 ? S.cust : f>.25 ? '😐' : '😠';
  if (S.patience <= 0){
    stopLoops();
    S.paused = true;
    beep(180,.4,'sawtooth');
    S.served++; hud();
    stage.innerHTML = `<div class="big">😡</div><h2>Pelanggan pergi karena kelamaan!</h2>
      <button id="nx">Lanjut</button>`;
    $('nx').onclick = () => { S.paused=false; nextCustomer(); };
  }
}
function stopLoops(){ clearInterval(timer); timer=null; cancelAnimationFrame(raf); raf=null; }

// ====== Tahap 1: pilih bahan ======
function pickStage(){
  const r = S.r;
  const extra = shuffle(Object.keys(ING).filter(k=>!r.ing.includes(k))).slice(0, 8 - r.ing.length);
  const shelf = shuffle(r.ing.concat(extra));
  setOrder(`Aku mau <b>${r.emoji} ${r.name}</b>!`,
    'Bahan: ' + r.ing.map(k=>ING[k][0]+ING[k][1]).join(', '));
  stage.innerHTML = `<h2>1. Ambil bahan dari rak</h2>
    <div id="bowl"></div>
    <div id="shelf">${shelf.map(k=>`<button class="item" data-k="${k}">${ING[k][0]}<small>${ING[k][1]}</small></button>`).join('')}</div>`;
  const bowl = $('bowl');
  const draw = () => bowl.textContent = S.picked.map(k=>ING[k][0]).join(' ') || '🥣 (mangkuk kosong)';
  draw();
  stage.querySelectorAll('.item').forEach(b => b.onclick = () => {
    const k = b.dataset.k;
    if (S.picked.includes(k)) return;
    if (r.ing.includes(k)){
      S.picked.push(k); b.style.visibility='hidden'; beep(600+S.picked.length*80); draw();
      if (S.picked.length === r.ing.length) setTimeout(chopStage, 350);
    } else {
      S.mistakes++; b.classList.remove('shake'); void b.offsetWidth; b.classList.add('shake');
      beep(160,.2,'square'); vib(60); toast('Bukan bahan resep ini!');
    }
  });
}

// ====== Tahap 2: potong ======
function chopStage(){
  const queue = S.r.chop.slice();
  if (!queue.length) return cookStage();
  const need = 6;
  let cur = queue.shift(), n = 0;
  const render = () => {
    stage.innerHTML = `<h2>2. Potong ${ING[cur][1]}</h2>
      <p>Ketuk berulang kali!</p>
      <button id="cut" class="item big" style="width:auto;padding:20px 40px">${ING[cur][0]}</button>
      <div class="dots">${'🔪'.repeat(n)}${'▫️'.repeat(need-n)}</div>`;
    $('cut').onclick = e => {
      n++; beep(300+n*50,.05,'triangle'); vib(15);
      const b=e.currentTarget; b.classList.remove('pop'); void b.offsetWidth; b.classList.add('pop');
      if (n >= need){
        if (queue.length){ cur = queue.shift(); n = 0; toast('Bagus!'); render(); }
        else { toast('Selesai dipotong!'); setTimeout(cookStage, 300); }
      } else render();
    };
  };
  render();
}

// ====== Tahap 3: masak ======
function cookStage(){
  const dur = Math.max(2.2, 4.5 - S.day*.25);     // detik dari 0 ke 100
  const zoneStart = 55, zoneEnd = 80 - Math.min(S.day,5)*2;
  stage.innerHTML = `<h2>3. Masak!</h2>
    <div class="big steam">🍳</div>
    <p>${S.picked.map(k=>ING[k][0]).join(' ')}</p>
    <p>Ketuk <b>Angkat!</b> saat jarum ada di area hijau.</p>
    <div id="meter"><div id="heat"></div><div id="zone" style="left:${zoneStart}%;width:${zoneEnd-zoneStart}%"></div><div id="needle"></div></div>
    <button id="go" class="red">🔥 Nyalakan kompor</button>`;
  let h = 0, last = 0, running = false;
  const heat=$('heat'), needle=$('needle'), go=$('go');
  const loop = t => {
    if (!running) return;
    if (!last) last = t;
    if (!S.paused) h += (t-last)/1000/dur*100;
    last = t;
    heat.style.width = Math.min(h,100)+'%';
    needle.style.left = `calc(${Math.min(h,100)}% - 3px)`;
    if (h >= 100) return finish();
    raf = requestAnimationFrame(loop);
  };
  const finish = () => {
    running = false; cancelAnimationFrame(raf);
    let label;
    if (h >= zoneStart && h <= zoneEnd){ S.cookQ = 1; label='Matang sempurna! 👌'; beep(880,.2); }
    else if (h >= zoneStart-10 && h < zoneStart){ S.cookQ = .6; label='Agak mentah'; beep(400); }
    else if (h > zoneEnd && h <= zoneEnd+10){ S.cookQ = .6; label='Agak gosong'; beep(400); }
    else if (h < zoneStart){ S.cookQ = .25; label='Masih mentah! 🥶'; beep(200,.3,'square'); }
    else { S.cookQ = .25; label='Gosong! 🔥'; beep(150,.4,'sawtooth'); }
    toast(label); vib(40);
    setTimeout(() => serve(label), 700);
  };
  go.onclick = () => {
    if (!running){
      running = true; last = 0; go.textContent = '✋ Angkat!'; go.className = 'green'; beep(500);
      raf = requestAnimationFrame(loop);
    } else finish();
  };
}

// ====== Tahap 4: sajikan ======
function serve(cookLabel){
  stopLoops();
  const pf = Math.max(0, S.patience/S.patienceMax);
  const q = Math.max(0, S.cookQ - S.mistakes*.1);
  const stars = q >= .85 ? 3 : q >= .5 ? 2 : 1;
  const coins = stars*10 + Math.round(pf*10);
  S.served++; S.stars += stars; S.earned += coins;
  save.coins += coins; persist(); hud();
  const face = stars===3?'🤩':stars===2?'🙂':'😕';
  beep(stars===3?988:stars===2?700:300,.3);
  $('cust').textContent = face;
  stage.innerHTML = `<div class="big">${S.r.emoji}</div>
    <h2>${'⭐'.repeat(stars)}${'☆'.repeat(3-stars)}</h2>
    <p>${cookLabel}${S.mistakes?` • ${S.mistakes}x salah ambil bahan`:''}</p>
    <p>+${coins} koin (bonus cepat: ${Math.round(pf*10)})</p>
    <button id="nx" class="green">${S.served>=PER_DAY?'Selesai hari ini':'Pelanggan berikutnya'}</button>`;
  $('nx').onclick = () => { beep(660); nextCustomer(); };
}

// ====== Akhir hari ======
function endDay(){
  stopLoops();
  $('order').hidden = true;
  const score = S.stars*10 + S.earned;
  const rec = score > save.best;
  if (rec){ save.best = score; persist(); }
  const avg = S.stars/PER_DAY;
  const rank = avg>=2.6?'Chef Bintang 5 👨‍🍳':avg>=2?'Koki Handal':avg>=1.4?'Koki Magang':'Perlu latihan lagi';
  stage.innerHTML = `<div class="big">🏁</div>
    <h1>Hari ${S.day} selesai</h1>
    <p>Total bintang: ${S.stars}/${PER_DAY*3} • Koin hari ini: ${S.earned}</p>
    <h2>${rank}</h2>
    <p>Skor: ${score}${rec?' 🏆 Rekor baru!':''}</p>
    <button id="nx">Hari berikutnya (lebih sulit)</button>
    <button id="home" class="red" style="font-size:14px;padding:8px 16px">Menu utama</button>`;
  $('nx').onclick = startDay;
  $('home').onclick = title;
}

// cegah zoom dan scroll bawaan iOS
document.addEventListener('gesturestart', e => e.preventDefault());
document.addEventListener('dblclick', e => e.preventDefault());
title();
