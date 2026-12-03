// Duolingo Chess -> PGN exporter. Paste into the DevTools console on duolingo.com while logged in.
(async () => {
// Minimal chess board + UCI -> SAN/PGN converter (no dependencies).
const START = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';
const F = 'abcdefgh';
const sq = s => (s.charCodeAt(0) - 97) + (8 - +s[1]) * 8;          // a8=0 ... h1=63
const nm = i => F[i % 8] + (8 - (i >> 3));
const isW = p => p && p === p.toUpperCase();
const col = p => p ? (isW(p) ? 'w' : 'b') : null;

function parseFen(fen) {
  const [pl, turn, cast, ep] = fen.split(' ');
  const b = [];
  for (const ch of pl.replace(/\//g, '')) /\d/.test(ch) ? b.push(...Array(+ch).fill(null)) : b.push(ch);
  return { b, turn, cast: cast === '-' ? '' : cast, ep: ep === '-' ? -1 : sq(ep) };
}
function placement(b) {
  let s = '';
  for (let r = 0; r < 8; r++) { let e = 0;
    for (let f = 0; f < 8; f++) { const p = b[r * 8 + f]; if (!p) e++; else { if (e) s += e; e = 0; s += p; } }
    if (e) s += e; if (r < 7) s += '/'; }
  return s;
}
const DIRS = { n: [[1,2],[2,1],[-1,2],[-2,1],[1,-2],[2,-1],[-1,-2],[-2,-1]], b: [[1,1],[1,-1],[-1,1],[-1,-1]],
  r: [[1,0],[-1,0],[0,1],[0,-1]], k: [[1,1],[1,-1],[-1,1],[-1,-1],[1,0],[-1,0],[0,1],[0,-1]] };
DIRS.q = DIRS.k;
const at = (b, f, r) => (f < 0 || f > 7 || r < 0 || r > 7) ? undefined : b[r * 8 + f];

// can piece on `from` reach `to` geometrically (ignoring pins), for non-pawn pieces
function reaches(b, from, to) {
  const t = b[from].toLowerCase(), ff = from % 8, fr = from >> 3, tf = to % 8, tr = to >> 3;
  if (t === 'n' || t === 'k') return DIRS[t].some(([dx, dy]) => ff + dx === tf && fr + dy === tr);
  for (const [dx, dy] of DIRS[t]) { let x = ff + dx, y = fr + dy;
    while (x >= 0 && x < 8 && y >= 0 && y < 8) { if (x === tf && y === tr) return true; if (b[y * 8 + x]) break; x += dx; y += dy; } }
  return false;
}
function attacked(b, target, byColor) {
  const tf = target % 8, tr = target >> 3;
  for (let i = 0; i < 64; i++) { const p = b[i]; if (!p || col(p) !== byColor) continue;
    if (p.toLowerCase() === 'p') { const dir = byColor === 'w' ? -1 : 1;
      if ((i >> 3) + dir === tr && Math.abs(i % 8 - tf) === 1) return true; }
    else if (reaches(b, i, target)) return true; }
  return false;
}
const kingSq = (b, c) => b.indexOf(c === 'w' ? 'K' : 'k');
const inCheck = (b, c) => attacked(b, kingSq(b, c), c === 'w' ? 'b' : 'w');

function applyRaw(st, from, to, promo) {      // returns new state; assumes move is legal
  const b = st.b.slice(), p = b[from], c = col(p), t = p.toLowerCase();
  let ep = -1, cast = st.cast;
  if (t === 'p' && to === st.ep && !b[to]) b[to + (c === 'w' ? 8 : -8)] = null;          // en passant
  if (t === 'p' && Math.abs(to - from) === 16) ep = (from + to) / 2;
  if (t === 'k' && Math.abs(to - from) === 2) {                                          // castling
    const rf = to > from ? from + 3 : from - 4, rt = to > from ? from + 1 : from - 1; b[rt] = b[rf]; b[rf] = null; }
  b[to] = promo ? (c === 'w' ? promo.toUpperCase() : promo.toLowerCase()) : p; b[from] = null;
  const strip = (s, x) => s.replace(x, '');
  if (t === 'k') cast = c === 'w' ? strip(strip(cast, 'K'), 'Q') : strip(strip(cast, 'k'), 'q');
  for (const [s, ch] of [[63, 'K'], [56, 'Q'], [7, 'k'], [0, 'q']]) if (from === s || to === s) cast = strip(cast, ch);
  return { b, turn: c === 'w' ? 'b' : 'w', cast, ep };
}
function hasLegalMove(st) {
  const c = st.turn;
  for (let i = 0; i < 64; i++) { const p = st.b[i]; if (!p || col(p) !== c) continue;
    for (let j = 0; j < 64; j++) { if (i === j || col(st.b[j]) === c) continue;
      if (!pseudoLegal(st, i, j)) continue;
      if (!inCheck(applyRaw(st, i, j, p.toLowerCase() === 'p' && (j >> 3) % 7 === 0 ? 'q' : null).b, c)) return true; } }
  return false;
}
function pseudoLegal(st, from, to) {
  const b = st.b, p = b[from], c = col(p), t = p.toLowerCase();
  if (col(b[to]) === c) return false;
  if (t === 'p') { const dir = c === 'w' ? -8 : 8, df = to % 8 - from % 8, start = c === 'w' ? 6 : 1;
    if (df === 0) return !b[to] && (to - from === dir || (to - from === 2 * dir && (from >> 3) === start && !b[from + dir]));
    return Math.abs(df) === 1 && to - from - df === dir && (!!b[to] || to === st.ep); }
  if (t === 'k' && Math.abs(to - from) === 2) return false; // castling not needed for disambiguation
  return reaches(b, from, to);
}

function uciToSan(st, uci) {
  const from = sq(uci.slice(0, 2)), to = sq(uci.slice(2, 4)), promo = uci[4] || null;
  const p = st.b[from]; if (!p) throw new Error('no piece on ' + uci.slice(0, 2));
  if (col(p) !== st.turn) throw new Error('wrong side to move for ' + uci);
  const t = p.toLowerCase(), cap = !!st.b[to] || (t === 'p' && to === st.ep && from % 8 !== to % 8);
  let san;
  if (t === 'k' && Math.abs(to - from) === 2) san = to > from ? 'O-O' : 'O-O-O';
  else if (t === 'p') san = (cap ? F[from % 8] + 'x' : '') + nm(to) + (promo ? '=' + promo.toUpperCase() : '');
  else {
    const rivals = [];
    for (let i = 0; i < 64; i++) if (i !== from && st.b[i] === p && pseudoLegal(st, i, to) && !inCheck(applyRaw(st, i, to).b, st.turn)) rivals.push(i);
    let dis = '';
    if (rivals.length) { if (!rivals.some(i => i % 8 === from % 8)) dis = F[from % 8];
      else if (!rivals.some(i => i >> 3 === from >> 3)) dis = nm(from)[1]; else dis = nm(from); }
    san = t.toUpperCase() + dis + (cap ? 'x' : '') + nm(to);
  }
  const next = applyRaw(st, from, to, promo);
  if (inCheck(next.b, st.turn)) throw new Error('illegal move (self-check) ' + uci);
  if (inCheck(next.b, next.turn)) san += hasLegalMove(next) ? '+' : '#';
  return { san, next };
}

function movesToPgnBody(moves, startFen = START) {
  let st = parseFen(startFen), out = [], n = 1;
  moves.forEach((m, i) => { const { san, next } = uciToSan(st, m);
    out.push((st.turn === 'w' ? n + '. ' : (i === 0 ? n + '... ' : '')) + san); if (st.turn === 'b') n++; st = next; });
  return { text: out.join(' '), final: placement(st.b) };
}
// ---- Duolingo fetch + PGN assembly ----
async function duoChessExport({ download = true } = {}) {
  const jwt = (document.cookie.match(/jwt_token=([^;]+)/) || [])[1];
  if (!jwt) throw new Error('Not logged in to duolingo.com (no jwt_token cookie).');
  const H = { Authorization: 'Bearer ' + jwt };
  const uid = JSON.parse(atob(jwt.split('.')[1].replace(/-/g, '+').replace(/_/g, '/'))).sub;
  const get = async u => { const r = await fetch(u, { credentials: 'include', headers: H }); if (!r.ok) throw new Error(r.status + ' ' + u); return r.json(); };

  const me = await get(`/2017-06-30/users/${uid}?fields=username,name`).catch(() => ({}));
  const myName = me.name || me.username || 'Me';
  const tz = encodeURIComponent(Intl.DateTimeFormat().resolvedOptions().timeZone);

  let list = [], tok = null;
  for (let page = 0; page < 200; page++) {
    const j = await get(`/chess/1/${uid}/matches?sectionNumber=4&userTimezone=${tz}&matchesLimit=100` + (tok ? '&paginationToken=' + encodeURIComponent(tok) : ''));
    if (!j.matchHistory?.length || list.some(x => x.matchId === j.matchHistory[0].matchId)) break;
    list.push(...j.matchHistory); tok = j.paginationToken; if (!tok) break;
    console.log(`[duo-chess] listed ${list.length} games…`);
  }

  const details = {}; let i = 0, done = 0;
  await Promise.all(Array.from({ length: 4 }, async () => {
    while (i < list.length) { const id = list[i++].matchId;
      try { details[id] = (await get(`/chess/1/${uid}/matches/` + encodeURIComponent(id))).match; } catch (e) { console.warn('[duo-chess] skip', id, e.message); }
      if (++done % 25 === 0) console.log(`[duo-chess] fetched ${done}/${list.length}`); }
  }));

  const pad = n => String(n).padStart(2, '0');
  const esc = s => String(s).replace(/\\/g, '\\\\').replace(/"/g, '\\"');
  const games = [], problems = [];
  for (const h of list.slice().reverse()) {             // oldest first
    const m = details[h.matchId]; if (!m || !m.moveHistory) continue;
    let body;
    try { body = movesToPgnBody(m.moveHistory); }
    catch (e) { problems.push(h.matchId + ': ' + e.message); continue; }
    if (m.boardFen && body.final !== m.boardFen.split(' ')[0]) problems.push(h.matchId + ': final position mismatch');
    const t = new Date((m.moveTimestamps?.[0]) || (+h.matchId.split('|')[1] * 1000));
    const opp = h.opponentType === 'bot' ? 'Oscar (Duolingo bot)' : (h.opponentName || 'Opponent');
    const iAmWhite = (m.playerColor || h.userColor) === 'white';
    const res = m.outcome === 'white' ? '1-0' : m.outcome === 'black' ? '0-1' : '1/2-1/2';
    const tags = {
      Event: h.opponentType === 'bot' ? 'Duolingo Chess vs bot' : 'Duolingo Chess rated match', Site: 'duolingo.com',
      Date: `${t.getFullYear()}.${pad(t.getMonth() + 1)}.${pad(t.getDate())}`, Round: '-',
      White: iAmWhite ? myName : opp, Black: iAmWhite ? opp : myName, Result: res,
      UTCDate: `${t.getUTCFullYear()}.${pad(t.getUTCMonth() + 1)}.${pad(t.getUTCDate())}`,
      UTCTime: `${pad(t.getUTCHours())}:${pad(t.getUTCMinutes())}:${pad(t.getUTCSeconds())}`,
    };
    if (h.opponentEloRating) tags[iAmWhite ? 'BlackElo' : 'WhiteElo'] = h.opponentEloRating;
    tags.Termination = { checkmate: 'normal', resignation: 'normal', stalemate: 'normal', repetition: 'normal',
      insufficient_material: 'normal', timeout: 'time forfeit', disconnection: 'abandoned' }[m.endCondition] || 'normal';
    tags.DuolingoEnd = m.endCondition; tags.DuolingoMatchId = h.matchId;
    const head = Object.entries(tags).map(([k, v]) => `[${k} "${esc(v)}"]`).join('\n');
    const wrapped = (body.text + ' ' + res).replace(/(.{1,79})(\s|$)/g, '$1\n').trim();
    games.push(head + '\n\n' + wrapped + '\n');
  }
  const pgn = games.join('\n');
  console.log(`[duo-chess] ${games.length} games exported` + (problems.length ? `, ${problems.length} problem(s):` : ''), problems);
  if (download) {
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([pgn], { type: 'application/x-chess-pgn' }));
    a.download = `duolingo-chess-${new Date().toISOString().slice(0, 10)}.pgn`; document.body.appendChild(a); a.click(); a.remove();
  }
  return { pgn, count: games.length, problems };
}
if (!window.__duoNoAutoRun) await duoChessExport(); else window.duoChessExport = duoChessExport;
})();
