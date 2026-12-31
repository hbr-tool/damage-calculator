// 保存データの作成と読み込み（保存スロット、ファイル、共有URL で共通）
import { compressString, decompressString } from "utils/common";
import { hasBreakEffect } from "components/spodSim/logic/check";
import { parseSetPotentials, stringifySetPotentials } from "utils/potential";

// 保存データの形式の版。構成を変えたら上げる。
// 1（version なし）: 部隊と操作のみ。2: 敵と詳細設定を追加し、操作から保存に不要な項目を除いた
const SAVE_VERSION = 2;

// 操作のうち、保存に不要な項目（再生のときに作り直すもの、使っていないもの）
const UNSAVED_OPERATION_KEYS = ["used", "selectedPlaceNo"];

// 共有URLで保存データを渡すパラメータ名（/#/simulator?d=...）
export const SHARE_PARAM = "d";

// 保存データを作る。部隊は戦闘の初期データ（baseTurn）から取る（最初のターンでスタイルを変更していても、変更前のスタイル）。
// 敵と詳細設定は、今の戦闘を作ったときのもの（battleSetting）
export const createSaveData = (turnList, battleSetting, baseTurn) => ({
    version: SAVE_VERSION,
    unitDataList: convertUnitDataList(baseTurn),
    enemy: battleSetting ? { enemyClass: battleSetting.enemyClass, enemySelect: battleSetting.enemySelect } : undefined,
    detailSetting: battleSetting?.detailSetting,
    userOperationList: turnList.map(turn => {
        const operation = { ...turn.userOperation };
        UNSAVED_OPERATION_KEYS.forEach(key => delete operation[key]);
        return operation;
    }),
});

// メンバー情報からユニットデータに変換
const convertUnitDataList = (turnData) => {
    return turnData.unitList.map((unit) => {
        if (unit?.style) {
            return {
                style_id: unit.style.styleInfo.style_id,
                limitCount: unit.style.limitCount,
                earring: unit.style.earring,
                bracelet: unit.style.bracelet,
                chain: unit.style.chain,
                initSp: unit.style.initSp,
                morale: unit.style.morale,
                supportStyleId: unit.style.supportStyleId,
                supportLimitCount: unit.style.support?.limitCount,
                exclusionSkillList: unit.style.exclusionSkillList,
                potentials: stringifySetPotentials(unit.style.potentials),
            }
        }
        return undefined;
    })
};

// 保存データのユニットを、メンバー情報に戻す。保存していない項目は、この端末の設定（loadMember）を使う。
// サポート（レゾナンス）の限界突破数がない以前の保存データも、この端末の設定を使う。スタイルがないときは null
export const restoreMember = (unitData, loadMember) => {
    const memberInfo = loadMember(unitData.style_id);
    if (!memberInfo) {
        return null;
    }
    const support = unitData.supportStyleId ? loadMember(unitData.supportStyleId) : null;
    if (support && unitData.supportLimitCount != null) {
        support.limitCount = unitData.supportLimitCount;
    }
    return {
        ...memberInfo,
        limitCount: unitData.limitCount,
        earring: unitData.earring,
        bracelet: unitData.bracelet,
        chain: unitData.chain,
        initSp: unitData.initSp,
        morale: unitData.morale,
        supportStyleId: unitData.supportStyleId,
        support,
        exclusionSkillList: unitData.exclusionSkillList || [],
        potentials: hasSavedPotentials(unitData) ? parseSetPotentials(unitData.potentials) : memberInfo.potentials,
    };
};

// 潜在アビリティを保存しているか（1 つも付けていないときは空文字で保存する）。
// ない以前の保存データは、この端末の設定を部隊に残したまま、戦闘では付けていないものとして扱う（SettingArea の loadData）
export const hasSavedPotentials = (unitData) => typeof unitData.potentials === "string";

// 保存データを文字列（圧縮して Base64 にしたもの）にする
export const stringifySaveData = (saveData) => compressString(JSON.stringify(saveData));

// 「ブレイク」（isBreak）のない以前の操作を読み替える。以前は、ブレイク時の効果を持つスキルだけ、
// 効果の選択（buffEffectSelectType。1 が「BREAKあり」）で選んでいた
const convertBreak = (operation) => {
    if (operation.isBreak || !Array.isArray(operation.selectSkill)) {
        return operation;
    }
    const isBreakSkill = operation.selectSkill.map(skill => Boolean(skill) && hasBreakEffect(skill.skill_id));
    return {
        ...operation,
        isBreak: operation.selectSkill.map((skill, i) => isBreakSkill[i] && skill.buffEffectSelectType === 1),
        selectSkill: operation.selectSkill.map((skill, i) => isBreakSkill[i] ? { ...skill, buffEffectSelectType: null } : skill),
    };
};

// 保存データ（圧縮した文字列）を読む。読めないとき（壊れている、保存データでない、この画面より新しい形式）は null。
// 版 1（version なし）と 2 を読む。版 1 には敵と詳細設定がないので、読込では今の画面の設定を使う。
// snake_case の旧形式（unit_data_list など）への対応は、方針どおり版 2 を作ったときに削除した
export const parseSaveData = (str) => {
    try {
        const saveData = JSON.parse(decompressString(str));
        if ((saveData?.version ?? 1) > SAVE_VERSION) {
            return null;
        }
        if (!Array.isArray(saveData.unitDataList) || !Array.isArray(saveData.userOperationList)
            || saveData.userOperationList.length === 0) {
            return null;
        }
        return { ...saveData, userOperationList: saveData.userOperationList.map(convertBreak) };
    } catch (e) {
        return null;
    }
}

// 共有URLを作る。保存データを圧縮し、URL で使える Base64（+ / を - _ に、末尾の = を省く）にして # の後ろに入れる
// （# より後ろはサーバーに送られないので、長くてもよい）。保存名は入れない
export const createShareUrl = (turnList, battleSetting, baseTurn) => {
    const data = stringifySaveData(createSaveData(turnList, battleSetting, baseTurn))
        .replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
    return `${window.location.origin}${window.location.pathname}#/simulator?${SHARE_PARAM}=${data}`;
};

// 共有URLのパラメータから保存データを読む。読めないときは null
export const parseShareData = (param) => {
    if (!param) {
        return null;
    }
    const base64 = param.replace(/-/g, "+").replace(/_/g, "/");
    return parseSaveData(base64 + "=".repeat((4 - base64.length % 4) % 4));
};
