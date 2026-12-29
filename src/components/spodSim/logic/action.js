// 行動処理（行動開始、スキルの発動、追撃、行動順）
import { ABILITY_TIMING } from "components/spodSim/const";
import { SKILL_ID, BUFF, ATTRIBUTE, KIND, ATTACK_TIMING } from "utils/const";
import { getCharaData, getSkillData, getEffectList } from "utils/common";
import * as constants from "utils/const";
import * as common from "utils/common";
import * as logicBuff from "./buff";
import * as logicAbility from "./ability";
import { checkBuffExist, isAloneActivation, checkTargetElement, getHitEnemyCount, getNormalAttackInfo, getUnitData, getSkillIdToAttackInfo, judgmentCondition, unitLoop } from "./check";
import { getSpCost, payCost } from "./cost";
import { getInitOverDriveGauge, getOverDriveRateUp, getUnitOverDrive, calcODGain } from "./overDrive";
import { addSynchroGauge, getSynchroHitCount, getSynchroPursuitHitCount, isActionPlace } from "./synchro";

// 行動が終わると消えるバフ（行動開始時のアビリティで、行動のたびに付け直すもの）
const ACTION_END_BUFF_LIST = [BUFF.RUSH];
// アビリティの連撃は、行動開始時に付いたもの（演舞）だけが行動の終わりに消える（ほかは常時か、攻撃で消費する）
const isActionEndBuff = (buff) => ACTION_END_BUFF_LIST.includes(buff.buff_no)
    || (buff.buff_no === BUFF.ABILITY_FUNNEL && buff.activation_timing === ABILITY_TIMING.ACTION_START);

// 行動開始
export function startAction(turnData) {
    // フィールド判定
    let oldField = turnData.oldField;
    let selectField = turnData.userOperation.field;
    if (oldField !== selectField && selectField) {
        // 変更があった場合はフィールドターンをリセット
        turnData.fieldTurn = 0;
        turnData.oldField = selectField;
    }

    // 行動部分
    actionProc(turnData, true);

    if (turnData.overDriveGauge > turnData.maxOverDriveGauge) {
        turnData.overDriveGauge = turnData.maxOverDriveGauge;
    }
    // 残りフィールドターン
    if (turnData.fieldTurn > 1 && !turnData.additionalTurn) {
        turnData.fieldTurn--;
    } else if (turnData.fieldTurn === 1) {
        turnData.field = 0;
    }
}

// 行動処理
export const actionProc = (turnData) => {
    turnData.setLog(`＝＝＝＝＝＝＝＝＝＝行動開始＝＝＝＝＝＝＝＝＝＝`);
    // 初期ODゲージ確定して初期化
    turnData.overDriveGauge = getInitOverDriveGauge(turnData) - (turnData.overDriveCost || 0);
    turnData.initAddOverDriveGauge = 0;

    // 追加ターン判定含めた処理順
    const seq = sortActionSeq(turnData);

    // 追加ターンフラグ削除
    if (turnData.additionalTurn) {
        turnData.additionalTurn = false;
        unitLoop(function (unit) {
            if (unit.additionalTurn) {
                unit.additionalTurn = false;
            } else {
                unit.noAction = true;
            }
        }, turnData.unitList);
    }

    // 行動開始時のアビリティ（通常のターン・OD 中・追加ターンのどれでも、行動のたびに 1 回）
    logicAbility.abilityAction(ABILITY_TIMING.ACTION_START, turnData);

    // 固有行動
    styleUniqueAction(turnData);

    // 自動追撃を事前検知
    const autoPursuitUnit = getAutoPursuitUnit(turnData);

    for (const skillData of seq) {
        const skillInfo = skillData.skillInfo;
        const unitData = getUnitData(turnData, skillData.placeNo);
        const spCost = unitData.spCost;
        const attackInfo = getSkillIdToAttackInfo(turnData, unitData, skillInfo.skill_id);

        skillActivation(skillInfo, unitData, turnData, autoPursuitUnit, spCost);

        // スキル連続使用
        if (attackInfo) {
            let doubleAttack = false;
            if (checkBuffExist(unitData.buffList, BUFF.EX_DOUBLE) && (skillInfo.skill_kind === KIND.EX_GENERATE || skillInfo.skill_kind === KIND.EX_EXCLUSIVE)) {
                doubleAttack = true;
                unitData.buffList = unitData.buffList.filter(obj => obj.buff_no !== BUFF.EX_DOUBLE);
            }
            if (checkBuffExist(unitData.buffList, BUFF.RUSH) && skillInfo.skill_attribute !== ATTRIBUTE.NORMAL_ATTACK) {
                doubleAttack = true;
            }
            // 神威状態の通常攻撃（裂斬）は 2 回連続で行動する
            if (skillInfo.skill_id === SKILL_ID.RETSUZAN) {
                doubleAttack = true;
            }
            if (doubleAttack) {
                skillActivation(skillInfo, unitData, turnData, autoPursuitUnit, spCost);
            }
        }
        origin(turnData, skillInfo, unitData);
    }

    // 後衛の選択取得
    [3, 4, 5].forEach(function (placeNo) {
        const unitData = getUnitData(turnData, placeNo);
        if (unitData.blank) {
            return;
        }
        let skillId = unitData.selectSkillId;
        // 無し
        if (skillId === SKILL_ID.NONE) {
            return true;
        }
        // 追撃
        if (skillId === SKILL_ID.PURSUIT) {
            // 追撃行動
            actionPursuit(turnData, unitData);
            return true;
        }
    });

    // 行動終了で消えるバフ
    unitLoop(function (unit) {
        unit.buffList = unit.buffList.filter(buff => !isActionEndBuff(buff));
    }, turnData.unitList);
}

// 固有行動
const styleUniqueAction = (turnData) => {
    const unitTezuka = turnData.unitList.filter((obj) => obj.style?.styleInfo.style_id === constants.STYLE_ID.TEDUKA)[0];
    // 鬼神の時
    if (unitTezuka && unitTezuka.kishinTurn) {
        grantUniqueFunnel(unitTezuka, "鬼神化");
    }
    // 神威の時
    unitLoop(function (unit) {
        if (unit.isShini) {
            grantUniqueFunnel(unit, "神威化");
        }
    }, turnData.unitList);
}

// 鬼神・神威状態の連撃。単独発動なので、スキルの連撃とは重ならず、効果の高いほうが使われる
const grantUniqueFunnel = (unit, buffName) => {
    const effectInfo = {
        "buff_name": buffName,
        "effect_no": constants.BUFF.FUNNEL,
        "effect_size": 25,
        "effect_turn": 1,
        "effect_count": 3,
        "effect_type": 8
    }
    logicBuff.grantBuff(unit, effectInfo, unit);
}

// 自動追撃取得
const getAutoPursuitUnit = (turnData) => {
    return [3, 4, 5].map(function (placeNo) {
        const unitData = getUnitData(turnData, placeNo);
        if (unitData.blank) {
            return undefined;
        }
        // 自動追撃
        if (unitData.selectSkillId === constants.SKILL_ID.AUTO_PURSUIT) {
            const catJetInfo = getSkillData(constants.SKILL_ID.CAT_JET_SHOOTING);
            const catJetSp = getSpCost(turnData, catJetInfo, unitData);
            if (catJetSp <= unitData.sp + unitData.overDriveSp) {
                unitData.spCost = catJetSp;
                unitData.selectSkillId = constants.SKILL_ID.CAT_JET_SHOOTING;
            }
            return unitData;
        }
        return undefined;
    }).filter(unit => unit !== undefined)[0];
}

// スキル処理
const skillActivation = (skillInfo, unitData, turnData, autoPursuitUnit, spCost) => {
    const charaName = getCharaData(unitData.style.styleInfo.chara_id).chara_short_name;
    turnData.setLog(`${charaName}の${skillInfo.skill_name}`);

    const skillId = skillInfo.skill_id;

    // 効果取得
    const effectList = getSkillEffectList(skillId, turnData, unitData);

    let isSkill = false;
    let isActive = false;
    let attackInfo;

    switch (skillInfo.skill_attribute) {
        case ATTRIBUTE.NORMAL_ATTACK:   // 通常攻撃
            attackInfo = getNormalAttackInfo(unitData);
            break;
        case ATTRIBUTE.IMMERSION:   // 没入
            unitData.immersion = skillInfo.skill_element;
            break;
        case ATTRIBUTE.COMMAND_ACTION:  // 指揮行動
        case ATTRIBUTE.NOT_ACTION:  // 行動無し
            break;
        default:
            // アクティブスキル
            attackInfo = getSkillIdToAttackInfo(turnData, unitData, skillInfo.skill_id);
            isActive = true;
            break;
    }

    // SP消費してから行動
    payCost(unitData, skillInfo);

    const overDriveRateUp = getOverDriveRateUp(unitData, attackInfo)
    // 攻撃前効果
    effectList.forEach(function (effectInfo) {
        if (effectInfo.attack_timing !== ATTACK_TIMING.AFTER) {
            logicBuff.procEffectUnit(turnData, effectInfo, unitData, overDriveRateUp);
        }
    })

    // シンクロ率に加わる Hit 数（連撃を消費する前に数える）
    const synchroHitCount = getSynchroHitCount(turnData, unitData, skillInfo, attackInfo);

    // 攻撃スキルの処理
    if (attackInfo) {
        const unitOdPlus = getUnitOverDrive(turnData, unitData, skillInfo, attackInfo, overDriveRateUp)
        turnData.setLog(`　${unitOdPlus.before} OverDriveゲージ+${unitOdPlus.unitOdPlus.toFixed(2)}%`);
        turnData.overDriveGauge += unitOdPlus.unitOdPlus;

        // アビリティ(与ダメージ時)。ダメージを与えた敵 1 体につき 1 回発動する
        const hitEnemyCount = getHitEnemyCount(turnData, attackInfo);
        for (let i = 0; i < hitEnemyCount; i++) {
            logicAbility.abilityActionUnit(turnData, ABILITY_TIMING.DEAL_DAMAGE, unitData);
        }
        // バフ消費
        logicBuff.consumeBuffUnit(turnData, unitData, attackInfo, skillInfo);

        // アビリティ(攻撃スキル使用)
        logicAbility.abilityActionUnit(turnData, ABILITY_TIMING.SKILL_USE, unitData);

        // アビリティ(ブレイク時)
        if (unitData.isBreak) {
            logicAbility.abilityActionUnit(turnData, ABILITY_TIMING.BREAK, unitData);
        }

        // 通常攻撃と、通常攻撃が変わったもの（曙・裂斬）では、自動追撃は発生しない
        isSkill = attackInfo.attack_id !== 0 && skillId !== SKILL_ID.RETSUZAN;
        exSkillUse(turnData, unitData, skillInfo);
    } else {
        if (skillInfo.skill_attribute === ATTRIBUTE.INCLUDE_HIT) {
            // 幽界ゴーストマーチ
            const unitOdPlus = getUnitOverDrive(turnData, unitData, skillInfo, attackInfo, overDriveRateUp)
            turnData.setLog(`　${unitOdPlus.before} OverDriveゲージ+${unitOdPlus.unitOdPlus.toFixed(2)}%`);
            turnData.overDriveGauge += unitOdPlus.unitOdPlus;
        }
        // 攻撃しないEXスキル（イルミネイトラボなど）も、EXスキル使用時の処理を行う
        exSkillUse(turnData, unitData, skillInfo);
    }

    if (isActive) {
        // アビリティ(アクティブスキル使用)
        logicAbility.abilityActionUnit(turnData, ABILITY_TIMING.ACTIVE_SKILL_USE, unitData);
    }

    // 攻撃後効果
    effectList.forEach(function (effectInfo) {
        if (effectInfo.attack_timing === ATTACK_TIMING.AFTER) {
            logicBuff.procEffectUnit(turnData, effectInfo, unitData, overDriveRateUp);
        }
    })

    // ブレイクするのは 1 回だけ（スキルを連続で使うときは、1 回目でブレイクしたものとする）
    unitData.isBreak = false;

    // 超越ゲージを加算
    addTranscendGauge(turnData, unitData);
    // シンクロ率を加算（行動無しは、行動していないので加算しない）
    if (skillInfo.skill_attribute !== ATTRIBUTE.NOT_ACTION) {
        addSynchroGauge(turnData, unitData, synchroHitCount);
    }

    // 自動追撃
    if (isSkill && spCost <= 8 && autoPursuitUnit) {
        const skillId = autoPursuitUnit.selectSkillId;
        if (skillId === constants.SKILL_ID.CAT_JET_SHOOTING) {
            const catJetInfo = getSkillData(constants.SKILL_ID.CAT_JET_SHOOTING);
            skillActivation(catJetInfo, autoPursuitUnit, turnData, null, 0);
            // 追撃アビリティ発動
            logicAbility.abilityActionUnit(turnData, ABILITY_TIMING.PURSUIT, autoPursuitUnit);
            // 以降は自動追撃
            autoPursuitUnit.selectSkillId = constants.SKILL_ID.AUTO_PURSUIT;
        }
        if (skillId === constants.SKILL_ID.AUTO_PURSUIT) {
            // 追撃行動
            actionPursuit(turnData, autoPursuitUnit)
        }
    }
}

// EXスキル使用時の処理（EXスキル以外では何もしない）
const exSkillUse = (turnData, unitData, skillInfo) => {
    if (skillInfo.skill_kind !== KIND.EX_GENERATE && skillInfo.skill_kind !== KIND.EX_EXCLUSIVE) {
        return;
    }
    // アビリティ（EXスキル使用）
    logicAbility.abilityActionUnit(turnData, ABILITY_TIMING.EX_SKILL_USE, unitData);
    // EXスキル使用時は、没入状態解除
    unitData.immersion = 0;
}

// スキル効果リスト取得
export const getSkillEffectList = (skillId, turnData, unitData) => {
    return getEffectList(skillId).filter(function (effectInfo) {
        // 条件判定
        if (effectInfo.conditions) {
            if (!judgmentCondition(effectInfo, turnData, unitData, effectInfo.skill_id)) {
                return false;
            }
        }
        return true;
    });
}

// 追撃行動
const actionPursuit = (turnData, unitData) => {
    const skillName = common.getSkillData(SKILL_ID.PURSUIT).skill_name;
    const charaData = getCharaData(unitData.style.styleInfo.chara_id);
    const charaName = charaData.chara_short_name;
    const overDriveGaugeMultiplier = turnData.overDriveGaugeMultiplier / 100;
    const unitOdPlus = calcODGain(charaData.pursuit, 1, overDriveGaugeMultiplier);
    turnData.setLog(`${charaName}の${skillName}`);
    turnData.setLog(`　OverDriveゲージ+${unitOdPlus}%`);
    turnData.overDriveGauge += unitOdPlus;
    logicAbility.abilityActionUnit(turnData, ABILITY_TIMING.PURSUIT, unitData);

    // 超越ゲージを加算
    addTranscendGauge(turnData, unitData);
    // シンクロ率を加算
    addSynchroGauge(turnData, unitData, getSynchroPursuitHitCount(turnData, unitData));
}

// 超越ゲージを加算
const addTranscendGauge = (turnData, unitData) => {
    if (turnData.transcendElement !== 0 && checkTargetElement(unitData, turnData.transcendElement) && turnData.transcendGauge < 100) {
        turnData.transcendGauge += 4;
        turnData.setLog(`　超越ゲージ+4%`);
        if (turnData.transcendGauge >= 100) {
            turnData.transcendGauge = 100;
            turnData.overDriveGauge += 100;
            turnData.setLog(`　超越バースト OverDriveゲージ+100%`);
        }
    }
}

// 独自仕様
function origin(turnData, skillInfo, unitData) {
    // 初回判定
    unitData.useSkillList.push(skillInfo.skill_id);
    switch (skillInfo.skill_id) {
        case SKILL_ID.ELIMINATE_POSSIBLE:
            let targetUnitData = turnData.unitList.filter(unit => unit?.style?.styleInfo?.chara_id === unitData.buffTargetCharaId);
            if (targetUnitData.length > 0) {
                targetUnitData[0].nextTurnMinSp = 3;
            }
            break;
        case SKILL_ID.DREAMY_GARDEN:
            let targetUnitList = turnData.unitList.filter(unit => unit?.style?.styleInfo?.chara_id !== unitData.style.styleInfo.chara_id);
            targetUnitList.forEach(unit => unit.nextTurnMinSp = 10);
            break;
        default:
            break;
    }
    return;
}

// 行動順を取得
const sortActionSeq = (turnData) => {
    let buff_seq = [];
    let attack_seq = [];

    // 前衛（部隊シンクロで後衛から行動できるときは、その後衛も）のスキルを取得
    turnData.unitList.forEach((unit, index) => {
        let skill_id = unit.selectSkillId;
        let placeNo = unit.placeNo;
        // 行動できない後衛
        if (skill_id === 0 || !isActionPlace(turnData, unit)) {
            return;
        }
        // 追加ターン以外
        if (turnData.additionalTurn && !unit.additionalTurn) {
            return;
        }
        // 行動不能
        if (checkBuffExist(unit.buffList, BUFF.RECOIL)) {
            return;
        }
        let skillInfo = getSkillData(skill_id);
        let skillData = {
            skillInfo: skillInfo,
            placeNo: placeNo
        };
        let attackInfo = getSkillIdToAttackInfo(turnData, unit, skill_id);
        if (attackInfo || skillInfo.skill_attribute === ATTRIBUTE.NORMAL_ATTACK) {
            attack_seq.push(skillData);
        } else {
            buff_seq.push(skillData);
        }
    });
    attack_seq.sort((a, b) => a.placeNo - b.placeNo);
    buff_seq.sort((a, b) => a.placeNo - b.placeNo);
    // バフとアタックの順序を結合
    return buff_seq.concat(attack_seq);
}

// 攻撃に効く連撃のバフ（単独発動 1 つか、通常のバフ 2 つまでの、合計の大きいほう。アビリティの連撃は別に 1 つ）
const getUseFunnelBuffs = (unit) => {
    let ret = [];
    let buffFunnelList = unit.buffList.filter(function (buffInfo) {
        return BUFF.FUNNEL === buffInfo.buff_no && !isAloneActivation(buffInfo);
    });
    const buffUnitFunnelList = unit.buffList.filter(function (buffInfo) {
        return BUFF.FUNNEL === buffInfo.buff_no && isAloneActivation(buffInfo);
    });
    let abilityList = unit.buffList.filter(function (buffInfo) {
        return BUFF.ABILITY_FUNNEL === buffInfo.buff_no;
    });

    // effectSumで降順にソート
    buffFunnelList.sort(function (a, b) {
        return b.effectSum - a.effectSum;
    });
    buffUnitFunnelList.sort(function (a, b) {
        return b.effectSum - a.effectSum;
    });
    abilityList.sort(function (a, b) {
        return b.effectSum - a.effectSum;
    });
    // 単独発動の効果値判定
    let buffTotal = buffFunnelList.slice(0, 2).reduce(function (sum, element) {
        return sum + element["effectSum"];
    }, 0);
    let buffUnitTotal = buffUnitFunnelList.slice(0, 1).reduce(function (sum, element) {
        return sum + element["effectSum"];
    }, 0);

    // 最大値判定
    if (buffTotal <= buffUnitTotal) {
        ret = buffUnitFunnelList.slice(0, 1)
    } else {
        ret = buffFunnelList.slice(0, 2)
    }
    // アビリティを追加
    if (abilityList.length > 0) {
        ret.push(abilityList[0]);
    }

    return ret;
}

// 攻撃に効く連撃の Hit 数の合計（バフは消費しない）
export const getFunnelHitCount = (unit) =>
    getUseFunnelBuffs(unit).reduce((sum, buff) => sum + buff.effect_count, 0);

// 攻撃に使った連撃を消費する（1 回の攻撃で 1 度だけ呼ぶ）
export const consumeFunnel = (unit) => {
    // 神威状態では消費しない
    if (unit.isShini) {
        return;
    }
    const useBuffs = getUseFunnelBuffs(unit);
    unit.buffList = unit.buffList.filter((buff) =>
        !useBuffs.includes(buff) || isAloneActivation(buff) || (buff.activation_place && !buff.first_only));
}
