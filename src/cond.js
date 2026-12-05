// 条件の判定。cond: undefined(真) / 'name' / {not} / {all:[]} / {any:[]}
export function test(cond, flags) {
  if (cond === undefined || cond === null) return true;
  if (typeof cond === "string") return !!flags[cond];
  if (typeof cond !== "object") return false;
  if ("not" in cond) return !test(cond.not, flags);
  if (Array.isArray(cond.all)) return cond.all.every((c) => test(c, flags));
  if (Array.isArray(cond.any)) return cond.any.some((c) => test(c, flags));
  return false;
}
