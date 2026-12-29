// 確かめの道具で、ゲームの時間を手で進めるためのしかけ。await pg.addInitScript(koma) で入れておき、ページの中で
//   __koma.tomeru()      ここから、時計を止める
//   __koma.susumu(ミリ秒) 1コマ進める
// 止める時、ブラウザに頼んであった次のコマは引き取る。引き取らないと、機械が忙しい時に、そのコマが来ないまま
// 「止まった画面」を調べてしまい、合格にも不合格にも見えることがある
export function koma() {
  const now = performance.now.bind(performance), raf = window.requestAnimationFrame.bind(window), yameru = window.cancelAnimationFrame.bind(window);
  const K = (window.__koma = { te: false, now: 0, cb: [] }), machi = new Map();
  performance.now = () => (K.te ? K.now : now());
  window.requestAnimationFrame = (f) => {
    if (K.te) return K.cb.push(f);
    const id = raf((t) => { machi.delete(id); f(t); });
    machi.set(id, f);
    return id;
  };
  K.tomeru = () => {
    K.now = now();
    K.te = true;
    for (const [id, f] of machi) { yameru(id); K.cb.push(f); }
    machi.clear();
  };
  K.susumu = (ms) => {
    K.now += ms;
    const L = K.cb.splice(0);
    if (!L.length) throw new Error("次のコマが頼まれていない（ゲームが止まっている）");
    for (const f of L) f(K.now);
  };
}
