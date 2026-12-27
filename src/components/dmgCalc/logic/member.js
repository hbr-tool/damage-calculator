// 部隊・メンバーの検索と判定
import { STYLE_ID } from "utils/const";
import * as constants from "utils/const";
import * as common from "utils/common";
import { TROOP_KBN } from "components/dmgCalc/const";

// タクティクスの部隊シンクロの値 → 部隊（charaData の troops）
const SYNCHRO_TEAMS = {
    12: "31B",
    13: "31C",
    16: "31F",
    18: "30G",
};

// タクティクスのバースト中で、メンバーが効果の対象か（超越ゲージは属性、部隊シンクロは部隊で判定）
export const isTacticsBurst = (tactics, burst, memberInfo) => {
    if (!burst || !memberInfo) {
        return false;
    }
    if (tactics >= 1 && tactics <= 5) {
        return common.checkElement(memberInfo.styleInfo.element, memberInfo.styleInfo.element2, tactics);
    }
    const synchroTeam = SYNCHRO_TEAMS[tactics];
    if (synchroTeam) {
        return synchroTeam === common.getCharaData(memberInfo.styleInfo.chara_id).troops;
    }
    return false;
}

// タクティクスのバーストの効果（確定クリティカル、CRTダメージアップ、破壊率の上限突破）が、この攻撃に付くか。
// 超越ゲージ（属性）は、スタイルに加えてスキルの属性も一致するときだけ。部隊シンクロは部隊だけで決まる
export const isTacticsBurstAttack = (tactics, burst, memberInfo, attackElement) =>
    isTacticsBurst(tactics, burst, memberInfo) && (tactics > 10 || tactics === attackElement);

// 部隊シンクロのバースト中で、メンバーが対象の部隊か（対象のメンバーはハイブースト状態にもなる）
export const isSynchroBurst = (tactics, burst, memberInfo) =>
    Boolean(SYNCHRO_TEAMS[tactics]) && isTacticsBurst(tactics, burst, memberInfo);

// 部隊シンクロによる消費SPの減少量（どの部隊も、バースト中の対象メンバーは 1）
export const getSynchroSpCostDown = (tactics, burst, memberInfo) =>
    isSynchroBurst(tactics, burst, memberInfo) ? 1 : 0;

// 後衛から攻撃できるか（部隊シンクロのバースト中の対象メンバーだけ）
export const canAttackFromBack = isSynchroBurst;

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

// 対象数判定
export function targetCountInclude(styleList, targetElement) {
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
    // 空欄か 0 は、属性の指定なし
    if (!targetElement) {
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
export function targetCountMotivation(styleList, motivation) {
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
