// 部隊・メンバーの検索と判定
import { STYLE_ID } from "utils/const";
import * as constants from "utils/const";
import * as common from "utils/common";
import { TROOP_KBN } from "components/dmgCalc/const";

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
