// スキルの消費（SP・EP・トークン）
import { ABILITY_TIMING } from "components/spodSim/const";
import { SKILL_ID, ABILITY_ID, BUFF, ATTRIBUTE, KIND, COST_TYPE } from "utils/const";
import { checkAbilityExist, checkBuffExist, judgmentCondition } from "./check";

// 消費SP取得
export const getSpCost = (turnData, skillInfo, unit) => {
    if (!skillInfo) {
        return 0;
    }
    // 通常攻撃、追撃、指揮行動、行動無し
    const NON_ACTION_ATTRIBUTE = [1, 2, 3, 99];
    if (NON_ACTION_ATTRIBUTE.includes(skillInfo.skill_attribute)) {
        return 0;
    }

    if (skillInfo.cost_type !== COST_TYPE.SP) {
        return 0;
    }
    let spCost = skillInfo.use_cost;
    if (spCost === 0) {
        return spCost;
    }

    if (spCost === 99) {
        return unit.sp + unit.overDriveSp;
    }

    // 没入状態はSP消費なし
    if (unit.immersion > 0) {
        return 0;
    }

    // SP軽減スキル/消費0のスキル/SP全消費に軽減は適用されない
    if (skillInfo.skill_id !== SKILL_ID.CAFE_TIME) {
        if (checkBuffExist(unit.buffList, BUFF.SPRIGHTLY)) {
            // 軽快
            spCost = Math.ceil(spCost * 0.5);
        } else if (checkBuffExist(unit.buffList, BUFF.SPRIGHTLY_LIGHT)) {
            // 軽快(小)
            spCost = Math.ceil(spCost * 0.7);
        }
    }

    let spCostDown = unit.spCostDown;
    let spCostUp = unit.spCostUp;
    if (zeroSpSkill(turnData, skillInfo, unit)) {
        return 0;
    }
    if (halfSpSkill(turnData, skillInfo, unit)) {
        spCost = Math.ceil(spCost / 2);
    }
    spCostDown += minusSpSkill(turnData, skillInfo, unit);

    // オーバードライブ中
    if (turnData.overDriveMaxTurn > 0) {
        // 獅子に鰭
        if (checkAbilityExist(unit[`ability_${ABILITY_TIMING.EVERY_TURN}`], ABILITY_ID.WINGS_TO_TIGER)) {
            spCostDown = 2;
        }
        // 飛躍
        if (checkAbilityExist(unit[`ability_${ABILITY_TIMING.EVERY_TURN}`], ABILITY_ID.LEAP_FORWARD)) {
            spCostDown = 2;
        }
    }

    // カラスの鳴き声で
    if (skillInfo.skill_id === SKILL_ID.SOUND_OF_CROWS) {
        const count = unit.useSkillList.filter(value => value === SKILL_ID.SOUND_OF_CROWS).length;
        spCost = 8 + 4 * count;
        spCost = spCost > 20 ? 20 : spCost;
    }

    spCost += spCostUp - spCostDown;
    return spCost < 0 ? 0 : spCost;
}

// 消費SP半減
function halfSpSkill(turnData, skillInfo, unitData) {
    // SP消費半減
    if (skillInfo.skill_attribute === ATTRIBUTE.SP_HALF) {
        if (judgmentCondition(skillInfo, turnData, unitData, skillInfo.skill_id)) {
            return true;
        }
    }
    return false;
}

// 消費SP0
function zeroSpSkill(turnData, skillInfo, unitData) {
    // SP消費0
    if (skillInfo.skill_attribute === ATTRIBUTE.SP_ZERO) {
        if (judgmentCondition(skillInfo, turnData, unitData, skillInfo.skill_id)) {
            return true;
        }
    }
    // 鬼神状態
    if (unitData.kishinTurn > 0) {
        // EXスキル以外
        if (skillInfo.skill_kind !== KIND.EX_EXCLUSIVE && skillInfo.skill_kind !== KIND.EX_GENERATE) {
            return true;
        }
    }
    return false;
}

// 消費SP軽減
function minusSpSkill(turnData, skillInfo, unitData) {
    let minusSp = 0;
    // SP消費半減
    switch (skillInfo.skill_attribute) {
        case ATTRIBUTE.SP_MITIGATION_3:
            minusSp = 3;
            break;
        case ATTRIBUTE.SP_MITIGATION_4:
            minusSp = 4;
            break;
        case ATTRIBUTE.SP_MITIGATION_5:
            minusSp = 5;
            break;
        default:
            return 0;
    }
    if (judgmentCondition(skillInfo, turnData, unitData, skillInfo.skill_id)) {
        return minusSp;
    }
    return 0;
}

export const payCost = (unit, skill) => {
    // OD上限突破
    if (unit.sp + unit.overDriveSp > 99) {
        unit.sp = 99 - unit.overDriveSp;
    }

    // 軽減バフを削除
    removeSprightlyBuff(unit, skill);

    switch (skill.cost_type) {
        case COST_TYPE.SP:
            // SPは可変なので計算済みの値を使用
            unit.sp -= unit.spCost;
            unit.spCost = 0;
            break;
        case COST_TYPE.EP:
            unit.ep -= skill.use_cost;
            break;
        case COST_TYPE.TOKEN:
            if (skill.use_cost === 99) {
                unit.token -= unit.tokenCost;
            } else {
                unit.token -= skill.use_cost;
            }
            break;
        default:
            break;
    }
}

// 軽減バフを削除
const removeSprightlyBuff = (unit, skill) => {
    if (skill.skill_id === SKILL_ID.CAFE_TIME) {
        return;
    }
    // 消費SPが0または、全消費の場合は軽減バフを削除しない
    if (unit.spCost === 0 || (skill.cost_type === COST_TYPE.SP && skill.use_cost === 99)) {
        return;
    }
    if (checkBuffExist(unit.buffList, BUFF.SPRIGHTLY)) {
        // 軽快
        unit.buffList = unit.buffList.filter(function (buffInfo) {
            return buffInfo.buff_no !== BUFF.SPRIGHTLY;
        });
    } else if (checkBuffExist(unit.buffList, BUFF.SPRIGHTLY_LIGHT)) {
        // 軽快(小)
        unit.buffList = unit.buffList.filter(function (buffInfo) {
            return buffInfo.buff_no !== BUFF.SPRIGHTLY_LIGHT;
        });
    }
}
