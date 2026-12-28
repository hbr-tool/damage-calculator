// OD ゲージ（獲得量の計算、行動後の試算、OD の発動と解除）
import { ABILITY_TIMING, INCLUDE_HIT_COUNT, MAKAI_KIHEI_HIT } from "components/spodSim/const";
import { EFFECT, ATTRIBUTE } from "utils/const";
import { getCharaData, getSkillData, deepClone } from "utils/common";
import * as constants from "utils/const";
import * as logicAbility from "./ability";
import { actionProc, getFunnelHitCount } from "./action";
import { sumBuffEffect, isResist, unitLoop } from "./check";
import { getSpCost } from "./cost";

// OD増加量を計算
export const getOverDriveRateUp = (unitData, attackInfo) => {
    let odRateUp = unitData.overDriveRateUp;
    odRateUp += sumBuffEffect(unitData.buffList, EFFECT.OVERDRIVE_RATE_UP);
    const earring = getEarringEffectSize(attackInfo ? attackInfo.hit_count : 1, unitData);

    return {
        "odRateUp": odRateUp,
        "earring": earring
    }
}

// 攻撃スキルのOD獲得量
export const getUnitOverDrive = (turnData, unitData, skillInfo, attackInfo, overDriveRateUp) => {
    const enemyCount = turnData.enemyCount;
    const overDriveGaugeMultiplier = turnData.overDriveGaugeMultiplier / 100;
    let unitOdPlus = 0;
    const odRateUp = overDriveRateUp.odRateUp;
    const earring = overDriveRateUp.earring;
    let before;

    let physical = getCharaData(unitData.style.styleInfo.chara_id).physical;
    if (skillInfo.skill_attribute === ATTRIBUTE.NORMAL_ATTACK) {
        // 通常攻撃
        if (!isResist(turnData.enemyInfo, physical, unitData.normalAttackElement, null)) {
            unitOdPlus += calcODGain(3, 1, overDriveGaugeMultiplier, odRateUp);
        }
        before = "通常攻撃";
    } else if (skillInfo.skill_attribute === ATTRIBUTE.INCLUDE_HIT) {
        // 幽界ゴーストマーチ
        unitOdPlus += calcODGain(INCLUDE_HIT_COUNT, 1, overDriveGaugeMultiplier, odRateUp, earring);
        before = `スキル${INCLUDE_HIT_COUNT}HIT`;
    } else if (attackInfo) {
        // 攻撃IDの変換(暫定)
        let attackId = attackInfo.attack_id
        let enemyTarget = enemyCount;
        if (attackInfo.range_area === constants.RANGE.ENEMY_UNIT) {
            enemyTarget = 1;
        }
        before = `スキル${attackInfo.hit_count}HIT`;
        if (!isResist(turnData.enemyInfo, physical, attackInfo.attack_element, attackId)) {
            const funnelCount = getFunnelHitCount(unitData);
            unitOdPlus += calcODGain(attackInfo.hit_count, enemyTarget, overDriveGaugeMultiplier, odRateUp, earring, funnelCount);
            if (funnelCount > 0) {
                before += `+連撃${funnelCount}HIT`;
            }
        }
    }
    return { before, unitOdPlus };
}

// OD上昇量取得
export const getOverDrive = (turn) => {
    // 試算なのでログは引き継がない
    const { log, ...rest } = turn;
    const tempTurn = deepClone(rest);
    tempTurn.log = [];
    // 行動処理
    actionProc(tempTurn, false);
    return tempTurn.overDriveGauge;
}

// OD計算
export const calcODGain = (hitCount, enemyTarget, overDriveGaugeMultiplier, odRateUp = 0, earring = 0, funnelCount = 0) => {
    const correction = 1 + (odRateUp + earring) / 100;
    const hitOd = Math.floor(2.5 * correction * overDriveGaugeMultiplier * 100) / 100;
    return (hitCount * hitOd * enemyTarget) + (funnelCount * hitOd * enemyTarget);
};

export const addOverDrive = (addOdGauge, turnData) => {
    turnData.overDriveGauge += addOdGauge;
    if (turnData.overDriveGauge > turnData.maxOverDriveGauge) {
        turnData.overDriveGauge = turnData.maxOverDriveGauge;
    }
}

export const startOverDrive = (turnData, overDriveLevel) => {
    let spList = [0, 5, 12, 20, 20, 20];
    let overDriveCostDown = 0;

    unitLoop(function (unit) {
        unit.overDriveSp = spList[overDriveLevel];
        unit.overDriveEp = 0;
        unit.spCost = getSpCost(turnData, getSkillData(unit.selectSkillId), unit);
        unit[`ability_${ABILITY_TIMING.OD_START}`].filter(ability => ability.effect_type === EFFECT.OVERDRIVE_COST_DOWN).forEach(ability => {
            overDriveCostDown += ability.effect_size;
        });
    }, turnData.unitList);

    let odTurnList = [0, 1, 2, 3, 3, 3];
    turnData.overDriveNumber = 1;
    turnData.overDriveMaxTurn = odTurnList[overDriveLevel];
    turnData.overDriveCost = overDriveLevel * (100 - overDriveCostDown);
    turnData.overDriveGauge = turnData.overDriveGauge - overDriveLevel * (100 - overDriveCostDown);
    turnData.calcOverDriveGauge = turnData.overDriveGauge;

    logicAbility.abilityAction(ABILITY_TIMING.OD_START, turnData);
    turnData.triggerOverDrive = true;
}

const getEarringEffectSize = (hitCount, unit) => {
    // ドライブ
    if (unit.earringEffectSize !== 0) {
        hitCount = hitCount < 1 ? 1 : hitCount;
        hitCount = hitCount > 10 ? 10 : hitCount;
        return (unit.earringEffectSize - ((unit.earringEffectSize - 5) / 9 * (10 - hitCount)));
    }
    return 0;
}

// 魔界騎兵起動で増える OD ゲージを、開始時の OD ゲージに加える（最大値を超える分は増えない）。
// 詳細設定の「ODゲージ上昇量」はかけ、獲得量アップとドライブピアスはかけない
export const addMakaiKiheiOverDrive = (turnData) => {
    const addGauge = turnData.makaiKiheiCount
        * calcODGain(MAKAI_KIHEI_HIT, turnData.enemyCount, turnData.overDriveGaugeMultiplier / 100);
    const room = Math.max(turnData.maxOverDriveGauge - getInitOverDriveGauge(turnData), 0);
    turnData.initAddOverDriveGauge += Math.min(addGauge, room);
}

// 開始時点のODゲージを取得
export const getInitOverDriveGauge = (turn) => {
    return turn.startOverDriveGauge + turn.initAddOverDriveGauge;
};
