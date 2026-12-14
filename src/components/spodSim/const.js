import { FIELD } from "utils/const";

// アビリティの発動タイミング。ACTION_START（行動開始時）は行動処理（action.js の actionProc）の先頭で、
// SELF_START などのターン開始側のものは startTurn（turn.js）で発動する
export const ABILITY_TIMING = {
    BATTLE_START: 0,
    SELF_START: 1,
    ACTION_START: 2,
    ENEMY_START: 3,
    ADDITIONAL_TURN: 4,
    OD_START: 5,
    BREAK: 6,
    RECEIVE_DAMAGE: 7,
    EX_SKILL_USE: 8,
    PURSUIT: 9,
    FIELD_DEPLOY: 10,
    SKILL_USE: 11,
    OTHER_HEAL_SP: 12,
    EVERY_TURN: 13,
    STEP_TURN: 14,
    DEAL_DAMAGE: 15,
    PASSIVE: 16,
    ACTIVE_SKILL_USE: 17,
    OTHER: 99,
}

// 使用不可スタイル
export const NOT_USE_STYLE = [
    //    197, // 手塚
    //    232, // 神威月城
];

// 制限アビリティ
export const CONSTRAINTS_ABILITY = [
    57001184, // 演舞
    57001199, // ラストリゾート
    57001225, // アルゴリズム
    57001117, // 激動
    57001140, // 怪盗乱麻
    57001175, // アンコール
    57001195, // ポジショニング
    57001228, // 鋒矢
    57001245, // 貴様に託した
    57001281, // 破竹の勢い
    57001272, // 絶好調女
    57001285, // 魔界騎兵起動！
    57001315, // リバーブレーション
    57001104, // 戦士の祝福
    57001239, // ドMの真髄
    57001088, // 護りの真髄
    57001027, // 吉報
    57001394, // 芳醇ダージリン
    57001385, // 破竹の勢い[アビリティ強化]
    57001384, // 破竹の勢い(小)
];
// 制限パッシブ
export const CONSTRAINTS_PASSIVE = [
    664, // BeatDown();
    668, // 名探偵は明るく照らす
    524, // 痛気持ちいぃ～！
];
// 神威化に必要なトークン（消費はしない）
export const SHINI_TOKEN = 10;

// 謎の処理順序
export const ACTION_ORDER = [1, 0, 2, 3, 4, 5];

export const KB_NEXT = {
    ACTION: 1,
    ACTION_OD_OLD: 2,
    ADDITIONAL_TURN: 3,
    ACTION_OD_1: 4,
    ACTION_OD_2: 5,
    ACTION_OD_3: 6,
    ACTION_OD_4: 7,
    ACTION_OD_5: 8,
};

// export const SINGLE_BUFF_LIST = [
//     BUFF.CHARGE,
//     BUFF.RECOIL,
//     BUFF.ARROWCHERRYBLOSSOMS,
//     BUFF.ETERNAL_OARH,
//     BUFF.EX_DOUBLE,
//     BUFF.BABIED,
//     BUFF.DIVA_BLESS,
//     BUFF.YAMAWAKI_SERVANT
// ];
export const FIELD_LIST = {
    [FIELD.NORMAL]: "無し",
    [FIELD.FIRE]: "火",
    [FIELD.ICE]: "氷",
    [FIELD.THUNDER]: "雷",
    [FIELD.LIGHT]: "光",
    [FIELD.DARK]: "闇",
    [FIELD.RICE]: "稲穂",
    [FIELD.SANDSTORM]: "砂嵐"
}
