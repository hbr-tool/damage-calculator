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
    57001315, // リバーブレーション
    57001104, // 戦士の祝福
    57001027, // 吉報
    57001394, // 芳醇ダージリン
    57001385, // 破竹の勢い[アビリティ強化]
    57001384, // 破竹の勢い(小)
];
// 制限パッシブ
export const CONSTRAINTS_PASSIVE = [
    664, // BeatDown();
    668, // 名探偵は明るく照らす
];
// 敵のターンに、前衛の 1 人ごとに選ぶ回数（操作とユニットの項目名）。damageCount: 被弾、dodgeCount: 回避
export const ENEMY_TURN_COUNT_KEYS = ["damageCount", "dodgeCount"];
// 選べる被弾回数の上限（回避回数の上限は、バフの残り回数。check.js の getDodgeLimit）
export const DAMAGE_COUNT_LIMIT = 3;
// 被弾時に発動するもののうち、ターン中 1 回のみのもの（ほかは被弾のたびに発動する）
export const DAMAGE_ONCE_ABILITY = [
    57001490, // 転閃
];
export const DAMAGE_ONCE_PASSIVE = [
    524, // 痛気持ちいぃ～！
];
// 神威化に必要なトークン（消費はしない）
export const SHINI_TOKEN = 10;
// 魔界騎兵起動。戦闘全体で使える回数と、1 回の Hit 数（全体攻撃。OD ゲージは 2.5%×6 Hit で、敵 1 体ごとに 15%）
export const MAKAI_KIHEI_LIMIT = 3;
export const MAKAI_KIHEI_HIT = 6;
// 部隊シンクロのゲージの初期値の選択肢（%）
export const SYNCHRO_GAUGE_LIST = [0, 100, 200];
// 部隊シンクロのゲージの最大値と、1 回の行動・1 Hit ごとの上昇量（%）。通常攻撃は 3 Hit 分で固定
export const SYNCHRO_GAUGE_MAX = 1000;
export const SYNCHRO_ACTION_UP = 50;
export const SYNCHRO_HIT_UP = 3;
export const SYNCHRO_NORMAL_ATTACK_HIT = 3;
// 敵の攻撃を 1 回受けたあとに残るシンクロ率（%。3% 減る）と、1 ターンに選べる敵の攻撃回数の上限
export const SYNCHRO_DAMAGED_RATE = 97;
export const ENEMY_ATTACK_COUNT_LIMIT = 9;
// 部隊シンクロの効果。対象の部隊のメンバーの消費SPの減少量と、シンクロ率が最大になったときに増える OD ゲージ（%。戦闘中 1 回だけ）
export const SYNCHRO_SP_COST_DOWN = 1;
export const SYNCHRO_MAX_OVER_DRIVE = 100;
// 攻撃の行を持たないが Hit のあるスキル（幽界ゴーストマーチ）の Hit 数
export const INCLUDE_HIT_COUNT = 15;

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
