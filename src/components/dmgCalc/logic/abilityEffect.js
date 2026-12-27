// アビリティ・パッシブ・共鳴の効果の判定と合計、消費 SP
import { ELEMENT, RANGE, CHARA_ID, EFFECT, CONDITIONS, ALONE_ACTIVATION_ABILITY_LIST, COST_TYPE } from "utils/const";
import * as constants from "utils/const";
import * as common from "utils/common";
import { getRestSpCost } from "components/dmgCalc/const";
import { isElementInclude, targetCountInclude, targetCountMotivation, getCharaIdToMember, getSynchroSpCostDown, isSynchroBurst } from "components/dmgCalc/logic/member";

// 残りSPをすべて消費するスキルの use_cost（攻撃欄で指定した消費SP collect.costSp を使う）
const USE_COST_REST_SP = 99;

// コスト変更
export function getCostVariable(argument, handlers) {
    let collect = handlers.collect;
    let skillInfo = handlers.skillInfo;
    let spCost = skillInfo.use_cost;
    if (skillInfo.cost_type === COST_TYPE.SP && spCost === USE_COST_REST_SP) {
        // 残りSPを消費するので、指定した値をそのまま消費する（消費SPの増減は受けない）
        return getRestSpCost(collect);
    }
    const {
        abilitySettingMap, passiveSettingMap, tactics, burst
    } = argument;

    // 条件を満たしたときの消費SP
    if (collect?.reducedCost) {
        spCost = skillInfo.reduced_cost ?? spCost;
    }
    if (spCost === 0) {
        return 0;
    }
    let costSpDown = 0;
    let costSpUp = 0;

    // COSTダウン
    abilityLoop((abilityEffect) => {
        costSpDown = Math.max(costSpDown, abilityEffect.effect_size);
    }, abilitySettingMap, EFFECT.COST_SP_DOWN, argument, handlers);

    passiveLoop((passiveEffect) => {
        costSpDown = Math.max(costSpDown, passiveEffect.effect_size);
    }, passiveSettingMap, EFFECT.COST_SP_DOWN, argument, handlers);

    // 部隊シンクロの消費SP-1。ほかの消費SPダウンとは重複せず、大きい方を使う
    costSpDown = Math.max(costSpDown, getSynchroSpCostDown(tactics, burst, handlers.memberInfo));

    passiveLoop((passiveEffect) => {
        costSpUp = Math.max(costSpUp, passiveEffect.effect_size);
    }, passiveSettingMap, EFFECT.COST_SP_UP, argument, handlers);

    spCost += costSpUp - costSpDown;
    spCost = spCost < 0 ? 0 : spCost;
    return spCost;
}

export const abilityPassiveCommon = (func, data, info, effectList, effectType, argument, handlers) => {
    for (let effect of effectList) {
        let buffType;
        if (effect.effect_type === EFFECT.GRANT_BUFF) {
            // ハイブースト状態は重複しない。部隊シンクロで付いているメンバーには、パッシブの分を足さない
            if (effect.effect_no === constants.BUFF.HIGH_BOOST
                && isSynchroBurst(argument.tactics, argument.burst, handlers.memberInfo)) {
                continue;
            }
            buffType = common.getBuffEffectType(effect.effect_no, effectType);
            if (buffType) {
                effect = buffType;
            }
        }
        if (judgeEffect(data.chara_id, info, effect, effectType, argument, handlers)) {
            func(effect, data)
        }
    }
}

export const abilityLoop = (func, abilitySettingMap, effectType, argument, handlers) => {
    if (!abilitySettingMap) return;
    Object.values(abilitySettingMap)
        .filter(ability => ability.checked)
        .forEach((ability) => {
            abilityPassiveCommon(func, ability,
                common.getAbilityInfo(ability.ability_id),
                common.getAbilityEffectList(ability.ability_id),
                effectType, argument, handlers)
        })
}

export const passiveLoop = (func, passiveSettingMap, effectType, argument, handlers) => {
    if (!passiveSettingMap) return;
    Object.values(passiveSettingMap)
        .filter(passive => passive.checked)
        .forEach((passive) => {
            abilityPassiveCommon(func, passive,
                common.getPassiveInfo(passive.skill_id),
                common.getPassiveEffectList(passive.skill_id),
                effectType, argument, handlers)
        })
}

export const resonanceLoop = (func, resonanceList, effectType, argument, handlers) => {
    resonanceList
        .forEach(resonance => {
            // マスタの行は書き換えず、判定用のコピーに対象属性と範囲（共鳴は本人のみ）を付ける
            const resonanceInfo = { ...common.getResonanceInfo(resonance.resonance_id), target_element: resonance.targetElement };
            for (const masterEffect of common.getResonanceEffectList(resonance.resonance_id)) {
                const resonanceEffect = { ...masterEffect, range_area: constants.RANGE.SELF };
                if (judgeEffect(resonance.charaId, resonanceInfo, resonanceEffect, effectType, argument, handlers)) {
                    func(resonanceEffect, resonance)
                }
            }
        })
}

const judgeEffect = (charaId, info, effect, effectType, argument, handlers) => {
    let styleInfo = handlers.memberInfo.styleInfo;
    if (Array.isArray(effectType)
        ? !effectType.includes(effect.effect_type)
        : effect.effect_type !== effectType) {
        return false;
    }
    if (!isRangeAreaInclude(charaId, effect.range_area, styleInfo.chara_id)) {
        return false;
    }
    if (!isElementInclude(styleInfo, info.target_element)) {
        return false;
    }
    if (!judgmentCondition(argument, effect, handlers)) {
        return false;
    }
    return true;
}

function judgmentCondition(argument, effect, handlers) {
    const skillInfo = handlers.skillInfo;
    const memberInfo = handlers.memberInfo;
    const {
        styleList,
    } = argument;

    let spCost = 0;
    switch (Number(effect.conditions)) {
        case CONDITIONS.FIRE_STYLE: // 火属性スタイル
            let fireCount = targetCountInclude(styleList, ELEMENT.FIRE);
            return fireCount >= effect.conditions_value;
        case CONDITIONS.ICE_STYLE: // 氷属性スタイル
            let iceCount = targetCountInclude(styleList, ELEMENT.ICE);
            return iceCount >= effect.conditions_value;
        case CONDITIONS.THUNDER_STYLE: // 雷属性スタイル
            let thunderCount = targetCountInclude(styleList, ELEMENT.THUNDER);
            return thunderCount >= effect.conditions_value;
        case CONDITIONS.LIGHT_STYLE: // 光属性スタイル
            let lightCount = targetCountInclude(styleList, ELEMENT.LIGHT);
            return lightCount >= effect.conditions_value;
        case CONDITIONS.DARK_STYLE: // 雷属性スタイル
            let darkCount = targetCountInclude(styleList, ELEMENT.DARK);
            return darkCount >= effect.conditions_value;
        case CONDITIONS.COST_SP_OVER: // 消費SP指定値以上
            if (skillInfo.cost_type === COST_TYPE.SP) {
                spCost = getCostVariable(argument, handlers)
            }
            return spCost >= effect.conditions_value;
        case CONDITIONS.COST_SP_UNDER: // 消費SP指定値以下
            if (skillInfo.cost_type === COST_TYPE.SP) {
                spCost = getCostVariable(argument, handlers)
            }
            return spCost <= effect.conditions_value;
        case CONDITIONS.TOKEN_OVER: // トークン指定値以上
            return memberInfo.token >= effect.conditions_value;
        default:
            break;
    }
    return true;
}

function getAbilityEffectValue(effect, styleList, charaId) {
    let effectSize = effect.effect_size ?? 0;
    let multiplier = 1;
    let memberInfo = getCharaIdToMember(styleList, charaId);

    if (effect.effect_unit) {
        const effectUnit = effect.effect_unit;
        const effectLimit = effect.effect_limit ?? 0;
        switch (effect.effect_no) {
            case constants.EFFECT_VALUE.TOKEN_POWER_UP:
                multiplier = (memberInfo.token ? memberInfo.token : 0);
                break;
            case constants.EFFECT_VALUE.MOTIVATION_GOOD:
                multiplier = targetCountMotivation(styleList, 1);
                break;
            case constants.EFFECT_VALUE.MEMBER_31C:
                multiplier = common.countCharaExist(styleList.selectStyleList, CHARA_ID.MEMBER_31C);
                break;
            default:
                break;
        }
        if (effectLimit) {
            effectSize = Math.min(effectSize + effectUnit * multiplier, effectLimit);
        } else {
            effectSize = effectSize + effectUnit * multiplier;
        }
    }
    return effectSize;
}

// アビリティ効果量合計取得。elementRate は属性を指定した効果に掛ける倍率（雷のアッチェレランドの属性CRTダメージアップ強化）
export function getSumAbilityEffectSize(argument, handlers, effectType, elementRate = 1) {
    const {
        styleList, abilitySettingMap, passiveSettingMap, resonanceList
    } = argument;

    let abilityEffectSize = 0;
    let sumNoneEffectSize = 0;
    let sumPhysicalEffectSize = 0;
    let sumElementEffectSize = 0;
    let activationNoneEffectSize = 0;
    let activationPhysicalEffectSize = 0;
    let activationElementEffectSize = 0;

    abilityLoop((abilityEffect, setting) => {
        let abilityId = abilityEffect.ability_id;
        let effectSize = getAbilityEffectValue(abilityEffect, styleList, setting.chara_id);

        if (ALONE_ACTIVATION_ABILITY_LIST.includes(abilityId)) {
            if (abilityEffect.element !== 0) {
                activationElementEffectSize = Math.max(activationElementEffectSize, effectSize);
            } else if (abilityEffect.physical !== 0) {
                activationPhysicalEffectSize = Math.max(activationPhysicalEffectSize, effectSize);
            } else {
                activationNoneEffectSize = Math.max(activationNoneEffectSize, effectSize);
            }
        } else {
            if (abilityEffect.element !== 0) {
                sumElementEffectSize += effectSize;
            } else if (abilityEffect.physical !== 0) {
                sumPhysicalEffectSize += effectSize;
            } else {
                sumNoneEffectSize += effectSize;
            }
        }
    }, abilitySettingMap, effectType, argument, handlers);

    abilityEffectSize += activationNoneEffectSize + sumNoneEffectSize
        + activationPhysicalEffectSize + sumPhysicalEffectSize
        + (activationElementEffectSize + sumElementEffectSize) * elementRate;

    passiveLoop((passiveEffect, setting) => {
        const effectSize = getAbilityEffectValue(passiveEffect, styleList, setting.chara_id);
        abilityEffectSize += passiveEffect.element ? effectSize * elementRate : effectSize;
    }, passiveSettingMap, effectType, argument, handlers);

    if (resonanceList) {
        resonanceLoop((resonanceEffect, resonance) => {
            const limitCount = resonance.limitCount;
            const effectSize = resonanceEffect[`effect_limit_${limitCount}`];
            abilityEffectSize += effectSize;
        }, resonanceList, effectType, argument, handlers);
    }
    return abilityEffectSize;
}

// 対象範囲判定
function isRangeAreaInclude(charaId, rangeArea, targetCharaId) {
    switch (rangeArea) {
        case RANGE.SELF:
            return charaId === targetCharaId;
        case RANGE.ALLY_ALL:
            return true;
        case RANGE.MEMBER_31C:
            return CHARA_ID.MEMBER_31C.includes(targetCharaId);
        case RANGE.MEMBER_31E:
            return CHARA_ID.MEMBER_31E.includes(targetCharaId);
        case RANGE.MARUYAMA_MEMBER:
            return CHARA_ID.MARUYAMA.includes(targetCharaId);
        case RANGE.RUKA_SHARO:
            return CHARA_ID.RUKA_SHARO.includes(targetCharaId);
        default:
            break;
    }
    return true;
}
