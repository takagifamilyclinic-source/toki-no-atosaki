// 町の人の、ふだんの動き。話していない時に、その人らしい仕事やしぐさをする。主人公が近づくと、手を止めてこちらを向く。
// ここは計算だけ。形（miburi.js の KARA）を渡すと、hito.js と karada.js が、骨で曲げて描く。だれが何をするかは data/higoro.js。
import { BASHO, FUDAN, NASHI } from "./data/higoro.js";
import { udeOf } from "./data/hone_hito.js";
import { NPC_ART } from "./data/npc.js";
import { chikazuku, hitoNa, KARA, newMi, setFudan, tsunagu as T } from "./miburi.js";
import { isHush, setIbasho, visibleHito, visibleObjs } from "./scene.js";

const TAU = Math.PI * 2;
const yama = (u, at, sec) => (u > at && u < at + sec ? Math.sin((Math.PI * (u - at)) / sec) : 0); // 1つの山
const tobu = (u, at, sec, h) => h * yama(u, at, sec); // 跳ねる
const furu = (u, at, sec, hz) => (u > at && u < at + sec ? Math.sin((u - at) * TAU * hz) * Math.sqrt(yama(u, at, sec)) : 0); // ゆらす

// ---- 1つ1つのしぐさ：[長さ（秒）, 形(u)] ----
export const S = {
  // だれでも
  chira: [2.6, (u) => ({ kubi: T([[0, 0], [0.3, 6], [1.1, 6], [1.45, -4], [2.1, -4], [2.6, 0]], u), kx: T([[0, 0], [0.3, 0.008], [1.1, 0.008], [1.45, -0.01], [2.1, -0.01], [2.6, 0]], u) })], // ちらっと、まわりを見る
  fumikae: [1.5, (u) => ({ n1: 0.16 * yama(u, 0.1, 0.42), a1: 5 * yama(u, 0.1, 0.42), n2: 0.16 * yama(u, 0.72, 0.42), a2: -5 * yama(u, 0.72, 0.42), lean: 0.016 * furu(u, 0, 1.4, 0.72), kata: 0.006 * yama(u, 0.2, 1), sy: -0.012 * (yama(u, 0.42, 0.24) + yama(u, 1.04, 0.24)) })], // 足を踏みかえる
  kata: [1.9, (u) => ({ kata: T([[0, 0], [0.35, -0.022], [0.7, -0.02], [0.95, 0.016], [1.4, 0.006], [1.9, 0]], u), kubi: T([[0, 0], [0.4, -6], [0.95, 7], [1.4, 2], [1.9, 0]], u), ue: T([[0, 0], [0.4, -26], [0.95, 30], [1.4, 6], [1.9, 0]], u), ta: T([[0, 0], [0.4, 30], [0.95, 18], [1.9, 0]], u) })], // 肩を回す
  nobi: [3, (u) => ({ sy: T([[0, 0], [0.7, 0.04], [1.7, 0.044], [2.05, -0.026], [2.5, 0.004], [3, 0]], u), ude: T([[0, 0], [0.7, 36], [1.7, 40], [2.05, 4], [3, 0]], u), kubi: T([[0, 0], [0.7, 11], [1.7, 13], [2.05, -6], [2.6, 0]], u), kata: T([[0, 0], [0.7, -0.014], [1.7, -0.016], [2.05, 0.018], [3, 0]], u), lean: T([[0, 0], [0.7, 0.02], [1.7, 0.024], [2.1, -0.008], [3, 0]], u) })], // のびをする
  akubi: [2.6, (u) => ({ kubi: T([[0, 0], [0.8, 11], [1.6, 12], [2, -5], [2.6, 0]], u) + 1.2 * furu(u, 0.8, 0.8, 6), sy: T([[0, 0], [0.8, 0.018], [1.6, 0.02], [2, -0.012], [2.6, 0]], u), kata: T([[0, 0], [0.8, -0.012], [2, 0.012], [2.6, 0]], u) })], // あくび
  unazuku: [1.3, (u) => ({ kubi: -9 * (yama(u, 0.05, 0.42) + 0.8 * yama(u, 0.56, 0.44)) })],
  miageru: [2.9, (u) => ({ kubi: T([[0, 0], [0.5, 12], [2.1, 12], [2.9, 0]], u), lean: T([[0, 0], [0.5, 0.018], [2.1, 0.018], [2.9, 0]], u), mune: T([[0, 0], [0.5, 2], [2.1, 2], [2.9, 0]], u) })], // 空を見る
  miorosu: [2.3, (u) => ({ kubi: T([[0, 0], [0.4, -13], [1.6, -13], [2.3, 0]], u), mune: T([[0, 0], [0.45, -4], [1.6, -4], [2.3, 0]], u) })], // 足もとを見る
  kashigeru: [2.2, (u) => ({ kubi: T([[0, 0], [0.35, 9], [1.3, 9], [1.7, -3], [2.2, 0]], u), kx: T([[0, 0], [0.35, 0.014], [1.3, 0.014], [2.2, 0]], u) })], // 首をかしげる
  // 近づいた時
  eshaku: [1.2, (u) => ({ kubi: T([[0, 0], [0.18, 4], [0.5, -11], [0.75, -10], [1.2, 0]], u), mune: T([[0, 0], [0.5, -4], [0.75, -4], [1.2, 0]], u) })], // 会釈
  rei: [1.5, (u) => ({ kubi: T([[0, 0], [0.16, 3], [0.5, -10], [0.9, -10], [1.5, 0]], u), mune: T([[0, 0], [0.5, -12], [0.9, -12], [1.5, 0]], u) })], // 客に頭を下げる
  tadasu: [1.4, (u) => ({ sy: T([[0, 0], [0.14, -0.014], [0.34, 0.022], [1, 0.02], [1.4, 0]], u), kubi: T([[0, 0], [0.3, 5], [1, 4], [1.4, 0]], u), kata: T([[0, 0], [0.3, -0.008], [1.4, 0]], u) })], // 姿勢を正す
  tobitsuku: [1.1, (u) => ({ y: tobu(u, 0.06, 0.3, 0.07) + tobu(u, 0.42, 0.26, 0.045), ude: T([[0, 0], [0.16, 30], [0.5, 22], [1.1, 0]], u), kubi: T([[0, 0], [0.16, 8], [0.7, 5], [1.1, 0]], u), sy: T([[0, 0], [0.05, -0.05], [0.16, 0.03], [0.39, -0.045], [0.5, 0.02], [0.72, -0.03], [0.9, 0]], u) })], // うれしくて跳ねる
  tefuru: [2.3, (u) => ({ ue: T([[0, 0], [0.3, -108], [1.85, -106], [2.3, 0]], u), ta: T([[0, 0], [0.3, -58], [1.85, -56], [2.3, 0]], u) + 27 * furu(u, 0.28, 1.6, 2.5), kubi: T([[0, 0], [0.3, 6], [1.8, 6], [2.3, 0]], u), lean: 0.012 * furu(u, 0.2, 1.7, 1.25) })], // 手をふる
  // 手前の腕を使う
  tekazasu: [3.9, (u) => ({ ue: T([[0, 0], [0.6, 172], [3.1, 172], [3.8, 0]], u), ta: T([[0, 0], [0.25, 30], [0.65, -55], [3.1, -55], [3.4, 20], [3.8, 0]], u), uy: T([[0, 0], [0.15, 0], [0.6, -0.09], [3.1, -0.09], [3.6, 0]], u), kubi: T([[0, 0], [0.65, 3], [1.8, 6], [3.1, 3], [3.9, 0]], u), kx: T([[0, 0], [0.7, -0.008], [1.9, 0.008], [3.1, -0.006], [3.9, 0]], u), sy: T([[0, 0], [0.7, 0.012], [3.1, 0.012], [3.7, 0]], u) })], // 手をかざして、遠くを見る
  ase: [2.8, (u) => ({ ue: T([[0, 0], [0.5, 166], [1.05, 172], [1.5, 164], [2, 172], [2.7, 0]], u), ta: T([[0, 0], [0.2, 30], [0.5, -34], [1.05, -62], [1.5, -34], [2, -60], [2.25, 20], [2.7, 0]], u), uy: T([[0, 0], [0.15, 0], [0.5, -0.09], [2, -0.09], [2.5, 0]], u), kubi: T([[0, 0], [0.5, -6], [1.05, 2], [1.5, -5], [2, 2], [2.8, 0]], u), kata: T([[0, 0], [2.1, 0], [2.4, 0.012], [2.8, 0]], u) })], // ひたいの汗をふく
  kangaeru: [3.4, (u) => ({ ue: T([[0, 0], [0.5, 60], [2.7, 60], [3.3, 0]], u), ta: T([[0, 0], [0.5, 108], [2.7, 107], [3.3, 0]], u), uy: T([[0, 0], [0.5, -0.02], [2.7, -0.02], [3.3, 0]], u), kubi: T([[0, 0], [0.5, -6], [1.4, -6], [1.8, 3], [2.7, 2], [3.4, 0]], u) })], // あごに手を当てる
  koshite: [4.4, (u) => ({ ue: T([[0, 0], [0.45, -30], [3.8, -30], [4.3, 0]], u), ta: T([[0, 0], [0.45, 95], [3.8, 95], [4.3, 0]], u), kubi: T([[0, 0], [0.6, 4], [1.6, 4], [2, -4], [3, -3], [3.4, 2], [4.4, 0]], u), kx: T([[0, 0], [0.6, 0.006], [1.6, 0.006], [2, -0.008], [3, -0.008], [4.4, 0]], u), sy: T([[0, 0], [0.5, 0.012], [3.8, 0.01], [4.4, 0]], u), lean: T([[0, 0], [0.5, 0.01], [3.8, 0.01], [4.4, 0]], u) })], // 腰に手を当てる
  tataku: [2.4, (u) => ({ ue: T([[0, 0], [0.35, -34], [1.9, -32], [2.4, 0]], u), ta: T([[0, 0], [0.35, 26], [1.9, 24], [2.4, 0]], u) + 13 * furu(u, 0.4, 1.4, 2.9), mune: T([[0, 0], [0.4, 5], [1.9, 5], [2.4, 0]], u), kubi: T([[0, 0], [0.4, 4], [1.9, 5], [2.4, 0]], u) })], // 腰をたたく
  kubifuri: [1.8, (u) => ({ kx: 0.017 * furu(u, 0.15, 1.3, 1.7), kubi: T([[0, 0], [0.2, -4], [1.4, -4], [1.8, 0]], u) })], // 首を横にふる
  tameiki: [2.8, (u) => ({ sy: T([[0, 0], [0.8, 0.02], [1.1, 0.021], [1.9, -0.014], [2.8, 0]], u), kata: T([[0, 0], [0.8, -0.012], [1.1, -0.012], [1.8, 0.016], [2.8, 0]], u), kubi: T([[0, 0], [0.8, 5], [1.1, 5], [1.8, -8], [2.8, 0]], u) })], // ためいき
  mimawasu: [4.4, (u) => ({ kubi: T([[0, 0], [0.6, -7], [1.6, -7], [2.3, 9], [3.6, 9], [4.4, 0]], u), kx: T([[0, 0], [0.6, -0.016], [1.6, -0.016], [2.3, 0.016], [3.6, 0.016], [4.4, 0]], u), lean: T([[0, 0], [0.6, -0.022], [1.6, -0.022], [2.3, 0.024], [3.6, 0.024], [4.4, 0]], u) })], // ゆっくり、見まわす
  kumikae: [2.4, (u) => ({ kata: T([[0, 0], [0.45, -0.026], [0.95, -0.022], [1.25, 0.014], [2.4, 0]], u), mune: T([[0, 0], [0.45, 7], [0.95, 6], [1.25, -4], [1.8, -1], [2.4, 0]], u), kubi: T([[0, 0], [0.45, 6], [0.95, 5], [1.25, -6], [1.8, -2], [2.4, 0]], u), sy: T([[0, 0], [0.45, 0.028], [0.95, 0.025], [1.25, -0.018], [2.4, 0]], u) })], // 大きく息をして、腕を組みなおす
  ashitsuki: [2.1, (u) => { const w = yama(u, 0.3, 0.22) + yama(u, 0.62, 0.22) + yama(u, 0.94, 0.22) + yama(u, 1.26, 0.22); return { n1: 0.12 * w, a1: 4 * w, sy: -0.008 * w, kubi: T([[0, 0], [0.3, -6], [1.5, -6], [2.1, 0]], u), lean: T([[0, 0], [0.3, -0.014], [1.5, -0.014], [2.1, 0]], u) }; }], // つま先で、地面をたたく
  // 持っている物を使う
  hikari: [4.4, (u) => ({ ue: T([[0, 0], [0.75, 66], [3.4, 64], [4.2, 0]], u), ta: T([[0, 0], [0.75, 30], [3.4, 30], [4.2, 0]], u) + 2.5 * furu(u, 0.8, 2.5, 0.8), kubi: T([[0, 0], [0.8, -8], [2, -8], [2.5, -4], [3.4, -7], [4.4, 0]], u), kx: T([[0, 0], [0.8, -0.008], [3.4, -0.008], [4.2, 0]], u) })], // 灯を上げて、火を見る
  tokkuri: [3.9, (u) => ({ ta: T([[0, 0], [0.4, 22], [2, 22], [2.4, 14], [3.2, 14], [3.9, 0]], u) + 7 * furu(u, 0.55, 1.2, 3.1), ty: T([[0, 0], [0.4, -0.016], [2, -0.016], [3.9, 0]], u), kubi: T([[0, 0], [0.5, -7], [1.8, -8], [2.3, 5], [3.1, 6], [3.9, 0]], u), kx: T([[0, 0], [0.5, -0.01], [1.8, -0.01], [2.3, 0], [3.9, 0]], u) })], // とっくりをふって、残りを聞く
  ageru: [1.8, (u) => ({ ta: T([[0, 0], [0.3, 27], [1.1, 25], [1.8, 0]], u), ty: T([[0, 0], [0.3, -0.03], [1.1, -0.028], [1.8, 0]], u), kubi: T([[0, 0], [0.3, 6], [0.7, -4], [1.1, 3], [1.8, 0]], u) })], // やあ、と持ち上げる
  kai: [5, (u) => ({ ue: T([[0, 0], [0.7, -128], [4, -128], [4.8, 0]], u), ta: T([[0, 0], [0.4, -10], [0.8, -96], [4, -96], [4.5, -10], [4.8, 0]], u), kubi: T([[0, 0], [0.8, 8], [2.2, 9], [2.6, 5], [3.2, 9], [4, 8], [5, 0]], u), lean: 0.01 * furu(u, 0.9, 3, 0.5) })], // 貝を耳に当てる
  tsuchifuri: [3.4, (u) => ({ ta: T([[0, 0], [0.5, 88], [1.5, 90], [1.75, 66], [1.95, 88], [2.15, 66], [2.35, 86], [3.3, 0]], u), kubi: T([[0, 0], [0.5, -6], [1.5, -8], [2.4, -5], [3.4, 0]], u) })], // 木槌の頭を見て、手の中ではずませる
  tsuku: [1.9, (u) => ({ y: 0.012 * yama(u, 0.15, 0.3) + 0.01 * yama(u, 0.7, 0.28), sy: -0.014 * (yama(u, 0.42, 0.2) + yama(u, 0.95, 0.2)), kubi: T([[0, 0], [0.2, 4], [0.45, -5], [0.75, 2], [1, -5], [1.9, 0]], u) })], // 杖で、地面をつく
  // 店の人
  soroeru: [3.2, (u) => ({ mune: T([[0, 0], [0.4, -9], [2.4, -8], [3.2, 0]], u), kubi: T([[0, 0], [0.4, -7], [1.3, -4], [1.6, -8], [2.4, -6], [3.2, 0]], u), ue: T([[0, 0], [0.45, 42], [0.85, 24], [1.25, 54], [1.7, 30], [2.1, 46], [2.7, 0]], u), ta: T([[0, 0], [0.45, 34], [0.85, 58], [1.25, 22], [1.7, 60], [2.1, 30], [2.7, 0]], u), x: T([[0, 0], [0.4, -0.018], [2.4, -0.018], [3.2, 0]], u) })], // 品をそろえる
  kazoeru: [2.6, (u) => ({ kubi: T([[0, 0], [0.2, -4], [2.2, -4], [2.6, 0]], u) - 5 * Math.max(0, furu(u, 0.2, 2, 1.9)), ue: T([[0, 0], [0.3, 34], [2.2, 40], [2.6, 0]], u), ta: T([[0, 0], [0.3, 62], [2.2, 58], [2.6, 0]], u) - 15 * Math.max(0, furu(u, 0.3, 1.9, 1.9)), kx: T([[0, 0], [0.3, 0.012], [2.2, -0.014], [2.6, 0]], u) })], // 指で、品を数える
  maneku: [2.3, (u) => ({ ue: T([[0, 0], [0.3, 72], [1.8, 70], [2.3, 0]], u), ta: T([[0, 0], [0.3, 26], [1.8, 24], [2.3, 0]], u) + 28 * furu(u, 0.3, 1.5, 2.2), kubi: T([[0, 0], [0.25, 6], [1.7, 5], [2.3, 0]], u), lean: T([[0, 0], [0.3, 0.014], [1.7, 0.014], [2.3, 0]], u) })], // 手まねき
  // 見張り
  furikaeru: [1.6, (u) => ({ kubi: T([[0, 0], [0.25, -5], [0.6, 6], [1.2, 4], [1.6, 0]], u), sy: T([[0, 0], [0.25, -0.012], [0.5, 0.012], [1.6, 0]], u) })],
  // 子ども
  haneru: [1.5, (u) => ({ y: tobu(u, 0.1, 0.3, 0.085) + tobu(u, 0.48, 0.3, 0.085) + tobu(u, 0.86, 0.26, 0.05), ude: T([[0, 0], [0.22, 26], [0.45, 10], [0.62, 26], [0.84, 10], [1, 20], [1.5, 0]], u), sy: T([[0, 0], [0.08, -0.055], [0.2, 0.03], [0.44, -0.055], [0.58, 0.03], [0.82, -0.05], [0.95, 0.02], [1.16, -0.03], [1.4, 0]], u), kubi: T([[0, 0], [0.25, 6], [1.1, 5], [1.5, 0]], u) })],
  yureru: [2.8, (u) => ({ lean: 0.034 * furu(u, 0, 2.8, 0.72), kubi: 7 * furu(u, 0.06, 2.74, 0.72), ude: T([[0, 0], [0.4, 14], [2.3, 14], [2.8, 0]], u) + 6 * furu(u, 0, 2.8, 1.44) })], // 体をゆらす
  nozoku: [2.7, (u) => ({ sy: T([[0, 0], [0.35, -0.085], [2.1, -0.08], [2.7, 0]], u), mune: T([[0, 0], [0.4, -8], [2.1, -8], [2.7, 0]], u), kubi: T([[0, 0], [0.4, -12], [1.2, -8], [1.5, -13], [2.1, -12], [2.7, 0]], u), ude: T([[0, 0], [0.4, 12], [2.1, 12], [2.7, 0]], u) })], // かがんで、足もとをのぞきこむ
  hazumu: [1.4, (u) => ({ kata: 0.014 * furu(u, 0, 1.4, 2.6), kubi: T([[0, 0], [0.2, -5], [1.1, -3], [1.4, 0]], u), sy: 0.012 * furu(u, 0, 1.4, 2.6), lean: T([[0, 0], [0.2, -0.02], [1.1, -0.02], [1.4, 0]], u) })], // 走ったあとの、息
  // 年寄り
  koshi: [3.2, (u) => ({ mune: T([[0, 0], [0.8, 7], [1.9, 8], [2.4, -2], [3.2, 0]], u), kubi: T([[0, 0], [0.8, 7], [1.9, 8], [2.4, -3], [3.2, 0]], u), kata: T([[0, 0], [0.8, -0.01], [1.9, -0.01], [2.4, 0.01], [3.2, 0]], u) })], // 腰をのばす
  seki: [1.6, (u) => ({ mune: -6 * (yama(u, 0.1, 0.3) + yama(u, 0.45, 0.3) + 0.6 * yama(u, 0.85, 0.35)), kubi: T([[0, 0], [0.15, -8], [1.1, -7], [1.6, 0]], u), kata: -0.01 * (yama(u, 0.1, 0.3) + yama(u, 0.45, 0.3)) })],
  // 荷をかつぐ人
  yusuru: [1.5, (u) => ({ sy: T([[0, 0], [0.2, -0.045], [0.4, 0.03], [0.62, -0.016], [0.9, 0]], u), y: tobu(u, 0.26, 0.2, 0.018), kata: T([[0, 0], [0.2, 0.012], [0.4, -0.016], [0.9, 0]], u), kubi: T([[0, 0], [0.2, -5], [0.45, 4], [1, 0]], u), lean: T([[0, 0], [0.2, -0.02], [0.45, 0.012], [1, 0]], u) })], // 荷をゆすり上げる
  yobu: [2, (u) => ({ kubi: T([[0, 0], [0.25, -4], [0.5, 10], [1.3, 9], [2, 0]], u), sy: T([[0, 0], [0.25, -0.014], [0.5, 0.022], [1.3, 0.016], [2, 0]], u) + 0.004 * furu(u, 0.5, 0.9, 7), lean: T([[0, 0], [0.5, 0.012], [1.3, 0.012], [2, 0]], u), ude: T([[0, 0], [0.5, 12], [1.3, 10], [2, 0]], u) })], // 売り声
};

// ---- 手を動かしつづける仕事：形(w)。w＝仕事をしている秒 ----
// 網を繕う：針を網へ通し、糸を引き上げる。5回に1回、網を持ち上げて見る
function tsukuroi(w) {
  const C = 3.7, n = Math.floor(w / C), u = w - n * C;
  if (n % 5 === 4) return { ua: T([[0, 0], [0.7, 26], [2.6, 28], [3.7, 0]], u), uy: T([[0, 0], [0.7, -0.03], [2.6, -0.03], [3.7, 0]], u), kubi: T([[0, -4], [0.7, 5], [1.6, 7], [2, 1], [2.6, 5], [3.7, -4]], u), ta: T([[0, 0], [0.7, -9], [2.6, -9], [3.7, 0]], u), mune: T([[0, 0], [0.7, 2], [2.6, 2], [3.7, 0]], u) };
  return {
    ta: T([[0, 0], [0.4, -13], [0.7, -16], [1.25, 32], [1.5, 27], [1.75, 36], [2.4, 7], [3, -5], [3.7, 0]], u),
    tx: T([[0, 0], [0.4, -0.045], [0.7, -0.06], [1.25, -0.004], [2.4, 0], [3.2, -0.02], [3.7, 0]], u),
    ty: T([[0, 0], [0.4, 0.012], [0.7, 0.018], [1.25, -0.03], [1.75, -0.036], [2.4, 0], [3.7, 0]], u),
    ua: T([[0, 0], [0.5, 5], [0.75, -4], [1.25, 7], [1.75, 9], [2.4, 0], [3.7, 0]], u),
    kubi: T([[0, -4], [0.5, -9], [1.25, -1], [1.75, 1], [2.5, -5], [3.7, -4]], u),
    mune: T([[0, 0], [0.6, -3], [1.4, 1], [2.4, 0], [3.7, 0]], u),
  };
}

// 紐を編む：両手を交互に回し、ときどき引きしめる
function amu(w) {
  const C = 6.4, u = w % C, f = u < 4.6 ? 1 : T([[4.6, 1], [4.9, 0], [6, 0], [6.4, 1]], u), a = w * TAU * 0.82, h = T([[0, 0], [4.7, 0], [5.05, 0.016], [5.3, 0.012], [5.5, 0.017], [6, 0.006], [6.4, 0]], u);
  return { tx: 0.0075 * f * Math.sin(a) + h, ty: 0.0075 * f * Math.cos(a), ux: -0.0075 * f * Math.sin(a + 0.7) - h, uy: -0.0075 * f * Math.cos(a + 0.7), ta: 2 * f * Math.sin(a + 0.4), ua: -2 * f * Math.sin(a), kubi: T([[0, -3], [4.6, -3], [5.1, 2], [5.9, 3], [6.4, -3]], u) + 0.8 * Math.sin(a * 0.5) };
}
// 帳面に書く：1行ずつ書き、顔を上げて、かぞえる
function kaku(w) {
  const C = 6.6, u = w % C, e = u > 0.2 && u < 4.2 ? Math.min(1, (u - 0.2) * 4, (4.2 - u) * 4) : 0, g = (u % 1.35) / 1.35; // e＝書いている
  return { tx: T([[0, 0.008], [0.2, 0.008], [4.2, -0.016], [4.6, -0.006], [6.2, 0.006], [6.6, 0.008]], u) + e * (0.0022 * Math.sin(w * TAU * 3.4) + 0.002 * g), ty: T([[0, 0], [0.2, 0.002], [4.2, 0.002], [4.6, -0.014], [6, -0.014], [6.6, 0]], u) + e * 0.0034 * Math.sin(w * TAU * 3.4 + 1.3), ta: e * 1.6 * Math.sin(w * TAU * 1.7), kubi: T([[0, -5], [4.1, -6], [4.6, 5], [5.1, 3], [5.5, 6], [6, 5], [6.6, -5]], u), kx: T([[0, 0], [4.2, -0.004], [4.7, 0.006], [5.3, -0.004], [6, 0.006], [6.6, 0]], u) };
}
// 紙の舟を、波にのせるように動かす
function fune(w) {
  const C = 11, u = w % C, h = T([[0, 0], [7, 0], [7.8, 1], [9.6, 1], [10.6, 0], [11, 0]], u), a = w * 1.75;
  return { ty: -0.012 + 0.011 * Math.sin(a) * (1 - 0.6 * h) - 0.026 * h, tx: 0.007 * Math.sin(w * 0.8), ta: 5.5 * Math.sin(a + 1.2) * (1 - 0.5 * h), kubi: -5 + 1.6 * Math.sin(a - 0.5) + 5 * h, lean: 0.006 * Math.sin(w * 0.8), sy: 0.01 * h };
}
// 縄の先の錘をゆらし、ときどき引き上げて見る
function hakaru(w) {
  const C = 10.5, u = w % C, h = T([[0, 0], [6.6, 0], [7.5, 1], [9, 1], [10, 0], [10.5, 0]], u);
  return { ta: 3.6 * Math.sin(w * 2.3) * (1 - 0.55 * h) * (0.7 + 0.3 * Math.sin(w * 0.45)), ty: -0.03 * h, kubi: T([[0, -3], [2.4, -6], [4.4, 1], [6.6, -4], [7.6, -10], [9, -10], [10.2, -3], [10.5, -3]], u) };
}
// 筆を立てて、見くらべる
function egaku(w) {
  const C = 8, u = w % C;
  return { ta: T([[0, 0], [0.8, 7], [2.6, 7], [3.2, -4], [6.6, -3], [8, 0]], u) + (u > 3.3 && u < 6.5 ? 2.4 * Math.sin((u - 3.3) * 5.2) * yama(u, 3.3, 3.2) : 0), ty: T([[0, 0], [0.8, -0.012], [2.6, -0.012], [3.2, 0.002], [8, 0]], u), kubi: T([[0, 0], [0.7, 6], [2.6, 5], [3.3, -7], [6.4, -7], [8, 0]], u) };
}

// ---- 型：ma＝しぐさの間（秒）、suru＝するしぐさ、shigoto＝つづける仕事、kizuku＝近づいた時、wakare＝離れていく時、soto＝見る側を変える間 ----
export const KATA = {
  tatsu: { ma: [1.4, 3.8], suru: ["chira", "fumikae", "koshite", "kata", "miageru", "kangaeru", "unazuku", "chira", "fumikae"], kizuku: "eshaku" },
  mise: { ma: [0.6, 2.2], suru: ["soroeru", "kazoeru", "maneku", "soroeru", "koshite", "chira", "ase", "fumikae"], kizuku: "rei", wakare: "rei" },
  uru: { ma: [1, 3], suru: ["yobu", "yusuru", "chira", "yobu", "fumikae", "unazuku"], kizuku: "rei", wakare: "eshaku" },
  umi: { ma: [0.8, 2.6], suru: ["tekazasu", "kata", "koshite", "nobi", "tekazasu", "ase", "chira", "tataku", "koshite", "kangaeru", "fumikae"], kizuku: "eshaku" },
  yomu: { ma: [1.2, 3], suru: ["miorosu", "kangaeru", "miorosu", "koshite", "kashigeru", "chira", "fumikae"], kizuku: "tobitsuku" },
  kaji: { ma: [1.2, 3.4], suru: ["soroeru", "koshite", "kazoeru", "soroeru", "unazuku", "chira", "ase", "fumikae", "tataku"], kizuku: "eshaku" },
  tomori: { ma: [1.4, 3.6], suru: ["hikari", "chira", "fumikae", "hikari", "miageru", "unazuku"], kizuku: "unazuku" },
  katsugu: { ma: [1.6, 4], suru: ["yusuru", "yobu", "chira", "fumikae", "yusuru", "miageru"], kizuku: "eshaku", wakare: "unazuku" },
  ninau: { ma: [1, 3], suru: ["ase", "yusuru", "chira", "koshite", "yusuru", "fumikae"], kizuku: "tadasu" },
  miharu: { ma: [1.4, 4], suru: ["fumikae", "mimawasu", "tadasu", "chira", "kata", "akubi"], kizuku: "tadasu", soto: [4.5, 9] },
  shigoto: { ma: [1.4, 3.8], suru: ["kata", "koshite", "nobi", "miorosu", "chira", "fumikae"], kizuku: "tadasu" },
  udegumi: { ma: [1.2, 3.4], suru: ["mimawasu", "kumikae", "unazuku", "ashitsuki", "miageru", "kubifuri", "mimawasu", "fumikae", "tameiki"], kizuku: "tadasu" },
  tsue: { ma: [1.4, 4], suru: ["tsuku", "mimawasu", "miageru", "tsuku", "unazuku", "seki", "tameiki"], kizuku: "eshaku" },
  toshi: { ma: [2.4, 5.5], suru: ["koshi", "seki", "unazuku", "miageru", "chira"], kizuku: "eshaku" },
  shizuka: { ma: [2.2, 5.5], suru: ["miorosu", "chira", "miageru", "tameiki", "mimawasu"], kizuku: "unazuku" },
  hashiru: { ma: [0.2, 0.5], suru: ["haneru", "nozoku", "hazumu", "yureru", "tekazasu", "ase", "koshite"], kizuku: "tobitsuku", wakare: "tefuru", hashiru: true },
  kodomo: { ma: [1.4, 3.6], suru: ["yureru", "haneru", "nozoku", "chira", "koshite", "miageru", "fumikae"], kizuku: "tobitsuku", wakare: "tefuru" },
  matsu: { ma: [2, 5], suru: ["miageru", "yureru", "miageru", "fumikae", "chira", "miorosu"], kizuku: "chira" }, // 何かを待っている子
  kai: { ma: [1.4, 3.6], suru: ["kai", "yureru", "haneru", "kai", "miageru", "chira"], kizuku: "tobitsuku", wakare: "unazuku" },
  taberu: { ma: [1.6, 4], suru: ["unazuku", "miageru", "hazumu", "unazuku", "chira"], kizuku: "unazuku" }, // 両手に、食べる物
  suwaru: { ma: [3, 7], suru: ["miageru", "unazuku", "kashigeru", "miorosu", "chira"], kizuku: "eshaku", suwaru: true },
  // 手を動かしつづける人
  tsukuroi: { ma: [16, 26], suru: ["koshi", "kata"], shigoto: tsukuroi, kizuku: "eshaku" },
  amu: { ma: [15, 28], suru: ["miageru", "seki"], shigoto: amu, kizuku: "eshaku", suwaru: true },
  kaku: { ma: [20, 34], suru: ["chira", "kata"], shigoto: kaku, kizuku: "tadasu" },
  fune: { ma: [16, 28], suru: ["miageru", "fumikae"], shigoto: fune, kizuku: "tobitsuku" },
  hakaru: { ma: [18, 30], suru: ["seki", "miageru"], shigoto: hakaru, kizuku: "eshaku" },
  egaku: { ma: [18, 30], suru: ["chira", "kashigeru"], shigoto: egaku, kizuku: "eshaku" },
  sakaba: { ma: [1.4, 3.8], suru: ["tokkuri", "chira", "unazuku", "tokkuri", "fumikae", "miageru"], kizuku: "ageru", wakare: "unazuku" },
  tsuchi: { ma: [1.4, 3.6], suru: ["tsuchifuri", "miorosu", "chira", "tsuchifuri", "kata", "fumikae"], kizuku: "tadasu" },
};
// 腕を使うしぐさ：腕を切り分けていない絵では、しない（1＝腰やあごまで、2＝頭の上まで上げる）
const UDE = { koshite: 1, kangaeru: 1, tataku: 1, tekazasu: 2, ase: 2, tefuru: 2, maneku: 2 };
// 物を使うしぐさ：その物を持っている絵の人だけ
const MOTSU = { hikari: /^npc_father(_w)?$/, tokkuri: /^npc_sakaba$/, ageru: /^npc_sakaba$/, kai: /^npc_hiwa$/, tsuchifuri: /^npc_funadaiku$/ };
export const dekiru = (name, art) => (UDE[name] || 0) <= udeOf(art) && (!MOTSU[name] || MOTSU[name].test(art));

// ---- だれが、どの型か ----
const keyOf = (o) => o.id + "@" + (o.x0 ?? o.x);
export function higoroOf(scene, o) {
  const b = BASHO[scene.id];
  const q = b && (b[keyOf(o)] !== undefined ? b[keyOf(o)] : b[o.id]);
  if (q !== undefined) return q && [q[0], q[1] || {}];
  const f = FUDAN[o.id];
  return f ? (o.suwaru && !KATA[f[0]].suwaru ? ["suwaru", {}] : [f[0], f[1] || {}]) : null;
}
export const eOf = (o) => (o.art || NPC_ART[o.id] || "").replace(/^walk_/, "pc_"); // 絵の名（仲間になる人は、仲間の絵）
// 動かさない人（別に描いている人・敵・腰かけている人・音の消えた場面の人・表に無い人）
export function higoroNashi(scene, o, flags) {
  return NASHI.has(scene.id) || isHush(scene, flags) || !!o.mise || !!o.koshi || /^foe_/.test(o.art || NPC_ART[o.id] || "foe_") || !higoroOf(scene, o);
}

// ---- いまの場面の人 ----
const H = new Map(); // どの1人か（id@表の居場所） → いまの様子
let ba = null; // どの場面か
let hashiruko = 0; // 走り回る人の数
const KIN = [250, 320]; // これより近づいたら気づく・離れたら、もとの仕事へ
const KAZU = 8; // いちどに動かす人の数
const HAYA = 172; // 走る速さ（1秒に）
const MA = 84; // 走り回る人が、ほかの人や物・出口に近づいてよい所

const taneOf = (k) => { let h = 7; for (let i = 0; i < k.length; i++) h = (h * 31 + k.charCodeAt(i)) % 99991; return h / 997; };
const ran = (e) => { e.n += 1; const v = Math.sin(e.tane * 12.9898 + e.n * 78.233) * 43758.5453; return v - Math.floor(v); };
const aida = (e, [a, b]) => a + (b - a) * ran(e);
export const wasureHigoro = () => { H.clear(); ba = null; hashiruko = 0; };

function atarashii(key, o, [kata, q], t) {
  const art = eOf(o), K = KATA[kata], suru = (q.suru || K.suru).filter((n) => dekiru(n, art));
  const e = { key, id: o.id, kata, K, suru, wakare: K.wakare && (dekiru(K.wakare, art) ? K.wakare : "unazuku"), q, tane: taneOf(key), n: 0, t0: t, m: newMi(), iki: 0, dekita: false, miru: false, w: 0, te: 0, shi: null, shiN: null, kieru: null, yori: [0, 0, t], muki: q.muki || 0, dir: q.muki || 0, chika: false, kizuT: null, kizuA: -99, tome: 0, x: o.x, v: 0, ph: 0, saki: null };
  e.w = ran(e) * 9; // みんなが、同じ所から始めないように
  e.tsugi = t + 0.4 + 2.2 * ran(e);
  e.yasumi = t + 0.5 + 1.2 * ran(e);
  e.yoriT = t + 2 + 4 * ran(e);
  e.sotoT = e.K.soto ? t + aida(e, e.K.soto) : Infinity;
  return e;
}
const hajime = (e, name, t) => { if (name) { if (e.shi) e.kieru = e.shi; e.shi = { f: S[name][1], sec: S[name][0], t0: t, k: 1 }; e.shiN = name; } };
const tasu = (to, o, k = 1) => { for (const n in o) to[n] += o[n] * k; };

// 走り回ってよい所。ほかの人や物・出口には、近づかない（押せなくなるため）
function haniOf(L, exits, o, [a, b]) {
  const x = o.x0 ?? o.x;
  for (const v of [...L, ...exits]) {
    if (v === o) continue;
    if (v.x >= x) b = Math.min(b, v.x - MA);
    else a = Math.max(a, v.x + MA);
  }
  return a < b ? [Math.min(a, x), Math.max(b, x)] : [x, x];
}

function hashiru(e, [lo, hi], t, dt, tomare) {
  if (!tomare && e.saki === null && t >= e.yasumi && hi - lo > 60) { // 遠いほうの端のあたりへ
    const migi = e.x < (lo + hi) / 2, haba = (hi - lo) * 0.3;
    e.saki = migi ? hi - haba * ran(e) ** 2 : lo + haba * ran(e) ** 2;
    if (e.shi) { e.kieru = e.shi; e.shi = null; }
  }
  const d = e.saki === null ? 0 : e.saki - e.x, nokori = Math.abs(d);
  const v = tomare || e.saki === null ? 0 : Math.min(HAYA, Math.sqrt(2 * 620 * nokori) + 8); // 着く前に、ゆるめる
  e.v += Math.max(-1000 * dt, Math.min(560 * dt, v - e.v));
  if (e.v < 0.5 && v === 0) e.v = 0;
  if (e.v > 0) {
    const s = Math.min(e.v * dt, e.saki === null ? 0 : nokori);
    e.x += Math.sign(d) * s;
    e.ph += (s * Math.PI) / 34;
    if (s > 0) e.dir = Math.sign(d);
  }
  if (e.saki !== null && (nokori < 1.5 || (tomare && e.v === 0))) {
    e.saki = null;
    e.v = 0;
    e.yasumi = t + (tomare ? 0.6 : 1.6 + 2.6 * ran(e));
    e.tsugi = t + 0.12;
  }
}
// 走る形。k＝速さ（0〜1）
const hashiriKata = (ph, k) => {
  const s = Math.sin(ph), c = Math.cos(ph);
  return { a1: 31 * k * s, a2: -31 * k * s, n1: 0.24 * k * Math.max(0, c), n2: 0.24 * k * Math.max(0, -c), y: 0.04 * k * Math.abs(s), lean: -0.05 * k, kubi: 4 * k, ude: k * (17 + 13 * s), sy: 0.012 * k * Math.cos(2 * ph) };
};

// 毎コマ呼ぶ。x＝先頭の人の居場所、mado＝画面に入っている所 [左, 右]、hanashi＝話のあいだか、hanasu＝その話に出る人（場面の id か、人の名）、yobu＝押されて、主人公が向かっている人、ugo＝台本の動きで歩いている人（ugoki.js の並び）
const KARA0 = new Set();
export function susumuHigoro({ scene, flags, x, t, dt, mado, hanashi = false, hanasu = KARA0, yobu = null, ugo = null }) {
  if (dt < 0) dt = 0;
  if (ba !== scene.id) { H.clear(); hashiruko = 0; ba = scene.id; }
  if (NASHI.has(scene.id) || isHush(scene, flags)) { H.clear(); hashiruko = 0; return; }
  const O = visibleObjs(scene, flags), L = [], iru = new Set();
  for (const o of [...O, ...visibleHito(scene, flags)]) {
    if ((o.kind && o.kind !== "person") || higoroNashi(scene, o, flags)) continue;
    const key = keyOf(o), q = higoroOf(scene, o);
    let e = H.get(key);
    if (!e || e.kata !== q[0]) H.set(key, (e = atarashii(key, { ...o, x: o.x0 ?? o.x }, q, t)));
    iru.add(key);
    L.push({ o, e, d: Math.abs(e.x - x) });
  }
  for (const k of H.keys()) if (!iru.has(k)) H.delete(k);
  hashiruko = 0;
  L.sort((a, b) => a.d - b.d);
  let kazu = 0;
  for (const { o, e, d } of L) {
    const K = e.K;
    e.miru = e.x > mado[0] && e.x < mado[1] && kazu < KAZU;
    if (e.miru) kazu += 1;
    if (e.miru && (e.dekita || t - e.t0 > 1.5)) e.iki = Math.min(1, e.iki + dt / 0.5); // 骨の絵ができてから、少しずつ動きだす
    const hanasuHito = (hanashi && (hanasu.has(o.id) || hanasu.has(hitoNa(o.art || NPC_ART[o.id])))) || (ugo !== null && ugo.has(o.id));
    // 近づいた・離れた
    const kin = d < KIN[e.chika ? 1 : 0];
    if (kin !== e.chika) { e.chika = kin; e.kizuT = t + 0.12 + 0.3 * ran(e); }
    if (e.kizuT !== null && t >= e.kizuT) {
      e.kizuT = null;
      if (e.chika && !hanashi && t - e.kizuA > 7) { hajime(e, K.kizuku, t); e.kizuA = t; e.tome = t + S[K.kizuku][0]; e.tsugi = e.tome + 1; }
      else if (!e.chika && !hanashi && e.wakare && t - e.kizuA > 2) { hajime(e, e.wakare, t); e.tome = t + S[e.wakare][0]; e.tsugi = e.tome + 0.6; if (K.hashiru) e.yasumi = Math.max(e.yasumi, e.tome); }
    }
    const kochira = hanasuHito || yobu === o.id || (e.chika && e.kizuT === null) || (t < e.tome && !!e.wakare);
    const tomare = hanasuHito || yobu === o.id || t < e.tome;
    // 向き
    if (K.hashiru) {
      hashiruko += 1;
      hashiru(e, haniOf([...O, ...L.filter((v) => v.e !== e && !O.includes(v.o)).map((v) => v.o)], scene.exits || [], o, e.q.x), t, dt, tomare || hanashi || e.chika);
      if (e.v > 0 && e.shi) { e.kieru = e.shi; e.shi = null; }
    }
    if (t >= e.sotoT && !kochira) { e.sotoT = t + aida(e, K.soto); e.muki = -(e.muki || 1); hajime(e, "furikaeru", t); }
    if (e.v === 0) {
      const to = kochira ? (Math.abs(x - e.x) > 14 ? Math.sign(x - e.x) : e.dir) : K.hashiru ? e.dir : e.muki;
      if (to !== e.dir) e.dir = to;
    }
    // しぐさ
    if (e.shi && t - e.shi.t0 >= e.shi.sec) { e.shi = null; e.tsugi = Math.max(e.tsugi, t + aida(e, K.ma)); }
    if (!e.shi && t >= e.tsugi && !hanasuHito && yobu !== o.id && e.v === 0) {
      let n = Math.floor(ran(e) * e.suru.length);
      if (e.suru[n] === e.shiN) n = (n + 1) % e.suru.length; // 同じしぐさは、つづけない
      hajime(e, e.suru[n], t);
    }
    if (e.shi && hanasuHito && (e.shi.k -= dt / 0.25) <= 0) e.shi = null; // 話しかけられたら、やめる
    if (t >= e.yoriT) { e.yori = [yoriOf(e, t), (ran(e) - 0.5) * 2, t]; e.yoriT = t + 3 + 5 * ran(e); }
    // 仕事
    const shigoto = K.shigoto && !tomare && !(e.shi && K.shigoto);
    e.te = Math.max(0, Math.min(1, e.te + (shigoto ? dt / 0.55 : -dt / 0.28)));
    if (shigoto) e.w += dt;
    const to = { ...KARA };
    if (!hanasuHito) { const r = yoriOf(e, t); tasu(to, { lean: 0.009 * r, kx: -0.004 * r, kubi: -1.2 * r }); } // 重心を、ときどき移す
    if (e.te > 0) tasu(to, K.shigoto(e.w), yuruku(e.te));
    if (e.kieru && (e.kieru.k -= dt / 0.22) <= 0) e.kieru = null;
    if (e.kieru) tasu(to, e.kieru.f(Math.min(e.kieru.sec, t - e.kieru.t0)), yuruku(e.kieru.k)); // 前のしぐさは、消しながら
    if (e.shi) tasu(to, e.shi.f(t - e.shi.t0), e.shi.k);
    if (e.v > 0) tasu(to, hashiriKata(e.ph, Math.min(1, e.v / HAYA)));
    const k = e.iki * (e.q.yowa ?? 1);
    if (k < 1) for (const n in to) to[n] *= k;
    chikazuku(e.m, to, dt);
  }
}
const yuruku = (k) => k * k * (3 - 2 * k);
const yoriOf = (e, t) => e.yori[0] + (e.yori[1] - e.yori[0]) * yuruku(Math.min(1, (t - e.yori[2]) / 0.9));

// ---- 描く側から聞く ----
export const higoroPose = (key) => { const e = H.get(key); return e && e.miru ? e.m.v : null; };
export const mukiOf = (key) => { const e = H.get(key); return e ? e.dir : 0; }; // いま向いている側（0＝主人公のほう）
export const hashiruOf = (key) => { const e = H.get(key); return !!e && e.v > 30; };
export const ashiOf = (key) => { const e = H.get(key); return e && e.v > 0 ? e.ph : null; }; // 走っている人の、足の拍（足音のため）
export const dekitaHito = (key) => { const e = H.get(key); if (e) e.dekita = true; }; // 骨の絵ができた
export function ibasho(scene, o) {
  if (!hashiruko || ba !== scene.id) return null;
  const e = H.get(o.id + "@" + o.x);
  return e && e.K.hashiru ? e.x : null;
}
setFudan(higoroPose);
setIbasho(ibasho);
