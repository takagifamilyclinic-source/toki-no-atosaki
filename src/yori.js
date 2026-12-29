// 話の山場で、カメラがゆっくり寄る。台本の命令 ["yori", だれ, 倍, 秒] で寄り、["hiku", 秒] か、話の終わりで、元へ引く。
// ["hiku", 秒, だれ, 倍] は、はじめから寄った所に置いて、そこから引く（着いた土地が、ひらけて見えてくる）。
// ここは計算だけ。画面を広げて置くのは main.js、遠い景色と近い物で大きさの変わり方を変えるのは relief.js。
//   画面の点 ＝ (ox, oy) ＋ S × 寄る前の画面の点。人の足もと（せりふの窓の上のはし）の高さは動かさないので、寄っても、足が窓に隠れない
import { OX } from "./haba.js";

const W = 1280, H = 720;
export const ASHI = 512; // 動かない高さ
const NAKA = 700; // 見せたい人を、このあたりへ（左下に大きな顔が出るので、まん中より少し右）
const OU = 0.7; // 見せたい人が動いた時に、付いていく遅れ（秒）

const hasami = (v, a, b) => Math.max(a, Math.min(b, v));
const MOTO = { S: 1, ox: 0, oy: 0 }; // いつもの画面
const TOMARU = { S: 1, f: 0, fy: ASHI, v: { S: 0, ox: 0, oy: 0 } };

export function createYori() {
  let moto = TOMARU; // 動きだした時の大きさ S と、動かない点（f 場面の x、fy 画面の y）と、その時の速さ v
  let saki = null; // めざす所 { bai, x 場面の居場所を返す関数, X いま見ている居場所, y }
  let t = 0, sec = 1;
  let mieta = { cam: 0, up: 0 }; // さいごに見えていた画面
  const Y = {};
  const keisan = (cam, up, t) => {
    // 動きだしの速さを引きつぎ、ゆっくり止まる
    const u = hasami(t / sec, 0, 1), k1 = u * u * (3 - 2 * u), k0 = 1 - k1, kv = u * (1 - u) ** 2 * sec;
    const S1 = saki ? saki.bai : 1, S = moto.S * k0 + S1 * k1 + moto.v.S * kv;
    if (S <= 1 + 1e-9) return { ...MOTO };
    let x1 = 0, y1 = 0;
    if (saki) {
      x1 = NAKA - S1 * (saki.X === null ? W / 2 : saki.X - cam);
      x1 = hasami(x1, (W + OX) * (1 - S1), OX * (S1 - 1));
      y1 = ASHI * (1 - S1);
      if (saki.y !== null) y1 = hasami(H * 0.36 - S1 * (saki.y - up), H * (1 - S1), y1); // 足もとの物は、上へ持ってくる。人が窓に沈むほうへは、動かさない
    }
    const ox = (moto.f - cam) * (1 - moto.S) * k0 + x1 * k1 + moto.v.ox * kv, oy = moto.fy * (1 - moto.S) * k0 + y1 * k1 + moto.v.oy * kv;
    return { S, ox: hasami(ox, (W + OX) * (1 - S), OX * (S - 1)), oy: hasami(oy, H * (1 - S), 0) }; // 絵の外が見えない所で止める
  };
  // cam＝画面のまん中の枠の左のはしが、場面のどこか。up＝話のあいだ、場面を上へずらしている長さ
  Y.ima = (cam, up = 0) => {
    mieta = { cam, up };
    return keisan(cam, up, t);
  };
  // いま見えているままの所と速さから、動きなおす
  const kara = () => {
    const { cam, up } = mieta, q = keisan(cam, up, t), p = keisan(cam, up, t - 0.01), v = {};
    for (const k of ["S", "ox", "oy"]) v[k] = t > 0 && t < sec ? (q[k] - p[k]) / 0.01 : 0;
    moto = q.S > 1 ? { S: q.S, f: cam + q.ox / (1 - q.S), fy: q.oy / (1 - q.S), v } : TOMARU;
    t = 0;
  };
  Y.yoru = ({ x, bai = 1.2, sec: s = 6, y = null }) => {
    kara();
    saki = { bai, x, X: x(), y };
    sec = s;
  };
  // すぐに、寄った所へ置く
  Y.oku = ({ x, bai = 1.3, y = null }) => {
    Y.yame();
    saki = { bai, x, X: x(), y };
    t = sec;
  };
  Y.hiku = (s = 1.6) => {
    if (!saki) return;
    kara();
    saki = null;
    sec = s;
  };
  Y.yame = () => {
    moto = TOMARU;
    saki = null;
    t = 0;
  };
  Y.susumu = (dt) => {
    t = Math.min(sec, t + dt);
    if (!saki) return;
    const x = saki.x();
    if (x === null) return;
    saki.X = saki.X === null ? x : saki.X + (x - saki.X) * (1 - Math.exp(-dt / OU));
  };
  return Y;
}
