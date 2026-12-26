/* node test.js - checks the rules inside index.html. Weather here is made up (daily curves), not records. */
'use strict';
var fs = require('fs'), vm = require('vm'), path = require('path'), assert = require('assert');
var html = fs.readFileSync(path.join(__dirname, 'index.html'), 'utf8');
function part(id) { return html.match(new RegExp('<script id="' + id + '">([\\s\\S]*?)</script>'))[1]; }
var box = { TextEncoder: TextEncoder, TextDecoder: TextDecoder, btoa: btoa, atob: atob, module: { exports: {} } };
vm.createContext(box);
vm.runInContext(part('tn-core'), box);
var C = box.module.exports;
var same = function (a, b) { assert.deepStrictEqual(JSON.parse(JSON.stringify(a)), JSON.parse(JSON.stringify(b))); };
var H = 3600, D = 86400, T0 = 1798200000 - 1798200000 % D;
function wx(lo, hi, peak, days, off) { // coldest 6 AM, warmest 3 PM local; sun 8 AM to 5 PM; T0 is local midnight
  var o = []; for (var i = 0; i <= days * 24; i++) { var h = i % 24, x = h >= 6 && h <= 15 ? (1 - Math.cos((h - 6) / 9 * Math.PI)) / 2 : (1 + Math.cos(((h - 15 + 24) % 24) / 15 * Math.PI)) / 2;
    o.push({ t: T0 + (off || 0) * D + i * H, f: lo + (hi - lo) * x, sun: h > 8 && h <= 17 ? peak * Math.sin((h - 8.5) / 9 * Math.PI) : 0 }); } return o; }
var now = T0 + 9 * H, st = { start: now, at: now, pts: 0, mode: 'out' };
function days(s) { return s === null ? 'over 16 d' : s < 2 * D ? (s / H).toFixed(1) + ' h' : (s / D).toFixed(1) + ' d'; }
[['Hot, 80 to 95', 80, 95, 850], ['Miami-like, 62 to 77', 62, 77, 550], ['Mild, 45 to 62', 45, 62, 450], ['Wichita-like winter, 24 to 44', 24, 44, 450], ['Cold, 20 to 34', 20, 34, 400], ['Frozen and clear, 5 to 22', 5, 22, 400], ['Frozen and gray, 5 to 22', 5, 22, 60]].forEach(function (r) {
  var w = wx(r[1], r[2], r[3], 17); void (r[0].padEnd(32), ['c', 'b', 'g'].map(function (s) { return days(C.estimate(s, w, now)).padStart(10); }).join(''));
});
var flat = []; for (var i = 0; i < 400; i++) flat.push({ t: T0 + i * H, f: 45, sun: 0 });
assert(Math.abs(C.estimate('b', flat, now) / H - 240 / 13) < 1e-6);
var N = { v: 1, k: 'abc123def4', m: 'Hi \u2603 caf\u00e9\nline', t: 'A', f: 'B', s: 'b', d: 7, i: 1 };
// closing the app changes nothing: one jump equals many small steps
var w = wx(24, 44, 450, 17), a = C.progress(st, N, w, now + 30 * H).state, b = st; for (i = 1; i <= 360; i++) b = C.progress(b, N, w, now + i * 300).state;
assert(Math.abs(a.pts - b.pts) < 1e-6, a.pts + ' ' + b.pts);
// frozen: limit opens it, bring inside appears after a day, then 68 F
var z = wx(5, 22, 0, 17), p = C.progress(st, N, z, now + 23 * H); assert(!p.canBringIn && p.eta === null && p.pct === 0);
p = C.progress(st, N, z, now + 25 * H); assert(p.canBringIn); assert(!C.progress(st, Object.assign({}, N, { i: 0 }), z, now + 25 * H).canBringIn);
var inn = Object.assign({}, p.state, { mode: 'in' }); p = C.progress(inn, N, z, now + 26 * H); assert(Math.abs(p.state.pts - 36) < 1e-6 && !p.canBringIn && Math.abs((p.eta - now) / H - (25 + 240 / 36)) < 1e-6);
assert.equal(C.progress(st, N, null, now + 7 * D).open, 'limit'); assert.equal(C.progress(st, N, null, now + 7 * D - 1).open, null);
// no weather pauses, then catches up
p = C.progress(st, N, w.slice(0, 15), now + 20 * H); assert(p.stale && p.state.at < now + 20 * H); assert(Math.abs(C.progress(p.state, N, w, now + 30 * H).state.pts - a.pts) < 1e-6);
p = C.progress(st, N, null, now + H); assert(p.stale && p.state.pts === 0 && p.state.at === now);
// clock backward: nothing lost, nothing stranded
var back = C.progress(a, N, w, now + 10 * H); assert(back.state.pts >= a.pts && back.state.at <= now + 10 * H + 1);
back = C.progress({ start: now + 400 * D, at: now + 400 * D, pts: 10, mode: 'out' }, N, w, now); assert(back.openBy === now + 7 * D && back.state.pts >= 10);
// cold after warm never refreezes
assert(C.melt(a, 'b', z, now + 60 * H).pts >= a.pts);
// waiting (no place) holds
assert(C.progress(Object.assign({}, st, { mode: 'wait' }), N, w, now + 40 * H).state.pts === 0);
// holes
var j = { hourly: { time: [0, 1, 2, 3, 4, 5].map(function (x) { return T0 + x * H; }), temperature_2m: [null, 40, null, null, 46, null], shortwave_radiation: [0, 1, null, 1, 5, 0] } }, c = C.cleanHours(j);
assert(c.length === 4 && c[1].f === 42 && c[2].f === 44); assert(C.cleanHours({}) === null && C.cleanHours({ error: true }) === null);
// link
same(C.decodeNote(C.encodeNote(N)), N); [{ m: '' }, { m: 5 }, { s: 'constructor' }, { d: 99 }, { x: 1 }, { k: '<b>' }, { i: true }, { v: 2 }].forEach(function (q) { assert.equal(C.decodeNote(C.encodeNote(Object.assign({}, N, q))), null, JSON.stringify(q)); });
var big = Object.assign({}, N, { m: '\ud83e\uddca'.repeat(280), t: '\ud83e\uddca'.repeat(40), f: '\ud83e\uddca'.repeat(40) }), L = C.encodeNote(big); assert(L.length < 4000 && C.decodeNote(L));
void ('', C.encodeNote(Object.assign({}, N, { m: 'a'.repeat(280) })).length, ' 280 emoji', L.length);
var hs = '#n=' + C.encodeNote(N) + '&s=' + C.startTag(now); assert.equal(C.parseHash(hs, now + 9).start, now); assert.equal(C.parseHash(hs, now - 500).start, now - 500); assert(C.parseHash('#n=zz', 0).bad); assert.equal(C.parseHash('#about', 0), null);


/* a Miami week and steady 45 F */
var miami = wx(62, 77, 550, 17), mb = C.estimate('b', miami, now) / H; assert(mb > 5 && mb < 6.5, 'miami ' + mb);
assert(C.estimate('g', miami, now) < D && C.estimate('c', miami, now) < 2 * H);
assert(Math.abs(C.estimate('c', flat, now) / H - 60 / 13) < 1e-6 && Math.abs(C.estimate('g', flat, now) / H - 720 / 13) < 1e-6);
/* two weeks below freezing: nothing melts and every limit opens */
var cold = wx(5, 22, 0, 17);
[1, 3, 7, 14].forEach(function (d) { var r = C.progress(st, Object.assign({}, N, { d: d }), cold, now + d * D - 1); assert(r.open === null && r.pct === 0 && r.eta === null); assert.strictEqual(C.progress(st, Object.assign({}, N, { d: d }), cold, now + d * D).open, 'limit'); });
assert.strictEqual(C.progress(st, Object.assign({}, N, { d: 14 }), cold, now + 14 * D).pct, 0);
/* changing place mid-melt keeps what was earned, and only the new weather counts after */
var one = C.progress(st, N, flat, now + 5 * H).state; assert(Math.abs(one.pts - 65) < 1e-6);
var moved = C.progress(one, N, cold, now + 9 * H).state; assert(Math.abs(moved.pts - 65) < 1e-6);
/* forget then choose again: held time is not back-filled once at is set to now */
var held = Object.assign({}, one, { mode: 'wait' }); held = C.progress(held, N, flat, now + 50 * H).state; assert(Math.abs(held.pts - 65) < 1e-6);
var again = Object.assign({}, held, { mode: 'out', at: now + 50 * H }); assert(Math.abs(C.progress(again, N, flat, now + 51 * H).state.pts - 78) < 1e-6);

/* ice: words stay hidden early and are all clear at the end */
var doc = { createElement: function () { return { width: 0, height: 0, getContext: function () { return { measureText: function (s) { return { width: Array.from(s).length * 9 }; } }; } }; } };
var ib = { document: doc, module: { exports: {} } }; vm.createContext(ib); vm.runInContext(part('tn-ice'), ib);
var ice = ib.module.exports, words = 'The kettle is on whenever you get home. I saved you the good mug and the chair by the window.';
['c', 'b', 'g'].forEach(function (s) { [[295, 413], [347, 520], [452, 500]].forEach(function (z) {
  var sc = ice.makeScene(z[0], z[1], words, 'abc123def4', s);
  for (var p = 0; p < 0.4; p += 0.02) sc.words.forEach(function (w) { assert(!ice.wordClear(sc, w, p), 'clear early ' + w.s + ' ' + p); });
  sc.words.forEach(function (w) { assert(ice.wordClear(sc, w, 1)); });
}); });

/* the page: status lines, estimate words and Celsius, run from the app's own functions */
var app = part('tn-app');
function grab(name) { var i = app.indexOf('function ' + name + '('), j = app.indexOf('\n}\n', i), one = app.indexOf('\n', i); var line = app.slice(i, one); return /\}$/.test(line) ? line : app.slice(i, j + 2); }
var ab = { HOUR: 3600, DAY: 86400, INDOOR_F: 68, data: { unit: 'F' }, nowS: function () { return now; } }; vm.createContext(ab);
vm.runInContext(['deg', 'dayName', 'hourTime', 'plural', 'durationWords', 'statusLine'].map(grab).join('\n'), ab);
function line(mode, f, sun, rate, stale, hours) { return ab.statusLine({ state: { mode: mode }, stale: !!stale, wx: f === null ? null : { f: f, sun: sun, rate: rate } }, hours); }
assert.strictEqual(line('wait', null), 'The ice is waiting. Choose a place and it will start to melt.');
assert.strictEqual(line('out', null, 0, 0, true, null), 'No weather right now, so the ice is paused. It will catch up.');
assert(/^No weather since .*[AP]M, so the ice is paused\. It will catch up\.$/.test(line('out', null, 0, 0, true, [{ t: now - 3 * H }])));
assert.strictEqual(line('in', 68, 0, 36), 'On the shelf at 68 degrees. Dripping steadily.');
assert.strictEqual(line('out', 28, 0, 0), '28 degrees outside. Nothing is melting right now.');
assert.strictEqual(line('out', 28, 400, 4), '28 degrees outside, but the sun is working on it.');
assert.strictEqual(line('out', 39, 0, 7), '39 degrees outside. A slow drip.');
assert.strictEqual(line('out', 50, 0, 18), '50 degrees outside. Melting nicely.');
assert.strictEqual(line('out', 78, 0, 40), '78 degrees outside. It will not last long.');
ab.data.unit = 'C'; assert.strictEqual(ab.deg(68), '20 degrees'); assert.strictEqual(ab.deg(32), '0 degrees'); assert.strictEqual(ab.deg(5), '-15 degrees');
[[1800, 'under an hour'], [H, 'about 1 hour'], [6 * H, 'about 6 hours'], [23.6 * H, 'about 1 day'], [35 * H, 'about 1 and a half days'], [2.2 * D, 'about 2 days'], [2.5 * D, 'about 2 and a half days'], [null, 'over 2 weeks'], [15 * D, 'over 2 weeks']].forEach(function (c) { assert.strictEqual(ab.durationWords(c[0]), c[1], String(c[0])); });
console.log('all checks passed');
