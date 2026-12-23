// 音。効果音と曲を、ブラウザの機能だけで鳴らす（音のファイルは要らない）。
// assets/bgm_<名前>.mp3 が置いてあれば、その曲は置いたファイルを鳴らす（置くだけで差し替わる）。
// iPad は、画面に一度触れるまで音が出せない。最初に押されたときに unlock() を呼ぶ。

const KEY = "toki-sound-off";
const has =
  typeof window !== "undefined" &&
  (window.AudioContext || window.webkitAudioContext);

let ac = null;
let master = null;
let off = false;
try {
  off =
    typeof localStorage !== "undefined" && localStorage.getItem(KEY) === "1";
} catch {
  off = false;
}

// ---- 曲 ----
// 1小節 = 8（8分音符が8つ）。chords は小節ごとの和音。lead は「音名:長さ」、- は休み。
const TUNES = {
  title: {
    bpm: 76,
    wave: "triangle",
    chords: "Am F C G Am F G Am",
    lead: "A4:3 B4:1 C5:4 | C5:3 A4:1 F4:4 | E5:3 D5:1 C5:4 | B4:3 C5:1 D5:4 | E5:3 A5:1 E5:4 | F5:2 E5:2 C5:4 | D5:3 B4:1 G4:4 | A4:8",
  },
  now: {
    bpm: 96,
    wave: "triangle",
    chords: "C G Am F C G F C",
    lead: "E5:2 G5:2 E5:2 C5:2 | D5:2 G4:2 B4:4 | C5:2 E5:2 A4:4 | A4:2 C5:2 F4:4 | E5:2 G5:2 C6:2 G5:2 | D5:3 E5:1 D5:4 | A4:2 C5:2 F5:2 A4:2 | C5:8",
  },
  cellar: {
    bpm: 66,
    wave: "sine",
    sparse: true,
    chords: "Dm Dm Bb A Dm Gm A Dm",
    lead: "D4:4 -:2 F4:2 | E4:6 -:2 | D4:4 -:2 Bb4:2 | A4:6 -:2 | F4:4 E4:4 | D4:4 G4:4 | E4:4 C#4:4 | D4:8",
  },
  past: {
    bpm: 88,
    wave: "triangle",
    chords: "Em D Em A Em D C Em",
    lead: "E4:2 G4:2 B4:4 | A4:2 F#4:2 D4:4 | E4:2 G4:1 A4:1 B4:4 | C#5:2 B4:2 A4:4 | B4:2 D5:2 E5:4 | D5:2 A4:2 F#4:4 | E4:2 G4:2 C5:2 B4:2 | E4:8",
  },
  dusk: {
    bpm: 60,
    wave: "sine",
    sparse: true,
    chords: "Fm Db Fm Eb Fm Db C C",
    lead: "C5:6 -:2 | Ab4:4 F4:4 | C5:4 Eb5:4 | Bb4:6 -:2 | Ab4:4 C5:4 | Db5:4 Ab4:4 | G4:6 -:2 | E4:8",
  },
  battle: {
    bpm: 132,
    wave: "square",
    drive: true,
    chords: "Am Am F G Am Am F E",
    lead: "A4:1 C5:1 E5:2 A4:1 C5:1 E5:2 | E5:2 D5:2 C5:2 B4:2 | A4:1 C5:1 F5:2 A4:1 C5:1 F5:2 | G5:2 F5:2 D5:2 B4:2 | A4:1 C5:1 E5:2 A5:2 E5:2 | A5:2 G5:2 E5:2 C5:2 | F5:2 A5:2 F5:2 C5:2 | E5:4 G#4:4",
  },
  boss: {
    bpm: 144,
    wave: "square",
    drive: true,
    chords: "Dm Dm Bb C Dm Dm Gm A",
    lead: "D5:1 D5:1 F5:2 D5:1 D5:1 A5:2 | G5:2 F5:2 E5:2 D5:2 | Bb4:1 D5:1 F5:2 Bb5:4 | C5:1 E5:1 G5:2 C6:4 | D5:1 D5:1 F5:2 D5:1 D5:1 A5:2 | A5:2 G5:2 F5:2 E5:2 | G5:2 Bb5:2 G5:2 D5:2 | A5:4 C#5:4",
  },
};

const SEMI = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };

function semitone(name) {
  let n = SEMI[name[0]];
  if (name[1] === "#") n += 1;
  if (name[1] === "b") n -= 1;
  return n;
}

// 音名（A4 など）→ 周波数
export function freqOf(note) {
  const oct = Number(note[note.length - 1]);
  const n = semitone(note.slice(0, -1)) + (oct - 4) * 12 - 9;
  return 440 * Math.pow(2, n / 12);
}

// 曲を「何拍目に何を鳴らすか」の表にする。steps[i] = [{f, len, voice}]
export function compile(tune) {
  const chords = tune.chords.split(" ");
  const steps = Array.from({ length: chords.length * 8 }, () => []);
  let at = 0;
  for (const tok of tune.lead.split(/[\s|]+/).filter(Boolean)) {
    const [name, len] = tok.split(":");
    if (name !== "-")
      steps[at].push({ f: freqOf(name), len: Number(len), voice: "lead" });
    at += Number(len);
  }
  chords.forEach((c, bar) => {
    const minor = c.endsWith("m");
    const root = semitone(minor ? c.slice(0, -1) : c);
    const f = (semi, oct) =>
      440 * Math.pow(2, (root + semi + (oct - 4) * 12 - 9) / 12);
    const third = minor ? 3 : 4;
    const base = bar * 8;
    if (tune.drive) {
      // 戦い：低い音を刻む
      for (let i = 0; i < 8; i++)
        steps[base + i].push({
          f: f(i % 4 === 3 ? 7 : 0, 2),
          len: 1,
          voice: "bass",
        });
      [0, 3, 6].forEach((i) =>
        steps[base + i].push({ f: f(third, 4), len: 1, voice: "arp" }),
      );
    } else if (tune.sparse) {
      steps[base].push({ f: f(0, 2), len: 8, voice: "bass" });
      steps[base + 4].push({ f: f(7, 3), len: 4, voice: "arp" });
    } else {
      steps[base].push({ f: f(0, 2), len: 4, voice: "bass" });
      steps[base + 4].push({ f: f(7, 2), len: 4, voice: "bass" });
      [0, 7, 12, third + 12, 12, 7, third, 7].forEach((semi, i) =>
        steps[base + i].push({ f: f(semi, 3), len: 1, voice: "arp" }),
      );
    }
  });
  return { steps, sec: 30 / tune.bpm, wave: tune.wave };
}

const SONGS = {};
for (const k of Object.keys(TUNES)) SONGS[k] = compile(TUNES[k]);
const FILES = {}; // 置いてある曲のファイル

let want = null; // 鳴らしたい曲
let cur = null; // {name, song, gain, step, next} | {name, audio}

function ensure() {
  if (!has || ac) return;
  ac = new (window.AudioContext || window.webkitAudioContext)();
  master = ac.createGain();
  master.gain.value = off ? 0 : 1;
  const soft = ac.createBiquadFilter();
  soft.type = "lowpass";
  soft.frequency.value = 3600;
  master.connect(soft);
  soft.connect(ac.destination);
}

// 最初に押されたときに呼ぶ
export function unlock() {
  ensure();
  if (ac && ac.state === "suspended") ac.resume();
  if (cur && cur.audio && !off && cur.audio.paused)
    cur.audio.play().catch(() => {});
}

// 置いてある曲があるか、起動のときに一度だけ確かめる
export function loadSound() {
  if (typeof document === "undefined") return;
  for (const name of Object.keys(TUNES)) {
    const a = new Audio();
    a.loop = true;
    a.preload = "auto";
    a.addEventListener("canplaythrough", () => (FILES[name] = a), {
      once: true,
    });
    a.addEventListener("error", () => {});
    a.src = "assets/bgm_" + name + ".mp3";
  }
}

export const isMuted = () => off;

export function toggleMute() {
  off = !off;
  try {
    localStorage.setItem(KEY, off ? "1" : "0");
  } catch {
    // 覚えられなくても鳴らす・消すはできる
  }
  if (master) master.gain.setTargetAtTime(off ? 0 : 1, ac.currentTime, 0.05);
  if (cur && cur.audio) {
    if (off) cur.audio.pause();
    else cur.audio.play().catch(() => {});
  }
  return off;
}

function tone(out, f, t, dur, type, vol, slide) {
  const o = ac.createOscillator();
  const g = ac.createGain();
  o.type = type;
  o.frequency.setValueAtTime(f, t);
  if (slide)
    o.frequency.exponentialRampToValueAtTime(Math.max(30, f * slide), t + dur);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(vol, t + 0.012);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g);
  g.connect(out);
  o.start(t);
  o.stop(t + dur + 0.03);
}

function noise(out, t, dur, vol, freq) {
  const n = Math.floor(ac.sampleRate * dur);
  const buf = ac.createBuffer(1, n, ac.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n);
  const src = ac.createBufferSource();
  src.buffer = buf;
  const fl = ac.createBiquadFilter();
  fl.type = "bandpass";
  fl.frequency.value = freq;
  const g = ac.createGain();
  g.gain.value = vol;
  src.connect(fl);
  fl.connect(g);
  g.connect(out);
  src.start(t);
}

// ---- 効果音 ----
const SFX = {
  ok: (t) => {
    tone(master, 660, t, 0.07, "triangle", 0.2);
    tone(master, 990, t + 0.06, 0.1, "triangle", 0.18);
  },
  next: (t) => tone(master, 520, t, 0.05, "triangle", 0.12),
  type: (t) => tone(master, 880, t, 0.018, "sine", 0.035),
  no: (t) => tone(master, 180, t, 0.16, "square", 0.1, 0.7),
  door: (t) => {
    noise(master, t, 0.18, 0.25, 500);
    tone(master, 196, t, 0.2, "sine", 0.18, 0.6);
  },
  era: (t) => {
    [523, 659, 784, 1047, 1319].forEach((f, i) =>
      tone(master, f, t + i * 0.09, 0.5, "sine", 0.12),
    );
    noise(master, t, 0.7, 0.08, 2400);
  },
  hit: (t) => {
    noise(master, t, 0.11, 0.4, 1400);
    tone(master, 220, t, 0.1, "square", 0.12, 0.5);
  },
  hurt: (t) => {
    noise(master, t, 0.16, 0.4, 420);
    tone(master, 130, t, 0.18, "sawtooth", 0.14, 0.5);
  },
  miss: (t) => noise(master, t, 0.12, 0.14, 3200),
  // 合体技：せり上がる和音と、当たりの重い音
  link: (t) => {
    [392, 523, 659, 784, 1046].forEach((f, i) =>
      tone(master, f, t + i * 0.11, 0.5 - i * 0.05, "triangle", 0.16),
    );
    noise(master, t, 0.7, 0.05, 5200);
  },
  linkhit: (t) => {
    noise(master, t, 0.55, 0.3, 900);
    tone(master, 110, t, 0.5, "square", 0.16, 0.4);
    tone(master, 1320, t + 0.02, 0.35, "triangle", 0.12);
  },
  bell: (t) => {
    [880, 1318, 1764].forEach((f, i) => tone(master, f, t, 1.1 - i * 0.25, "sine", 0.13 - i * 0.03));
  },
  heal: (t) =>
    [523, 659, 784].forEach((f, i) =>
      tone(master, f, t + i * 0.07, 0.3, "sine", 0.16),
    ),
  tech: (t) => {
    tone(master, 392, t, 0.09, "square", 0.1);
    tone(master, 587, t + 0.08, 0.09, "square", 0.1);
    tone(master, 784, t + 0.16, 0.22, "square", 0.1);
  },
  encounter: (t) => {
    [330, 262, 330, 262].forEach((f, i) =>
      tone(master, f, t + i * 0.07, 0.07, "square", 0.12),
    );
  },
  win: (t) => {
    [523, 523, 523, 659, 784].forEach((f, i) =>
      tone(
        master,
        f,
        t + [0, 0.12, 0.24, 0.36, 0.56][i],
        i === 4 ? 0.6 : 0.11,
        "triangle",
        0.2,
      ),
    );
  },
  get: (t) =>
    [784, 988, 1175, 1568].forEach((f, i) =>
      tone(master, f, t + i * 0.06, 0.18, "triangle", 0.15),
    ),
};

export function sfx(name) {
  if (!ac || off || !SFX[name]) return;
  SFX[name](ac.currentTime + 0.005);
}

// ---- 曲を鳴らす ----
export function setBgm(name) {
  want = name;
}

function stopCur() {
  if (!cur) return;
  if (cur.audio) cur.audio.pause();
  else {
    cur.gain.gain.setTargetAtTime(0, ac.currentTime, 0.12);
    const g = cur.gain;
    setTimeout(() => g.disconnect(), 900);
  }
  cur = null;
}

const VOL = { lead: 0.085, bass: 0.1, arp: 0.035 };

// 毎コマ呼ぶ。少し先の分まで音を予約していく
export function updateSound() {
  if (!ac) return;
  const now = ac.currentTime;
  if (
    (cur ? cur.name : null) !== want ||
    (cur && !cur.audio && FILES[cur.name])
  ) {
    stopCur();
    if (want && FILES[want]) {
      cur = { name: want, audio: FILES[want] };
      cur.audio.currentTime = 0;
      cur.audio.volume = 0.5;
      if (!off) cur.audio.play().catch(() => {});
    } else if (want && SONGS[want]) {
      const gain = ac.createGain();
      gain.gain.setValueAtTime(0, now);
      gain.gain.linearRampToValueAtTime(1, now + 0.6);
      gain.connect(master);
      cur = { name: want, song: SONGS[want], gain, step: 0, next: now + 0.25 };
    }
  }
  if (!cur || cur.audio) return;
  if (cur.next < now) cur.next = now + 0.05; // 画面を離れて戻ったとき
  const { song } = cur;
  while (cur.next < now + 0.3) {
    for (const n of song.steps[cur.step]) {
      const dur = n.len * song.sec;
      if (n.voice === "lead")
        tone(
          cur.gain,
          n.f,
          cur.next,
          dur * 0.95,
          song.wave,
          song.wave === "square" ? 0.05 : VOL.lead,
        );
      else if (n.voice === "bass")
        tone(cur.gain, n.f, cur.next, dur * 0.9, "triangle", VOL.bass);
      else
        tone(
          cur.gain,
          n.f,
          cur.next,
          Math.max(0.18, dur * 0.9),
          "sine",
          VOL.arp,
        );
    }
    cur.step = (cur.step + 1) % song.steps.length;
    cur.next += song.sec;
  }
}

// いまの様子から、鳴らす曲を決める
export function pickBgm({ title, battleId, strong, sceneId, era }) {
  if (title) return "title";
  if (battleId) return strong ? "boss" : "battle";
  if (sceneId && /cellar|isodo/.test(sceneId)) return "cellar";
  return era === "past" ? "past" : era === "dusk" ? "dusk" : "now";
}
