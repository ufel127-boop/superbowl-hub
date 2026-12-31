'use strict';
{
const $ = id => document.getElementById(id);
const usd = n => '$' + n.toLocaleString('en-US');
const QUARTERS = ['1st quarter', 'Halftime', '3rd quarter', 'Final'];
// All text typed by people goes in through textContent here, never as page code.
const el = (tag, text, cls) => { const e = document.createElement(tag); if (text != null) e.textContent = text; if (cls) e.className = cls; return e; };

// A stand-alone hub shows only its own sections. SITE is set in site.js; empty means the whole-season page.
const HUB = POOL.hubs[SITE];
if (HUB) {
  POOL.homeArt = HUB.art; POOL.screen = HUB.screen; POOL.boards = POOL.boards.filter(b => HUB.groups.includes(b.group));
  for (const g of Object.keys(POOL.groups)) if (!HUB.groups.includes(g)) delete POOL.groups[g];
  for (const a of document.querySelectorAll('#top a[data-g]')) if (!HUB.groups.includes(a.dataset.g)) a.remove();
  document.querySelector('#top a').textContent = HUB.title; $('stages').hidden = true; document.title = HUB.title + ": Let's Get This Money";
}

let cur = BLANK(), board = null, boss = false, week = 1, busy = false, turn = 0;
const picks = new Set();
let armed = '';
const key = () => board.weekly ? board.id + '-week-' + week : board.id;
const sheet = () => cur;
const warn = m => { $(boss ? 'bossNote' : 'note').textContent = m; };
async function change(fn, done) {
  if (busy) return false;
  if (sheetStatus(board) === 'done') { warn('This section is finished and locked. Set it back to Live on the home page to make a change.'); return false; }
  const group = switchOf(board); busy = true; turn++;
  try { cur = await Store.change(key(), s => { fn(s); s.group = group; }); draw(); if (done) $('bossNote').textContent = done; return true; } catch (e) { warn(e.message); return false; } finally { busy = false; }
}
async function load(fill) {
  if (!board || busy) return; const mine = ++turn, k = key();
  if (token && Date.now() > tokenEnds) { signOut(); boss = false; return route(true); }
  try { const s = await Store.read(k); if (mine !== turn) return; cur = s; if (fill) fillBoss(); draw(); } catch (e) { if (mine === turn) warn(e.message); }
}

const pays = b => b.grand ? usd(b.grand) + ' to the final score' : usd(b.perQuarter) + ' a quarter';
const payout = b => b.grand || b.perQuarter * 4;

/* Season: which sections are live, coming soon or finished */
const STATES = { soon: 'Coming soon', live: 'Live', done: 'Finished' };
let season = { ...POOL.season };
// A sheet follows its section's switch, unless the section gives every sheet its own.
const switchOf = b => POOL.groups[b.group].each ? b.id : b.group;
const sheetStatus = b => season[switchOf(b)] || 'soon';
const status = g => { const all = POOL.boards.filter(b => b.group === g).map(sheetStatus); return all.includes('live') ? 'live' : all.every(s => s === 'done') ? 'done' : 'soon'; };
const switches = () => Object.entries(POOL.groups).flatMap(([g, i]) => i.each ? POOL.boards.filter(b => b.group === g).map(b => [b.id, b.title]) : [[g, i.title]]);
async function loadSeason() {
  try { const next = await Store.season(), was = JSON.stringify(season); season = next; if (JSON.stringify(next) !== was) route(true); } catch { /* keep the last known season */ }
}
async function setSeason(next) {
  const changed = switches().some(([k]) => next[k] !== season[k]);
  try { season = await Store.setSeason(next); route(true); $('seasonNote').textContent = changed ? 'Saved. ' + switches().map(([k, t]) => t + ': ' + STATES[season[k] || 'soon'].toLowerCase()).join('. ') + '.' : 'Already set that way.'; } catch (e) { $('seasonNote').textContent = e.message; }
}

/* Pictures: a small copy for phones and a large one for computers */
function picture(img, art, alt, sizes) {
  img.hidden = !art; if (!art) return img;
  const src = 'art/' + art + '-1600.webp'; if (img.getAttribute('src') === src) return img;
  img.alt = alt; img.sizes = sizes; img.srcset = 'art/' + art + '-800.webp 800w, ' + src + ' 1600w'; img.src = src; return img;
}
/* The home page screen: logo first, then every clip in boards.js, over and over */
const clip = $('clip'), still = $('still'), clips = POOL.screen.clips;
let screenOn = false, screenTimer = 0, clipAt = 0, hold = matchMedia('(prefers-reduced-motion: reduce)').matches;
function keys() { $('clipPlay').textContent = hold ? 'Play' : 'Pause'; $('clipSound').textContent = clip.muted ? 'Sound on' : 'Sound off'; $('clipSound').hidden = clip.hidden; }
function logo() { clearTimeout(screenTimer); clip.pause(); clip.hidden = still.hidden = true; }
function playClip(n) {
  clearTimeout(screenTimer); clipAt = n % clips.length; const c = clips[clipAt];
  if (c.picture) { clip.pause(); clip.hidden = true; still.src = c.picture; still.alt = c.title; still.hidden = false; screenTimer = setTimeout(() => playClip(clipAt + 1), c.seconds * 1000); return keys(); }
  const src = matchMedia('(max-width:700px)').matches ? c.phone || c.file : c.file;
  if (clip.getAttribute('src') !== src) clip.src = src;
  clip.setAttribute('aria-label', c.title); clip.loop = clips.length === 1; clip.currentTime = 0;
  clip.play().then(() => { if (!screenOn) return clip.pause(); clip.hidden = false; still.hidden = true; keys(); }, () => { if (screenOn && clip.hidden) { hold = true; keys(); } });
}
function screen(on) {
  if (on === screenOn) return; screenOn = on; logo(); clip.muted = true; $('screenKeys').hidden = !on || !clips.length; keys();
  if (on && clips.length && !hold) screenTimer = setTimeout(() => playClip(0), POOL.screen.logoSeconds * 1000);
}
clip.onended = () => playClip(clipAt + 1);
clip.onerror = () => { if (clip.getAttribute('src')) { logo(); $('screenKeys').hidden = true; } };
$('clipPlay').onclick = () => { hold = !hold; if (hold) { clearTimeout(screenTimer); clip.pause(); } else if (clip.hidden) playClip(clipAt); else clip.play(); keys(); };
$('clipSound').onclick = () => { clip.muted = !clip.muted; keys(); };

function artFor(art, title, cls) { const i = el('img', null, cls); i.loading = 'lazy'; i.width = 1600; i.height = 900; return picture(i, art, "Let's Get This Money! " + title, '(max-width:700px) 100vw, 600px'); }
const banner = (id, art, title) => picture($(id), art, "Let's Get This Money! " + title, '(max-width:1240px) 130vw, 1240px');

/* Hub pages */
function cardsFor(g) {
  const cards = el('div', null, 'cards');
  for (const b of POOL.boards.filter(b => b.group === g)) {
    const st = sheetStatus(b), off = st === 'soon' && !boss;
    const a = el(off ? 'div' : 'a', null, 'card' + (off ? ' off' : '')); a.dataset.tone = b.tone; if (!off) a.href = '#' + b.id;
    const dl = el('dl');
    for (const [t, d] of [['Per square', usd(b.price)], [b.grand ? 'Grand prize' : 'Each quarter', usd(b.grand || b.perQuarter)]]) { const box = el('div'); box.append(el('dt', t), el('dd', d)); dl.append(box); }
    if (b.art) a.append(artFor(b.art, b.title, 'cardart'));
    a.append(el('h3', b.title), el('p', b.blurb), dl, el('b', off ? 'Not open yet' : st === 'done' ? 'See results' : b.reserved ? 'View board' : 'Open sheet'));
    cards.append(a);
  }
  return cards;
}
function hub(id) {
  const only = POOL.groups[id];
  const art = only ? only.art : POOL.homeArt;
  banner('hubArt', art, only ? only.title : HUB ? HUB.title : 'The 2027 season'); $('hero').classList.toggle('plain', !!art); $('hubTitle').classList.toggle('sr', !only && !!art);
  $('hubTitle').textContent = only ? only.title : HUB ? HUB.title : "Let's Get This Money";
  $('hubLine').textContent = only ? only.line : HUB ? HUB.line : 'The 2027 season: weekly sheets, the playoffs and the Super Bowl, all in one place.';
  const rank = { live: 0, soon: 1, done: 2 };
  const list = Object.keys(POOL.groups).filter(g => !only || g === id).sort((a, b) => rank[status(a)] - rank[status(b)]);
  $('groups').replaceChildren(...list.map(g => {
    const info = POOL.groups[g], st = status(g);
    if (only) { const sec = el('section', null, 'group'); sec.append(cardsFor(g)); return sec; }
    if (st === 'live') { const sec = el('section', null, 'group'), h = el('header'); h.append(el('h2', info.title), el('p', info.line)); sec.append(h, ...(info.art ? [artFor(info.art, info.title, 'foldart')] : []), cardsFor(g)); return sec; }
    const d = el('details', null, 'fold ' + st), s = el('summary'); s.id = 'fold-' + g; const pic = info.art ? [artFor(info.art, info.title, 'foldart' + (st === 'soon' ? ' off' : ''))] : [];
    s.append(el('h2', info.title), el('span', st === 'soon' ? 'Coming soon' : 'Finished, results locked')); d.append(s, ...pic, cardsFor(g)); return d;
  }));
  $('season').hidden = !boss; $('hubBoss').textContent = boss ? 'Back to player view' : 'Commissioner view';
  $('seasonPick').replaceChildren(...switches().map(([g, title]) => {
    const l = el('label', title), s = el('select'); s.id = 'season-' + g;
    for (const [v, t] of Object.entries(STATES)) { const o = el('option', t); o.value = v; s.append(o); }
    s.value = season[g] || 'soon'; s.onchange = () => setSeason({ ...season, [g]: s.value }); l.append(s); return l;
  }));
}

/* One sheet */
function winners(s) {
  if (!s.axes) return [];
  return QUARTERS.map((q, i) => {
    const sc = s.scores[i];
    if (!sc || (board.grand && i !== 3)) return null;
    return s.axes.side.indexOf(sc[0] % 10) * 10 + s.axes.top.indexOf(sc[1] % 10) + 1;
  });
}
function draw() {
  const s = sheet(), won = winners(s), taken = Object.keys(s.squares).length;
  const away = s.away || 'Visiting team', home = s.home || 'Home team';
  $('board').dataset.tone = board.tone;
  $('boardTitle').textContent = board.title; $('boardTitle').classList.toggle('sr', !!board.art);
  banner('boardArt', board.art || POOL.groups[board.group].art, board.art ? board.title : POOL.groups[board.group].title);
  $('match').textContent = (board.weekly ? 'Week ' + week + ': ' : '') + away + ' at ' + home;
  $('terms').textContent = (s.when || 'Date to be set') + '. ' + usd(board.price) + ' a square, ' + pays(board) + '. No overtime.';
  $('open').textContent = (100 - taken) + ' of 100 open';
  $('axisState').textContent = s.axes ? 'Numbers drawn and locked' : 'Numbers are drawn once the sheet is set';
  $('topTeam').textContent = home + ' across the top, ' + away + ' down the side';
  for (const n of [...picks]) if (s.squares[n]) picks.delete(n);

  const out = document.createDocumentFragment(); out.append(el('div'));
  for (let c = 0; c < 10; c++) out.append(el('div', s.axes ? s.axes.top[c] : '?', 'ax'));
  for (let n = 1; n <= 100; n++) {
    if (n % 10 === 1) out.append(el('div', s.axes ? s.axes.side[(n - 1) / 10] : '?', 'ax side'));
    const q = s.squares[n], mine = picks.has(n);
    const b = el('button', null, 'sq' + (q ? q.paid ? ' paid' : ' taken' : mine ? ' pick' : '') + (won.includes(n) ? ' win' : ''));
    b.type = 'button'; b.dataset.n = n;
    const state = q ? q.paid ? 'Paid' : 'Due' : mine ? 'Picked' : '';
    b.append(el('i', n), el('strong', q ? q.name : ''), el('small', won.includes(n) ? 'Winner' : state));
    b.setAttribute('aria-label', 'Square ' + n + ', ' + (q ? q.name + ', ' + state : mine ? 'picked' : 'open'));
    out.append(b);
  }
  const focus = document.activeElement?.dataset?.n;
  $('grid').replaceChildren(out);
  $('invite').hidden = !LIVE.inviteLink;
  if (focus) $('grid').querySelector('[data-n="' + focus + '"]')?.focus({ preventScroll: true });

  $('scores').replaceChildren(...QUARTERS.map((q, i) => {
    const d = el('div'); d.append(el('h3', q));
    if (board.grand && i !== 3) { d.append(el('b', 'No payout')); return d; }
    const sc = s.scores[i], n = won[i];
    d.append(el('b', sc ? n ? s.squares[n]?.name || 'Square ' + n + ' unsold' : 'Draw numbers first' : usd(board.grand || board.perQuarter)));
    d.append(el('span', sc ? away + ' ' + sc[0] + ', ' + home + ' ' + sc[1] + (n ? '. Square ' + n : '') : 'Not played yet', 'soft'));
    return d;
  }));

  const over = sheetStatus(board) === 'done', canSign = s.open && !over && !board.reserved && !boss;
  $('signup').hidden = !canSign; $('closed').hidden = canSign;
  $('closedTitle').textContent = over ? 'Finished and locked' : boss ? 'You are the commissioner' : board.reserved ? 'Weekly players only' : 'Sign-ups are closed';
  $('closedText').textContent = over ? 'This part of the season is over. The squares, numbers and winners stay here, and nothing can change.' : boss ? 'Tap any square to place a name, mark it paid or open it again. The rest of your tools are below the grid.' : board.reserved ? 'This board is reserved for our weekly players. The commissioner places every name.' : 'The commissioner has closed this sheet. You can still see every square.';
  paintPicks(); if (boss) paintBoss(s, taken);
  $('boss').hidden = !boss;
  $('bossBtn').textContent = boss ? 'Back to player view' : 'Commissioner view';
}
function paintPicks() {
  const ids = [...picks].sort((a, b) => a - b);
  $('total').textContent = usd(ids.length * board.price);
  $('chips').replaceChildren(...(ids.length ? ids.map(n => { const b = el('button', n + ' ×'); b.type = 'button'; b.setAttribute('aria-label', 'Remove square ' + n); b.onclick = () => { picks.delete(n); draw(); }; return b; }) : [el('span', 'No squares picked yet.')]));
}
function paintBoss(s, taken) {
  $('switches').replaceChildren(...[['sharedBoard', 'Shared board: everyone sees open squares, and a lock-in is final'], ['notion', 'Sign-ups filed in Notion'], ['texts', 'Text button on receipts'], ['inviteLink', 'Invite link to send to players']].map(([k, t]) => { const r = el('div', null, 'row'); r.append(el('p', t), el('b', LIVE[k] ? 'On' : 'Off')); return r; }));
  $('practice').hidden = LIVE.sharedBoard;
  const paid = Object.values(s.squares).filter(q => q.paid).length, need = Math.ceil(payout(board) / board.price);
  $('money').replaceChildren(...[[usd(paid * board.price), 'collected'], [usd((taken - paid) * board.price), 'still due'], [usd(payout(board)), 'total payout'], [taken >= need ? 'Covered' : need - taken + ' more', 'squares to cover the payout']].map(([v, l]) => { const d = el('div'); d.append(el('b', v), l); return d; }));
  $('toggle').textContent = s.open ? 'Close sign-ups' : 'Open sign-ups'; $('toggle').hidden = !!board.reserved;
  $('draw').textContent = s.axes ? 'Numbers locked' : armed === 'draw' ? 'Tap again to draw and lock' : 'Draw the numbers'; $('draw').disabled = !!s.axes;
  $('blank').textContent = armed === 'blank' ? 'Tap again to clear it' : 'Make this sheet blank again';
  const ids = Object.keys(s.squares).map(Number).sort((a, b) => a - b);
  $('roster').replaceChildren(...(ids.length ? ids.map(n => {
    const q = s.squares[n], r = el('div', null, 'row'), p = el('p', n + '. ' + q.name);
    p.append(el('small', [q.phone, q.email, q.method].filter(Boolean).join(', ') || 'No contact saved'));
    const b = el('button', q.paid ? 'Paid' : 'Mark paid', q.paid ? 'ready' : ''); b.type = 'button';
    b.onclick = () => change(s => { s.squares[n].paid = !s.squares[n].paid; });
    r.append(p, b); return r;
  }) : [el('p', 'No squares taken yet.', 'soft')]));
}
function fillBoss() {
  const s = sheet();
  $('away').value = s.away; $('home').value = s.home; $('when').value = s.when; $('bossPhone').value = s.phone;
  $('scoreInputs').replaceChildren(...QUARTERS.map((q, i) => {
    const d = el('div', null, 'pair'); d.append(el('span', q));
    for (const [k, t] of [[0, 'visitor'], [1, 'home']]) { const inp = el('input'); inp.id = 's' + i + k; inp.inputMode = 'numeric'; inp.maxLength = 3; inp.placeholder = t; inp.setAttribute('aria-label', q + ' ' + t + ' score'); inp.value = s.scores[i]?.[k] ?? ''; d.append(inp); }
    d.hidden = !!board.grand && i !== 3; return d;
  }));
}
function digits() { // fair 0-9 shuffle
  const a = [...Array(10).keys()];
  for (let i = 9; i; i--) { let r; do r = crypto.getRandomValues(new Uint8Array(1))[0]; while (r >= 256 - 256 % (i + 1)); r %= i + 1; [a[i], a[r]] = [a[r], a[i]]; }
  return a;
}

/* Events */
$('grid').onclick = e => {
  const n = Number(e.target.closest('.sq')?.dataset.n); if (!n) return;
  const s = sheet(), q = s.squares[n];
  if (boss) return editSquare(n, q);
  if (q) { $('note').textContent = 'Square ' + n + ' is taken by ' + q.name + '.'; return; }
  if (!s.open || board.reserved || sheetStatus(board) !== 'live') return;
  picks.has(n) ? picks.delete(n) : picks.add(n); $('note').textContent = ''; draw();
};
function addNumbers() {
  const bad = [], s = sheet();
  for (const t of $('numbers').value.split(/[\s,;]+/).filter(Boolean)) { const n = Number(t.replace(/^#/, '')); Number.isInteger(n) && n > 0 && n < 101 && !s.squares[n] ? picks.add(n) : bad.push(t); }
  $('numbers').value = ''; draw(); $('note').textContent = bad.length ? 'Taken or not a square: ' + bad.join(', ') + '.' : ''; return !bad.length;
}
$('add').onclick = addNumbers;
$('numbers').onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); addNumbers(); } };
$('signup').onsubmit = async e => {
  e.preventDefault();
  if (!addNumbers()) return;
  const name = $('name').value.trim(), phone = $('phone').value.replace(/\D/g, '').replace(/^1(?=\d{10}$)/, ''), email = $('email').value.trim(), method = $('method').value;
  if (!name) return void ($('note').textContent = 'Enter a name.');
  if (phone.length !== 10) return void ($('note').textContent = 'Enter a 10-digit mobile number.');
  if (!picks.size) return void ($('note').textContent = 'Pick at least one open square.');
  const ids = [...picks].sort((a, b) => a - b), sheetName = board.title + (board.weekly ? ', Week ' + week : '');
  if (busy) return; busy = true; turn++;
  try { cur = await Store.lock(key(), ids, { name, phone, email, method }); } catch (err) { busy = false; await load(); $('note').textContent = err.message; return; }
  busy = false; picks.clear(); draw();
  tellNotion({ name, phone, email, method, square: ids.join(','), board: sheetName, pool: key(), price: board.price, ts: new Date().toISOString() });
  const s = sheet();
  $('receiptText').textContent = ["Let's Get This Money", sheetName, 'Player: ' + name, 'Squares: ' + ids.join(', '), 'Total due: ' + usd(ids.length * board.price) + ' by ' + method, 'Payment due before kickoff. No overtime.'].join('\n');
  $('textTo').textContent = s.phone ? 'Commissioner: ' + s.phone : 'The commissioner has not added a number yet.';
  $('sms').hidden = !s.phone || !LIVE.texts; $('sms').href = 'sms:' + s.phone.replace(/\D/g, '') + '?&body=' + encodeURIComponent($('receiptText').textContent);
  $('signup').reset(); $('receipt').showModal();
};
$('closeReceipt').onclick = () => $('receipt').close();
$('copy').onclick = async () => { try { await navigator.clipboard.writeText($('receiptText').textContent); $('copy').textContent = 'Copied'; } catch { $('copy').textContent = 'Press and hold to copy'; } setTimeout(() => { $('copy').textContent = 'Copy receipt'; }, 2500); };

let editing = 0;
function editSquare(n, q) {
  editing = n; $('sTitle').textContent = 'Square ' + n; $('sName').value = q?.name || '';
  $('sPaid').hidden = $('sOpen').hidden = !q; $('sPaid').textContent = q?.paid ? 'Mark unpaid' : 'Mark paid'; $('square').showModal();
}
$('squareForm').onsubmit = e => { e.preventDefault(); const name = $('sName').value.trim(); if (!name) return; $('square').close(); change(s => { s.squares[editing] = { ...(s.squares[editing] || { phone: '', email: '', method: '', paid: false }), name }; }); };
$('sPaid').onclick = () => { $('square').close(); change(s => { if (s.squares[editing]) s.squares[editing].paid = !s.squares[editing].paid; }); };
$('sOpen').onclick = () => { $('square').close(); change(s => { delete s.squares[editing]; }); };
$('sClose').onclick = () => $('square').close();

$('bossBtn').onclick = $('hubBoss').onclick = () => { if (LIVE.sharedBoard && !boss) return $('login').showModal(); setBoss(!boss); };
function setBoss(on) { boss = on; if (!on) signOut(); route(true); if (boss) $(board ? 'boss' : 'season').scrollIntoView({ block: 'start' }); }
for (const b of document.querySelectorAll('[data-stage]')) b.onclick = () => { const all = ['weekly', 'playoffs', 'super-bowl'], at = all.indexOf(b.dataset.stage), next = { ...season }; all.forEach((g, i) => { next[g] = i < at ? 'done' : i === at ? 'live' : 'soon'; }); if (at) next.thanksgiving = next.christmas = 'done'; setSeason(next); };
$('loginForm').onsubmit = async e => { e.preventDefault(); $('loginNote').textContent = ''; try { await signIn($('loginEmail').value.trim(), $('loginPass').value); $('login').close(); setBoss(true); } catch (err) { $('loginNote').textContent = err.message; } $('loginPass').value = ''; };
$('loginClose').onclick = () => $('login').close();
$('invite').onclick = async () => { try { await navigator.clipboard.writeText(location.href); $('invite').textContent = 'Link copied'; } catch { $('invite').textContent = 'Copy it from the address bar'; } setTimeout(() => { $('invite').textContent = 'Copy invite link'; }, 2500); };
$('saveInfo').onclick = () => { change(s => { s.away = $('away').value.trim(); s.home = $('home').value.trim(); s.when = $('when').value.trim(); s.phone = $('bossPhone').value.trim(); }, 'Game details saved.'); };
$('toggle').onclick = () => change(s => { s.open = !s.open; });
$('draw').onclick = () => { if (armed !== 'draw') { armed = 'draw'; $('bossNote').textContent = 'The numbers can only be drawn once for this sheet.'; return draw(); } armed = ''; change(s => { if (!s.axes) s.axes = { top: digits(), side: digits() }; }, 'Numbers drawn and locked.'); };
$('saveScores').onclick = () => {
  const list = [];
  for (let i = 0; i < 4; i++) { const v = [0, 1].map(k => $('s' + i + k).value.trim()); if (!v[0] && !v[1]) { list.push(null); continue; } if (!v.every(x => /^\d{1,3}$/.test(x))) return void ($('bossNote').textContent = 'Enter both scores for ' + QUARTERS[i].toLowerCase() + '.'); list.push(v.map(Number)); }
  change(s => { s.scores = list; }, 'Scores saved.');
};
$('sample').onclick = () => change(s => { if (LIVE.sharedBoard) return; for (let n = 1; n <= 100; n++) if (!s.squares[n] && n % 9) s.squares[n] = { name: 'Sample ' + (n % 24 + 1), phone: '', email: '', method: POOL.methods[n % 3], paid: n % 4 !== 0 }; });
$('blank').onclick = async () => { if (armed !== 'blank') { armed = 'blank'; return draw(); } armed = ''; if (await change(s => Object.assign(s, BLANK()), 'This sheet is blank again.')) fillBoss(); };

for (let w = 1; w <= POOL.weeks; w++) { const o = el('option', 'Week ' + w); o.value = w; $('week').append(o); }
$('week').onchange = () => { week = Number($('week').value); picks.clear(); armed = ''; $('note').textContent = $('bossNote').textContent = ''; cur = BLANK(); draw(); load(true); };
for (const m of POOL.methods) $('method').append(el('option', m));

function route(first) {
  let id = location.hash.slice(1), next = POOL.boards.find(b => b.id === id) || null;
  const locked = !boss && (next ? sheetStatus(next) : POOL.groups[id] ? status(id) : 'live') === 'soon' && (next || POOL.groups[id]);
  $('lockedNote').hidden = !locked; if (locked) { $('lockedNote').textContent = (next && POOL.groups[next.group].each ? next.title : POOL.groups[next ? next.group : id].title) + (id === 'special' ? ' are' : ' is') + ' not open yet. Check back when it goes live.'; id = 'home'; next = null; }
  board = next; picks.clear(); armed = ''; $('note').textContent = $('seasonNote').textContent = ''; $('note').textContent = $('bossNote').textContent = '';
  $('hub').hidden = !!board; $('board').hidden = !board; screen(!board && !POOL.groups[id]);
  if (board) { $('weekBox').hidden = !board.weekly; $('week').value = week; cur = BLANK(); draw(); load(true); } else hub(id);
  for (const a of document.querySelectorAll('#top a[data-g]')) a.hidden = !boss && status(a.dataset.g) !== 'live';
  const tab = board ? board.group === 'weekly' ? id : board.group : POOL.groups[id] ? id : 'home';
  for (const a of document.querySelectorAll('#top a')) a.getAttribute('href') === '#' + tab ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current');
  if (first !== true) { scrollTo(0, 0); loadSeason(); }
}
addEventListener('hashchange', route);
if (LIVE.sharedBoard) { $('preview').hidden = true; $('bossSoft').textContent = 'Signed in. Changes show on every phone within a few seconds.'; setInterval(() => { if (!document.hidden) { load(); loadSeason(); } }, 4000); }

/* A new preview version keeps what was being typed */
const FIELDS = ['name', 'phone', 'email', 'method', 'numbers', 'away', 'home', 'when', 'bossPhone'];
const hot = window.claude?.hot;
async function start(d) {
  if (d?.week) { week = d.week; boss = !!d.boss && !LIVE.sharedBoard; }
  try { season = await Store.season(); } catch { /* shown as set in boards.js */ }
  route(true);
  await load(true);
  if (d?.at === location.hash) { for (const n of d.picks || []) picks.add(n); for (const f of FIELDS) if (d.form?.[f]) $(f).value = d.form[f]; if (board) draw(); }
}
hot?.snapshot?.(() => ({ at: location.hash, week, boss, picks: [...picks], form: Object.fromEntries(FIELDS.map(f => [f, $(f).value])) }));
hot?.ready ? hot.ready(start) : start(hot?.data);
}
