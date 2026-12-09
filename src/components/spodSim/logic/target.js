// 効果の対象（対象ユニットの配置番号のリスト）
import { CHARA_ID, ELEMENT, RANGE } from "utils/const";
import * as common from "utils/common";
import { getUnitData } from "./check";

// ターゲットリスト追加
export const getTargetList = (turnData, rangeArea, targetElement, unitData) => {
    const placeNo = unitData.placeNo;
    const buffTargetCharaId = unitData.buffTargetCharaId;

    let targetList = [];
    let targetUnitData;
    switch (rangeArea) {
        case RANGE.FIELD: // 場
            break;
        case RANGE.ENEMY_UNIT: // 敵単体
            break;
        case RANGE.ENEMY_ALL: // 敵全体
            break;
        case RANGE.ALLY_UNIT: // 味方単体
        case RANGE.OTHER_UNIT: // 自分以外の味方単体
            targetUnitData = turnData.unitList.filter(unit => unit?.style?.styleInfo?.chara_id === buffTargetCharaId);
            if (targetUnitData.length > 0) {
                targetList.push(targetUnitData[0].placeNo);
            }
            break;
        case RANGE.ALLY_FRONT: // 味方前衛
            targetList = [0, 1, 2];
            break;
        case RANGE.ALLY_BACK: // 味方後衛
            targetList = [3, 4, 5];
            break;
        case RANGE.ALLY_ALL: // 味方全員
            targetList = [...Array(6).keys()];
            break;
        case RANGE.SELF: // 自分
            targetList.push(placeNo);
            break;
        case RANGE.SELF_OTHER: // 自分以外
            targetList = [...Array(6).keys()].filter(num => num !== placeNo);
            break;
        case RANGE.SELF_AND_UNIT: // 自分と味方単体
            targetUnitData = turnData.unitList.filter(unit => unit?.style?.styleInfo?.chara_id === buffTargetCharaId);
            targetList.push(placeNo);
            if (targetUnitData.length > 0) {
                targetList.push(targetUnitData[0].placeNo);
            }
            break;
        case RANGE.FRONT_OTHER: // 自分以外の前衛
            targetList = [...Array(3).keys()].filter(num => num !== placeNo);
            break;
        case RANGE.MEMBER_31C: // 31Cメンバー
            targetList = getTargetPlaceList(turnData.unitList, CHARA_ID.MEMBER_31C);
            break;
        case RANGE.MEMBER_31E: // 31Eメンバー
            targetList = getTargetPlaceList(turnData.unitList, CHARA_ID.MEMBER_31E);
            break;
        case RANGE.MARUYAMA_MEMBER: // 丸山部隊メンバー
            targetList = getTargetPlaceList(turnData.unitList, CHARA_ID.MARUYAMA);
            break;
        case RANGE.RUKA_SHARO: // 月歌とシャロ
            targetList = getTargetPlaceList(turnData.unitList, CHARA_ID.RUKA_SHARO);
            break;
        default:
            break;
    }

    for (let i = targetList.length - 1; i >= 0; i--) {
        let unit = getUnitData(turnData, targetList[i]);
        // ブランクユニットは対象外
        if (unit.blank) {
            targetList.splice(i, 1);
            continue;
        }
        // 属性条件
        if (targetElement && targetElement !== ELEMENT.NORMAL) {
            if (
                !common.checkElement(unit.style.styleInfo.element, unit.style.styleInfo.element2, targetElement)
            ) {
                targetList.splice(i, 1);
            }
        }
    }
    return targetList;
}

// メンバーリスト作成
function getTargetPlaceList(unitList, member_id_list) {
    return member_id_list.reduce((acc, member_id) => {
        const placeNo = charaIdToPlaceNo(unitList, member_id);
        if (placeNo !== null) { // nullを除外
            acc.push(placeNo);
        }
        return acc;
    }, []);
}

// キャラIDから場所番号を取得
function charaIdToPlaceNo(unitList, member_id) {
    for (let unit of unitList) {
        if (unit.style?.styleInfo?.chara_id === member_id) {
            return unit.placeNo;
        }
    }
    return null;
}
