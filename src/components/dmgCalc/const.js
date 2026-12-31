// ダメージ計算機で使う定数
import { BUFF } from "utils/const";

export const DEBUFF_LIST = [
    BUFF.DEFENSEDOWN, BUFF.ELEMENT_DEFENSEDOWN,
    BUFF.DEFENSEDP, BUFF.ETERNAL_DEFENSEDP, BUFF.ETERNAL_DEFENSEDOWN, BUFF.ELEMENT_ETERNAL_DEFENSEDOWN,
    BUFF.FRAGILE, BUFF.RESISTDOWN, BUFF.ETERNAL_RESISTDOWN, BUFF.ETERNAL_FRAGILE];

export const KIND_ATTACKUP = [BUFF.ATTACKUP, BUFF.ELEMENT_ATTACKUP, BUFF.ETERNAL_ATTACKUP]

export const KIND_DEFENSEDOWN = [BUFF.DEFENSEDOWN, BUFF.ELEMENT_DEFENSEDOWN, BUFF.DEFENSEDP, BUFF.ETERNAL_DEFENSEDP, BUFF.ETERNAL_DEFENSEDOWN, BUFF.ELEMENT_ETERNAL_DEFENSEDOWN]

// 部隊シンクロのバースト（CRT率・CRTダメージ）の、バフ候補としての番号。
// マスタにない効果なので、skill_id・ability_id と重ならない番号にする
export const SYNCHRO_BURST_ID = 99999999;
// 潜在アビリティのウォームアップ（チャージ）の、バフ候補としての番号
export const WARM_UP_ID = 99999998;

export const TROOP_KBN = {
    MAIN: "1",
    SUB: "2",
}

// 残りSPをすべて消費するスキル（攻撃の rest_sp、スキルの use_cost 99）の消費SPの初期値
export const REST_SP_DEFAULT = 30;
// 攻撃欄で指定した消費SP（collect.costSp）。指定していなければ初期値、欄を空にしたときは 0
export const getRestSpCost = (collect) => {
    const costSp = collect?.costSp ?? REST_SP_DEFAULT;
    const sp = Math.floor(Number(costSp) || 0);
    return sp > 0 ? sp : 0;
};
