// 玉と二つ名を付けたときの難しさの試算。 node tools/balance-beads.mjs [回数]
// balance.mjs の表は「物語で必ず手に入る玉だけ」。こちらは、寄り道の玉（潮玉・笛）も通し、
// 5章のあとは二つ名（攻め寄りの組）も付けた顔ぶれで、同じ戦いを回す。
import { createBattle, tick, act, BATTLES } from "../src/battle.js";
import { statsOf, setFuta } from "../src/data/rpg.js";
import { PARTY, BAG, KIND, makeParty, brute, roles, seeded } from "./balance.mjs";

// [玉, 通す人, 手に入ったあとの推奨Lv]
const PLAN = [
  ["kai", "nagi", 3],
  ["issen", "nagi", 8],
  ["kugi", "hayase", 11],
  ["suzu", "sayo", 14],
  ["yuno", "sayo", 17],
  ["neishi", "hayase", 20],
  ["fue", "sayo", 20],
  ["s_hiki", "hayase", 20],
  ["s_michi", "nagi", 20],
  ["shio", "nagi", 23],
];
const FUTA_AT = 20;
const FUTA_SET = { nagi: "shioyomi", sayo: "ite", hayase: "toridekuzushi" };

function party(lv, rec, on) {
  const heroes = makeParty(lv, rec);
  if (!on) return heroes;
  const s = { heroes };
  const pts = rec >= 17 ? 36 : rec >= 8 ? 12 : 0;
  for (const [id, who, at] of PLAN) {
    if (rec < at) continue;
    const st = heroes[who];
    st.beads = st.beads || [];
    const slots = st.lv >= 24 ? 4 : st.lv >= 12 ? 3 : 2;
    if (st.beads.length < slots) st.beads.push({ id, pts });
  }
  if (rec >= FUTA_AT) for (const id of PARTY) setFuta(s, id, FUTA_SET[id]);
  for (const id of PARTY) {
    const m = statsOf(id, heroes[id]);
    heroes[id].hp = m.maxHp;
    heroes[id].tp = m.maxTp;
  }
  return heroes;
}

function rate(id, lv, policy, on, n) {
  const rec = BATTLES[id].rec;
  let win = 0;
  for (let k = 1; k <= n; k++) {
    const b = createBattle(PARTY, id, seeded(k * 7919 + 13), party(lv, rec, on), BAG);
    for (let i = 0; i < 40000 && !b.result; i++) {
      tick(b, 50);
      if (!b.active) continue;
      if (!act(b, policy(b))) act(b, { type: "attack", target: b.foes.findIndex((f) => f.hp > 0) });
      b.events.length = 0;
    }
    if (b.result === "win") win++;
  }
  return win / n;
}

const n = Number(process.argv[2]) || 40;
const pct = (x) => String(Math.round(x * 100)).padStart(4) + "%";
console.log(`各${n}回。左＝物語で手に入る玉だけ（balance.mjs と同じ）／右＝寄り道の玉と二つ名も付けた`);
console.log("id             種類     推奨   力押し@推奨      力押し@−2     目安(−2)");
for (const id of Object.keys(KIND)) {
  const rec = BATTLES[id].rec;
  if (rec < 3 || KIND[id] === "筋") continue;
  const lo = Math.max(1, rec - 2);
  const cap = KIND[id] === "雑魚" ? 0.5 : 0.3;
  const a0 = rate(id, rec, brute, false, n);
  const a1 = rate(id, rec, brute, true, n);
  const b0 = rate(id, lo, brute, false, n);
  const b1 = rate(id, lo, brute, true, n);
  const over = b1 > cap + 0.001 ? (b0 > cap + 0.001 ? "もとから超え" : "玉で超える") : "";
  console.log(`${id.padEnd(14)} ${KIND[id].padEnd(4, "　")} ${String(rec).padStart(4)}  ${pct(a0)} →${pct(a1)}   ${pct(b0)} →${pct(b1)}   ${Math.round(cap * 100)}%以下 ${over}`);
}
