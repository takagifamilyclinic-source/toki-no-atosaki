// 記録の控え：書き出す・読む・戻す（画面は hikaeui.js）
// iPhone の Safari は、7日ほど開かないページの記録を消すことがある。書き出しておけば、消えても戻せる。
import { KEY, EVE_KEY, CLEAR_KEY, yoi, deserialize } from "./save.js";
import { YOMI_KEY } from "./yomi.js";
import { ZENKAI, zenkaiOf } from "./data/zenkai.js";

export const MAE_KEY = "toki.mae.v1"; // 上書きされる前の記録（1つだけ）
export const HIKAE_KEY = "toki.hikae.v1"; // さいごに書き出した時
const OOKISUGI = 2_000_000; // 本物は15KBほど
const NANOKA = 7 * 86400000;
const TANA = { save: KEY, eve: EVE_KEY, clear: CLEAR_KEY, yomi: YOMI_KEY }; // 控えの中の名 → しまってある所

const isObj = (o) => !!o && typeof o === "object" && !Array.isArray(o);
function toru(storage, key) {
  try {
    const o = JSON.parse(storage.getItem(key));
    return isObj(o) ? o : null;
  } catch {
    return null;
  }
}
// 使える記録だけにする。続きの記録がだめなら null、ほかの3つは、だめなら無いものとする
function totonoeru(o) {
  if (!isObj(o) || !yoi(o.save)) return null;
  return {
    at: Number.isFinite(o.at) ? o.at : 0,
    save: o.save,
    eve: yoi(o.eve) ? o.eve : null,
    clear: isObj(o.clear) ? o.clear : null,
    yomi: isObj(o.yomi) ? o.yomi : null,
  };
}
const tsutsumu = (d, at) => JSON.stringify({ app: "eventide", v: 1, ...d, at });
function hodoku(text) {
  try {
    const o = JSON.parse(text);
    return isObj(o) && o.app === "eventide" && o.v === 1 ? totonoeru(o) : null;
  } catch {
    return null;
  }
}

// いまの記録（4つひと組）。無ければ null
export function ima(storage) {
  const o = {};
  for (const [na, key] of Object.entries(TANA)) o[na] = toru(storage, key);
  return totonoeru(o);
}
// 控えの文字を作る。記録が無ければ null
export function tsukuru(storage, now = Date.now()) {
  const d = ima(storage);
  return d && tsutsumu(d, now);
}
// 控えの文字を読む。読めなければ null
export function yomu(text) {
  if (typeof text !== "string" || text.length > OOKISUGI) return null;
  return hodoku(text.replace(/^\uFEFF/, "").trim());
}

// 4つと「1つ前」をまとめて書く。途中で書けなくなったら、元に戻して false
function kaku(storage, d, maeText) {
  const go = [];
  if (maeText !== undefined) go.push([MAE_KEY, maeText]);
  for (const [na, key] of Object.entries(TANA)) go.push([key, d[na] ? JSON.stringify(d[na]) : null]);
  const oku = (k, v) => (v === null ? storage.removeItem(k) : storage.setItem(k, v));
  const moto = go.map(([k]) => [k, storage.getItem(k)]);
  try {
    for (const [k, v] of go) oku(k, v);
    return true;
  } catch {
    for (const [k, v] of moto) {
      try {
        oku(k, v);
      } catch {}
    }
    return false;
  }
}

// ---- 1つ前の記録 ----
export function mae(storage) {
  try {
    return hodoku(storage.getItem(MAE_KEY));
  } catch {
    return null;
  }
}
// どこまで進んでいるか（立っている印の数）
export const susumi = (d) => (d ? Object.values(d.save.flags).filter(Boolean).length : -1);
// いまの記録を「1つ前」に残すか。先まで進んでいる方を残す（「はじめから」を2回押しても、長く遊んだ記録が消えないように）
export function nokoru(storage) {
  const d = ima(storage);
  return !!d && susumi(d) >= susumi(mae(storage));
}
export function nokosu(storage, now = Date.now()) {
  if (!nokoru(storage)) return false;
  try {
    storage.setItem(MAE_KEY, tsukuru(storage, now));
    return true;
  } catch {
    return false;
  }
}

// 控えに戻す。書けなければ、何も変えずに false
export function modosu(storage, d, now = Date.now()) {
  return kaku(storage, d, nokoru(storage) ? tsukuru(storage, now) : undefined);
}
// いまの記録と、1つ前の記録を入れかえる
export function irekae(storage, now = Date.now()) {
  const d = mae(storage);
  return !!d && kaku(storage, d, tsukuru(storage, now));
}

// ---- 見せる文字 ----
// 章・レベル・ナギのほかの仲間の数・さいごに遊んだ時
export function gaiyo(d) {
  const s = deserialize(JSON.stringify(d.save));
  const z = zenkaiOf(s.flags);
  return {
    sho: z ? z.sho : ZENKAI[0][1],
    lv: s.heroes.nagi ? s.heroes.nagi.lv : 1,
    nin: s.party.filter((id) => id !== "nagi").length,
    t: d.yomi && Number.isFinite(d.yomi.t) ? d.yomi.t : 0,
  };
}
export function hizuke(t, now = Date.now()) {
  if (!t) return "";
  const a = new Date(t);
  const toshi = a.getFullYear() === new Date(now).getFullYear() ? "" : a.getFullYear() + "年";
  return `${toshi}${a.getMonth() + 1}月${a.getDate()}日 ${a.getHours()}:${String(a.getMinutes()).padStart(2, "0")}`;
}
export function namae(t = Date.now()) {
  const a = new Date(t);
  const ni = (v) => String(v).padStart(2, "0");
  return `イーブンタイドの控え ${a.getFullYear()}-${ni(a.getMonth() + 1)}-${ni(a.getDate())}.txt`;
}

// ---- さいごに書き出した時 ----
export function shirusu(storage, now = Date.now()) {
  try {
    storage.setItem(HIKAE_KEY, JSON.stringify({ t: now }));
  } catch {}
}
export function saigo(storage, now = Date.now()) {
  const o = toru(storage, HIKAE_KEY);
  const t = o && Number.isFinite(o.t) ? o.t : 0;
  return { t, furui: now - t > NANOKA };
}
