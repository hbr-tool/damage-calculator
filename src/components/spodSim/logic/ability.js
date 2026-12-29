import {
    ABILITY_TIMING, ACTION_ORDER, DAMAGE_ONCE_ABILITY, DAMAGE_ONCE_PASSIVE
} from "components/spodSim/const";
import {
    ABILITY_ID, BUFF, EFFECT, RANGE, ELEMENT_NAME
} from "utils/const";
import * as constants from "utils/const";
import * as common from "utils/common";
import * as logicBuff from "./buff";
import { checkAbilityExist, checkTargetElement, filterTargetByBuffCondition, getConditionName, getUnitData, isUsedUp, judgmentCondition } from "./check";
import { getTargetList } from "./target";

const unitOrderLoop = (func, unitList) => {
    ACTION_ORDER.forEach(function (index) {
        let unit = unitList[index];
        if (!unit.blank) {
            func(unit);
        }
    });
}

export const abilityAction = (actionKbn, turnData) => {
    unitOrderLoop(function (unitData) {
        if (actionKbn === ABILITY_TIMING.ADDITIONAL_TURN && !unitData.additionalTurn) {
            return;
        }
        // 追加ターンで行動しないユニットは、行動開始時のアビリティを発動しない
        if (actionKbn === ABILITY_TIMING.ACTION_START && unitData.noAction) {
            return;
        }
        abilityActionUnit(turnData, actionKbn, unitData);
    }, turnData.unitList);
}

export const abilityActionUnit = (turnData, actionKbn, unitData, params) => {
    let actionList = unitData[`ability_${actionKbn}`]
        // trigger_skill は、そのスキルを使ったときだけ発動する（条件 conditions とは別に判定する）
        .filter(ability => !ability.trigger_skill || ability.trigger_skill === unitData.selectSkillId)
        .filter(ability => judgmentCondition(ability, turnData, unitData, unitData.selectSkillId));
    // 被ダメージ時
    if (actionKbn === ABILITY_TIMING.RECEIVE_DAMAGE) {
        // 前衛のみ
        if (unitData.placeNo >= 3) {
            actionList = [];
        }
        // ターン中1回のみのものは、最初の被弾だけで発動する
        if (params?.damageIndex > 0) {
            actionList = actionList.filter(ability =>
                !DAMAGE_ONCE_ABILITY.includes(ability.ability_id) && !DAMAGE_ONCE_PASSIVE.includes(ability.skill_id));
        }
    }
    actionList.forEach((ability, index) => {
        if (!common.checkActivationPlace(ability.activation_place, unitData.placeNo)) {
            return;
        }
        // 出撃中の回数制限
        if (isUsedUp(ability)) {
            return;
        }
        // 対象のバフの有無で絞る（条件 49・82）
        const targetList = filterTargetByBuffCondition(turnData,
            getTargetList(turnData, ability.range_area, ability.target_element, unitData), ability);
        let effectDesc = "";
        let abilityName = ability.ability_name || ability.passive_name;

        const effectSize = logicBuff.getEffectSize(ability, turnData, unitData);
        switch (ability.effect_type) {
            case EFFECT.OVERDRIVE_SP: // ODSPアップ
                logicBuff.targetLoop(function (targetUnitData) {
                    targetUnitData.overDriveSp += effectSize;
                }, turnData, targetList)
                effectDesc = `OD時SPアップ${effectSize}`;
                break;
            case EFFECT.OVERDRIVE_EP: // ODEPアップ
                logicBuff.targetLoop(function (targetUnitData) {
                    if (targetUnitData.ep + effectSize > 20) {
                        targetUnitData.overDriveEp = 20 - targetUnitData.ep;
                    } else {
                        targetUnitData.overDriveEp += effectSize;
                    }
                }, turnData, targetList)
                effectDesc = `OD時EPアップ${effectSize}`;
                break;
            case EFFECT.HEALSP: // SP回復
                logicBuff.targetLoop(function (targetUnitData) {
                    let limitSp = targetUnitData.limitSp;
                    if (ability.effect_limit) {
                        limitSp = ability.effect_limit;
                    }
                    let minusSp = 0;
                    // 上限30の回復は消費SPを加味する。
                    if (limitSp === 30) {
                        minusSp = targetUnitData.spCost;
                    }
                    if (effectSize > 0) {
                        if (targetUnitData.sp + targetUnitData.overDriveSp - minusSp < limitSp) {
                            if (ability.ability_id) {
                                if (constants.ADD_SP_ABILITY.includes(ability.ability_id)) {
                                    targetUnitData.addSp += effectSize;
                                } else {
                                    targetUnitData.sp += effectSize;
                                }
                            }
                            if (ability.skill_id) {
                                targetUnitData.sp += effectSize;
                            }
                            if (targetUnitData.sp + targetUnitData.overDriveSp - minusSp > limitSp) {
                                targetUnitData.sp = limitSp - targetUnitData.overDriveSp + minusSp;
                            }
                        }
                    } else {
                        targetUnitData.sp += effectSize;
                    }
                }, turnData, targetList)
                effectDesc = `SP${common.formatStr(effectSize)}`;
                break;
            case EFFECT.HEALEP: // EP回復
                let maxEp = Math.max(10, unitData.ep + unitData.overDriveEp);
                if (checkAbilityExist(unitData[`ability_${ABILITY_TIMING.OD_START}`], ABILITY_ID.OVER_GEAR) && turnData.overDriveNumber > 0) {
                    maxEp = 20;
                }
                if (unitData.ep < maxEp) {
                    unitData.ep += effectSize;
                    if (unitData.ep > maxEp) {
                        unitData.ep = maxEp;
                    }
                }
                effectDesc = `EP+${effectSize}`;
                break;
            case EFFECT.TOKEN_UP: // トークン回復
                logicBuff.targetLoop(function (targetUnitData) {
                    targetUnitData.token += effectSize;
                    if (targetUnitData.token > 10) {
                        targetUnitData.token = 10;
                    }
                }, turnData, targetList)
                effectDesc = `トークン+${effectSize}`;
                break;
            case EFFECT.OVERDRIVEPOINTUP: // ODアップ
                turnData.overDriveGauge += effectSize;
                if (turnData.overDriveGauge > turnData.maxOverDriveGauge) {
                    turnData.overDriveGauge = turnData.maxOverDriveGauge;
                }
                effectDesc = `OverDriveゲージ${common.formatStr(effectSize)}%`
                break;
            case EFFECT.ATTACKUP: // 攻撃力アップ
                // ブレイク時のもの（破砕の喝采）は、ターン制限のある攻撃力アップ（単独発動）のバフとして付ける。
                // ダメージ計算機と同じ行を使うので、マスタはバフ付与の形にしない（ターン数は effect_count）
                if (actionKbn === ABILITY_TIMING.BREAK) {
                    const buffInfo = {
                        ...ability, effect_type: EFFECT.GRANT_BUFF, effect_no: BUFF.ATTACKUP,
                        effect_turn: ability.effect_count, buff_name: abilityName,
                    };
                    logicBuff.targetLoop(function (targetUnitData) {
                        logicBuff.grantBuff(targetUnitData, buffInfo, unitData);
                    }, turnData, targetList)
                    effectDesc = `${common.getBuffKind(BUFF.ATTACKUP).buff_name}を付与`;
                }
                break;
            case EFFECT.GRANT_BUFF: // バフ付与
                logicBuff.targetLoop(function (targetUnitData) {
                    ability.buff_name = abilityName;
                    logicBuff.grantBuff(targetUnitData, ability, unitData);
                }, turnData, targetList)
                effectDesc = `${common.getBuffKind(ability.effect_no).buff_name}を付与`;
                break;
            case EFFECT.GRANT_DEBUFF: // デバフ付与
                ability.buff_name = abilityName;
                logicBuff.grantDebuff(turnData, ability, unitData)
                effectDesc = `${common.getBuffKind(ability.effect_no).buff_name}を付与`;
                break;
            case EFFECT.MORALE: // 士気
                logicBuff.targetLoop(function (targetUnitData) {
                    ability.buff_name = abilityName;
                    logicBuff.addMoraleBuffUnit(targetUnitData, ability, null)
                }, turnData, targetList)
                effectDesc = `士気+${effectSize}`;
                break;
            case EFFECT.LNFANTILIZED: // 幼児退行
                logicBuff.addLnfantilizedDebuffUnit(turnData.enemyDebuffList, ability, unitData);
                effectDesc = `幼児退行+${effectSize}`;
                break;
            case EFFECT.DISASTER: // 禍
                logicBuff.addDisasterDebuffUnit(turnData.enemyDebuffList, ability, unitData);
                effectDesc = `禍+${effectSize}`;
                break;
            case EFFECT.SP_LIMIT_UP: // SP上限アップ
                logicBuff.targetLoop(function (targetUnitData) {
                    targetUnitData.limitSp = ability.effect_size;
                }, turnData, targetList)
                effectDesc = `SP上限${effectSize}にアップ`;
                break;
            case EFFECT.FIELD_DEPLOYMENT: // フィールド
                turnData.field = ability.effect_no;
                effectDesc = `${ELEMENT_NAME[ability.element]}属性フィールド`;
                break;
            case EFFECT.ADDITIONAL_TURN: // 追加ターン
                unitData.additionalTurn = true;
                turnData.additionalTurn = true;
                effectDesc = `追加ターン`;
                break;
            case EFFECT.ADDITIONAL_TURN_NOT: // 追加ターン(追加ターンを除く)
                if (turnData.additionalCount === 0) {
                    unitData.additionalTurn = true;
                    turnData.additionalTurn = true;
                }
                effectDesc = `追加ターン`;
                break;
            case EFFECT.COST_SP_DOWN: // SPコストダウン
                logicBuff.targetLoop(function (targetUnitData) {
                    if (checkTargetElement(unitData, ability.target_element)) {
                        targetUnitData.spCostDown = Math.max(targetUnitData.spCostDown, ability.effect_size);
                    }
                }, turnData, targetList)
                effectDesc = `消費SP-${ability.effect_size}`;
                break;
            default:
                break;
        }
        ability.useCount = (ability.useCount ?? 0) + 1;
        if (effectDesc) {
            let rangeName = common.getRangeName(ability.range_area);
            let charaName = common.getCharaData(unitData.style.styleInfo.chara_id).chara_short_name;
            let conditionName = getConditionName(ability.target_element, ability.conditions, Number(ability.conditions_value));
            let log = `${charaName}：${abilityName}(${conditionName}${effectDesc})が発動`;
            if (rangeName) {
                log = `${charaName}：${abilityName}(${conditionName}${rangeName}に${effectDesc})が発動`;
            }
            turnData.setLog(log);
            let nameList = targetList.map(function (target_no) {
                let unitData = getUnitData(turnData, target_no);
                return common.getCharaData(unitData.style.styleInfo.chara_id).chara_short_name;
            });
            if (ability.range_area !== RANGE.SELF && nameList.length > 0) {
                log = `　対象：${nameList.join(", ")}`;
                turnData.setLog(log);
            }
        }
    });
}

/** UnitDataここまで */
