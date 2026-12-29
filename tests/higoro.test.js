// 町の人の、ふだんの動き：体がこわれないか、近づくと手を止めてこちらを向くか、走る子が決めた所から出ないか
import test from "node:test";
import assert from "node:assert/strict";
import { SCENES } from "../src/data/scenes.js";
import { BASHO, FUDAN, NASHI } from "../src/data/higoro.js";
import { visibleObjs } from "../src/scene.js";
import { KATA, S, dekiru, eOf, higoroNashi, higoroOf, higoroPose, ibasho, mukiOf, hashiruOf, susumuHigoro, wasureHigoro } from "../src/higoro.js";
import { KARA, koreha, miburiOf, susumuMiburi } from "../src/miburi.js";

const KAGIRI = { kami: 60, y: 0.16, x: 0.06, lean: 0.12, mune: 16, kubi: 20, kx: 0.05, kata: 0.05, ude: 46, sy: 0.12, ue: 180, ta: 125, tx: 0.12, ty: 0.12, ua: 50, ux: 0.12, uy: 0.14, a1: 50, a2: 50, n1: 0.4, n2: 0.4 };
const PORT = SCENES.port_now;
const DT = 1 / 60;
// 場面の人を、sec 秒だけ動かす。x＝先頭の人の居場所。f(時刻) を毎コマ呼ぶ
function mawasu(scene, flags, x, sec, { t0 = 0, dt = DT, f = () => {}, ...o } = {}) {
  let t = t0;
  for (; t < t0 + sec; t += dt) {
    susumuHigoro({ scene, flags, x: typeof x === "function" ? x(t) : x, t, dt, mado: [-1e5, 1e5], ...o });
    f(t);
  }
  return t;
}
const hito = (scene, id, flags = {}) => visibleObjs(scene, flags).find((o) => o.id === id);

test("どの動きでも、体の形がこわれず、急に飛ばない", () => {
  const FL = { ...Object.fromEntries(["delivered"].map((k) => [k, true])) };
  for (const [id, scene] of Object.entries(SCENES)) {
    wasureHigoro();
    const mae = new Map();
    let n = 0;
    mawasu(scene, FL, (t) => 300 + 60 * t, 24, { f: (t) => {
      for (const o of visibleObjs(scene, FL)) {
        const v = higoroPose(o.id + "@" + (o.x0 ?? o.x));
        if (!v) continue;
        n += 1;
        for (const [k, w] of Object.entries(v)) assert.ok(Number.isFinite(w) && Math.abs(w) <= KAGIRI[k], `${id}/${o.id} の ${k} が ${w}（${t.toFixed(2)}秒）`);
        const m = mae.get(o.id + o.x);
        if (m) for (const k of ["kubi", "mune", "ta", "ua", "ude", "a1", "a2"]) assert.ok(Math.abs(v[k] - m[k]) < 14, `${id}/${o.id} の ${k} が、1コマで ${m[k].toFixed(1)}→${v[k].toFixed(1)}`);
        mae.set(o.id + o.x, { ...v });
      }
    } });
    assert.ok(n >= 0);
  }
});
test("遅い画面（1秒に20コマ）でも、こわれない", () => {
  wasureHigoro();
  mawasu(PORT, {}, 2400, 60, { dt: 0.05, f: () => {
    for (const o of visibleObjs(PORT, {})) for (const [k, w] of Object.entries(higoroPose(o.id + "@" + (o.x0 ?? o.x)) || {})) assert.ok(Number.isFinite(w) && Math.abs(w) <= KAGIRI[k], `${o.id} の ${k} が ${w}`);
  } });
});
test("時計が少し戻っても、こわれない（画面のコマの時刻は、前より早いことがある）", () => {
  wasureHigoro();
  const t = mawasu(PORT, {}, 2400, 3);
  for (const dt of [-0.02, -0.05, 1 / 60]) susumuHigoro({ scene: PORT, flags: {}, x: 2400, t, dt, mado: [-1e5, 1e5] });
  for (const o of visibleObjs(PORT, {})) for (const [k, w] of Object.entries(higoroPose(o.id + "@" + (o.x0 ?? o.x)) || {})) assert.ok(Number.isFinite(w) && Math.abs(w) <= KAGIRI[k], `${o.id} の ${k} が ${w}`);
});
test("みんなが、同じ拍で動かない", () => {
  wasureHigoro();
  const A = [];
  mawasu(PORT, {}, 2600, 20, { f: () => A.push(["shop@250", "fisher@640"].map((k) => higoroPose(k).kubi)) });
  assert.ok(A.filter(([a, b]) => Math.abs(a - b) > 0.5).length > A.length * 0.2);
});
test("網を繕うばあさんは、針を持つ手を動かしつづける。話しかけると、手を止める", () => {
  wasureHigoro();
  let lo = 1e9, hi = -1e9;
  let t = mawasu(PORT, {}, 2400, 12, { f: () => { const v = higoroPose("granny@1000"); lo = Math.min(lo, v.ta); hi = Math.max(hi, v.ta); } });
  assert.ok(hi - lo > 14, `手の動き ${(hi - lo).toFixed(1)}度`);
  t = mawasu(PORT, {}, 930, 1.2, { t0: t, hanasu: new Set(["granny"]), hanashi: true });
  const a = { ...higoroPose("granny@1000") };
  mawasu(PORT, {}, 930, 1, { t0: t, hanasu: new Set(["granny"]), hanashi: true, f: () => assert.ok(Math.abs(higoroPose("granny@1000").ta - a.ta) < 1.5) });
  assert.ok(Math.abs(a.ta) < 2 && Math.abs(a.ua) < 2);
});
test("遠い時は自分の仕事のほうを向き、近づくと、こちらを向く。境い目で、ばたばたしない", () => {
  wasureHigoro();
  const k = "fisher@640", moto = higoroOf(PORT, hito(PORT, "fisher"), {})[1].muki;
  assert.ok(moto === 1 || moto === -1);
  let t = mawasu(PORT, {}, 640 - moto * 700, 3);
  assert.equal(mukiOf(k), moto);
  t = mawasu(PORT, {}, 640 - moto * 160, 2, { t0: t });
  assert.equal(mukiOf(k), -moto);
  let n = 0, mae = mukiOf(k);
  mawasu(PORT, {}, (q) => 640 - moto * (255 + 6 * Math.sin(q * 9)), 10, { t0: t, f: () => { if (mukiOf(k) !== mae) { n += 1; mae = mukiOf(k); } } });
  assert.ok(n <= 1, `${n}回 向きを変えた`);
});
test("浜の子は走り回る。決めた所から出ず、まん中あたりで止まったままにならない", () => {
  wasureHigoro();
  const [, q] = higoroOf(PORT, PORT.objs.find((o) => o.id === "kid" && !o.art), {});
  let lo = 1e9, hi = -1e9, hashitta = 0, n = 0;
  mawasu(PORT, {}, 2600, 90, { f: () => {
    const o = hito(PORT, "kid");
    lo = Math.min(lo, o.x);
    hi = Math.max(hi, o.x);
    n += 1;
    if (hashiruOf("kid@1330")) hashitta += 1;
  } });
  assert.ok(lo >= q.x[0] - 1 && hi <= q.x[1] + 1, `${lo}〜${hi}`);
  assert.ok(hi - lo > (q.x[1] - q.x[0]) * 0.8);
  assert.ok(hashitta / n > 0.3 && hashitta / n < 0.85, `走っている割合 ${(hashitta / n).toFixed(2)}`);
});
test("走る子は、近づくと止まり、押して呼んだ時と話のあいだは、動かない", () => {
  wasureHigoro();
  let t = mawasu(PORT, {}, 2600, 7);
  t = mawasu(PORT, {}, () => hito(PORT, "kid").x - 120, 1, { t0: t });
  let x = hito(PORT, "kid").x;
  t = mawasu(PORT, {}, x - 120, 6, { t0: t, f: () => assert.ok(Math.abs(hito(PORT, "kid").x - x) < 0.5) });
  for (const o of [{ yobu: "kid" }, { hanashi: true, hanasu: new Set(["kid"]) }, { hanashi: true, hanasu: new Set(["fisher"]) }]) {
    t = mawasu(PORT, {}, 2600, 9, { t0: t });
    t = mawasu(PORT, {}, 2600, 0.6, { t0: t, ...o });
    x = hito(PORT, "kid").x;
    t = mawasu(PORT, {}, 2600, 8, { t0: t, ...o, f: () => assert.ok(Math.abs(hito(PORT, "kid").x - x) < 0.5, JSON.stringify(Object.keys(o))) });
  }
});
test("走る子は、ほかの人や物・出口に重ならない（重なると、押せなくなる）", () => {
  for (const f of [{}, { sayo: true }, { sayo: true, atosaki: true, bridge: true, ch3: true, ch4: true, s_join: true, mio: true }, Object.fromEntries(PORT.objs.flatMap((o) => (o.when && o.when.all ? o.when.all : [o.when])).filter((w) => typeof w === "string").map((w) => [w, true]))]) {
    wasureHigoro();
    let lo = 1e9;
    const hoka = [...visibleObjs(PORT, f).filter((o) => o.id !== "kid"), ...PORT.exits];
    if (!visibleObjs(PORT, f).some((o) => o.id === "kid")) continue;
    mawasu(PORT, f, 2900, 60, { f: () => { const x = hito(PORT, "kid", f).x; for (const o of hoka) lo = Math.min(lo, Math.abs(o.x - x)); } });
    assert.ok(lo >= 70, `いちばん近い時で ${lo.toFixed(0)}`);
  }
});
test("歩いていない人の一覧は、場面の表のまま。動いた子だけ、写しになる", () => {
  wasureHigoro();
  assert.equal(hito(PORT, "granny"), PORT.objs.find((o) => o.id === "granny"));
  mawasu(PORT, {}, 2600, 6);
  const o = hito(PORT, "kid");
  assert.equal(o.x0, 1330);
  assert.equal(PORT.objs.find((v) => v.id === "kid" && !v.art).x, 1330);
  assert.equal(o.event, "kid");
  assert.equal(ibasho(SCENES.home_now, { id: "kid", x: 1330 }), null); // ほかの場面の人には、効かない
});
test("場面に入り直すと、もとの所から始まる", () => {
  wasureHigoro();
  mawasu(PORT, {}, 2600, 6);
  mawasu(SCENES.home_now, {}, 400, 0.1, { t0: 6 });
  assert.equal(hito(PORT, "kid").x, 1330);
});
test("ふだんの動きの表：場面も人も型も、本当にある。走る所は、ほかの人や出口にかからない", () => {
  for (const id of Object.keys(BASHO)) assert.ok(SCENES[id], id);
  for (const id of NASHI) assert.ok(SCENES[id], id);
  const IDS = new Set(Object.values(SCENES).flatMap((s) => [...(s.objs || []), ...(s.hito || [])].map((o) => o.id)));
  for (const id of Object.keys(FUDAN)) assert.ok(IDS.has(id), `${id} は、どの場面にもいない`);
  for (const [sid, s] of Object.entries(BASHO)) for (const id of Object.keys(s)) assert.ok([...(SCENES[sid].objs || []), ...(SCENES[sid].hito || [])].some((o) => o.id === id.split("@")[0]), `${sid}/${id}`);
  for (const [sid, scene] of Object.entries(SCENES)) for (const o of [...(scene.objs || []).filter((v) => v.kind === "person"), ...(scene.hito || [])]) {
    const q = higoroOf(scene, o, {});
    if (!q) continue;
    assert.ok(KATA[q[0]], `${sid}/${o.id} の型 ${q[0]}`);
    if (!q[1].x) continue;
    const [a, b] = q[1].x;
    assert.ok(a <= o.x && o.x <= b, `${sid}/${o.id}`);
    for (const e of scene.exits || []) assert.ok(e.x < a - 40 || e.x > b + 40, `${sid}/${o.id} が、出口 ${e.x} にかかる`);
  }
});
test("動かさない人：動きを別に描いている人・敵・石を打つ人・音の消えた場面の人", () => {
  const f = (sid, id, flags = {}) => higoroNashi(SCENES[sid], [...SCENES[sid].objs, ...(SCENES[sid].hito || [])].find((o) => o.id === id), flags);
  assert.ok(f("hillcellar_now", "foe_nushi"));
  assert.ok(f("iwa_now", "ishigashira"));
  assert.ok(f("port_oya", "seri_waka", { z_touma: true }));
  assert.ok(!f("port_now", "granny"));
});

// 場面の人みんなの、絵とするしぐさ
const zenin = () => Object.values(SCENES).flatMap((scene) => [...(scene.objs || []).filter((v) => v.kind === "person"), ...(scene.hito || [])].filter((o) => !higoroNashi(scene, o, {})).map((o) => ({ sid: scene.id, o, art: eOf(o), q: higoroOf(scene, o) })));
const suruOf = ({ art, q }) => (q[1].suru || KATA[q[0]].suru).filter((n) => dekiru(n, art));
test("型の表：書いてあるしぐさは、みんな本当にある。どの人にも、するしぐさが2つ以上残る", () => {
  for (const [k, v] of Object.entries(KATA)) for (const n of [...v.suru, v.kizuku, ...(v.wakare ? [v.wakare] : [])]) assert.ok(S[n], `${k} の ${n}`);
  for (const h of zenin()) assert.ok(new Set(suruOf(h)).size >= 2, `${h.sid}/${h.o.id}（${h.art}）：${suruOf(h)}`);
});
test("持っていない物は、使わない。灯を見る・貝を聞く・とっくりをふる・木槌をはずませる・手の仕事は、その絵の人だけ", () => {
  assert.ok(dekiru("hikari", "npc_father") && !dekiru("hikari", "npc_father_te"));
  assert.ok(dekiru("kai", "npc_hiwa") && !dekiru("kai", "mu_hiwa_s"));
  const TE = { tsukuroi: "npc_granny", amu: "npc_obaba", kaku: "npc_aratame", fune: "npc_machiko", hakaru: "npc_omori", egaku: "npc_sumi" };
  for (const h of zenin()) if (KATA[h.q[0]].shigoto) assert.equal(h.art, TE[h.q[0]], `${h.sid}/${h.o.id}`);
});
test("座っている絵の人は、足を踏みかえたり、跳ねたり、伸びをしたりしない", () => {
  const TATSU = ["fumikae", "haneru", "nobi", "tsuku", "nozoku", "hazumu", "yusuru", "koshi", "kata"];
  for (const h of zenin()) {
    if (!/^mu_.*_(s|z|k)$|^npc_(toumoku|obaba)$/.test(h.art)) continue;
    assert.deepEqual(suruOf(h).filter((n) => TATSU.includes(n)), [], `${h.sid}/${h.o.id}（${h.art}）`);
    assert.ok(KATA[h.q[0]].suwaru, `${h.sid}/${h.o.id}（${h.art}）の型 ${h.q[0]}`);
  }
});
test("肩の絵が体に残っている人は、腕を頭の上まで上げない", () => {
  for (const art of ["pc_sayo", "pc_hayase", "npc_tsugumi"]) for (const n of ["tekazasu", "ase", "tefuru", "maneku"]) assert.ok(!dekiru(n, art), `${art} の ${n}`);
  assert.ok(dekiru("tekazasu", "npc_fisher") && dekiru("koshite", "pc_sayo"));
});

test("話しかけた時も、話が終わってふだんの動きに戻る時も、形が飛ばない", () => {
  wasureHigoro();
  const FL = {}, iu = { kind: "say", who: "漁師のおやじ", text: "おう。沖がへんだ。", iro: "困", shown: 99, full: true };
  let t = 1000, mae = null, toki = "";
  const koma = (view, busy) => {
    susumuHigoro({ scene: PORT, flags: FL, x: 800, t, dt: DT, mado: [-1e5, 1e5], hanashi: busy, hanasu: new Set(busy ? ["fisher"] : []) });
    susumuMiburi(view, t, busy, true, 800);
    koreha("npc_fisher", "fisher@640", 640);
    const v = { ...(miburiOf("npc_fisher", "fisher@640") || KARA) };
    if (mae) for (const [k, g] of [["kubi", 3], ["mune", 3], ["ue", 13], ["ta", 13], ["uy", 0.02], ["kata", 0.01], ["sy", 0.02]]) assert.ok(Math.abs(v[k] - mae[k]) < g, `${toki} ${t.toFixed(2)}秒 ${k} が ${mae[k].toFixed(3)}→${v[k].toFixed(3)}`);
    mae = v;
    t += DT;
  };
  for (let i = 0; i < 40; i++) {
    toki = `${i}回目のふだん`;
    for (let n = 0; n < 130 + ((i * 37) % 210); n++) koma(null, false);
    toki = `${i}回目の話`;
    for (let n = 0; n < 50 + ((i * 53) % 90); n++) koma(iu, true);
  }
});

test("台本の動きで歩いている人は、話が終わったあとでも、手や体を使わない", () => {
  wasureHigoro();
  let hi = 0, t = mawasu(PORT, {}, 800, 14, { f: () => (hi = Math.max(hi, Math.abs(higoroPose("fisher@640").ue))) });
  assert.ok(hi > 20); // ふだんは、腕を使っている
  t = mawasu(PORT, {}, 800, 0.8, { t0: t, ugo: new Map([["fisher", {}]]) });
  mawasu(PORT, {}, 800, 12, { t0: t, ugo: new Map([["fisher", {}]]), f: () => { const v = higoroPose("fisher@640"); for (const k of ["ue", "ta", "kubi", "mune"]) assert.ok(Math.abs(v[k]) < 1.5, `${k} ${v[k]}`); } });
});
