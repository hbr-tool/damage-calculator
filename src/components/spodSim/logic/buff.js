import {
    ABILITY_TIMING,
} from "components/spodSim/const";
import {
    SKILL_ID, ABILITY_ID, BUFF, RANGE, EFFECT, ELEMENT, ELEMENT_NAME, HEAL_DP
} from "utils/const";
import * as constants from "utils/const";
import * as common from "utils/common";
import * as logicAbility from "./ability";
import { consumeFunnel } from "./action";
import { checkAbilityExist, checkBuffExist, checkEffectTypeExist, filterTargetByBuffCondition, getConditionName, getUnitData, isAloneActivation, isSkillAttack, isWeak, targetCountInclude } from "./check";
import { getTargetList } from "./target";

// DP回復の名称
const getHealDpName = (effectInfo) => {
    switch (effectInfo.effect_no) {
        case HEAL_DP.REGENERATION:
            return effectInfo.effect_turn ? `継続DP回復(${effectInfo.effect_turn}ターン)` : "継続DP回復";
        case HEAL_DP.REVIVE:
            return "DP回復(復活)";
        case HEAL_DP.BY_DAMAGE:
            return "ダメージに応じたDP回復";
        default:
            return "DP回復";
    }
}

// 効果処理
export const procEffectUnit = (turnData, effectInfo, useUnitData, overDriveRateUp) => {
    let effectDesc = "";
    let executeEffect = () => { };
    // 対象のバフの有無で絞る（条件 49・82）
    const targetList = filterTargetByBuffCondition(turnData,
        getTargetList(turnData, effectInfo.range_area, effectInfo.target_element, useUnitData), effectInfo);

    const effectSize = getEffectSize(effectInfo, turnData, useUnitData);
    // 対象策定
    switch (effectInfo.effect_type) {
        case EFFECT.GRANT_BUFF:
            executeEffect = () => {
                // バフ追加
                const USE_GIVE_ATTACK_UP = [BUFF.ATTACKUP, BUFF.ELEMENT_ATTACKUP, BUFF.ETERNAL_ATTACKUP]
                if (USE_GIVE_ATTACK_UP.includes(effectInfo.effect_no)) {
                    // 先頭のバフ強化を消費する。
                    let index = useUnitData.buffList.findIndex(function (buffInfo) {
                        return buffInfo.buff_no === BUFF.GIVEATTACKBUFFUP;
                    });
                    if (index !== -1) {
                        useUnitData.buffList.splice(index, 1);
                    }
                }
                targetLoop(function (targetUnitData) {
                    // バフ付与
                    grantBuff(targetUnitData, effectInfo, useUnitData);
                }, turnData, targetList)
            }
            effectDesc = `${common.getBuffKind(effectInfo.effect_no).buff_name}を付与`;
            break;
        case EFFECT.MORALE: // 士気
            executeEffect = () => {
                targetLoop(function (targetUnitData) {
                    addMoraleBuffUnit(targetUnitData, effectInfo, useUnitData);
                }, turnData, targetList)
            }
            effectDesc = `士気+${effectInfo.effect_size}`;
            break;
        case EFFECT.GRANT_DEBUFF:
            executeEffect = () => {
                // デバフ強化を消費する。
                let index = useUnitData.buffList.findIndex(function (buffInfo) {
                    return buffInfo.buff_no === BUFF.GIVEDEBUFFUP || buffInfo.buff_no === BUFF.ARROWCHERRYBLOSSOMS;
                });
                if (index !== -1) {
                    useUnitData.buffList.splice(index, 1);
                }
                // デバフ追加
                grantDebuff(turnData, effectInfo, useUnitData);
            }
            effectDesc = `${common.getBuffKind(effectInfo.effect_no).buff_name}を付与`;
            break;
        case EFFECT.DISASTER: // 禍
            executeEffect = () => {
                addDisasterDebuffUnit(turnData.enemyDebuffList, effectInfo, useUnitData);
            }
            effectDesc = `禍+${effectInfo.effect_size}`;
            break;
        case EFFECT.VENOM: // 猛毒
            executeEffect = () => {
                addVenomDebuffUnit(turnData.enemyDebuffList, effectInfo, useUnitData);
            }
            effectDesc = `猛毒+${effectInfo.effect_size}`;
            break;
        case EFFECT.LNFANTILIZED: // 幼児退行
            executeEffect = () => {
                addLnfantilizedDebuffUnit(turnData.enemyDebuffList, effectInfo, useUnitData);
            }
            effectDesc = `幼児退行+${effectInfo.effect_size}`;
            break;
        case EFFECT.HEALSP: // SP追加
            executeEffect = () => {
                targetLoop(function (targetUnitData) {
                    skillHealSp(turnData, targetUnitData, effectSize, effectInfo.effect_limit, useUnitData.placeNo);
                }, turnData, targetList)
            }
            effectDesc = `SP${common.formatStr(effectSize)}`;
            break;
        case EFFECT.HEALDP: // DP回復（DPは持っていないので、ログに出すだけ）
            effectDesc = getHealDpName(effectInfo);
            break;
        case EFFECT.HEALEP: // EP追加
            executeEffect = () => {
                targetLoop(function (targetUnitData) {
                    let maxEp = Math.max(10, targetUnitData.ep + targetUnitData.overDriveEp);
                    if (checkAbilityExist(targetUnitData[`ability_${ABILITY_TIMING.OD_START}`], ABILITY_ID.OVER_GEAR) && turnData.overDriveNumber > 0) {
                        maxEp = 20;
                    }
                    if (targetUnitData.ep < maxEp) {
                        targetUnitData.ep += effectInfo.effect_size;
                        if (targetUnitData.ep > maxEp) {
                            targetUnitData.ep = maxEp;
                        }
                    }
                }, turnData, targetList)
            }
            effectDesc = `EP+${effectInfo.effect_size}`;
            break;
        case EFFECT.OVERDRIVEPOINTUP:
            // 可変ODはいったん非対応
            let correction = 1;
            const odRateUp = overDriveRateUp.odRateUp;
            const earring = overDriveRateUp.earring;
            let point = effectSize;
            // 補正はプラスの時のみ
            if (point > 0) {
                correction += (odRateUp + earring) / 100;
            }
            const unitOdPlus = Math.floor(point * correction * 100) / 100;
            executeEffect = () => {
                turnData.overDriveGauge += unitOdPlus;
            }
            effectDesc = `OverDriveゲージ${common.formatStr(unitOdPlus)}%`;
            break;
        case EFFECT.ADDITIONAL_TURN: // 追加ターン
            executeEffect = () => {
                targetLoop(function (targetUnitData) {
                    targetUnitData.additionalTurn = true;
                }, turnData, targetList)
                turnData.additionalTurn = true;
            }
            effectDesc = `追加ターン`;
            break;
        case EFFECT.ADDITIONAL_TURN_NOT: // 追加ターン(追加ターンを除く)
            executeEffect = () => {
                if (turnData.additionalCount > 0) {
                    return;
                }
                targetLoop(function (targetUnitData) {
                    targetUnitData.additionalTurn = true;
                }, turnData, targetList)
                turnData.additionalTurn = true;
            }
            effectDesc = `追加ターン`;
            break;
        case EFFECT.FIELD_DEPLOYMENT: // フィールド
            executeEffect = () => {
                turnData.field = effectInfo.element;
                let fieldTurn = effectInfo.effect_turn || 0;
                if (fieldTurn > 0) {
                    // フィールド強化バフを保持している場合
                    if (checkEffectTypeExist(turnData, useUnitData, EFFECT.FIELD_STRENGTHEN)) {
                        fieldTurn = 0;
                    }
                }
                // フィールド展開アビリティ発動
                logicAbility.abilityAction(ABILITY_TIMING.FIELD_DEPLOY, turnData);
                turnData.fieldTurn = fieldTurn;
            }
            effectDesc = `${ELEMENT_NAME[effectInfo.element]}属性フィールド`;
            break;
        case EFFECT.DISPEL: // ディスペル
            executeEffect = () => {
                targetLoop(function (targetUnitData) {
                    targetUnitData.buffList = targetUnitData.buffList.filter(function (buffInfo) {
                        return buffInfo.buff_no !== BUFF.RECOIL && buffInfo.buff_no !== BUFF.NAGATIVE;
                    });
                }, turnData, targetList)
            }
            effectDesc = `デバフ解除`;
            break;
        case EFFECT.TOKEN_UP: // トークン増加
            executeEffect = () => {
                targetLoop(function (targetUnitData) {
                    // トークンは最大10まで
                    if (targetUnitData.token < 10) {
                        targetUnitData.token += effectSize;
                        if (targetUnitData.token > 10) {
                            targetUnitData.token = 10;
                        }
                    }
                }, turnData, targetList)
            }
            effectDesc = `トークン+${effectSize}`;
            break;
        case EFFECT.CAMP_DEPLOYMENT: // 陣展開
            executeEffect = () => {
                turnData.camp = effectInfo.effect_no;
            }
            if (effectInfo.effect_no !== 0) {
                effectDesc = `${constants.CAMP[effectInfo.effect_no]}展開`;
            } else {
                effectDesc = `陣展開解除`;
            }
            break;
        default:
            break;
    }

    let rangeName = common.getRangeName(effectInfo.range_area);
    let conditionName = getConditionName(effectInfo.target_element, effectInfo.conditions, Number(effectInfo.conditions_value));
    let log = `　${conditionName}${effectDesc}`;
    if (rangeName) {
        log = `　${conditionName}${rangeName}に${effectDesc}`;
    }
    if (targetList.length > 0) {
        let nameList = targetList.map(function (target_no) {
            let unitData = getUnitData(turnData, target_no);
            return common.getCharaData(unitData.style.styleInfo.chara_id).chara_short_name;
        });
        log += `(対象：${nameList.join(", ")})`;
    }
    turnData.setLog(log);

    // 処理の実行
    executeEffect();
}

// 敵の攻撃を避けるバフ（回避のたびに残り回数 rest_count が減る。先のものから使う）
export const DODGE_BUFF_LIST = [BUFF.SHADOW_CLONE, BUFF.DODGE];

// バフ付与
export const grantBuff = (unitData, skillEffectInfo, useUnitData) => {
    const buffKind = common.getBuffKind(skillEffectInfo.effect_no);
    if (!buffKind) {
        return;
    }

    // 重複不可バフ
    if (buffKind.duplication === 0) {
        if (checkBuffExist(unitData.buffList, skillEffectInfo.effect_no)) {
            if (DODGE_BUFF_LIST.includes(skillEffectInfo.effect_no)) {
                // 影分身・回避率アップは、付与し直すと残り回数が元に戻る（今より少ない回数にはならない）
                const buff = unitData.buffList.find(buff => buff.buff_no === skillEffectInfo.effect_no);
                buff.rest_count = Math.max(buff.rest_count, skillEffectInfo.effect_count);
            }
            if (skillEffectInfo.effect_turn > 0) {
                // 残ターン更新
                let filterList = unitData.buffList.filter(function (buff) {
                    return buff.buff_no === skillEffectInfo.effect_no;
                })
                filterList[0].rest_turn = skillEffectInfo.effect_turn;
            }
            return;
        }
    }
    let buff = createBuffData(skillEffectInfo, useUnitData);
    unitData.buffList.push(buff);
}

// 士気バフ追加
export const addMoraleBuffUnit = (unitData, skillEffectInfo, useUnitData) => {
    let existList = unitData.buffList.filter(function (buffInfo) {
        return buffInfo.buff_no === BUFF.MORALE;
    });
    let buff;
    if (existList.length > 0) {
        buff = existList[0];
    } else {
        buff = createBuffData(skillEffectInfo, useUnitData);
        buff.buff_no = BUFF.MORALE;
        buff.lv = 0;
        unitData.buffList.push(buff);
    }
    buff.lv = Math.min(buff.lv + skillEffectInfo.effect_size, 10);
}

// デバフ付与
export const grantDebuff = (turnData, skillEffectInfo, useUnitData) => {
    let addCount = 1;
    if (skillEffectInfo.range_area === RANGE.ENEMY_ALL) {
        addCount = turnData.enemyCount;
    }
    for (let i = 0; i < addCount; i++) {
        let debuff = createBuffData(skillEffectInfo, useUnitData);
        turnData.enemyDebuffList.push(debuff);
    }
}

// 禍デバフ追加
export const addDisasterDebuffUnit = (debuffList, skillEffectInfo, useUnitData) => {
    let existList = debuffList.filter(function (buffInfo) {
        return buffInfo.buff_no === BUFF.DISASTER;
    });
    let debuff;
    if (existList.length > 0) {
        debuff = existList[0];
    } else {
        debuff = createBuffData(skillEffectInfo, useUnitData);
        debuff.buff_no = BUFF.DISASTER;
        debuff.lv = 0;
        debuffList.push(debuff);
    }
    debuff.lv = Math.min(debuff.lv + skillEffectInfo.effect_size, 10);
}

// 猛毒デバフ追加
export const addVenomDebuffUnit = (debuffList, skillEffectInfo, useUnitData) => {
    let existList = debuffList.filter(function (buffInfo) {
        return buffInfo.buff_no === BUFF.VENOM;
    });
    let debuff;
    if (existList.length > 0) {
        debuff = existList[0];
    } else {
        debuff = createBuffData(skillEffectInfo, useUnitData);
        debuff.buff_no = BUFF.VENOM;
        debuff.lv = 0;
        debuffList.push(debuff);
    }
    debuff.lv = Math.min(debuff.lv + skillEffectInfo.effect_size, 10);
}

// 幼児退行デバフ追加
export const addLnfantilizedDebuffUnit = (debuffList, skillEffectInfo, useUnitData) => {
    let existList = debuffList.filter(function (buffInfo) {
        return buffInfo.buff_no === BUFF.LNFANTILIZED;
    });
    let debuff;
    if (existList.length > 0) {
        debuff = existList[0];
    } else {
        debuff = createBuffData(skillEffectInfo, useUnitData);
        debuff.buff_no = BUFF.LNFANTILIZED;
        debuff.buff_name = "幼児退行";
        debuff.lv = 0;
        debuffList.push(debuff);
    }
    debuff.lv = Math.min(debuff.lv + skillEffectInfo.effect_size, 20);
}

// SP回復
function skillHealSp(turnData, unitData, addSp, limitSp, usePlaceNo) {
    if (addSp > 0) {
        let unitSp = unitData.sp;
        let minusSp = 0;
        const targetNo = unitData.placeNo;
        // 上限30の回復は消費SPを加味する。
        if (limitSp === 30) {
            minusSp = unitData.spCost;
        }
        unitSp += addSp;
        limitSp = unitData.limitSp > limitSp ? unitData.limitSp : limitSp;
        if (unitSp + unitData.overDriveSp - minusSp > limitSp) {
            unitSp = limitSp - unitData.overDriveSp + minusSp;
        }
        if (unitSp < unitData.sp) {
            unitSp = unitData.sp
        }
        unitData.sp = unitSp;

        if (targetNo !== usePlaceNo) {
            logicAbility.abilityActionUnit(turnData, ABILITY_TIMING.OTHER_HEAL_SP, unitData);
        }
    } else {
        unitData.sp += addSp;
    }

}

// バフデータ作成
export const createBuffData = (skillEffectInfo, useUnitData) => {
    let buff = {
        ...skillEffectInfo,
        buff_no: skillEffectInfo.effect_no,
        rest_turn: skillEffectInfo.effect_turn || 0
    };
    switch (skillEffectInfo.effect_type) {
        case EFFECT.GRANT_DEBUFF:
            // ダブルリフト（スキルによるデバフだけ。アビリティ・パッシブによるものは延びない）
            if (skillEffectInfo.ability_name === undefined && skillEffectInfo.passive_name === undefined
                && checkAbilityExist(useUnitData[`ability_${ABILITY_TIMING.OTHER}`], ABILITY_ID.DOUBLE_LIFT)) {
                buff.rest_turn++;
            }
            // ドミネーション・グラビティ
            if (skillEffectInfo.skill_id === SKILL_ID.DOMINATION_GRAVITY) {
                if (useUnitData.useSkillList.filter(value => value === SKILL_ID.DOMINATION_GRAVITY).length >= 3) {
                    buff.rest_turn++;
                }
            }
            break;
        case EFFECT.GRANT_BUFF:
            switch (skillEffectInfo.effect_no) {
                case BUFF.FUNNEL: // 連撃
                    buff.effectSum = skillEffectInfo.effect_size * skillEffectInfo.effect_count;
                    break;
                case BUFF.SHADOW_CLONE: // 影分身（回避するたびに減る残り回数）
                case BUFF.DODGE: // 回避率アップ
                    buff.rest_count = skillEffectInfo.effect_count;
                    break;
                default:
                    break;
            }
            break;
        default:
            break;
    }
    return buff;
}

// 回避で、影分身・回避率アップの残り回数を 1 減らす（なくなったら消える）。
// 両方あるときは影分身から減らす。減らしたバフを返す（どちらもなければ undefined）
export const consumeDodgeBuff = (unitData) => {
    const buff = DODGE_BUFF_LIST
        .map(buffNo => unitData.buffList.find(buffInfo => buffInfo.buff_no === buffNo))
        .find(buffInfo => buffInfo);
    if (!buff) {
        return undefined;
    }
    buff.rest_count--;
    if (buff.rest_count <= 0) {
        unitData.buffList = unitData.buffList.filter(buffInfo => buffInfo !== buff);
    }
    return buff;
}

// 属性が一致する攻撃だけに効くバフ
const ELEMENT_BUFF_LIST = [BUFF.ELEMENT_ATTACKUP, BUFF.ELEMENT_CRITICALRATEUP, BUFF.ELEMENT_CRITICALDAMAGEUP];

// 神威状態の攻撃では消費しないバフ（連撃は consumeFunnel で残す）
const SHINI_KEEP_BUFF_LIST = [BUFF.ATTACKUP, BUFF.CRITICALRATEUP, BUFF.CRITICALDAMAGEUP, BUFF.MINDEYE];

// 攻撃時にバフ消費
export const consumeBuffUnit = (turnData, unitData, attackInfo) => {
    let consumeBuffKBn = [];
    let consumeCount = 2
    if (isSkillAttack(attackInfo)) {
        // 連撃消費
        consumeFunnel(unitData);
    }
    // バフ消費
    let buffList = unitData.buffList;
    // この攻撃に効く単独発動があるバフ種（付いた順番に関係なく、先に調べておく）
    const aloneBuffKbn = new Set(buffList
        .filter(buff => isAloneActivation(buff) &&
            (!ELEMENT_BUFF_LIST.includes(buff.buff_no) || buff.element === attackInfo.attack_element))
        .map(buff => buff.buff_no));
    for (let i = buffList.length - 1; i >= 0; i--) {
        let buffInfo = buffList[i];
        const countWithFilter = consumeBuffKBn.filter(buffKbn => buffKbn === buffInfo.buff_no).length;
        // 残ターンのあるバフ（単独発動）は攻撃では消えない
        if (buffInfo.rest_turn > 0) {
            continue;
        }
        if (unitData.isShini && SHINI_KEEP_BUFF_LIST.includes(buffInfo.buff_no)) {
            continue;
        }
        // 単独発動が使われるので、同じ種類の通常のバフは消費しない
        if (aloneBuffKbn.has(buffInfo.buff_no)) {
            continue;
        }
        // 同一バフは制限
        if (countWithFilter < consumeCount) {
            switch (buffInfo.buff_no) {
                case BUFF.ELEMENT_ATTACKUP: // 属性攻撃力アップ
                    if (attackInfo.attack_element !== buffInfo.element) {
                        continue;
                    }
                // fallthrough
                case BUFF.ATTACKUP: // 攻撃力アップ
                case BUFF.MINDEYE: // 心眼
                case BUFF.CHARGE: // チャージ
                case BUFF.DAMAGERATEUP: // 破壊率アップ
                case BUFF.ARROWCHERRYBLOSSOMS: // 桜花の矢
                    // スキルでのみ消費
                    if (!isSkillAttack(attackInfo)) {
                        continue;
                    }
                    if (buffInfo.buff_no === BUFF.MINDEYE) {
                        // 弱点のみ消費
                        let physical = common.getCharaData(unitData.style.styleInfo.chara_id).physical;
                        if (!isWeak(turnData.enemyInfo, physical, attackInfo.attack_element, attackInfo.attack_id)) {
                            continue;
                        }
                    }
                    buffList.splice(i, 1);
                    break;
                case BUFF.ELEMENT_CRITICALRATEUP:	// 属性クリティカル率アップ
                case BUFF.ELEMENT_CRITICALDAMAGEUP:	// 属性クリティカルダメージアップ
                    if (attackInfo.attack_element !== buffInfo.element) {
                        continue;
                    }
                // fallthrough
                case BUFF.CRITICALRATEUP:	// クリティカル率アップ
                case BUFF.CRITICALDAMAGEUP:	// クリティカルダメージアップ
                    // 通常攻撃でも消費
                    buffList.splice(i, 1);
                    break;
                default:
                    // 上記以外のバフ消費しない
                    break;
            }
            consumeBuffKBn.push(buffInfo.buff_no);
        }
    };
}

// バフ名称取得
export function getBuffKindName(buffInfo) {
    // 表示だけのバフ（synchro.js の getDisplayBuffList）
    if (buffInfo.displayName) {
        return buffInfo.displayName;
    }
    let buffKbnName = "";
    if (buffInfo.element && buffInfo.element !== 0) {
        buffKbnName = ELEMENT_NAME[buffInfo.element] + "属性";
    }
    let buffKindKbn = common.getBuffKind(buffInfo.buff_no);
    if (buffKindKbn) {
        buffKbnName += buffKindKbn.buff_name;
    }
    if (buffInfo.buff_no === BUFF.FUNNEL || buffInfo.buff_no === BUFF.ABILITY_FUNNEL) {
        switch (buffInfo.effect_size) {
            case 6:
                buffKbnName += "(小)";
                break
            case 12:
                buffKbnName += "(中)";
                break
            case 25:
                buffKbnName += "(大)";
                break
            case 50:
                buffKbnName += "(特大)";
                break
            default:
                break;
        }
    }
    return buffKbnName;
}

// バフアイコン取得
export function getBuffIconImg(buffInfo) {
    if (buffInfo.displayIcon) {
        return buffInfo.displayIcon;
    }
    let src = "";
    let buffKindKbn = common.getBuffKind(buffInfo.buff_no);
    if (buffKindKbn) {
        src = buffKindKbn.buff_icon;
    }
    if (buffInfo.element && buffInfo.element !== 0) {
        src += buffInfo.element;
    }
    return src;
}

// ループ
export const targetLoop = (func, turnData, targetList) => {
    targetList.forEach(function (targetNo) {
        const targetUnitData = getUnitData(turnData, targetNo);
        if (targetUnitData.blank) {
            return;
        }
        func(targetUnitData);
    });
}

export const getEffectSize = (effect, turnData, useUnitData) => {
    let effectSize = effect.effect_size ?? 0;
    let multiplier = 1;

    if (effect.effect_unit) {
        const effectUnit = effect.effect_unit;
        const effectLimit = effect.effect_limit ?? 0;
        switch (effect.effect_no) {
            case constants.EFFECT_VALUE.TOKEN_POWER_UP:
                multiplier = (useUnitData.tokenCost ?? useUnitData.token ?? 0);
                break;
            // case constants.EFFECT_VALUE.MOTIVATION_GOOD:
            //     multiplier = targetCountMotivation(styleList, 1);
            //     break;
            // case constants.EFFECT_VALUE.MEMBER_31C:
            //     multiplier = countCharaExist(styleList.selectStyleList, CHARA_ID.MEMBER_31C);
            //     break;
            case constants.EFFECT_VALUE.STYLE_FIRE:
                multiplier = targetCountInclude(turnData, ELEMENT.FIRE);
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