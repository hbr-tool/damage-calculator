import pako from 'pako';
import charaData from 'data/charaData';
import styleList from "data/styleList";
import skillList from "data/skillList";
import skillAttack from "data/skillAttack";
import enemyList from 'data/enemyList';
import abilityList from "data/abilityList";
import abilityEffect from "data/abilityEffect";
import passiveList from "data/passiveList";
import passiveEffect from "data/passiveEffect";
import resonanceList from "data/resonanceList";
import resonanceEffect from "data/resonanceEffect";
import buffKind from 'data/buffKind';
import buffEffect from 'data/buffEffect';
import conditionKind from 'data/conditionKind';
import * as constants from "utils/const";
import skillEffect from "data/skillEffect";
import {
    ELEMENT, RANGE
} from "utils/const";

// ----------------- マスタ検索用の索引 -----------------
// 毎回 filter で全件走査しないよう、初回アクセス時に Map を作って使い回す。
// キーは元データの値をそのまま使う（厳密一致のまま）。

// 初回呼び出し時に一度だけ生成する
const lazy = (factory) => {
    let value;
    return () => {
        if (value === undefined) value = factory();
        return value;
    };
};

// キーごとに最初の1件を保持する（filter(...)[0] と同じ結果）
const indexFirst = (list, keyOf) => lazy(() => {
    const map = new Map();
    for (const obj of list) {
        const key = keyOf(obj);
        if (!map.has(key)) map.set(key, obj);
    }
    return map;
});

// キーごとに全件を元の順序で保持する（filter(...) と同じ結果）
const indexGroup = (list, keyOf) => lazy(() => {
    const map = new Map();
    for (const obj of list) {
        const key = keyOf(obj);
        if (!map.has(key)) map.set(key, []);
        map.get(key).push(obj);
    }
    return map;
});

// 呼び出し側で配列を書き換えても索引が壊れないよう、コピーを返す
const getGroup = (index, key) => (index().get(key) ?? []).slice();

const charaIndex = indexFirst(charaData, (obj) => obj.chara_id);
const styleIndex = indexFirst(styleList, (obj) => obj.style_id);
const skillIndex = indexFirst(skillList, (obj) => obj.skill_id);
const attackIndex = indexFirst(skillAttack, (obj) => obj.attack_id);
const attackSkillIndex = indexGroup(skillAttack, (obj) => obj.skill_id);
const effectIdIndex = indexFirst(skillEffect, (obj) => obj.effect_id);
const effectSkillIndex = indexGroup(skillEffect, (obj) => obj.skill_id);
const buffKindIndex = indexFirst(buffKind, (obj) => obj.buff_kbn);
const conditionKindIndex = indexFirst(conditionKind, (obj) => obj.conditions);
const buffEffectIndex = indexGroup(buffEffect, (obj) => obj.buff_kbn);
const abilityIndex = indexFirst(abilityList, (obj) => obj.ability_id);
const abilityEffectIndex = indexGroup(abilityEffect, (obj) => obj.ability_id);
const passiveIndex = indexFirst(passiveList, (obj) => obj.skill_id);
const passiveEffectIndex = indexGroup(passiveEffect, (obj) => obj.skill_id);
const resonanceIndex = indexFirst(resonanceList, (obj) => obj.resonance_id);
const resonanceEffectIndex = indexGroup(resonanceEffect, (obj) => obj.resonance_id);
// enemy_class → enemy_class_no → 敵情報
const enemyIndex = lazy(() => {
    const map = new Map();
    for (const obj of enemyList) {
        if (!map.has(obj.enemy_class)) map.set(obj.enemy_class, new Map());
        const classMap = map.get(obj.enemy_class);
        if (!classMap.has(obj.enemy_class_no)) classMap.set(obj.enemy_class_no, obj);
    }
    return map;
});

// キャラ名取得
export function getCharaData(charaId) {
    return charaIndex().get(charaId);
}

// スタイル取得
export function getStyleData(styleId) {
    return styleIndex().get(styleId);
}

// 敵情報取得
export function getEnemyInfo(enemyClass, enemySelect) {
    return enemyIndex().get(Number(enemyClass))?.get(Number(enemySelect));
}

// スキルデータ取得
export function getSkillData(skillId) {
    return skillIndex().get(Number(skillId));
}

// キャラ存在チェック
export const countCharaExist = (selectStyleList, searchCharaIds) => {
    return selectStyleList.filter(member =>
        searchCharaIds.includes(member?.styleInfo?.chara_id)
    ).length;
}

// スタイル存在チェック
export const checkStyleExist = (selectStyleList, searchStyleIds) => {
    return selectStyleList.some(member =>
        searchStyleIds.includes(member?.styleInfo?.style_id)
    );
}

// EXスキル判定
export function isSkillEx(skillInfo, skillId) {
    if (!skillInfo) {
        skillInfo = getSkillData(skillId);
    }
    return skillInfo && (skillInfo.skill_kind === constants.KIND.EX_GENERATE || skillInfo.skill_kind === constants.KIND.EX_EXCLUSIVE);
}

// オーブスキル判定
export function isOrbSkill(skillId) {
    return getSkillData(skillId)?.skill_kind === constants.KIND.ORB;
}

// スタイルがそのスキルを使えるか。skill は skillList の行（style_id は習得元のスタイルで、使える範囲は skill_kind で決まる）
export function canUseSkill(skill, styleInfo) {
    switch (skill.skill_kind) {
        case constants.KIND.ORB:
        case constants.KIND.COMMON:
            return true;
        case constants.KIND.EX_EXCLUSIVE:
        case constants.KIND.NORMAL_EXCLUSIVE:
            return skill.style_id === styleInfo.style_id;
        default:
            return skill.chara_id === styleInfo.chara_id;
    }
}

// スキル攻撃情報取得
export function getAttackInfo(attackId) {
    return attackIndex().get(Number(attackId));
}

// スキルの攻撃情報一覧取得（skillAttack.filter(obj => obj.skill_id === skillId) と同じ結果）
export function getSkillAttackList(skillId) {
    return getGroup(attackSkillIndex, Number(skillId));
}

// バフ一覧取得
export function getEffectList(skillId) {
    return getGroup(effectSkillIndex, Number(skillId));
}

// バフ情報取得
export function getBuffIdToEffect(effectId) {
    return effectIdIndex().get(Number(effectId));
}

// バフ種別取得
export function getBuffKind(buffKbn) {
    return buffKindIndex().get(Number(buffKbn));
}

// 条件の名前（{0} は conditions_value に置き換える）
export function getConditionKind(conditions) {
    return conditionKindIndex().get(Number(conditions));
}

// バフ効果取得
export function getBuffEffect(buffKbn) {
    return getGroup(buffEffectIndex, Number(buffKbn));
}

export function getBuffEffectType(buffKbn, effectType) {
    const filteredBuffEffect = getBuffEffect(buffKbn).filter((obj) => obj.effect_type === effectType);
    return filteredBuffEffect.length > 0 ? filteredBuffEffect[0] : undefined;
}

// スタイルのアビリティの列（styleList の ability<列>）と、習得に必要な限界突破数。
// 列の番号は元データの限界突破の段階（ability0〜000 は 0）。ability_orgn は元データにない固有アビリティ（90000000 番台）で 0
const STYLE_ABILITY_COLUMNS = [
    ["_orgn", 0], ["0", 0], ["00", 0], ["000", 0], ["1", 1], ["2", 2], ["3", 3], ["4", 4], ["5", 5], ["10", 10],
];

// スタイルのアビリティを、列（column）、アビリティ ID（abilityId）、習得に必要な限界突破数（limit）の一覧で返す。
// 限界突破数が足りないものも含む（使えるかは呼び出し側で limit と比べる）。
// 段階 2 のアビリティ（(小)）は段階 3（[アビリティ強化]）に置き換わるので、限界突破数がちょうど 2 のときだけ ability2 を使い、
// ほかのときは ability3 を使う（ability2 があれば ability3 もあることを出力時に調べる）
export function getStyleAbilities(styleInfo, limitCount) {
    const replaced = limitCount === 2 ? "3" : "2";
    return STYLE_ABILITY_COLUMNS
        .filter(([column]) => column !== replaced)
        .map(([column, limit]) => ({ column, abilityId: styleInfo[`ability${column}`], limit }))
        .filter(({ abilityId }) => abilityId);
}

// アビリティ情報取得
export function getAbilityInfo(abilityId) {
    return abilityIndex().get(Number(abilityId));
}

// アビリティリスト取得
export function getAbilityEffectList(abilityId) {
    return getGroup(abilityEffectIndex, Number(abilityId));
}

// パッシブ情報取得
export function getPassiveInfo(skillId) {
    return passiveIndex().get(Number(skillId));
}

// パッシブリスト取得
export function getPassiveEffectList(skillId) {
    return getGroup(passiveEffectIndex, Number(skillId));
}

export function checkStyleElement(style, element) {
}

// レゾナンス情報取得
export function getResonanceInfo(resonanceId) {
    return resonanceIndex().get(Number(resonanceId));
}

// レゾナンスリスト取得
export function getResonanceEffectList(resonanceId) {
    return getGroup(resonanceEffectIndex, Number(resonanceId));
}

// 範囲の名称を取得
export const getRangeName = (rangeArea) => {
    switch (rangeArea) {
        case RANGE.FIELD:
            return "場";
        case RANGE.ENEMY_UNIT:
            return "敵単体";
        case RANGE.ENEMY_ALL:
            return "敵全体";
        case RANGE.ALLY_UNIT:
            return "単体";
        case RANGE.ALLY_FRONT:
            return "前衛";
        case RANGE.ALLY_BACK:
            return "後衛";
        case RANGE.ALLY_ALL:
            return "全員";
        case RANGE.SELF:
            return "自分";
        case RANGE.SELF_OTHER:
            return "自分以外";
        case RANGE.SELF_AND_UNIT:
            return "自分と味方単体";
        case RANGE.FRONT_OTHER:
            return "自分以外の前衛";
        case RANGE.OTHER_UNIT:
            return "自分以外の味方単体";
        case RANGE.MEMBER_31C:
            return "31Cメンバー";
        case RANGE.MEMBER_31E:
            return "31Eメンバー";
        case RANGE.MARUYAMA_MEMBER:
            return "丸山部隊";
        case RANGE.RUKA_SHARO:
            return "月歌とシャロ";
        default:
            return "";
    }
}

// 属性判定
export const checkElement = (element1, element2, targetElement) => {
    if (element1 === undefined || element1 === null) {
        return false;
    }

    switch (targetElement) {
        case ELEMENT.NORMAL:
        case ELEMENT.FIRE:
        case ELEMENT.ICE:
        case ELEMENT.THUNDER:
        case ELEMENT.LIGHT:
        case ELEMENT.DARK:
            if (element1 === ELEMENT.VOID) {
                return true;
            }
            return element1 === targetElement || element2 === targetElement;

        case ELEMENT.NOT_NORMAL:
        case ELEMENT.NOT_FIRE:
        case ELEMENT.NOT_ICE:
        case ELEMENT.NOT_THUNDER:
        case ELEMENT.NOT_LIGHT:
        case ELEMENT.NOT_DARK:
            if (element1 === ELEMENT.VOID) {
                return false;
            }
            const notElement = targetElement - 10;
            return element1 !== notElement && element2 !== notElement;

        case ELEMENT.OTHER_FIRE:
        case ELEMENT.OTHER_ICE:
        case ELEMENT.OTHER_THUNDER:
        case ELEMENT.OTHER_LIGHT:
        case ELEMENT.OTHER_DARK:
            if (element1 === 0) {
                return false;
            }
            return element1 !== targetElement - 20;

        case undefined:
            return element1 > 0 && element1 <= 5;

        default:
            return false;
    }
};

// スタイルIDからタクティクスを選択
export const styleIdToTactics = (style_id) => {
    switch (style_id) {
        case constants.TACTICS_STYLE_ID.FIRE: // ユイナ
            return 1;
        case constants.TACTICS_STYLE_ID.ICE: // 月歌
            return 2;
        case constants.TACTICS_STYLE_ID.THUNDER: // 七瀬
            return 3;
        case constants.TACTICS_STYLE_ID.LIGHT: // 一千子
            return 4;
        case constants.TACTICS_STYLE_ID.DARK: // 三郷
            return 5;
        default:
            return 0;
    }
}

// 部隊のスタイルIDの一覧から、自動で選ぶタクティクスを決める（該当なしは 0）
export const getAutoTactics = (styleIds) => Math.max(0, ...styleIds.map(styleIdToTactics));

const getMemberStyleIds = (list) => list.filter(member => member).map(member => member.styleInfo.style_id);

// メンバーが外れたあとのタクティクス。
// 外れたスタイルが自動選択するタクティクスを選択中で、残りのメンバーにそのタクティクスのスタイルがいなければ、
// 部隊の読み込み時と同じく残りのメンバーから決め直す。手で選んだ別のタクティクスはそのまま。
const reselectTactics = (tactics, beforeStyleIds, afterStyleIds) => {
    const removedAuto = beforeStyleIds
        .filter(id => !afterStyleIds.includes(id))
        .some(id => styleIdToTactics(id) === tactics);
    if (!tactics || !removedAuto || afterStyleIds.some(id => styleIdToTactics(id) === tactics)) {
        return tactics;
    }
    return getAutoTactics(afterStyleIds);
};

// 枠のメンバーを外したあとのタクティクス。index を省くと全員を外す
export const getTacticsAfterRemove = (tactics, selectStyleList, index = null) => {
    const afterList = index === null ? [] : selectStyleList.filter((_, i) => i !== index);
    return reselectTactics(tactics, getMemberStyleIds(selectStyleList), getMemberStyleIds(afterList));
};

// 枠にスタイルを入れたあとのタクティクス。タクティクスを持つスタイルなら、そのタクティクスにする
export const getTacticsAfterSetMember = (tactics, selectStyleList, index, styleId) => {
    const newTactics = styleIdToTactics(styleId);
    if (newTactics) {
        return newTactics;
    }
    // StyleListProvider の setMember と同じく、同じキャラがほかの枠にいれば入れ替わる
    const newCharaId = getStyleData(styleId)?.chara_id;
    const afterList = selectStyleList.map((member, i) =>
        i !== index && member?.styleInfo.chara_id === newCharaId ? selectStyleList[index] : member);
    const afterStyleIds = [...getMemberStyleIds(afterList.filter((_, i) => i !== index)), styleId];
    return reselectTactics(tactics, getMemberStyleIds(selectStyleList), afterStyleIds);
};

export const checkActivationPlace = (activationPlace, targetPlace) => {
    // 前衛
    if (activationPlace === 1 && targetPlace >= 3) {
        return false;
    }
    // 後衛
    if (activationPlace === 2 && targetPlace < 3) {
        return false;
    }
    return true;
}

export function formatStr(number) {
    if (number >= 0) {
        return `+${number}`;
    } else {
        return `${number}`;
    }
}

// ダウンロードするファイルの名前。上書きされたり区別がつかなくなったりしないよう、出力した日時を付ける
// 例: getDownloadFileName("sim_data", "sav") → "sim_data_20261209_153045.sav"
export function getDownloadFileName(baseName, extension) {
    const now = new Date();
    const pad = (n) => String(n).padStart(2, "0");
    const date = `${now.getFullYear()}${pad(now.getMonth() + 1)}${pad(now.getDate())}`;
    const time = `${pad(now.getHours())}${pad(now.getMinutes())}${pad(now.getSeconds())}`;
    return `${baseName}_${date}_${time}.${extension}`;
}

// 文字列を圧縮
export function compressString(inputString) {
    const compressedData = pako.deflate(inputString);
    const compressedString = btoa(String.fromCharCode.apply(null, compressedData));
    return compressedString;
}

// 圧縮された文字列を解凍
export function decompressString(compressedString) {
    const compressedDataBuffer = new Uint8Array(atob(compressedString).split('').map(function (c) { return c.charCodeAt(0); }));
    const decompressedData = pako.inflate(compressedDataBuffer);
    const decompressedString = new TextDecoder().decode(decompressedData);
    return decompressedString;
}

// ディープコピー
export function deepClone(instance) {
    // インスタンスがnullまたはundefinedの場合、そのまま返す
    if (instance === null || instance === undefined) return instance;

    // プリミティブ型の場合、そのまま返す
    if (typeof instance !== 'object') return instance;

    // 特殊なオブジェクト型の場合
    if (instance instanceof Date) return new Date(instance);
    if (instance instanceof RegExp) return new RegExp(instance);
    if (instance instanceof Map) return new Map(instance);
    if (instance instanceof Set) return new Set(instance);

    // インスタンスがArrayの場合の処理
    if (Array.isArray(instance)) {
        return instance.map(item => deepClone(item));
    }

    // インスタンスのクラスを取得
    const ClonedClass = instance.constructor;
    // 新しいインスタンスを作成
    const clone = new ClonedClass();

    // プロパティを再帰的にコピー
    for (let key of Object.keys(instance)) {
        clone[key] = deepClone(instance[key]);
    }

    return clone;
}

// 切り替えできるスタイル（changeStyle。可憐とカレン）を同じものとして扱うための番号（組のうち小さいほう）。ほかはそのまま
export const getBaseStyleId = (styleId) =>
    constants.changeStyle[styleId] ? Math.min(styleId, constants.changeStyle[styleId]) : styleId;
