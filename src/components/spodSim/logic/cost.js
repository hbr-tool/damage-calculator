// スキルの消費（SP・EP・トークン）
import { ABILITY_TIMING } from "components/spodSim/const";
import { SKILL_ID, ABILITY_ID, BUFF, KIND, COST_TYPE } from "utils/const";
import { checkAbilityExist, checkBuffExist, judgmentCondition } from "./check";
import { getSynchroSpCostDown } from "./synchro";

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

    // 神威状態の攻撃スキル（攻撃スキル以外は使えない）
    if (unit.isShini) {
        return 0;
    }

    if (spCost === 99) {
        return unit.sp + unit.overDriveSp;
    }

    // 没入状態はSP消費なし
    if (unit.immersion > 0) {
        return 0;
    }

    // 鬼神状態
    if (isKishinZeroSp(skillInfo, unit)) {
        return 0;
    }

    // 条件を満たしたときの消費SP（軽快などは、この値に対して効く）
    if (skillInfo.reduced_cost !== undefined && judgmentCondition(skillInfo, turnData, unit, skillInfo.skill_id)) {
        spCost = skillInfo.reduced_cost;
        if (spCost === 0) {
            return 0;
        }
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

    // 部隊シンクロ。ほかの消費SPダウンとは重複せず、大きい方を使う
    spCostDown = Math.max(spCostDown, getSynchroSpCostDown(turnData, unit));

    // カラスの鳴き声で
    if (skillInfo.skill_id === SKILL_ID.SOUND_OF_CROWS) {
        const count = unit.useSkillList.filter(value => value === SKILL_ID.SOUND_OF_CROWS).length;
        spCost = 8 + 4 * count;
        spCost = spCost > 20 ? 20 : spCost;
    }

    spCost += spCostUp - spCostDown;
    return spCost < 0 ? 0 : spCost;
}

// 鬼神状態で消費SPが 0 になるか（EXスキル以外）
function isKishinZeroSp(skillInfo, unitData) {
    return unitData.kishinTurn > 0
        && skillInfo.skill_kind !== KIND.EX_EXCLUSIVE && skillInfo.skill_kind !== KIND.EX_GENERATE;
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
