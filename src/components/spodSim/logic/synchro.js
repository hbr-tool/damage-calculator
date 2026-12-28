// 部隊シンクロのゲージ（シンクロ率）。仕様はdocs/部隊シンクロ_シンクロ率仕様.md
import { ATTRIBUTE, RANGE, SYNCHRO_TEAMS, TACTICS_LIST } from "utils/const";
import { getCharaData } from "utils/common";
import { INCLUDE_HIT_COUNT, SYNCHRO_ACTION_UP, SYNCHRO_DAMAGED_RATE, SYNCHRO_GAUGE_MAX, SYNCHRO_HIT_UP, SYNCHRO_MAX_OVER_DRIVE, SYNCHRO_NORMAL_ATTACK_HIT, SYNCHRO_SP_COST_DOWN } from "components/spodSim/const";
import { getFunnelHitCount } from "./action";
import { isResist } from "./check";

// 選んだ部隊シンクロの部隊のメンバーか
const isSynchroMember = (turnData, unitData) => {
    const team = SYNCHRO_TEAMS[turnData.synchroTactics];
    return Boolean(team) && getCharaData(unitData.style.styleInfo.chara_id).troops === team;
};

// 画面に出すバフの一覧。対象の部隊のメンバーには、先頭にシンクロのアイコンをいつも出す。
// 表示だけのもので、計算や条件に使う buffList には入れない（バフ種別のマスタにもないので、画像と名前を直接持つ）
export const getDisplayBuffList = (turnData, unitData) => {
    if (unitData.blank || !isSynchroMember(turnData, unitData)) {
        return unitData.buffList;
    }
    const { label } = TACTICS_LIST.find(item => item.value === turnData.synchroTactics);
    return [{ displayIcon: "IconSynchro", displayName: "シンクロ", buff_name: label }, ...unitData.buffList];
};

// 後衛から行動できる状態か（isBackAction）を更新する。シンクロ率が最大の状態で始まるターンから、最大の間だけ行動できる。
// 追加ターンの開始では呼ばない（追加ターンでは、直前の状態のまま）。この状態の間は、全員の追撃が発生しない
export const updateBackAction = (turnData) => {
    turnData.isBackAction = Boolean(turnData.synchroTactics) && turnData.synchroGauge >= SYNCHRO_GAUGE_MAX;
};

// placeNo の位置で、スキルを選んで行動できるか（前衛と、後衛から行動できる状態の対象の部隊のメンバー）
export const isActionPlace = (turnData, unitData, placeNo = unitData.placeNo) =>
    placeNo <= 2 || (Boolean(turnData.isBackAction) && !unitData.blank && isSynchroMember(turnData, unitData));

// 部隊シンクロによる消費SPの減少量（シンクロ率によらず、設定中は常に効く）
export const getSynchroSpCostDown = (turnData, unitData) =>
    isSynchroMember(turnData, unitData) ? SYNCHRO_SP_COST_DOWN : 0;

// スキル・通常攻撃の、シンクロ率に加わる合計 Hit 数（RESIST のときと、攻撃しない行動は 0）。
// 連撃を数えるので、攻撃前のバフを付けたあと、連撃を消費する前に呼ぶ
export const getSynchroHitCount = (turnData, unitData, skillInfo, attackInfo) => {
    if (skillInfo.skill_attribute === ATTRIBUTE.INCLUDE_HIT) {
        return INCLUDE_HIT_COUNT;
    }
    if (!attackInfo) {
        return 0;
    }
    const physical = getCharaData(unitData.style.styleInfo.chara_id).physical;
    if (isResist(turnData.enemyInfo, physical, attackInfo.attack_element, attackInfo.attack_id)) {
        return 0;
    }
    if (skillInfo.skill_attribute === ATTRIBUTE.NORMAL_ATTACK) {
        // Hit 数・連撃によらず固定
        return SYNCHRO_NORMAL_ATTACK_HIT;
    }
    const enemyTarget = attackInfo.range_area === RANGE.ENEMY_UNIT ? 1 : turnData.enemyCount;
    return (attackInfo.hit_count + getFunnelHitCount(unitData)) * enemyTarget;
};

// 追撃の、シンクロ率に加わる Hit 数。耐性は、通常攻撃と同じ属性（ブレスレット）で判定する
export const getSynchroPursuitHitCount = (turnData, unitData) => {
    const { physical, pursuit } = getCharaData(unitData.style.styleInfo.chara_id);
    return isResist(turnData.enemyInfo, physical, unitData.normalAttackElement, null) ? 0 : pursuit;
};

// 敵のターンに受けた攻撃の回数（enemyAttackCount）だけ、シンクロ率を減らす。
// 多段攻撃も、複数人が受けた全体攻撃も 1 回分。小数第 3 位は、1 回ごとに切り上げる
export const reduceSynchroGauge = (turnData) => {
    if (!turnData.synchroTactics || !turnData.enemyAttackCount) {
        return;
    }
    for (let i = 0; i < turnData.enemyAttackCount; i++) {
        // 小数の誤差で余分に切り上がらないように、0.01% 単位の整数にしてから計算する
        const gauge = Math.round(turnData.synchroGauge * 100);
        turnData.synchroGauge = Math.ceil(gauge * SYNCHRO_DAMAGED_RATE / 100) / 100;
    }
    turnData.setLog(`敵の攻撃を${turnData.enemyAttackCount}回受けた シンクロ率${turnData.synchroGauge.toFixed(2)}%に減少`);
};

// 行動したメンバーが対象の部隊なら、シンクロ率を加算する。
// 最大になったら OD ゲージを増やす（戦闘中 1 回だけ。下がってから、また最大になっても増えない）
export const addSynchroGauge = (turnData, unitData, hitCount) => {
    // すでに最大なら増えないので、ログも出さない（超越ゲージと同じ）
    if (!isSynchroMember(turnData, unitData) || turnData.synchroGauge >= SYNCHRO_GAUGE_MAX) {
        return;
    }
    const gaugeUp = SYNCHRO_ACTION_UP + SYNCHRO_HIT_UP * hitCount;
    turnData.synchroGauge = Math.min(turnData.synchroGauge + gaugeUp, SYNCHRO_GAUGE_MAX);
    turnData.setLog(`　シンクロ率+${gaugeUp}%`);
    if (turnData.synchroGauge >= SYNCHRO_GAUGE_MAX && !turnData.isSynchroMaxTriggered) {
        turnData.isSynchroMaxTriggered = true;
        turnData.overDriveGauge += SYNCHRO_MAX_OVER_DRIVE;
        turnData.setLog(`　シンクロMAX OverDriveゲージ+${SYNCHRO_MAX_OVER_DRIVE}%`);
    }
};