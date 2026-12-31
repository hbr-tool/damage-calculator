// 潜在アビリティ（メンバーがセット中のもの）を、ほかのアビリティと同じ形の行にする
import { ABILITY_TIMING } from "components/spodSim/const";
import { BUFF, CONDITIONS, EFFECT, RANGE } from "utils/const";
import { POTENTIAL_GROUPS } from "utils/potential";

// 能力ごとの行（項目は data/abilityEffect.js と同じ）。コメントは、同じ効果を持つスタイルのアビリティ
const POTENTIAL_EFFECTS = {
    // 旭日昇天（回数制限なし）
    overdrive_sp: {
        activation_timing: ABILITY_TIMING.OD_START, range_area: RANGE.SELF,
        effect_type: EFFECT.OVERDRIVE_SP, effect_size: 2, first_only: 1,
    },
    // 破竹の勢い(小)
    break_overdrive: {
        activation_timing: ABILITY_TIMING.BREAK, range_area: RANGE.FIELD,
        effect_type: EFFECT.OVERDRIVEPOINTUP, effect_size: 10, conditions: CONDITIONS.BREAK,
    },
    // アンコール
    break_turn: {
        activation_timing: ABILITY_TIMING.BREAK, range_area: RANGE.SELF,
        effect_type: EFFECT.ADDITIONAL_TURN, effect_size: 1, conditions: CONDITIONS.BREAK,
    },
    morale: {
        activation_timing: ABILITY_TIMING.BATTLE_START, range_area: RANGE.SELF,
        effect_type: EFFECT.MORALE, effect_size: 2,
    },
    // ウィスパーボイス（全体）
    charge: {
        activation_timing: ABILITY_TIMING.BATTLE_START, range_area: RANGE.SELF,
        effect_type: EFFECT.GRANT_BUFF, effect_no: BUFF.CHARGE, effect_count: -1,
    },
    // 挑発を 2 ターン。戦闘開始時に付けたものは、1 ターン目を始めるとき（turn.js の nextTurn）にも 1 減るので、1 多くする
    provoke: {
        activation_timing: ABILITY_TIMING.BATTLE_START, range_area: RANGE.ENEMY_ALL,
        effect_type: EFFECT.GRANT_DEBUFF, effect_no: BUFF.PROVOKE, effect_turn: 3,
    },
};

// 選択画面で先に並べる能力（シミュレーターに反映するもの）と、名前に添える説明
export const SIMULATOR_POTENTIALS = [
    { key: "overdrive_sp", note: "OD発動時SP+2（1回）" },
    { key: "break_overdrive", note: "ブレイク時OD+10%" },
    { key: "break_turn", note: "ブレイク時追加ターン" },
    { key: "charge", note: "開始時チャージ" },
    { key: "morale", note: "開始時士気+2" },
    { key: "provoke", note: "開始時 敵に挑発2ターン" },
];

export const SIMULATOR_POTENTIAL_NOTES = [
    "意気衝天は、「初期士気」に2を加えます。初期士気には、意気衝天の分を含めないでください。",
    "開路先鋒・虎に翼は、ターンごとの「ブレイク」にチェックを入れると発動します。",
];

const NAMES = new Map(POTENTIAL_GROUPS.flatMap(({ abilities }) => abilities.map(({ key, name }) => [key, name])));

// セット中の能力のうち、シミュレーターに反映するものの行。
// ability_id は付けない（スタイルを切り替えたとき、共鳴と同じくそのまま残すため。replay.js の changeStyleInfo）
export const getPotentialAbilityList = (member) => (member.potentials ?? [])
    .filter(({ key }) => POTENTIAL_EFFECTS[key])
    .map(({ key }) => ({ element: 0, ...POTENTIAL_EFFECTS[key], ability_name: NAMES.get(key) }));
