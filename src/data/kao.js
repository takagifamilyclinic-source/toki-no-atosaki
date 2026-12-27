// tools/kao.py が書き出す。手で直さない（直すのは tools/kao_hyou.py）
export const COLS = 8;
// w・h＝1人ぶんの点の数、yoru＝左右へずらす点の数、bu＝部品の並び順
export const HITO = {
  nagi: { w: 82, h: 92, yoru: 0, bu: {"dai": 0, "me_futsu": 1, "me_tojiru": 2, "me_han": 3, "me_nikkori": 4, "me_hiraku": 5, "me_fuseru": 6, "me_niramu": 7, "me_sageru": 8, "ma_futsu": 9, "ma_yuru": 10, "ma_komaru": 11, "ma_ikaru": 12, "ma_ageru": 13, "ku_futsu": 14, "ku_warau": 15, "ku_hanasu": 16, "ku_warai_hanasu": 17, "ku_sakebu": 18, "ku_he": 19, "ku_he_hanasu": 20, "ku_kuishibaru": 21, "ku_o": 22} },
  sayo: { w: 92, h: 92, yoru: -3, bu: {"dai": 0, "me_futsu": 1, "me_tojiru": 2, "me_han": 3, "me_nikkori": 4, "me_hiraku": 5, "me_fuseru": 6, "me_niramu": 7, "me_sageru": 8, "ma_futsu": 9, "ma_yuru": 10, "ma_komaru": 11, "ma_ikaru": 12, "ma_ageru": 13, "ku_futsu": 14, "ku_warau": 15, "ku_hanasu": 16, "ku_warai_hanasu": 17, "ku_sakebu": 18, "ku_he": 19, "ku_he_hanasu": 20, "ku_kuishibaru": 21, "ku_o": 22} },
};
// 表情＝[目, 眉, 口, 話す時の口]
export const KAO = {
  futsu: ["me_futsu", "ma_futsu", "ku_futsu", "ku_hanasu"],
  warau: ["me_futsu", "ma_yuru", "ku_warau", "ku_warai_hanasu"],
  nikkori: ["me_nikkori", "ma_yuru", "ku_warau", "ku_warai_hanasu"],
  ikaru: ["me_niramu", "ma_ikaru", "ku_he", "ku_kuishibaru"],
  sakebu: ["me_niramu", "ma_ikaru", "ku_hanasu", "ku_sakebu"],
  odoroku: ["me_hiraku", "ma_ageru", "ku_o", "ku_hanasu"],
  kanashii: ["me_sageru", "ma_komaru", "ku_he", "ku_he_hanasu"],
  fuseru: ["me_fuseru", "ma_komaru", "ku_futsu", "ku_he_hanasu"],
  tojiru: ["me_tojiru", "ma_futsu", "ku_futsu", "ku_hanasu"],
  komaru: ["me_futsu", "ma_komaru", "ku_he", "ku_hanasu"],
  aseru: ["me_sageru", "ma_komaru", "ku_he_hanasu", "ku_sakebu"],
};
