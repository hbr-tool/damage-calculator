import {
    ELEMENT, BUFF, RANGE, CHARA_ID, EFFECT, ENEMY_CLASS, CONDITIONS
    , ALONE_ACTIVATION_ABILITY_LIST
    , STYLE_ID, ABILITY_ID, JEWEL_TYPE, STATUS_KBN
    , COST_TYPE
} from 'utils/const';
import enemyList from "data/enemyList";
import buffEffect from 'data/buffEffect';
import scoreBonusList from "data/scoreBonus";
import * as common from "utils/common";
import * as constants from 'utils/const';
import * as buffLogic from "./buffLogic.js";
import * as logicBuff from "./logicBuff.js";

export const DEBUFF_LIST = [
    BUFF.DEFENSEDOWN, BUFF.ELEMENT_DEFENSEDOWN,
    BUFF.DEFENSEDP, BUFF.ETERNAL_DEFENSEDP, BUFF.ETERNAL_DEFENSEDOWN, BUFF.ELEMENT_ETERNAL_DEFENSEDOWN,
    BUFF.FRAGILE, BUFF.RESISTDOWN, BUFF.ETERNAL_RESISTDOWN, BUFF.ETERNAL_FRAGILE];

export const KIND_ATTACKUP = [BUFF.ATTACKUP, BUFF.ELEMENT_ATTACKUP, BUFF.ETERNAL_ATTACKUP]
export const KIND_DEFENSEDOWN = [BUFF.DEFENSEDOWN, BUFF.ELEMENT_DEFENSEDOWN, BUFF.DEFENSEDP, BUFF.ETERNAL_DEFENSEDP, BUFF.ETERNAL_DEFENSEDOWN, BUFF.ELEMENT_ETERNAL_DEFENSEDOWN]
export const TROOP_KBN = {
    MAIN: "1",
    SUB: "2",
}

// 超越ゲージ
export const TRANSCEND_LIST = [ABILITY_ID.TRANSCEND_FIRE, ABILITY_ID.TRANSCEND_ICE, ABILITY_ID.TRANSCEND_THUNDER, ABILITY_ID.TRANSCEND_LIGHT, ABILITY_ID.TRANSCEND_DARK];

// 倍率表示
function convertToPercentage(value) {
    // 引数×100を計算し、小数点以下2桁目以降を四捨五入してパーセント記号を付ける
    const percentage = (Math.floor(value * 10000) / 100).toFixed(2) + "%";
    return percentage;
}

// ピアス効果量取得
function getEarringEffectSize(otherSetting, type, hitCount) {
    hitCount = hitCount < 1 ? 1 : hitCount;
    hitCount = hitCount > 10 ? 10 : hitCount;
    let earring = otherSetting.earring.split("_");
    if (earring.length === 2) {
        if (earring[0] === type) {
            let effectSize = Number(earring[1]);
            return (effectSize - ((effectSize - 5) / 9 * (hitCount - 1)));
        }
    }
    return 0;
}

// チェーン効果量取得
function getChainEffectSize(otherSetting, type) {
    switch (otherSetting.chain) {
        case "1":
        case "2":
        case "3":
        case "4":
        case "5":
            switch (type) {
                case "skill":
                    return 10;
                case "blast":
                    return 10;
                default:
                    break;
            }
            break;
        default:
            break;
    }
    return 0;
}

// パワプロ存在チェック
export const checkPawapuroExist = (selectStyleList) => {
    return common.checkStyleExist(selectStyleList, STYLE_ID.PAWAPURO);
}

// キャラ重複チェック
export const checkDuplicationChara = (selectStyleList, searchCharaId) => {
    if (searchCharaId) {
        return selectStyleList.some((member, i) => member?.styleInfo.chara_id === searchCharaId);
    }
    return false;
}

// 耐性判定
export const getEnemyResist = (attackInfo, state) => {
    const enemyInfo = state.enemyInfo;
    const correction = state.correction;
    let physicalResist = enemyInfo[`physical_${attackInfo.attack_physical}`] + state.physicalDown[attackInfo.attack_physical];
    let elementResist = enemyInfo[`element_${attackInfo.attack_element}`]
        - correction[`element_${attackInfo.attack_element}`] + state.resistDown[attackInfo.attack_element];
    if (attackInfo.penetration) {
        physicalResist = 100 + attackInfo.penetration;
        elementResist = 100;
    }
    return [physicalResist, elementResist];
}

// バフの絞り込み
export const filteredBuffList = (effectList, attackInfo) => {
    if (!attackInfo) return [];
    const ELEMENT_KIND = [
        BUFF.ELEMENT_ATTACKUP,
        BUFF.ELEMENT_DEFENSEDOWN,
        BUFF.ELEMENT_ETERNAL_DEFENSEDOWN,
        BUFF.ELEMENT_CRITICALRATEUP,
        BUFF.ELEMENT_CRITICALDAMAGEUP,
        BUFF.ETERNAL_RESISTDOWN,
        BUFF.RESISTDOWN
    ]
    const OTHER_ONLY_AREA = [
        RANGE.ALLY_BACK,
        RANGE.SELF_OTHER,
        RANGE.FRONT_OTHER,
        RANGE.OTHER_UNIT,
    ]
    return effectList.filter(effect => {
        switch (effect.effect_type) {
            case constants.EFFECT.FIELD_DEPLOYMENT:
                if (effect.element !== 0 && effect.element !== attackInfo.attack_element) {
                    return false;
                }
                break;
            case constants.EFFECT.GRANT_BUFF:
            case constants.EFFECT.GRANT_DEBUFF:
                if (ELEMENT_KIND.includes(effect.effect_no) && attackInfo.attack_element !== effect.element) {
                    return false;
                }
                if (effect.range_area === RANGE.SELF && effect.use_chara_id !== attackInfo.chara_id) {
                    return false;
                }
                // 自分に使用出来ない攻撃バフ
                if (OTHER_ONLY_AREA.includes(effect.range_area) && effect.use_chara_id === attackInfo.chara_id) {
                    return false;
                }
                break;
            default:
                break;
        }
        return true;
    });
}

// オーブ絞り込み
export const filteredOrb = (buffList, isOrb) => {
    return buffList.filter(buff => {
        if (!isOrb && buff.skill_id > 9000) {
            // オーブスキル
            return false;
        }
        return true;
    });
}

// 効果量取得
export function getEffectSize(argument, effect, buffSetting, memberInfo) {
    const handlers = {
        collect: buffSetting.collect,
        skillInfo: common.getSkillData(effect.skill_id),
        memberInfo
    };
    // バフ強化
    let strengthen = getStrengthen(argument, handlers, effect);
    let effectSize = 0;
    switch (effect.effect_type) {
        case EFFECT.GRANT_BUFF:
            switch (effect.effect_no) {
                case BUFF.FUNNEL: // 連撃
                    effectSize = getFunnelEffectSize(effect);
                    break;
                case BUFF.CRITICALRATEUP: // クリティカル率アップ
                case BUFF.ELEMENT_CRITICALRATEUP: // 属性クリティカル率アップ
                    effectSize = getBuffEffectSize(argument, handlers, effect, buffSetting, EFFECT.CRITICALRATEUP);
                    break;
                case BUFF.CRITICALDAMAGEUP: // クリティカルダメージアップ
                case BUFF.ELEMENT_CRITICALDAMAGEUP: // 属性クリティカルダメージアップ
                    effectSize = getBuffEffectSize(argument, handlers, effect, buffSetting, EFFECT.CRITICAL_DAMAGE_UP);
                    break;
                default:
                    effectSize = getBuffEffectSize(argument, handlers, effect, buffSetting, EFFECT.ATTACKUP);
                    break;
            }
            break;
        case EFFECT.GRANT_DEBUFF:
            switch (effect.effect_no) {
                case BUFF.RESISTDOWN: // 耐性ダウン
                case BUFF.ETERNAL_RESISTDOWN: // 永続耐性ダウン
                    effectSize = getDebuffEffectSize(argument, handlers, effect, buffSetting, EFFECT.RESISTDOWN);
                    break;
                default:
                    effectSize = getDebuffEffectSize(argument, handlers, effect, buffSetting, EFFECT.DEFFENCEDOWN);
                    break;
            }
            break;
        case EFFECT.FIELD_DEPLOYMENT:
            return effect.effect_size + strengthen;
        default:
            break;
    }
    return effectSize * (1 + strengthen / 100);
}

const getJwewelLv = (memberInfo, effect) => {
    let jewelLv = 0;
    let targetJewelType;
    switch (effect.effect_no) {
        case BUFF.ATTACKUP: // 攻撃力アップ
        case BUFF.ELEMENT_ATTACKUP: // 属性攻撃力アップ
        case BUFF.ETERNAL_ATTACKUP: // 永続攻撃力アップ
            targetJewelType = JEWEL_TYPE.SKILL_ATTACKUP;
            break;
        case BUFF.CRITICALRATEUP:	// クリティカル率アップ
        case BUFF.ELEMENT_CRITICALRATEUP:	// 属性クリティカル率アップ
            targetJewelType = JEWEL_TYPE.CRITICALRATE_UP;
            break;
        default:
            break;
    }
    if (memberInfo.styleInfo && memberInfo.styleInfo.jewel_type === targetJewelType) {
        jewelLv = memberInfo.jewelLv;
    }
    return jewelLv;
}

// コスト変更
export function getCostVariable(argument, handlers) {
    let collect = handlers.collect;
    let skillInfo = handlers.skillInfo;
    let spCost = skillInfo.use_cost;
    const {
        abilitySettingMap, passiveSettingMap
    } = argument;

    if (collect?.sphalf) {
        spCost = Math.ceil(spCost / 2);
    } else if (collect?.spzero || spCost === 0) {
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

    passiveLoop((passiveEffect) => {
        costSpUp = Math.max(costSpUp, passiveEffect.effect_size);
    }, passiveSettingMap, EFFECT.COST_SP_UP, argument, handlers);

    spCost += costSpUp - costSpDown;
    spCost = spCost < 0 ? 0 : spCost;
    return spCost;
}

const abilityPassiveCommon = (func, data, info, effectList, effectType, argument, handlers) => {
    for (let effect of effectList) {
        let buffType;
        if (effect.effect_type === EFFECT.GRANT_BUFF) {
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

const abilityLoop = (func, abilitySettingMap, effectType, argument, handlers) => {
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

const passiveLoop = (func, passiveSettingMap, effectType, argument, handlers) => {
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

const resonaceLoop = (func, resonanceList, effectType, argument, handlers) => {
    resonanceList
        .forEach(resonance => {
            const resonanceInfo = common.getResonanceInfo(resonance.resonance_id);
            for (const resonanceEffect of common.getResonanceEffectList(resonance.resonance_id)) {
                resonanceInfo.target_element = resonance.targetElement;
                resonanceEffect.range_area = constants.RANGE.SELF;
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
            return fireCount >= effect.conditions_id;
        case CONDITIONS.ICE_STYLE: // 氷属性スタイル
            let iceCount = targetCountInclude(styleList, ELEMENT.ICE);
            return iceCount >= effect.conditions_id;
        case CONDITIONS.THUNDER_STYLE: // 雷属性スタイル
            let thunderCount = targetCountInclude(styleList, ELEMENT.THUNDER);
            return thunderCount >= effect.conditions_id;
        case CONDITIONS.LIGHT_STYLE: // 光属性スタイル
            let lightCount = targetCountInclude(styleList, ELEMENT.LIGHT);
            return lightCount >= effect.conditions_id;
        case CONDITIONS.DARK_STYLE: // 雷属性スタイル
            let darkCount = targetCountInclude(styleList, ELEMENT.DARK);
            return darkCount >= effect.conditions_id;
        case CONDITIONS.COST_SP_OVER: // 消費SP指定値以上
            if (skillInfo.cost_type === COST_TYPE.SP) {
                spCost = getCostVariable(argument, handlers)
            }
            return spCost >= effect.conditions_id;
        case CONDITIONS.COST_SP_UNDER: // 消費SP指定値以下
            if (skillInfo.cost_type === COST_TYPE.SP) {
                spCost = getCostVariable(argument, handlers)
            }
            return spCost <= effect.conditions_id;
        case CONDITIONS.TOKEN_OVER: // トークン指定値以上
            return memberInfo.token >= effect.conditions_id;
        default:
            break;
    }
    return true;
}

// バフ強化効果量取得
function getStrengthen(argument, handlers, effect) {
    let strengthen = 0;
    const {
        abilitySettingMap, passiveSettingMap, resonanceList, tactics, burst
    } = argument;
    const {
        memberInfo,
    } = handlers;

    switch (effect.effect_type) {
        case EFFECT.GRANT_BUFF:
            // 攻撃力アップ/属性攻撃力アップ
            if (KIND_ATTACKUP.includes(effect.effect_no)) {
                abilityLoop((abilityEffect) => {
                    strengthen += abilityEffect.effect_size;
                }, abilitySettingMap, EFFECT.GIVEATTACKBUFFUP, argument, handlers);

                passiveLoop((passiveEffect) => {
                    strengthen += passiveEffect.effect_size;
                }, passiveSettingMap, EFFECT.GIVEATTACKBUFFUP, argument, handlers);

                resonaceLoop((resonanceEffect, resonance) => {
                    const limitCount = resonance.limitCount;
                    const effectSize = resonanceEffect[`effect_limit_${limitCount}`];
                    strengthen += effectSize;
                }, resonanceList, EFFECT.GIVEATTACKBUFFUP, argument, handlers);

                // タクティクスの補正
                strengthen += isTacticsBurst(tactics, burst, memberInfo) ? 20 : 0;

                strengthen += getDamageOption(argument, EFFECT.GIVEATTACKBUFFUP);
            }
            break;
        case EFFECT.GRANT_DEBUFF:
            // 防御力ダウン/属性防御力ダウン/DP防御力ダウン/永続防御ダウン/永続属性防御ダウン
            if (KIND_DEFENSEDOWN.includes(effect.effect_no)) {
                abilityLoop((abilityEffect) => {
                    strengthen += abilityEffect.effect_size;
                }, abilitySettingMap, EFFECT.GIVEDEFFENCEDEBUFFUP, argument, handlers);

                abilityLoop((abilityEffect) => {
                    strengthen += abilityEffect.effect_size;
                }, abilitySettingMap, EFFECT.GIVEDEBUFFUP, argument, handlers);

                passiveLoop((passiveEffect) => {
                    strengthen += passiveEffect.effect_size;
                }, passiveSettingMap, EFFECT.GIVEDEFFENCEDEBUFFUP, argument, handlers);

                passiveLoop((passiveEffect) => {
                    strengthen += passiveEffect.effect_size;
                }, passiveSettingMap, EFFECT.GIVEDEBUFFUP, argument, handlers);

                resonaceLoop((resonanceEffect, resonance) => {
                    const limitCount = resonance.limitCount;
                    const effectSize = resonanceEffect[`effect_limit_${limitCount}`];
                    strengthen += effectSize;
                }, resonanceList, EFFECT.GIVEDEFFENCEDEBUFFUP, argument, handlers);
                // タクティクスの補正
                strengthen += isTacticsBurst(tactics, burst, memberInfo) ? 20 : 0;

                strengthen += getDamageOption(argument, EFFECT.GIVEDEFFENCEDEBUFFUP);
            }
            // 防御ダウン以外のデバフスキル
            if ([BUFF.FRAGILE, BUFF.ETERNAL_FRAGILE, BUFF.ETERNAL_RESISTDOWN, BUFF.RESISTDOWN].includes(effect.effect_no)) {
                abilityLoop((abilityEffect) => {
                    strengthen += abilityEffect.effect_size;
                }, abilitySettingMap, EFFECT.GIVEDEBUFFUP, argument, handlers);

                passiveLoop((passiveEffect) => {
                    strengthen += passiveEffect.effect_size;
                }, passiveSettingMap, EFFECT.GIVEDEBUFFUP, argument, handlers);
                // タクティクスの補正
                strengthen += isTacticsBurst(tactics, burst, memberInfo) ? 20 : 0;
            }
            break;
        case EFFECT.FIELD_DEPLOYMENT:
            // フィールド強化
            abilityLoop((abilityEffect) => {
                strengthen += abilityEffect.effect_size;
            }, abilitySettingMap, EFFECT.FIELD_STRENGTHEN, argument, handlers);

            passiveLoop((passiveEffect) => {
                strengthen += passiveEffect.effect_size;
            }, passiveSettingMap, EFFECT.FIELD_STRENGTHEN, argument, handlers);
            break;
        default:
            break;
    }
    if (handlers.collect?.strengthen) {
        strengthen += 20;
    }
    return strengthen;
}

// ダメージ計算結果取得
export function getDamageResult(argument, selectSkillLv) {
    const {
        attackInfo, styleList, state, otherSetting,
    } = argument;

    if (!attackInfo) {
        return null;
    }
    const memberInfo = getCharaIdToMember(styleList, attackInfo.chara_id);
    if (!memberInfo) {
        return null;
    }
    let enemyInfo = state.enemyInfo;

    // 引数のfuntionをまとめる
    const handlers = {
        collect: attackInfo.collect,
        skillInfo: common.getSkillData(attackInfo.skill_id),
        memberInfo
    };

    // ステータスアップ
    let statUp = getStatAllUp(argument, handlers);
    // ステータスダウン
    let enemyStatDown = 0;
    if (attackInfo.collect?.statDown) {
        enemyStatDown = Number(attackInfo.collect.statDown);
    }
    let criticalStatDown = Math.max(enemyStatDown, 50);
    let skillPower = getSkillPower(argument, handlers, attackInfo, selectSkillLv, statUp, state, enemyInfo, enemyStatDown);

    let [physical, element] = getEnemyResist(attackInfo, state);

    let buff = getSumBuffEffectSize(argument, handlers);
    let field = getSumEffectSize(argument, EFFECT.FIELD_DEPLOYMENT, EFFECT.FIELD_DEPLOYMENT) / 100;
    buff += field;
    const hpSpecialEffect = getSumAbilityEffectSize(argument, handlers, EFFECT.HP_SPECIAL_EFFECT);

    let debuff = getSumDebuffEffectSize(argument, handlers);
    let debuffDp = getSumEffectSize(argument, EFFECT.GRANT_DEBUFF, EFFECT.DP_DEFFENCEDOWN) / 100;

    let damageRateUp = getDamagerateEffectSize(argument, handlers, attackInfo.hit_count);
    let funnelList = getSumFunnelEffectList(argument, handlers);

    let token = getSumTokenEffectSize(attackInfo, memberInfo);
    let enemyDefenceRate = getEnemyDefenceRate(argument);
    let overdrive = 1;
    if (enemyInfo.enemy_class !== constants.ENEMY_CLASS.SCORE_ATTACK_EX) {
        overdrive = 1 + Number(otherSetting.overdrive) / 10;
    } else {
        const overDroveRate = [0, 50, 150, 200, 250, 300];
        overdrive = 1 + Number(overDroveRate[otherSetting.overdrive]) / 100;
    }

    // 表示用
    const hpSpecial = (attackInfo.hp_damege + hpSpecialEffect) / 100;
    const dpSpecial = attackInfo.dp_damege / 100;
    let funnel = 1 + funnelList.reduce((accumulator, currentValue) => accumulator + currentValue, 0) / 100;
    let special = 1 + Number(state.dpRate[0] === 0 ? hpSpecial : dpSpecial);

    // 個別設定
    let skillUniqueRate = 1;
    if (attackInfo.rest_dp && attackInfo.dp_rate) {
        let dpRate = attackInfo.dp_rate;
        if (attackInfo.rest_dp === 1) {
            // 残DPが高いほど威力アップ
            dpRate = dpRate < 60 ? 60 : dpRate;
            skillUniqueRate += (dpRate - 100) / 200
        }
        if (attackInfo.rest_dp === 2) {
            // 残DPが低いほど威力アップ
            dpRate = dpRate > 100 ? 100 : dpRate;
            skillUniqueRate += (100 - dpRate) / 100 * 75 / 100;
        }
    }

    if (attackInfo.rest_sp === 1 && attackInfo.collect?.costSp) {
        // 消費SPが多いほど威力アップ
        let sp = attackInfo.collect?.costSp;
        skillUniqueRate = (sp > 30 ? 30 : sp) / 30;
    }

    let criticalPower = getSkillPower(argument, handlers, attackInfo, selectSkillLv, statUp, state, enemyInfo, criticalStatDown);
    let criticalRate = getCriticalRate(argument, handlers);
    let criticalBuff = getCriticalBuff(argument, handlers);

    let fixed = token * physical / 100 * element / 100 * enemyDefenceRate * skillUniqueRate * overdrive;
    const calcArgs = {
        state, attackInfo, buff, debuff, debuffDp, fixed, damageRateUp, funnelList, otherSetting,
        hpSpecial, dpSpecial
    }

    const normalAvgResult =
        calculateDamage(calcArgs, skillPower);
    const normalMinResult =
        calculateDamage(calcArgs, skillPower * 0.9);
    const normalMaxResult =
        calculateDamage(calcArgs, skillPower * 1.1);

    fixed *= criticalBuff;
    calcArgs.fixed = fixed;
    const criticalAvgResult =
        calculateDamage(calcArgs, criticalPower);
    const criticalMinResult =
        calculateDamage(calcArgs, criticalPower * 0.9);
    const criticalMaxResult =
        calculateDamage(calcArgs, criticalPower * 1.1);

    if (state.dpRate[0] > 0) {
        debuff += debuffDp;
    }

    return {
        normalResult: {
            avg: normalAvgResult,
            min: normalMinResult,
            max: normalMaxResult,
            skillPower: skillPower,
        },
        criticalResult: {
            avg: criticalAvgResult,
            min: criticalMinResult,
            max: criticalMaxResult,
            skillPower: criticalPower,
        },
        buff: convertToPercentage(buff),
        debuff: convertToPercentage(debuff),
        special: convertToPercentage(special),
        funnel: convertToPercentage(funnel),
        physical: convertToPercentage(physical / 100),
        element: convertToPercentage(element / 100),
        token: convertToPercentage(token),
        overdrive: convertToPercentage(overdrive),
        damageRate: state.damageRate + "%",
        enemyDefenceRate: convertToPercentage(enemyDefenceRate),
        skillUniqueRate: convertToPercentage(skillUniqueRate),
        criticalRate: convertToPercentage(criticalRate / 100),
        criticalBuff: convertToPercentage(criticalBuff),
    }
}

// ダメージの詳細計算
function calculateDamage(calcArgs, basePower) {
    const { state, attackInfo, buff, debuff, debuffDp, fixed, damageRateUp, funnelList, otherSetting,
        hpSpecial, dpSpecial
    } = calcArgs;
    let enemyInfo = state.enemyInfo;
    let damageRate = state.damageRate;
    let maxDamageRate = state.maxDamageRate;
    let destruction = Number(enemyInfo.destruction);
    destruction *= (1 - state.correction.destruction_resist / 100);
    let dpPenetration = state.dpRate.length === 1 || state.dpRate[1] === 0;
    let restDp = Array(state.dpRate.length).fill(0);
    let dpNo = -1;  // 現在の使用DPゲージ番号を取得
    for (let i = 0; i < state.dpRate.length; i++) {
        restDp[i] = 0;
        if (state.dpRate[i] > 0) {
            restDp[i] = Number(enemyInfo.max_dp.split(",")[i]) * state.dpRate[i] / 100;
        }
        if (restDp[i] > 0) {
            dpNo = i;
        }
    }
    let restHp = enemyInfo.max_hp * state.hpRate / 100 * (1 + state.correction.hp_rate / 100);
    let hitCount = attackInfo.hit_count;
    let destruction_size = destruction * attackInfo.destruction * damageRateUp;
    let damage = 0;
    let special;

    // ダメージ処理
    function procDamage(power, addDestruction) {
        let addBuff = 0;
        let addDebuff = 0;
        if (restDp[0] <= 0 && dpPenetration) {
            special = 1 + hpSpecial;
            addBuff = getEarringEffectSize(otherSetting, "attack", hitCount) / 100;
            addDebuff = 0;
        } else {
            special = 1 + dpSpecial;
            addBuff = getEarringEffectSize(otherSetting, "break", hitCount) / 100;
            addDebuff = debuffDp;
        }
        let hitDamage = Math.floor(power * (buff + addBuff) * (debuff + addDebuff) * fixed * special * damageRate / 100);

        if (restDp[dpNo] > 0) {
            restDp[dpNo] -= hitDamage;
        } else if (dpNo >= 1) {
            restDp[dpNo - 1] -= hitDamage;
        } else {
            restHp -= hitDamage;
        }
        if (restDp[0] <= 0 && dpPenetration) {
            damageRate += addDestruction;
            if (damageRate > maxDamageRate) damageRate = maxDamageRate;
        }
        hitDamage = hitDamage < 1 ? 1 : hitDamage;
        damage += hitDamage
    }
    // 通常分ダメージ処理
    let hitList = [];
    if (attackInfo.damege_distribution) {
        hitList = attackInfo.damege_distribution.split(",");
    } else {
        const value = 100 / hitCount;
        hitList = new Array(hitCount).fill(value);
    }
    hitList.forEach(value => {
        procDamage(basePower * value / 100, destruction_size / hitCount);
    });
    // 連撃分ダメージ処理
    funnelList.forEach(value => {
        procDamage(basePower * value / 100, destruction_size * value / 100);
    });

    const billion = 1_000_000_000;
    if (damage > billion) {
        damage = billion * (2 - Math.exp(0.7 - 0.7 * (damage / billion)));
    }
    if (damage > billion * 2) {
        damage = billion * 2;
    }

    return {
        damage: Math.floor(damage),
        restDp: restDp,
        restHp: restHp,
        damageRate: Math.round(damageRate * 10) / 10,
    };
}

// 基礎攻撃力取得
export function getSkillPower(argument, handlers, attackInfo, selectSkillLv, statUp, state, enemyInfo, enemyStatDown) {
    const memberInfo = handlers.memberInfo;
    let jewelLv = 0;
    if (memberInfo.styleInfo.jewel_type === JEWEL_TYPE.ATTACK_UP) {
        jewelLv = memberInfo.jewelLv;
    }
    let enemyStat = Math.max(Number(enemyInfo.enemy_stat) + (state.correction.stat_up || 0) - enemyStatDown, 0);
    let status = getStatus(argument, handlers, attackInfo, statUp);
    return calcAttackEffectSize(attackInfo, status, enemyStat, selectSkillLv, jewelLv)
}

// 基礎攻撃力計算
export function calcAttackEffectSize(attackInfo, status, enemyStat, skillLv, jewelLv) {
    let minPower = attackInfo.min_power * (1 + 0.05 * (skillLv - 1));
    let maxPower = attackInfo.max_power * (1 + 0.02 * (skillLv - 1));
    let skillStat = attackInfo.param_limit;
    let basePower;
    // 宝珠分以外
    if (enemyStat > status) {
        basePower = minPower / skillStat * (status - enemyStat + skillStat);
        basePower = basePower < 1 ? 1 : basePower;
    } else if (enemyStat + skillStat > status) {
        basePower = (maxPower - minPower) / skillStat * (status - enemyStat) + minPower;
    } else {
        basePower = maxPower;
        basePower += maxPower * (status - enemyStat - skillStat) * 0.0025;
    }

    // 宝珠分(SLvの恩恵を受けない)
    if (jewelLv > 0) {
        let jewelStat = skillStat + jewelLv * 20;
        let jewelPower = 0;
        if (enemyStat > status) {
            jewelPower += (attackInfo.min_power / jewelStat * (status - enemyStat + jewelStat)) * jewelLv * 0.02;
        } else if (enemyStat + jewelStat > status) {
            jewelPower += ((attackInfo.max_power - attackInfo.min_power) / jewelStat * (status - enemyStat) + attackInfo.min_power) * jewelLv * 0.02;
        } else {
            jewelPower += attackInfo.max_power * jewelLv * 0.02;
        }
        jewelPower = jewelPower < 0 ? 0 : jewelPower;
        basePower += jewelPower;
    }
    return Math.floor(basePower * 100) / 100;
}

// 効果量合計
export function getSumEffectSize(argument, grant, effectType) {
    const {
        selectBuffKeyMap,
        buffSettingMap,
        attackUpBuffs,
        defDownBuffs,
        criticalBuffs
    } = argument;
    let effectSize = 0;
    let buffKindList = [];

    if (effectType === EFFECT.FIELD_DEPLOYMENT) {
        buffKindList = [""];
    } else {
        buffKindList = buffEffect.filter(buff => buff.effect_type === effectType).map(buff => buff.buff_kbn);
    }
    buffKindList.forEach(buffKind => {
        const buffKey = logicBuff.getBuffKey(grant, buffKind);
        // バフ一覧に存在しないキーは除外
        if (!buffLogic.isExistBuff(attackUpBuffs, defDownBuffs, criticalBuffs, buffKey)) {
            return;
        }
        const selectedKeys = selectBuffKeyMap[buffKey];
        if (selectedKeys) {
            selectedKeys.forEach((selectedKey, index) => {
                if (selectedKey) {
                    effectSize += buffSettingMap[buffKey][index][selectedKey]?.calcEffectSize || 0;
                }
            })
        }
    })

    // 自由入力はバフ扱い
    effectSize += getDamageOption(argument, effectType);
    return effectSize;
}

const getDamageOption = (argument, effectType) => {
    const {
        attackInfo,
        damageOption,
        state
    } = argument;
    const enemyInfo = state.enemyInfo;
    const enemyClass = enemyInfo.enemy_class;
    if (enemyClass === ENEMY_CLASS.VISIONARY_SPIRAL || enemyClass === ENEMY_CLASS.FREE_INPUT) {
        switch (effectType) {
            case EFFECT.ATTACKUP:
                return damageOption.attackUp;
            case EFFECT.CRITICALRATEUP:
                return damageOption.criticalRateUp;
            case EFFECT.CRITICAL_DAMAGE_UP:
                return damageOption.criticalDamageUp;
            case EFFECT.DAMAGERATEUP:
                return damageOption.damageRateUp;
            case EFFECT.GIVEATTACKBUFFUP:
                return damageOption.attackUpEffectUp;
            case EFFECT.GIVEDEFFENCEDEBUFFUP:
                return damageOption.defenseDownEffectUp;
            case EFFECT.PHYSICAL_DOWN:
                return damageOption.physicalDown;
            case EFFECT.RESISTDOWN:
                if (attackInfo?.attack_element === ELEMENT.NORMAL) {
                    return 0;
                }
                return damageOption.elementDown;
            default:
                break;
        }
    }
    return 0;
}

// 合計バフ効果量取得
function getSumBuffEffectSize(argument, handlers) {
    const {
        state, attackInfo, otherSetting, tactics, burst
    } = argument;
    const {
        memberInfo,
    } = handlers;
    // スキルバフ合計
    let sumBuff = getSumEffectSize(argument, EFFECT.GRANT_BUFF, EFFECT.ATTACKUP);
    // 攻撃力アップアビリティ
    sumBuff += getSumAbilityEffectSize(argument, handlers, EFFECT.ATTACKUP);
    // 属性リング(0%-10%)
    sumBuff += Number(otherSetting.ring);
    sumBuff += getChainEffectSize(otherSetting, "skill");
    // タクティクス(超越ゲージ)
    if (isTacticsBurst(tactics, burst, memberInfo)) {
        let isTarget = false;
        if (tactics > 10) {
            isTarget = true;
        } else {
            isTarget = tactics === attackInfo.attack_element;
        }
        if (isTarget) {
            sumBuff += 300;
        }
    }

    // トークン
    // sumBuff += getSumTokenAbilitySize(handlers, EFFECT.TOKEN_ATTACKUP);
    // 士気
    sumBuff += memberInfo.morale ? memberInfo.morale * 5 : 0;
    // スコアタグレード
    if (state.correction.power_up) {
        sumBuff += state.correction.power_up;
    }
    if (state.correction[`element_power_up_${attackInfo.attack_element}`]) {
        sumBuff += state.correction[`element_power_up_${attackInfo.attack_element}`];
    }
    return 1 + sumBuff / 100;
}

// 合計デバフ効果量取得
function getSumDebuffEffectSize(argument, handlers) {
    // スキルデバフ合計
    let sumBuff = getSumEffectSize(argument, EFFECT.GRANT_DEBUFF, EFFECT.DEFFENCEDOWN);
    // // 防御ダウンアビリティ
    sumBuff += getSumAbilityEffectSize(argument, handlers, EFFECT.DEFFENCEDOWN);
    return 1 + sumBuff / 100;
}

// 合計連撃効果量取得
function getSumFunnelEffectList(argument, handlers) {
    // スキル連撃は最大2個分
    const skillFunnelList = [];
    // アビリティ連撃は単独発動
    const abilityFunnelList = [];
    const {
        selectBuffKeyMap,
        abilitySettingMap,
        passiveSettingMap,
        state,
        damageOption
    } = argument;
    const {
        enemyInfo
    } = state;


    // 連撃効果の追加
    const addAbilityFunnel = (size, count) => {
        const currentTotal = abilityFunnelList.reduce((sum, value) => sum + value, 0);
        const newTotal = size * count;

        // 今回の合計値が大きい場合は差し替え
        if (newTotal > currentTotal) {
            abilityFunnelList.length = 0;

            for (let i = 0; i < count; i++) {
                abilityFunnelList.push(size);
            }
        }
    };

    // 自由入力分
    switch (enemyInfo?.enemy_class) {
        case ENEMY_CLASS.VISIONARY_SPIRAL:
        case ENEMY_CLASS.FREE_INPUT:
            switch (damageOption.funnelUp) {
                case 1:
                case 2:
                case 3:
                case 4:
                case 5:
                case 6:
                    addAbilityFunnel(25, damageOption.funnelUp);
                    break;
                case 11:
                case 12:
                case 13:
                case 14:
                case 15:
                case 16:
                    addAbilityFunnel(50, damageOption.funnelUp - 10);
                    break;
                default:
                    break;
            }
            break;
        default:
            break;
    }

    // スキルバフ合計
    const funnelKey = logicBuff.getBuffKey(EFFECT.GRANT_BUFF, BUFF.FUNNEL);
    const selectedKey = selectBuffKeyMap[funnelKey];
    if (selectedKey) {
        selectedKey.forEach(selectedKey => {
            let key = selectedKey.split('_');
            if (key[0] === "buff") {
                let buffId = Number(key[1]);
                let buffInfo = common.getBuffIdToEffect(buffId);
                if (buffInfo) {
                    for (let i = 0; i < buffInfo.effect_count; i++) {
                        skillFunnelList.push(buffInfo.effect_size);
                    }
                }
            } else {
                let abilityId = Number(key[1]);
                switch (abilityId) {
                    case ABILITY_ID.KISHIN:
                    case ABILITY_ID.SHINI:
                        addAbilityFunnel(25, 3);
                        break;
                    default:
                        break;
                }
            }

        })
    }

    passiveLoop((passiveEffect) => {
        if (BUFF.ABILITY_FUNNEL === Number(passiveEffect.effect_no)) {
            addAbilityFunnel(passiveEffect.effect_size, passiveEffect.effect_count);
        }
    }, passiveSettingMap, [EFFECT.GRANT_BUFF], argument, handlers);

    abilityLoop((abilityEffect) => {
        if (BUFF.ABILITY_FUNNEL === Number(abilityEffect.effect_no)) {
            addAbilityFunnel(abilityEffect.effect_size, abilityEffect.effect_count);
        }
    }, abilitySettingMap, [EFFECT.GRANT_BUFF], argument, handlers);

    const funnelList = skillFunnelList.concat(abilityFunnelList);
    // 降順でソート
    funnelList.sort(function (a, b) {
        return b - a;
    });
    return funnelList;
}

// 破壊率上昇
function getDamagerateEffectSize(argument, handlers, hitCount) {
    const {
        state, attackInfo, otherSetting, tactics, burst
    } = argument;
    const {
        memberInfo,
    } = handlers;

    let destructionEffectSize = 100;
    destructionEffectSize += getSumEffectSize(argument, EFFECT.GRANT_BUFF, EFFECT.DAMAGERATEUP);
    destructionEffectSize += getSumAbilityEffectSize(argument, handlers, EFFECT.DAMAGERATEUP);
    destructionEffectSize += getEarringEffectSize(otherSetting, "blast", 11 - hitCount);
    destructionEffectSize += getChainEffectSize(otherSetting, "skill");
    // タクティクス(超越ゲージ)
    if (isTacticsBurst(tactics, burst, memberInfo)) {
        let isTarget = false;
        if (tactics > 10) {
            isTarget = true;
        } else {
            isTarget = tactics === attackInfo.attack_element;
        }
        if (isTarget) {
            destructionEffectSize += 10;
        }
    }
    // スコアタグレード
    if (state.correction.destruction) {
        destructionEffectSize += state.correction.destruction;
    }
    return destructionEffectSize / 100;
}

// クリティカル率取得
function getCriticalRate(argument, handlers) {
    const {
        attackInfo, selectBuffKeyMap,
    } = argument;
    const enemyInfo = argument.state?.enemyInfo;
    const memberInfo = handlers.memberInfo;

    let criticalRate = 1.5;
    if (attackInfo?.penetration) {
        criticalRate = 100;
    } else {
        let diff = (memberInfo.luk - enemyInfo.enemy_stat);
        criticalRate += diff > 0 ? diff * 0.04 : 0;
        criticalRate = criticalRate > 15 ? 15 : criticalRate;
        criticalRate += getSumEffectSize(argument, EFFECT.GRANT_BUFF, EFFECT.CRITICALRATEUP);
        criticalRate += getSumAbilityEffectSize(argument, handlers, EFFECT.CRITICALRATEUP);
        // チャージ
        criticalRate += (selectBuffKeyMap[logicBuff.getBuffKey(EFFECT.GRANT_BUFF, BUFF.CHARGE)]?.[0] ?? 0) ? 20 : 0;
        // 永遠なる誓い
        criticalRate += (selectBuffKeyMap[logicBuff.getBuffKey(EFFECT.GRANT_BUFF, BUFF.ETERNAL_OARH)]?.[0] ?? 0) ? 100 : 0;
    }
    return criticalRate > 100 ? 100 : criticalRate;
}

// クリティカルバフ取得
function getCriticalBuff(argument, handlers) {
    let criticalBuff = 50;
    criticalBuff += getSumEffectSize(argument, EFFECT.GRANT_BUFF, EFFECT.CRITICAL_DAMAGE_UP);
    criticalBuff += getSumAbilityEffectSize(argument, handlers, EFFECT.CRITICAL_DAMAGE_UP);
    return 1 + criticalBuff / 100;
}
// トークン効果量
function getSumTokenEffectSize(attackInfo, attackMemberInfo) {
    // トークン
    let tokenCount = attackMemberInfo.token ? attackMemberInfo.token : 0;
    if (attackInfo.token_power_up === 1) {
        return 1 + tokenCount * 16 / 100;
    }
    return 1;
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

// アビリティ効果量合計取得
function getSumAbilityEffectSize(argument, handlers, effectType) {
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
        + activationElementEffectSize + sumElementEffectSize;

    passiveLoop((passiveEffect, setting) => {
        abilityEffectSize += getAbilityEffectValue(passiveEffect, styleList, setting.chara_id);
    }, passiveSettingMap, effectType, argument, handlers);

    if (resonanceList) {
        resonaceLoop((resonanceEffect, resonance) => {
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

// 対象数判定
function targetCountInclude(styleList, targetElement) {
    let count = 0;
    styleList.selectStyleList.forEach((style) => {
        if (isElementInclude(style?.styleInfo, targetElement)) {
            count++;
        }
    })
    return count;
}

// 属性判定
export function isElementInclude(styleInfo, targetElement) {
    if (!styleInfo) {
        return false;
    }
    if (targetElement === constants.ELEMENT.NORMAL) {
        return true;
    }
    if (styleInfo.element === constants.ELEMENT.VOID) {
        return true;
    }
    if (targetElement < 10) {
        return styleInfo.element === targetElement || styleInfo.element2 === targetElement;
    } else {
        targetElement -= 10;
        return styleInfo.element !== targetElement && styleInfo.element2 !== targetElement;
    }
}

// やるき対象数判定
function targetCountMotivation(styleList, motivation) {
    let count = 0;
    styleList.selectStyleList.forEach((style) => {
        let styleMotivation = 0;
        if (style) {
            styleMotivation = style.motivation ? style.motivation : 0;
        } else {
            styleMotivation = undefined;
        }
        if (styleMotivation <= motivation) {
            count++;
        }
    })
    return count;
}

// キャラIDからメンバー情報取得
export function getCharaIdToMember(styleList, charaId) {
    const filteredMember = (styleList) => {
        const filterList = styleList.filter((obj) => obj?.styleInfo?.chara_id === charaId);
        return filterList.length > 0 ? filterList[0] : undefined;
    }
    let member;
    member = filteredMember(styleList.selectStyleList);
    if (!member) {
        member = filteredMember(styleList.subStyleList)
    }
    return member;
}

// キャラIDがメインかサブか判定
export function getCharaIdToTroopKbn(styleList, charaId) {
    const filteredMember = (styleList) => {
        const filterList = styleList.filter((obj) => obj?.styleInfo?.chara_id === charaId);
        return filterList.length > 0 ? filterList[0] : undefined;
    }
    let member = filteredMember(styleList.selectStyleList);
    if (member) {
        return TROOP_KBN.MAIN;
    }
    member = filteredMember(styleList.subStyleList)
    if (member) {
        return TROOP_KBN.SUB;
    }
    return undefined;
}


// キャラIDがメインかサブか判定
export function getStyleIdToTroopKbn(styleList, styleId) {
    const filteredMember = (styleList) => {
        const filterList = styleList.filter((obj) => obj?.styleInfo?.style_id === styleId);
        return filterList.length > 0 ? filterList[0] : undefined;
    }
    let member = filteredMember(styleList.selectStyleList);
    if (member) {
        return TROOP_KBN.MAIN;
    }
    member = filteredMember(styleList.subStyleList)
    if (member) {
        return TROOP_KBN.SUB;
    }
    return undefined;
}

// 敵ステータス更新
export function updateEnemyStatus(enemyClassNo, enemyInfo) {
    const enemyClass = 99;
    let filteredEnemy = enemyList.filter((obj) => obj.enemy_class === enemyClass && obj.enemy_class_no === enemyClassNo);
    let index = enemyList.findIndex((obj) => obj === filteredEnemy[0]);
    Object.assign(enemyList[index], enemyInfo);
}

export const getStatus = (argument, handlers, info, statUp) => {
    let molecule = 0;
    let denominator = 0;
    let status = 0;
    if (info.ref_status_1 !== 0) {
        status = getStatusUnit(argument, handlers, STATUS_KBN[info.ref_status_1])
        molecule += (status + statUp) * 2;
        denominator += 2;
    }
    if (info.ref_status_2 && info.ref_status_2 !== 0) {
        status = getStatusUnit(argument, handlers, STATUS_KBN[info.ref_status_2])
        molecule += status + statUp;
        denominator += 1;
    }
    if (info.ref_status_3 && info.ref_status_3 !== 0) {
        status = getStatusUnit(argument, handlers, STATUS_KBN[info.ref_status_3])
        molecule += status + statUp;
        denominator += 1;
    }
    return molecule / denominator;
}

const getStatusUnit = (argument, handlers, strStatus) => {
    const memberInfo = handlers.memberInfo;
    let status = memberInfo[strStatus];
    switch (strStatus) {
        case "str":
            status += getSumAbilityEffectSize(argument, handlers, constants.EFFECT.STATUSUP_VALUE_STR);
            break;
        case "dex":
            status += getSumAbilityEffectSize(argument, handlers, constants.EFFECT.STATUSUP_VALUE_DEX);
            break;
        case "con":
            status += getSumAbilityEffectSize(argument, handlers, constants.EFFECT.STATUSUP_VALUE_CON);
            break;
        case "mnd":
            status += getSumAbilityEffectSize(argument, handlers, constants.EFFECT.STATUSUP_VALUE_MND);
            break;
        case "int":
            status += getSumAbilityEffectSize(argument, handlers, constants.EFFECT.STATUSUP_VALUE_INT);
            break;
        case "luk":
            status += getSumAbilityEffectSize(argument, handlers, constants.EFFECT.STATUSUP_VALUE_LUK);
            break;
        default:
            break;
    }
    const attackInfo = handlers.attackInfo;
    // 暫定対応
    // ラグナロク・ノヴァ(リベンジ10)
    if ([265, 267].includes(attackInfo?.attack_id)) {
        status += 20;
    }
    // ファイブサンダー・ジョーズ
    if ([269].includes(attackInfo?.attack_id)) {
        status += 40;
    }
    return status;
}

// バフ効果量取得
function getBuffEffectSize(argument, handlers, effect, buffSetting, effectType) {
    const buffEffect = common.getBuffEffectType(effect.effect_no, effectType);
    if (!buffEffect) {
        return 0;
    }
    // ステータスによる補正無し
    if (!buffEffect.ref_status_1) {
        return effect.effect_size ?? buffEffect.effect_size ?? 0;
    }
    // ステータス
    const statUp = getStatAllUp(argument, handlers);
    const status = getStatus(argument, handlers, buffEffect, statUp);
    const skillLv = buffSetting.skill_lv;
    const jewelLv = getJwewelLv(handlers.memberInfo, effect);
    // バフ自体の規定値、固定の値、可変の順
    const minPower = buffEffect.effect_size ?? effect.effect_size ?? effect.min_power;
    const maxPower = buffEffect.effect_size ?? effect.effect_size ?? effect.max_power;
    const skillStat = effect.param_limit ?? 0;
    return calcBuffEffectSize(minPower, maxPower, skillStat, status, skillLv, jewelLv);
}

// バフ効果量計算
export function calcBuffEffectSize(skillMinPower, skillMaxPower, skillStat, status, skillLv, jewelLv) {
    let minPower = skillMinPower * (1 + 0.03 * (skillLv - 1));
    let maxPower = skillMaxPower * (1 + 0.02 * (skillLv - 1));
    let effectSize = 0;

    // 宝珠分以外
    if (status < skillStat) {
        effectSize = (maxPower - minPower) / skillStat * status + minPower;
    } else {
        effectSize = maxPower * (1 + (status - skillStat) * 0.0002);
    }
    // 宝珠分(SLvの恩恵を受けない)
    if (jewelLv > 0) {
        let jewelStat = skillStat + jewelLv * 60;
        if (status > jewelStat) {
            effectSize += skillMaxPower * jewelLv * 0.04;
        } else {
            effectSize += ((skillMaxPower - skillMinPower) / jewelStat * status + skillMinPower) * jewelLv * 0.04;
        }
    }
    return effectSize;
}

// デバフ効果量
function getDebuffEffectSize(argument, handlers, effect, buffSetting, effectType) {
    const { memberInfo } = handlers;
    const { state } = argument;
    // 対象チェック
    const buffEffect = common.getBuffEffectType(effect.effect_no, effectType);
    if (!buffEffect) {
        return 0;
    }
    let jewelLv = 0;
    if (memberInfo.styleInfo && memberInfo.styleInfo.jewel_type === JEWEL_TYPE.SKILL_DEBUFFUP) {
        jewelLv = memberInfo.jewelLv;
    }
    // ステータスによる補正無し
    if (!buffEffect.ref_status_1) {
        return (effect.effect_size ?? buffEffect.effect_size ?? 0) * (1 + jewelLv * 0.02);
    }
    if (!state) {
        return 0;
    }
    // ステータス
    let statUp = getStatAllUp(argument, handlers);
    let enemyInfo = state.enemyInfo;
    let enemyStat = Number(Number(enemyInfo.enemy_stat) + (state.correction.stat_up || 0));
    let enemyStatDown = 0;
    if (buffSetting.collect?.statDown) {
        enemyStatDown = Number(buffSetting.collect.statDown);
    }
    enemyStat = Math.max(enemyStat - enemyStatDown, 0);

    let skillLv = buffSetting.skill_lv;
    let status = getStatus(argument, handlers, buffEffect, statUp);
    return calcDebuffEffectSize(effect, status, enemyStat, skillLv, jewelLv);
}

// デバフ効果量
export function calcDebuffEffectSize(effect, status, enemyStat, skillLv, jewelLv) {
    let minPower = effect.min_power * (1 + 0.05 * (skillLv - 1));
    let maxPower = effect.max_power * (1 + 0.02 * (skillLv - 1));
    let skillStat = effect.param_limit;
    let effectSize = 0;
    // 宝珠分以外
    if (status - enemyStat < 0) {
        effectSize = minPower;
    } else if (status - enemyStat < skillStat) {
        effectSize = (maxPower - minPower) / skillStat * (status - enemyStat) + minPower;
    } else {
        effectSize = maxPower * (1 + (status - enemyStat - skillStat) * 0.001);
    }

    // 宝珠分(SLvの恩恵を受けない)
    if (jewelLv > 0) {
        let jewelStat = skillStat + jewelLv * 20;
        let jewelPower = 0;
        if (enemyStat > status) {
            jewelPower = effect.min_power * jewelLv * 0.02;
        } else if (enemyStat + jewelStat > status) {
            jewelPower = ((effect.max_power - effect.min_power) / jewelStat * (status - enemyStat) + effect.min_power) * jewelLv * 0.02;
        } else {
            jewelPower = effect.max_power * jewelLv * 0.02;
        }
        jewelPower = jewelPower < 0 ? 0 : jewelPower;
        effectSize += jewelPower;
    }
    return effectSize;
}

// 連撃効果量
function getFunnelEffectSize(effect) {
    return effect.effect_size * effect.effect_count;
}

// 敵防御力取得
function getEnemyDefenceRate(argument) {
    const {
        state,
        damageOption
    } = argument;
    const {
        enemyInfo
    } = state;

    let enemyDefenceRate = 1;
    if (state.correction.defense_rate) {
        let count = 1;
        if (state.correction.defense_rate.conditions?.includes("step_turn")) {
            let turn = Number(state.correction.defense_rate.conditions.replace("step_turn", ""));
            count = Math.floor(state.score.turnCount / turn);
        }
        enemyDefenceRate = (1 - state.correction.defense_rate.size / 100) ** count;
    }
    switch (enemyInfo?.enemy_class) {
        case ENEMY_CLASS.HARD_LAYER:
            // スカルフェザー
            if (enemyInfo?.enemy_class_no === 12 || enemyInfo?.enemy_class_no === 13) {
                const defenceRate = 5 / 100;
                enemyDefenceRate = (1 - defenceRate) ** state.hard.skullFeatherDeffense;
            }
            break;
        case ENEMY_CLASS.VISIONARY_SPIRAL:
        case ENEMY_CLASS.FREE_INPUT:
            enemyDefenceRate = damageOption.enemyDefenseRate / 100;
            break;
        default:
            break;
    }
    return enemyDefenceRate;
}

// 全ステータスアップ取得
export function getStatAllUp(argument, handler) {
    const {
        styleList, state, abilitySettingMap, passiveSettingMap,
        tactics, burst
    } = argument;
    const {
        memberInfo, collect
    } = handler;
    const enemyInfo = state.enemyInfo;
    let tearsOfDreams = 0;
    // 夢の泪
    if (enemyInfo?.enemy_class === ENEMY_CLASS.HARD_LAYER) {
        const tearsOfDreamsList = [0, 12, 12, 12, 12, 15, 15, 15, 15, 15, 20, 20, 20, 20, 20, 20]
        tearsOfDreams = tearsOfDreamsList[enemyInfo.enemy_class_no] * Number(state.hard.tearsOfDreams);
    }
    // 属性ボーナス
    let elemetalBonus = 0;
    if (enemyInfo?.enemy_class === ENEMY_CLASS.HARD_LAYER_EX) {
        state.hardEx.bonusElement.forEach((bonus, index) => {
            if (bonus) {
                if (isElementInclude(memberInfo.styleInfo, index)) {
                    elemetalBonus = 30;
                }
            }
        });
    }
    // スコアタボーナス
    let scoreBonus = 0;
    if (enemyInfo?.enemy_class === ENEMY_CLASS.SCORE_ATTACK || enemyInfo?.enemy_class === ENEMY_CLASS.SCORE_ATTACK_EX) {
        const selectHalf = state.score.half
        let physical = common.getCharaData(memberInfo.styleInfo.chara_id).physical;
        const targetConditions = [`element_${memberInfo.styleInfo.element}`, `element_${memberInfo.styleInfo.element2}`, `physical_${physical}`];

        scoreBonusList
            .filter(obj =>
                obj.score_attack_no === enemyInfo.sub_no &&
                (obj.half === 0 || obj.half === selectHalf)
            )
            .forEach(obj => {
                if (targetConditions.includes(obj.conditions)) {
                    scoreBonus = Math.max(obj.effect_size, scoreBonus);
                }
            });
    }
    // 士気
    let morale = memberInfo.morale ? memberInfo.morale * 5 : null;
    // ステータスアップ
    let memberStatUp = collect?.statUp ? collect?.statUp : null;
    // やる気
    let motivation = null;
    if (checkPawapuroExist(styleList.selectStyleList)) {
        const MOTIVATION_LIST = [50, 25, 10, -5, -10];
        motivation = MOTIVATION_LIST[memberInfo.motivation ? memberInfo.motivation : 0];
    }
    const candidates = [morale, memberStatUp, motivation].filter(v => v != null);
    const statUp = candidates.length > 0 ? Math.max(...candidates) : 0;
    // パッシブ(能力固定上昇)
    const handlers = {
        memberInfo, styleList, abilitySettingMap, passiveSettingMap, state, resonanceList: []
    };
    const passiveStatusUp = getSumAbilityEffectSize(argument, handlers, EFFECT.STATUSUP_ALL_VALUE);
    // 部隊シンクロ
    let syncBonus = 0;
    if (tactics > 10) {
        syncBonus = isTacticsBurst(tactics, burst, memberInfo) ? 50 : 0;
    }
    return tearsOfDreams + scoreBonus + elemetalBonus + statUp + passiveStatusUp + syncBonus;
}

const isTacticsBurst = (tactics, burst, memberInfo) => {
    if (!burst) {
        return false;
    }
    let elementBonus = null;
    let synchroTeam = null;
    switch (tactics) {
        case 1:
        case 2:
        case 3:
        case 4:
        case 5:
            elementBonus = tactics;
            break;
        case 13:
            synchroTeam = "31C";
            break;
        case 18:
            synchroTeam = "30G";
            break;
        default:
            return false;
    }

    if (elementBonus) {
        return common.checkElement(memberInfo?.styleInfo.element, memberInfo?.styleInfo.element2, elementBonus);
    }

    if (synchroTeam) {
        const charaData = common.getCharaData(memberInfo.styleInfo.chara_id);
        return synchroTeam === charaData.troops;
    }

    return false;
}

// カンマ削除
export function removeComma(value) {
    var regex = /[^0-9]/g;
    var newValue = "0" + value.replace(regex, '');
    return Number(newValue).toString()
}

// グラデーションを取得するメソッド
export function getApplyGradient(baseColor, percent) {
    // generateGradientメソッドを呼び出してグラデーションカラーコードを取得
    let gradientColor = generateGradient(baseColor, "#FFFFFF", percent);
    // グラデーションのスタイルを組み立てる
    let gradientStyle = "linear-gradient(to right, " + baseColor + " 0%, " + gradientColor + " " + percent + "%, #FFFFFF " + percent + "%)";
    return gradientStyle;
}
// グラデーション生成メソッド
function generateGradient(color1, color2, percent) {
    // パーセントの範囲を0～100に制限
    percent = Math.min(100, Math.max(0, percent));
    // カラーコードを16進数から10進数に変換
    function hexToRgb(hex) {
        return parseInt(hex, 16);
    }
    // カラーコードの10進数表現
    let r1 = hexToRgb(color1.substring(1, 3));
    let g1 = hexToRgb(color1.substring(3, 5));
    let b1 = hexToRgb(color1.substring(5, 7));
    let r2 = hexToRgb(color2.substring(1, 3));
    let g2 = hexToRgb(color2.substring(3, 5));
    let b2 = hexToRgb(color2.substring(5, 7));
    // パーセント位置で補間
    let r = Math.round(r1 + (r2 - r1) * (percent / 100));
    let g = Math.round(g1 + (g2 - g1) * (percent / 100));
    let b = Math.round(b1 + (b2 - b1) * (percent / 100));
    // 10進数から16進数に変換
    function rgbToHex(value) {
        let hex = value.toString(16);
        return hex.length === 1 ? "0" + hex : hex;
    }
    let resultColor = "#" + rgbToHex(r) + rgbToHex(g) + rgbToHex(b);
    return resultColor;
}

// ダメージ詳細用グラデーション
export function generateGradientFromRange(range, colorCode) {
    // 最小値と最大値を取得する
    const [minPercentage, maxPercentage] = parseRange(range);

    // RGBA形式の色コードを生成する
    const rgba1 = convertToRGBA(colorCode, 1);
    const rgba2 = convertToRGBA(colorCode, 0.5);

    // グラデーションスタイルを生成する
    const gradientStyle = `linear-gradient(to right, ${rgba1} 0%, ${rgba1} ${minPercentage}%, ${rgba2} ${minPercentage}%, ${rgba2} ${maxPercentage}%, rgba(255, 255, 255, 1) ${maxPercentage}%, rgba(255, 255, 255, 1) 100%)`;
    return gradientStyle;
}

function parseRange(range) {
    // 「～」を含まない場合、最小値と最大値が同じとみなしてその値を返す
    if (!range.includes('～')) {
        range += '～' + range;
    }

    // rangeを'～'で分割して最小値と最大値を取得し、数値に変換する
    const rangeValues = range.split('～').map(parseFloat);
    // 最小値と最大値が0未満の場合は0に設定
    const minPercentage = Math.max(0, rangeValues[0]);
    const maxPercentage = Math.max(0, rangeValues[1]);

    return [minPercentage, maxPercentage];
}

function convertToRGBA(colorCode, opacity) {
    // カラーコードからRGB値を抽出する
    const color = colorCode.substring(1); // #を取り除く
    const red = parseInt(color.substring(0, 2), 16); // R値
    const green = parseInt(color.substring(2, 4), 16); // G値
    const blue = parseInt(color.substring(4, 6), 16); // B値

    // RGBA形式の色コードを生成して返す
    return `rgba(${red}, ${green}, ${blue}, ${opacity})`;
}