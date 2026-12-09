// ステータス（参照ステータス、全ステータスアップ、タクティクス）
import { EFFECT, ENEMY_CLASS, STATUS_KBN } from "utils/const";
import * as constants from "utils/const";
import * as common from "utils/common";
import scoreBonusList from "data/scoreBonus";
import { checkPawapuroExist, isElementInclude } from "components/dmgCalc/logic/member";
import { getSumAbilityEffectSize } from "components/dmgCalc/logic/abilityEffect";

// スコアタボーナスの一覧（データが見つからない場合は900を使用する(EX)）
export const getScoreBonusList = (scoreAttackNo, half) => {
    const filterBonus = (no) => scoreBonusList.filter(obj =>
        obj.score_attack_no === no && (obj.half === 0 || obj.half === half)
    );
    const no = Number(scoreAttackNo);
    if (scoreBonusList.some(obj => obj.score_attack_no === no)) {
        return filterBonus(no);
    }
    return filterBonus(900);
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
    let elementalBonus = 0;
    if (enemyInfo?.enemy_class === ENEMY_CLASS.HARD_LAYER_EX) {
        state.hardEx.bonusElement.forEach((bonus, index) => {
            if (bonus) {
                if (isElementInclude(memberInfo.styleInfo, index)) {
                    elementalBonus = 30;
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

        getScoreBonusList(enemyInfo.sub_no, selectHalf)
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
    return tearsOfDreams + scoreBonus + elementalBonus + statUp + passiveStatusUp + syncBonus;
}

export const isTacticsBurst = (tactics, burst, memberInfo) => {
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
