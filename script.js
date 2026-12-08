/* Treble S Western Music School - interactions and animation */
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
const fine = matchMedia('(hover: hover)').matches;
document.documentElement.classList.add('js');

// ---------- 2. Sound engine (Web Audio API, no audio files) ----------
let audio, noiseBuf;
function ctx() {
  if (!audio) {
    audio = new (window.AudioContext || window.webkitAudioContext)();
    noiseBuf = audio.createBuffer(1, audio.sampleRate * 2, audio.sampleRate);
    const d = noiseBuf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }
  if (audio.state === 'suspended') audio.resume();
  return audio;
}
function env(g, peak, dur, t) {
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(peak, t + 0.005);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
}
function tone(type, f0, f1, peak, dur) {
  const a = ctx(), t = a.currentTime;
  const o = a.createOscillator(), g = a.createGain();
  o.type = type;
  o.frequency.setValueAtTime(f0, t);
  if (f1) o.frequency.exponentialRampToValueAtTime(f1, t + dur);
  env(g, peak, dur, t);
  o.connect(g).connect(a.destination);
  o.start(t); o.stop(t + dur + 0.05);
}
function noise(filterType, freq, peak, dur) {
  const a = ctx(), t = a.currentTime;
  const s = a.createBufferSource(), f = a.createBiquadFilter(), g = a.createGain();
  s.buffer = noiseBuf; f.type = filterType; f.frequency.value = freq;
  env(g, peak, dur, t);
  s.connect(f).connect(g).connect(a.destination);
  s.start(t, Math.random()); s.stop(t + dur + 0.05);
}
const DRUMS = {
  kick:     () => tone('sine', 150, 45, 1, 0.35),
  snare:    () => { noise('highpass', 1200, 0.6, 0.18); tone('triangle', 190, 120, 0.5, 0.12); },
  hat:      () => noise('highpass', 7000, 0.35, 0.05),
  openhat:  () => noise('highpass', 7000, 0.3, 0.35),
  clap:     () => { noise('bandpass', 1500, 0.7, 0.04); setTimeout(() => noise('bandpass', 1500, 0.7, 0.04), 25); setTimeout(() => noise('bandpass', 1500, 0.7, 0.15), 50); },
  tom:      () => tone('sine', 220, 120, 0.9, 0.3),
  floortom: () => tone('sine', 140, 70, 1, 0.4),
  ride:     () => noise('bandpass', 9000, 0.3, 0.9),
  crash:    () => noise('highpass', 4000, 0.45, 1.4),
  rim:      () => { tone('square', 800, 0, 0.25, 0.03); noise('highpass', 3000, 0.3, 0.04); },
  cowbell:  () => { tone('square', 560, 0, 0.25, 0.25); tone('square', 845, 0, 0.25, 0.25); }
};
function pluck(freq, delay = 0) {
  setTimeout(() => {
    const a = ctx(), t = a.currentTime;
    const o = a.createOscillator(), f = a.createBiquadFilter(), g = a.createGain();
    o.type = 'sawtooth'; o.frequency.value = freq;
    f.type = 'lowpass';
    f.frequency.setValueAtTime(3000, t);
    f.frequency.exponentialRampToValueAtTime(300, t + 1.4);
    env(g, 0.3, 1.6, t);
    o.connect(f).connect(g).connect(a.destination);
    o.start(t); o.stop(t + 1.7);
  }, delay);
}
function pianoNote(freq) { tone('triangle', freq, 0, 0.35, 1.4); tone('sine', freq * 2, 0, 0.12, 0.8); }
function flash(el, cls = 'on') { el.classList.add(cls); setTimeout(() => el.classList.remove(cls), 160); }
const noteName = document.getElementById('noteName');
const say = text => { noteName.textContent = text; };

// ---------- 3. The four instruments ----------
// Each builder fills the stage and returns a key map for the computer keyboard.
function buildKeyboard(stage) {
  const map = {};
  const NOTES = [
    { n: 'C', f: 261.63, k: 'a' }, { n: 'C#', f: 277.18, k: 'w', black: 1 },
    { n: 'D', f: 293.66, k: 's' }, { n: 'D#', f: 311.13, k: 'e', black: 2 },
    { n: 'E', f: 329.63, k: 'd' },
    { n: 'F', f: 349.23, k: 'f' }, { n: 'F#', f: 369.99, k: 't', black: 4 },
    { n: 'G', f: 392.00, k: 'g' }, { n: 'G#', f: 415.30, k: 'y', black: 5 },
    { n: 'A', f: 440.00, k: 'h' }, { n: 'A#', f: 466.16, k: 'u', black: 6 },
    { n: 'B', f: 493.88, k: 'j' }
  ];
  const piano = document.createElement('div');
  piano.className = 'piano';
  piano.setAttribute('role', 'group');
  piano.setAttribute('aria-label', 'Piano keys');
  NOTES.forEach(note => {
    const el = document.createElement('button');
    el.className = 'key' + (note.black ? ' black' : '');
    el.setAttribute('aria-label', note.n);
    if (note.black) el.style.left = (note.black * (100 / 7) - 5.5) + '%';
    const play = () => { flash(el); pianoNote(note.f); say('You played ' + note.n); };
    el.addEventListener('pointerdown', e => { e.preventDefault(); play(); });
    map[note.k] = play;
    piano.appendChild(el);
  });
  stage.appendChild(piano);
  say('Tap or click the keys, or use A S D F G H J on your keyboard.');
  return map;
}

const OPEN = [329.63, 246.94, 196, 146.83, 110, 82.41];            // top (high E) to bottom (low E)
const FRET_X = n => 110 + 1000 * (1 - Math.pow(2, -n / 12));       // fret positions along the neck
const CHORDS = {                                                    // frets for low E to high E, -1 = not played
  Em: [0, 2, 2, 0, 0, 0], Am: [-1, 0, 2, 2, 1, 0], C: [-1, 3, 2, 0, 1, 0],
  G: [3, 2, 0, 0, 0, 3], D: [-1, -1, 0, 2, 3, 2], A: [-1, 0, 2, 2, 2, 0]
};
function buildGuitar(stage) {
  const map = {};
  const NS = 'http://www.w3.org/2000/svg';
  const ys = [0, 1, 2, 3, 4, 5].map(i => 96 + i * 18);
  const fretLines = [...Array(13).keys()].slice(1).map(n =>
    `<line x1="${FRET_X(n)}" x2="${FRET_X(n)}" y1="82" y2="198" class="fret"/>`).join('');
  const mid = n => (FRET_X(n - 1) + FRET_X(n)) / 2;
  const dots = [3, 5, 7, 9].map(n => `<circle cx="${mid(n)}" cy="140" r="6" class="inlay"/>`).join('') +
    `<circle cx="${mid(12)}" cy="122" r="6" class="inlay"/><circle cx="${mid(12)}" cy="158" r="6" class="inlay"/>`;
  const nums = [3, 5, 7, 9, 12].map(n => `<text x="${mid(n)}" y="222" class="fnum">${n}</text>`).join('');
  const pegs = [112, 140, 168].map(y => `<circle cx="44" cy="${y}" r="7" class="peg"/><circle cx="78" cy="${y}" r="7" class="peg"/>`).join('');
  const strings = ys.map((y, i) =>
    `<line class="strg" x1="104" x2="808" y1="${y}" y2="${y}" stroke-width="${1 + i * 0.55}" stroke="${i > 2 ? '#d9a96a' : '#e8e8ee'}"/>`).join('');
  const hits = ys.map((y, i) => `<rect class="hit" data-s="${i}" x="20" y="${y - 9}" width="800" height="18"/>`).join('');
  const wrap = document.createElement('div');
  wrap.className = 'guitar-wrap';
  wrap.innerHTML = `<svg viewBox="0 0 940 288" class="guitar" role="group" aria-label="Acoustic guitar">
    <defs>
      <linearGradient id="wood" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#e0a35a"/><stop offset=".55" stop-color="#b9702a"/><stop offset="1" stop-color="#8a4a17"/></linearGradient>
      <linearGradient id="board" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#3a2416"/><stop offset="1" stop-color="#22140c"/></linearGradient>
      <radialGradient id="hole" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="#050302"/><stop offset=".8" stop-color="#1b0f07"/><stop offset="1" stop-color="#3a2410"/></radialGradient>
    </defs>
    <path d="M20 96 L104 90 L104 190 L20 184 Q8 140 20 96Z" fill="#2b1a10" stroke="#120a05" stroke-width="2"/>
    ${pegs}
    <path d="M600 82 C650 82 690 70 720 48 C770 8 880 16 912 74 C930 108 900 128 892 140 C900 152 930 172 912 206 C880 264 770 272 720 232 C690 210 650 198 600 198Z" fill="url(#wood)" stroke="#5e3010" stroke-width="4"/>
    <path d="M606 90 C654 90 696 78 728 56 C772 22 872 28 900 78 C916 106 888 126 880 140 C888 154 916 174 900 202 C872 252 772 258 728 224 C696 202 654 190 606 190Z" fill="none" stroke="#f3d9a8" stroke-opacity=".35" stroke-width="2"/>
    <rect x="104" y="82" width="556" height="116" fill="url(#board)"/>
    <rect x="104" y="82" width="6" height="116" fill="#f3efe0"/>
    ${fretLines}${dots}${nums}
    <circle cx="745" cy="140" r="52" fill="none" stroke="#3a2410" stroke-width="5"/>
    <circle cx="745" cy="140" r="44" fill="url(#hole)"/>
    <rect x="800" y="116" width="20" height="48" rx="4" fill="#2b1a10"/>
    ${strings}
    <g id="dots"></g>
    ${hits}
  </svg>`;
  const svg = wrap.firstElementChild;
  const dotLayer = svg.querySelector('#dots');
  const lines = svg.querySelectorAll('.strg');
  const showDot = (i, fret) => {
    if (fret < 1) return;
    const c = document.createElementNS(NS, 'circle');
    c.setAttribute('cx', mid(fret)); c.setAttribute('cy', ys[i]); c.setAttribute('r', 8);
    c.setAttribute('class', 'finger');
    dotLayer.appendChild(c);
  };
  const buzz = i => { lines[i].classList.remove('buzz'); void lines[i].getBoundingClientRect(); lines[i].classList.add('buzz'); };
  const fretAt = x => {
    if (x <= 112 || x > FRET_X(12)) return 0;
    let n = 1; while (n < 12 && x > FRET_X(n)) n++;
    return n;
  };
  const playString = (i, fret, delay = 0) => {
    pluck(OPEN[i] * Math.pow(2, fret / 12), delay);
    setTimeout(() => buzz(i), delay);
  };
  svg.querySelectorAll('.hit').forEach(r => {
    const i = +r.dataset.s;
    const strike = e => {
      const box = svg.getBoundingClientRect();
      const fret = fretAt((e.clientX - box.left) / box.width * 940);
      dotLayer.innerHTML = '';
      showDot(i, fret);
      playString(i, fret);
      say(fret ? `String ${6 - i}, fret ${fret}` : `Open string ${6 - i}`);
    };
    r.addEventListener('pointerdown', e => { e.preventDefault(); r.releasePointerCapture(e.pointerId); strike(e); });
    r.addEventListener('pointerenter', e => { if (e.buttons) strike(e); });
    map[String(6 - i)] = () => { dotLayer.innerHTML = ''; playString(i, 0); say(`Open string ${6 - i}`); };
  });
  const row = document.createElement('div');
  row.className = 'chords';
  Object.entries(CHORDS).forEach(([name, frets]) => {
    const b = document.createElement('button');
    b.className = 'chord';
    b.textContent = name;
    b.addEventListener('click', () => {
      dotLayer.innerHTML = '';
      row.querySelectorAll('.chord').forEach(c => c.classList.toggle('active', c === b));
      let step = 0;
      for (let t = 0; t < 6; t++) {                      // t = 0 is low E, strum from bottom up
        const i = 5 - t, fret = frets[t];
        if (fret < 0) continue;
        showDot(i, fret);
        playString(i, fret, step++ * 50);
      }
      say('Chord: ' + name);
    });
    row.appendChild(b);
  });
  stage.append(wrap, row);
  say('Click a string anywhere on the neck to play that fret, drag across to strum, or pick a chord.');
  return map;
}

function buildPads(stage) {
  const map = {};
  const PADS = [
    ['Kick', 'kick', 'q'], ['Snare', 'snare', 'w'], ['Hi-hat', 'hat', 'e'], ['Open hat', 'openhat', 'r'],
    ['Clap', 'clap', 'a'], ['Tom', 'tom', 's'], ['Rim', 'rim', 'd'], ['Cowbell', 'cowbell', 'f']
  ];
  const grid = document.createElement('div');
  grid.className = 'pads';
  PADS.forEach(([label, sound, key]) => {
    const el = document.createElement('button');
    el.className = 'pad';
    el.innerHTML = '<b></b><small></small>';
    el.firstChild.textContent = label;
    el.lastChild.textContent = key.toUpperCase();
    const play = () => { flash(el); DRUMS[sound](); say(label); };
    el.addEventListener('pointerdown', e => { e.preventDefault(); play(); });
    map[key] = play;
    grid.appendChild(el);
  });
  stage.appendChild(grid);
  say('Tap the pads, or press Q W E R and A S D F.');
  return map;
}

function buildDrums(stage) {
  const map = {};
  const cym = (cx, cy, rx, ry, tilt) =>
    `<g transform="rotate(${tilt} ${cx} ${cy})"><ellipse cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}" fill="url(#gold)" stroke="#7a5a0d" stroke-width="2"/>` +
    `<ellipse cx="${cx}" cy="${cy}" rx="${rx * .6}" ry="${ry * .6}" fill="none" stroke="#fff6c8" stroke-opacity=".5"/>` +
    `<ellipse cx="${cx}" cy="${cy}" rx="${rx * .16}" ry="${ry * .22}" fill="#8a6610"/></g>`;
  const drum = (cx, cy, rx, ry, h) =>
    `<path d="M${cx - rx} ${cy} V${cy + h} A${rx} ${ry} 0 0 0 ${cx + rx} ${cy + h} V${cy} Z" fill="url(#shell)"/>` +
    `<ellipse cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}" fill="url(#head)" stroke="#c7ccdf" stroke-width="5"/>`;
  const stand = (x1, y1, x2, y2) => `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="#7d84ad" stroke-width="4"/>`;
  const PARTS = [
    ['Kick', 'kick', ' ', `<circle cx="250" cy="240" r="78" fill="#7a1020"/><circle cx="250" cy="240" r="70" fill="url(#head)" stroke="#e0303f" stroke-width="8"/><circle cx="250" cy="240" r="14" fill="#d9dcee" stroke="#aeb3d2" stroke-width="2"/>`],
    ['Floor tom', 'floortom', 'k', drum(405, 205, 54, 17, 62)],
    ['Snare', 'snare', 'j', drum(135, 195, 48, 15, 34)],
    ['Tom', 'tom', 'u', drum(195, 105, 44, 14, 38)],
    ['Tom 2', 'tom', 'i', drum(300, 105, 44, 14, 38)],
    ['Hi-hat', 'hat', 'h', cym(55, 160, 40, 10, -4) + cym(55, 149, 40, 10, -4)],
    ['Crash', 'crash', 'c', cym(80, 50, 60, 14, -10)],
    ['Ride', 'ride', 'v', cym(430, 70, 66, 15, 8)]
  ];
  const wrap = document.createElement('div');
  wrap.className = 'kit';
  wrap.innerHTML = `<svg viewBox="0 0 500 330" role="group" aria-label="Drum kit">
    <defs>
      <radialGradient id="gold" cx=".4" cy=".35" r=".8"><stop offset="0" stop-color="#fff2b0"/><stop offset=".55" stop-color="#e3b341"/><stop offset="1" stop-color="#9a7414"/></radialGradient>
      <linearGradient id="head" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ffffff"/><stop offset="1" stop-color="#d5d9ea"/></linearGradient>
      <linearGradient id="shell" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#7a1020"/><stop offset=".5" stop-color="#e0303f"/><stop offset="1" stop-color="#7a1020"/></linearGradient>
    </defs>
    <ellipse cx="250" cy="312" rx="230" ry="12" fill="#000" opacity=".25"/>
    ${stand(55, 165, 55, 312)}${stand(80, 58, 80, 312)}${stand(430, 78, 430, 312)}${stand(195, 140, 215, 195)}${stand(300, 140, 285, 195)}${stand(135, 232, 135, 312)}
    ${PARTS.map(p => `<g class="part" tabindex="0" role="button" aria-label="${p[0]}">${p[3]}</g>`).join('')}
  </svg>`;
  const parts = wrap.querySelectorAll('.part');
  PARTS.forEach(([label, sound, key], i) => {
    const el = parts[i];
    const play = () => { flash(el, 'hit'); DRUMS[sound](); say(label); };
    el.addEventListener('pointerdown', e => { e.preventDefault(); play(); });
    el.addEventListener('keydown', e => { if (e.key === 'Enter') play(); });
    map[key] = play;
  });
  stage.appendChild(wrap);
  say('Tap the drums and cymbals, or use C V H U I J K and Space for the kick.');
  return map;
}

// ---------- 4. Icons ----------
const PATHS = {
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
  moon: '<path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z"/>',
  arrow: '<path d="M5 12h14M12 5l7 7-7 7"/>',
  up: '<path d="m18 15-6-6-6 6"/>',
  x: '<path d="M18 6 6 18M6 6l12 12"/>',
  check: '<path d="m5 12 5 5 9-10"/>',
  phone: '<path d="M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1 1 .4 1.9.7 2.8a2 2 0 0 1-.5 2.1L8.1 9.9a16 16 0 0 0 6 6l1.3-1.3a2 2 0 0 1 2.1-.4c.9.3 1.8.6 2.8.7a2 2 0 0 1 1.7 2Z"/>',
  mail: '<rect width="20" height="16" x="2" y="4" rx="2"/><path d="m22 7-10 6L2 7"/>',
  pin: '<path d="M20 10c0 6-8 12-8 12S4 16 4 10a8 8 0 0 1 16 0Z"/><circle cx="12" cy="10" r="3"/>',
  user: '<path d="M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/>',
  music: '<path d="M9 18V5l12-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="18" cy="16" r="3"/>',
  shield: '<path d="M20 13c0 5-3.5 7.5-7.7 9a1 1 0 0 1-.6 0C7.5 20.500 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.500-1.200 6.200-2.700a1.200 1.200 0 0 1 1.500 0C14.500 3.800 17 5 19 5a1 1 0 0 1 1 1z"/><path d="m9 12 2 2 4-4"/>',
  mic: '<path d="M12 2a3 3 0 0 0-3 3v7a3 3 0 0 0 6 0V5a3 3 0 0 0-3-3Z"/><path d="M19 10v2a7 7 0 0 1-14 0v-2M12 19v3"/>',
  globe: '<circle cx="12" cy="12" r="10"/><path d="M12 2a14.500 14.500 0 0 0 0 20 14.500 14.500 0 0 0 0-20M2 12h20"/>',
  sliders: '<path d="M4 21v-7M4 10V3M12 21v-9M12 8V3M20 21v-5M20 12V3M2 14h4M10 8h4M18 16h4"/>',
  piano: '<rect width="20" height="14" x="2" y="5" rx="2"/><path d="M7 5v8M12 5v8M17 5v8M6 19v0"/>',
  guitar: '<path d="m20 4-6.500 6.500"/><path d="M13.500 7.500 16.500 10.500"/><path d="M11.500 8.500c-2-1-4.500-.5-5.800 1.200C4.500 11.500 4.700 13 3.800 14.200 2.600 15.800 3 18 4.500 19.500s3.700 1.900 5.300.7c1.200-.9 2.700-.7 4.500-1.900 1.700-1.300 2.200-3.800 1.200-5.800"/><circle cx="9" cy="15" r="1"/>',
  drum: '<ellipse cx="12" cy="8" rx="8" ry="3"/><path d="M4 8v8c0 1.700 3.600 3 8 3s8-1.300 8-3V8M9 4 6 1M15 4l3-3"/>'
};
const icon = n => '<svg class="ic" viewBox="0 0 24 24" aria-hidden="true">' + PATHS[n] + '</svg>';
function paintIcons(root = document) {
  root.querySelectorAll('[data-icon]').forEach(el => { if (!el.firstChild) el.innerHTML = icon(el.dataset.icon); });
}
paintIcons();

// ---------- 5. Instrument switcher in the hero ----------
const INSTRUMENTS = {
  keyboard: { label: 'Keyboard', build: buildKeyboard },
  guitar:   { label: 'Guitar', build: buildGuitar },
  pads:     { label: 'Rhythm pads', build: buildPads },
  drums:    { label: 'Jazz drums', build: buildDrums }
};
const chips = document.getElementById('chips');
const stage = document.getElementById('stage');
let keyMap = {};
function setInstrument(id, scrollUp) {
  stage.innerHTML = '';
  keyMap = INSTRUMENTS[id].build(stage);
  chips.querySelectorAll('.chip').forEach(b => b.setAttribute('aria-selected', b.dataset.id === id));
  stage.classList.remove('pop'); void stage.offsetWidth; stage.classList.add('pop');
  if (scrollUp) scrollTo({ top: 0, behavior: 'smooth' });
}
Object.entries(INSTRUMENTS).forEach(([id, inst]) => {
  const b = document.createElement('button');
  b.className = 'chip'; b.dataset.id = id; b.setAttribute('role', 'tab'); b.textContent = inst.label;
  b.addEventListener('click', () => setInstrument(id, false));
  chips.appendChild(b);
});
document.addEventListener('keydown', e => {
  if (e.repeat || e.ctrlKey || e.metaKey || e.altKey || /INPUT|SELECT|TEXTAREA|BUTTON/.test(e.target.tagName) && e.key === ' ') return;
  if (/INPUT|SELECT|TEXTAREA/.test(e.target.tagName) || document.getElementById('dlg').open) return;
  const fn = keyMap[e.key.toLowerCase()];
  if (fn) { if (e.key === ' ') e.preventDefault(); fn(); }
});
setInstrument('keyboard', false);
if (!reduced) document.querySelectorAll('.piano .key').forEach((k, i) => setTimeout(() => flash(k), 1300 + i * 90));

// ---------- 6. Courses: cards and syllabus dialog ----------
const inr = n => '\u20B9' + n.toLocaleString('en-IN');
const COURSES = {
  keyboard: { icon: 'piano', title: 'Keyboard and piano', price: 5000, play: 'keyboard', form: 'Keyboard / Piano',
    blurb: 'Notes, scales, chords and songs, with two-handed piano style and Indian raagas.',
    facts: ['4 sessions', '25 classes per session, about 2 months (3 a week)', '100 classes or 8 months in total'],
    feat: ['4 sessions', '25 classes per session, about 2 months (3 a week)', '100 classes or 8 months in total', 'Ages 12 and above, individual classes', 'Instruments provided', 'Air-conditioned rooms with CCTV security'],
    sessions: [
      ['Theory', 'Tunes, scales and chords', 'Exercises', 'Demo songs (10 to 15)'],
      ['Own song practice', 'Song notation writing', 'Catching song tunes and scales'],
      ['Live playing lessons', 'Playing chords', 'Chord preparation', 'Prelude and interlude playing'],
      ['Beat study', 'Piano style, playing with both hands', 'Indian raagas study']] },
  guitar: { icon: 'guitar', title: 'Guitar and electric guitar', price: 5000, play: 'guitar', form: 'Guitar',
    blurb: 'Chords, strumming, picking and finger style on acoustic and electric guitar.',
    facts: ['4 sessions', '25 classes per session, about 2 months (3 a week)', '100 classes or 8 months in total'],
    feat: ['4 sessions', '25 classes per session, about 2 months (3 a week)', '100 classes or 8 months in total', 'Ages 12 and above, individual classes', 'Instruments provided', 'Air-conditioned rooms with CCTV security'],
    sessions: [
      ['Theory', 'Tunes, scales and chords', 'Exercises', 'Demo songs (10 to 15)'],
      ['Own song practice', 'Song notation writing', 'Catching song tunes and scales', 'Song rhythm practice'],
      ['Strumming and picking style practice', 'Live playing lessons', 'Chord preparation', 'Prelude and interlude playing'],
      ['Beat study', 'Finger style playing', 'Indian raagas study']] },
  drums: { icon: 'drum', title: 'Rhythm pads and jazz drums', price: 5000, play: 'drums', form: 'Rhythm pads / Jazz drums',
    blurb: 'Beats, Indian and Western patterns, and live playing skills on pads and drums.',
    facts: ['3 sessions', '25 classes per session, about 2 months (3 a week)', '75 classes or 6 months in total'],
    feat: ['3 sessions', '25 classes per session, about 2 months (3 a week)', '75 classes or 6 months in total', 'Ages 12 and above, individual classes', 'Instruments provided', 'Air-conditioned rooms with CCTV security'],
    sessions: [
      ['Theory', 'Learning basic beats', '2/4, 3/4, 4/4, 6/8 and 7/8 beats', 'Practising style variations', 'Song beat identification'],
      ['Learning Indian patterns', 'Learning Western patterns', 'Learning combined beats', 'Song practice'],
      ['Presentation classes', 'Live playing skills', 'Beat designing', 'Beats, bars, counting, dividing and measuring', 'Notation reading and writing']] },
  production: { icon: 'sliders', title: 'Music production (Logic Pro X)', price: 10000, form: 'Music production',
    blurb: 'Compose, arrange, mix and master your own music, with equipment provided.',
    facts: ['2 sessions', '30 classes per session', 'Practical learning, equipment provided'],
    sessions: [
      ['Theory', 'Vocal recording', 'Beat designing', 'Working with loops', 'Recording external instruments', 'Music composing', 'Music arranging'],
      ['Modern production workflow', 'Quantize work', 'Velocity work', 'Pitch correction', 'Audio editing and fixing', 'Mixing', 'Mastering', 'Exporting']] },
};
const dlg = document.getElementById('dlg');
const dlgBody = document.getElementById('dlgBody');
function closeDlg() { dlg.classList.add('out'); setTimeout(() => { dlg.close(); dlg.classList.remove('out'); }, 200); }
dlg.addEventListener('cancel', e => { e.preventDefault(); closeDlg(); });
dlg.addEventListener('click', e => { if (e.target === dlg) closeDlg(); });
document.getElementById('dlgClose').addEventListener('click', closeDlg);
function chooseCourse(c) {
  document.getElementById('fInst').value = c.form;
  if (dlg.open) closeDlg();
  setTimeout(() => document.getElementById('contact').scrollIntoView({ behavior: 'smooth' }), dlg.open ? 220 : 0);
}
function openCourse(id, only) {
  const c = COURSES[id];
  dlgBody.innerHTML = `<div class="dlg-head"><div class="ico">${icon(c.icon)}</div><h3 id="dlgTitle"></h3>
    <p>${inr(c.price)} per session. Class duration 2 to 3 hours. Individual classes, ages 12 and above. Fee is paid at the start of every session.</p></div>
    <ul class="facts"></ul><ol class="tl"></ol><p class="cert-note">After completing this course you will receive a certificate.</p><button class="btn primary lg" style="margin-top:1.2rem">Book this course ${icon('arrow')}</button>`;
  dlgBody.querySelector('#dlgTitle').textContent = c.title + (only ? ' - Session ' + only : '');
  const facts = dlgBody.querySelector('.facts');
  c.facts.forEach(f => { const li = document.createElement('li'); li.textContent = f; facts.appendChild(li); });
  const tl = dlgBody.querySelector('.tl');
  c.sessions.forEach((items, i) => {
    if (only && i + 1 !== only) return;
    const li = document.createElement('li');
    li.dataset.n = i + 1; li.style.setProperty('--i', i);
    li.innerHTML = '<h4>Session ' + (i + 1) + '<span>' + inr(c.price) + '</span></h4><ul></ul>';
    items.forEach(t => { const l = document.createElement('li'); l.textContent = t; li.querySelector('ul').appendChild(l); });
    tl.appendChild(li);
  });
  dlgBody.querySelector('.btn').addEventListener('click', () => chooseCourse(c));
  dlg.showModal();
  dlg.scrollTop = 0;
  dlg.setAttribute('tabindex', '-1'); dlg.focus();
}

// Music production: one card per session
[
  ['Session 1', 1, 'Theory, vocals, beat designing, loops, music composing and arranging, step by step.'],
  ['Session 2', 2, 'Modern production workflow, editing, pitch correction, mixing, mastering and exporting.']
].forEach(([title, n, desc]) => {
  const c = COURSES.production;
  const card = document.createElement('article');
  card.className = 'card-c';
  card.dataset.anim = 'up';
  card.innerHTML = `<div class="ico">${icon(c.icon)}</div><h3></h3><p class="desc"></p>
    <p class="price">${inr(c.price)} <small>30 classes</small></p><ul class="meta"></ul><div class="card-actions"></div>`;
  card.querySelector('h3').textContent = title;
  card.querySelector('.desc').textContent = desc;
  ['Session ' + n + ' of 2 sessions', '30 classes, 2 to 3 hours each', 'Ages 12 and above, individual classes', 'Practical learning in our own studio, equipment provided', 'Fee is paid at the start of every session', 'Air-conditioned studio with CCTV security'].forEach(f => {
    const li = document.createElement('li'); li.innerHTML = icon('check') + '<span></span>'; li.lastChild.textContent = f; card.querySelector('.meta').appendChild(li);
  });
  const actions = card.querySelector('.card-actions');
  const view = document.createElement('button');
  view.className = 'btn primary sm'; view.textContent = 'View syllabus';
  view.addEventListener('click', () => openCourse('production', n));
  actions.appendChild(view);
  document.querySelector('[data-group="prod"]').appendChild(card);
});

Object.entries(COURSES).forEach(([id, c]) => {
  if (id === 'production') return;
  const card = document.createElement('article');
  card.className = 'card-c';
  card.dataset.anim = 'up';
  card.innerHTML = `<div class="ico">${icon(c.icon)}</div><h3></h3><p class="desc"></p>
    <p class="price">${inr(c.price)} <small>per session</small></p><ul class="meta"></ul><div class="card-actions"></div>`;
  card.querySelector('h3').textContent = c.title;
  card.querySelector('.desc').textContent = c.blurb;
  (c.feat || c.facts).forEach(f => { const li = document.createElement('li'); li.innerHTML = icon('check') + '<span></span>'; li.lastChild.textContent = f; card.querySelector('.meta').appendChild(li); });
  const actions = card.querySelector('.card-actions');
  const view = document.createElement('button');
  view.className = 'btn primary sm'; view.textContent = 'View syllabus';
  view.addEventListener('click', () => openCourse(id));
  actions.appendChild(view);
  if (c.play) {
    const play = document.createElement('button');
    play.className = 'btn sm'; play.textContent = 'Try it';
    play.addEventListener('click', () => setInstrument(c.play, true));
    actions.appendChild(play);
  }
  document.querySelector('[data-group="' + ({ keyboard: 'inst', guitar: 'inst', drums: 'inst', production: 'prod' })[id] + '"]').appendChild(card);
});

// ---------- 7. Header: menu, theme, scroll effects ----------
const menuBtn = document.getElementById('menuBtn');
const menu = document.getElementById('menu');
menuBtn.addEventListener('click', () => {
  const open = menu.classList.toggle('open');
  menuBtn.setAttribute('aria-expanded', open);
});
menu.addEventListener('click', e => { if (e.target.tagName === 'A') { menu.classList.remove('open'); menuBtn.setAttribute('aria-expanded', false); } });

const progress = document.getElementById('progress');
const nav = document.getElementById('nav');
const hero = document.getElementById('hero');
function onScroll() {
  const max = document.documentElement.scrollHeight - innerHeight;
  progress.style.transform = 'scaleX(' + (max > 0 ? scrollY / max : 0) + ')';
  nav.classList.toggle('glass', scrollY > 30);
  if (scrollY < innerHeight * 1.5) hero.style.setProperty('--sy', scrollY);
}
addEventListener('scroll', onScroll, { passive: true });
onScroll();

// Highlight the nav link of the section on screen
const links = [...menu.querySelectorAll('a')];
const spyIds = ['hero', 'courses', 'why', 'about', 'certificate', 'reviews', 'faq', 'contact'];
function spy() {
  let cur = 'hero';
  spyIds.forEach(id => { const el = document.getElementById(id); if (el && el.getBoundingClientRect().top <= innerHeight * 0.35) cur = id; });
  if (innerHeight + scrollY >= document.documentElement.scrollHeight - 4) cur = 'contact';
  const href = '#' + (cur === 'hero' ? 'top' : cur);
  links.forEach(a => a.classList.toggle('active', a.getAttribute('href') === href));
}
addEventListener('scroll', spy, { passive: true });
spy();

// ---------- 8. Reveal on scroll, counters, steps ----------
document.querySelectorAll('[data-anim]').forEach(el => {
  const i = [...el.parentElement.children].filter(c => c.dataset.anim).indexOf(el);
  el.style.setProperty('--d', Math.min(i, 6) * 90 + 'ms');
});
const io = new IntersectionObserver(entries => entries.forEach(en => {
  if (en.isIntersecting) { en.target.classList.add('in'); io.unobserve(en.target); }
}), { threshold: 0.15 });
document.querySelectorAll('[data-anim], #steps').forEach(el => io.observe(el));

const now = new Date(Date.now() + new Date().getTimezoneOffset() * 60000 + 5.5 * 3600000);
document.getElementById('yr').textContent = now.getFullYear();
const cio = new IntersectionObserver(entries => entries.forEach(en => {
  if (!en.isIntersecting) return;
  cio.unobserve(en.target);
  const el = en.target, to = +el.dataset.to, dec = +(el.dataset.dec || 0);
  const suf = el.dataset.suffix || '';
  const fmt = v => dec ? v.toFixed(dec) : Math.round(v).toLocaleString('en-IN');
  if (reduced) { el.textContent = fmt(to) + suf; return; }
  const t0 = performance.now();
  (function tick(t) {
    const p = Math.min((t - t0) / 1500, 1);
    el.textContent = fmt(to * (1 - Math.pow(1 - p, 3))) + suf;
    if (p < 1) requestAnimationFrame(tick);
  })(t0);
}), { threshold: 0.6 });
document.querySelectorAll('.count').forEach(el => cio.observe(el));

// ---------- 9. Pointer effects: tilt and glare, magnetic buttons, ripple, hero parallax ----------
document.querySelectorAll('.tilt').forEach(card => {
  card.addEventListener('mousemove', e => {
    const r = card.getBoundingClientRect();
    const x = (e.clientX - r.left) / r.width - 0.5, y = (e.clientY - r.top) / r.height - 0.5;
    card.style.setProperty('--gx', (e.clientX - r.left) + 'px');
    card.style.setProperty('--gy', (e.clientY - r.top) + 'px');
    if (!reduced) card.style.transform = `perspective(800px) rotateX(${-y * 7}deg) rotateY(${x * 9}deg) translateY(-5px)`;
  });
  card.addEventListener('mouseleave', () => { card.style.transform = ''; });
});
document.querySelectorAll('.btn').forEach(b => {
  if (false) {
    b.addEventListener('mousemove', e => {
      const r = b.getBoundingClientRect();
      b.style.transform = `translate(${(e.clientX - r.left - r.width / 2) * 0.18}px, ${(e.clientY - r.top - r.height / 2) * 0.25}px)`;
    });
    b.addEventListener('mouseleave', () => { b.style.transform = ''; });
  }
  b.addEventListener('pointerdown', e => {
    const r = b.getBoundingClientRect(), d = Math.max(r.width, r.height) * 2;
    const rip = document.createElement('span');
    rip.className = 'ripple';
    rip.style.cssText = `width:${d}px;height:${d}px;left:${e.clientX - r.left - d / 2}px;top:${e.clientY - r.top - d / 2}px`;
    b.appendChild(rip);
    setTimeout(() => rip.remove(), 650);
  });
});
if (false) {
  hero.addEventListener('pointermove', e => {
    const r = hero.getBoundingClientRect();
    stage.style.setProperty('--ry', ((e.clientX - r.left) / r.width - 0.5) * 6 + 'deg');
    stage.style.setProperty('--rx', ((e.clientY - r.top) / r.height - 0.5) * -5 + 'deg');
  });
  hero.addEventListener('pointerleave', () => { stage.style.setProperty('--rx', '0deg'); stage.style.setProperty('--ry', '0deg'); });
}

// ---------- 11. Ticker ----------
const TICK = ['Keyboard', 'Piano', 'Acoustic guitar', 'Electric guitar', 'Rhythm pads', 'Jazz drums'];
const ticker = document.getElementById('ticker');
ticker.innerHTML = [...TICK, ...TICK, ...TICK, ...TICK].map(t => '<span><i>\u266A</i>' + t + '</span>').join('');

// ---------- 12. FAQ accordion ----------
document.querySelectorAll('.qa').forEach(qa => {
  const q = qa.querySelector('.q');
  q.addEventListener('click', () => {
    const open = !qa.classList.contains('open');
    document.querySelectorAll('.qa.open').forEach(o => { o.classList.remove('open'); o.querySelector('.q').setAttribute('aria-expanded', false); });
    qa.classList.toggle('open', open);
    q.setAttribute('aria-expanded', open);
  });
});

// ---------- 13. Opening hours (Mon-Sat 10 AM - 8:30 PM, India time) ----------
const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const day = now.getDay();
const mins = now.getHours() * 60 + now.getMinutes();
const isOpen = day !== 0 && mins >= 600 && mins < 1230;
const hours = document.getElementById('hours');
[['Monday to Saturday', '10:00 AM - 8:30 PM'], ['Sunday', 'Holiday']].forEach(([d, t]) => {
  const li = document.createElement('li');
  li.innerHTML = '<span></span><span></span>';
  li.children[0].textContent = d; li.children[1].textContent = t;
  hours.appendChild(li);
});

// ---------- 14. Enquiry form opens WhatsApp with a ready message ----------
document.getElementById('form').addEventListener('submit', e => {
  e.preventDefault();
  const name = document.getElementById('fName').value.trim();
  const err = document.getElementById('err');
  if (name.length < 2) { err.textContent = 'Enter your name so the school knows who is asking.'; return; }
  if (!document.getElementById('fInst').value) { err.textContent = 'Please choose your instrument.'; return; }
  err.textContent = '';
  const msg = `Hello, I am ${name}. I want to join the ${document.getElementById('fInst').value.replace(/ course$/i, '')} course ` +
    `at the studio. Please share the timings and how to start.`;
  window.open('https://wa.me/917396563170?text=' + encodeURIComponent(msg), '_blank', 'noopener');
});

// ---------- Certificate preview ----------
(function(){
  const dlg=document.getElementById('certDlg'),open=()=>dlg.showModal();
  document.getElementById('certBtn').addEventListener('click',open);
  document.getElementById('certImg').addEventListener('click',open);
  document.getElementById('certClose').addEventListener('click',()=>dlg.close());
  dlg.addEventListener('click',e=>{if(e.target===dlg)dlg.close()});
})();

// ---------- Course tabs ----------
document.querySelectorAll('.tab').forEach(t => t.addEventListener('click', () => {
  document.querySelectorAll('.tab').forEach(x => { const on = x === t; x.classList.toggle('on', on); x.setAttribute('aria-selected', on); });
  ['inst', 'prod', 'crash'].forEach(k => { document.getElementById('p-' + k).hidden = k !== t.dataset.tab; });
}));


document.querySelectorAll('[data-book]').forEach(b => b.addEventListener('click', () => { document.getElementById('fInst').value = b.dataset.book; }));

// ---------- Rotating music quotes ----------
(function () {
  const quotes = [
    'Without music, life would be a mistake.',
    'Music is the universal language of mankind.',
    'Where words fail, music speaks.'
  ];
  const box = document.querySelector('.quote'), text = document.getElementById('quoteText');
  let i = 0;
  setInterval(() => {
    box.classList.add('fade');
    setTimeout(() => {
      i = (i + 1) % quotes.length;
      text.textContent = quotes[i];
      box.classList.remove('fade');
    }, 500);
  }, 7000);
})();
