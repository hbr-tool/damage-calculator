// 判定・検索（バフ・アビリティの有無、発動条件、弱点・耐性、ユニットの検索）
import { ABILITY_TIMING } from "components/spodSim/const";
import { CHARA_ID, SKILL_ID, ELEMENT, BUFF, EFFECT, RANGE, FIELD, CONDITIONS, ALONE_ACTIVATION_BUFF_NO, CAMP, ELEMENT_NAME } from "utils/const";
import { getCharaData, getAttackInfo } from "utils/common";
import * as common from "utils/common";
import { getSkillEffectList } from "./action";
import { getTargetList } from "./target";

// アビリティ存在チェック
export function checkAbilityExist(abilityList, abilityId) {
    let existList = abilityList.filter(function (abilityInfo) {
        return abilityInfo.ability_id === abilityId;
    });
    return existList.length > 0;
}

// パッシブ存在チェック
export function checkPassiveExist(passiveList, skillId) {
    let existList = passiveList.filter(function (passive) {
        return passive.skill_id === skillId;
    });
    return existList.length > 0;
}

// バフ存在チェック
export function checkBuffExist(buffList, buffNo, lv) {
    let existList = buffList.filter(function (buffInfo) {
        return buffInfo.buff_no === buffNo;
    });
    if (lv) {
        return existList.length > 0 && existList[0].lv >= lv;
    } else {
        return existList.length > 0;
    }
}

// バフから性能を取得
export function sumBuffEffect(buffList, effectType) {
    let effectSum = 0;
    buffList.forEach(function (buffInfo) {
        const effect = common.getBuffEffectType(buffInfo, effectType)
        if (effect) {
            effectSum = effect.effect_size
        }
    })
    return effectSum;
}

// 効果存在チェック
export function checkEffectTypeExist(turnData, unitData, effectType) {
    const abilityList = unitData[`ability_${ABILITY_TIMING.OTHER}`]
    const passiveList = unitData.passiveSkillList
    let existAbilityList = abilityList.filter(function (ability) {
        if (!judgmentCondition(ability, turnData, unitData, null)) {
            return false;
        }
        return ability.effect_type === effectType;
    });
    let existPassiveList = passiveList.filter(function (passive) {
        if (!judgmentCondition(passive, turnData, unitData, null)) {
            return false;
        }
        return passive.effect_type === effectType;
    });
    return existAbilityList.length > 0 || existPassiveList.length > 0;
}

// メンバー存在チェック
export function checkMember(unitList, troops) {
    const memberlist = unitList.filter(function (unit_info) {
        if (unit_info.style) {
            const charaInfo = getCharaData(unit_info.style.styleInfo.chara_id);
            return charaInfo.troops === troops;
        }
        return false;
    });
    return memberlist.length;
}

// 単独発動判定
export function isAloneActivation(buffInfo) {
    if (ALONE_ACTIVATION_BUFF_NO.includes(buffInfo.buff_no)) {
        return buffInfo.effect_turn > 0;
    }
    return false;
}

// SPチェック
export function checkUnderSp(turnData, rangeArea, sp, uniData) {
    let targetList = getTargetList(turnData, rangeArea, null, uniData);
    let existList = targetList.filter(function (targetMo) {
        let unitData = getUnitData(turnData, targetMo);
        return unitData.sp < sp;
    })
    return existList.length > 0;
}

// 属性チェック
export const checkTargetElement = (unit, targetElement) => {
    return targetElement === 0 ||
        unit.style?.styleInfo?.element === targetElement ||
        unit.style?.styleInfo?.element2 === targetElement ||
        unit.style?.styleInfo?.element === ELEMENT.VOID;
}

// ユニットデータ取得
export function getUnitData(turnData, index) {
    let unitList = turnData.unitList;
    const filteredUnit = unitList.filter((obj) => obj.placeNo === index);
    return filteredUnit.length > 0 ? filteredUnit[0] : undefined;
}

// スキルIDから攻撃情報を取得
export function getSkillIdToAttackInfo(turnData, unitData, skillId) {
    let filteredAttack = common.getSkillAttackList(skillId)
        .filter((obj) => judgmentCondition(obj, turnData, unitData, skillId));
    return filteredAttack.length > 0 ? filteredAttack[0] : undefined;
}

// 耐性判定
export function isResist(enemyInfo, physical, element, attackId) {
    let physicalRate = enemyInfo[`physical_${physical}`];
    let elementRate = enemyInfo[`element_${element}`];
    if (attackId) {
        let attackInfo = getAttackInfo(attackId);
        if (attackInfo.penetration) {
            physicalRate = 400;
            elementRate = 100;
        }
    }
    return physicalRate / 100 * elementRate / 100 < 1;
}

// 弱点判定
export const isWeak = (enemyInfo, physical, element, attackId) => {
    let attackInfo = getAttackInfo(attackId);
    if (attackInfo.penetration) {
        return true;
    }
    let physicalRate = enemyInfo[`physical_${physical}`];
    let elementRate = enemyInfo[`element_${element}`];
    return physicalRate / 100 * elementRate / 100 > 1;
}

// 条件判定
export const judgmentCondition = (info, turnData, unitData, skillId) => {
    const conditions = Number(info.conditions);
    const conditionsId = info.conditions_id;
    switch (conditions) {
        case CONDITIONS.FIRST_TURN: // 1ターン目
            return turnData.turnNumber === 1;
        case CONDITIONS.SKILL_INIT: // 初回
            return !unitData.useSkillList.includes(skillId);
        case CONDITIONS.ADDITIONAL_TURN: // 追加ターン
            return turnData.additionalCount > 0;
        case CONDITIONS.NOT_ADDITIONAL_TURN: // 追加ターン以外
            return turnData.additionalCount === 0;
        case CONDITIONS.BREAK: // ブレイク時
            const ret = unitData.buffEffectSelectType === 1;
            unitData.buffEffectSelectType = 0;
            return ret;
        case CONDITIONS.DESTRUCTION_OVER_200: // 破壊率200%以上
        case CONDITIONS.HAS_SHADOW: // 影分身
        case CONDITIONS.PERCENTAGE_30: // 確率30%
        case CONDITIONS.DOWN_TURN: // ダウンターン
        case CONDITIONS.BUFF_DISPEL: // バフ解除
        case CONDITIONS.DP_OVER_100: // DP100%以上
        case CONDITIONS.SUPER_DOWN: // 超ダウン
        case CONDITIONS.INVINCIBLE: // インビジブル
            return unitData.buffEffectSelectType === 1;
        case CONDITIONS.OVER_DRIVE: // オーバードライブ中
            return turnData.overDriveMaxTurn > 0;
        case CONDITIONS.DEFFENCE_DOWN: // 防御ダウン
            return checkBuffExist(turnData.enemyDebuffList, BUFF.DEFENSEDOWN) || checkBuffExist(turnData.enemyDebuffList, BUFF.ETERNAL_DEFENSEDOWN);
        case CONDITIONS.FRAGILE: // 脆弱
            return checkBuffExist(turnData.enemyDebuffList, BUFF.FRAGILE) || checkBuffExist(turnData.enemyDebuffList, BUFF.ETERNAL_FRAGILE);
        case CONDITIONS.TARGET_COVER: // 集中・挑発状態
            return checkBuffExist(turnData.enemyDebuffList, BUFF.PROVOKE) || checkBuffExist(turnData.enemyDebuffList, BUFF.COVER);
        case CONDITIONS.FIELD_NONE: // フィールド無し
            return [FIELD.NORMAL, FIELD.RICE, FIELD.SANDSTORM].includes(turnData.field);
        case CONDITIONS.FIELD_ELEMENT: // 属性フィールド
            return common.checkElement(turnData.field, null, conditionsId);
        case CONDITIONS.HAS_ABILITY: // アビリティ
            return checkAbilityExist(unitData[`ability_${ABILITY_TIMING.OTHER}`], conditionsId);
        case CONDITIONS.USE_SKILL: // スキル使用
            return conditionsId === skillId;
        case CONDITIONS.HAS_BUFF: // バフ発動中
            return checkBuffExist(unitData.buffList, conditionsId);
        case CONDITIONS.NOT_HAS_BUFF: // バフ発動中以外
            return !checkBuffExist(unitData.buffList, conditionsId);
        case CONDITIONS.HAS_DEBUFF: // デバフ発動中
            return checkBuffExist(turnData.enemyDebuffList, conditionsId);
        case CONDITIONS.MORALE_OVER_LV: // 士気Lv以上
            return checkBuffExist(unitData.buffList, BUFF.MORALE, conditionsId);
        case CONDITIONS.LNFANTILIZED_OVER_LV: // 幼児退行Lv以上
            return checkBuffExist(turnData.enemyDebuffList, BUFF.LNFANTILIZED, conditionsId);
        case CONDITIONS.ENEMY_COUNT: // 敵数指定
            return turnData.enemyCount === conditionsId;
        case CONDITIONS.SELECT_31A: // 31A選択
            return CHARA_ID.MEMBER_31A.includes(unitData.buffTargetCharaId);
        case CONDITIONS.OVER_31A_3: // 31A3人以上
            return checkMember(turnData.unitList, "31A") >= 3;
        case CONDITIONS.OVER_31C_3: // 31C3人以上
            return checkMember(turnData.unitList, "31C") >= 3;
        case CONDITIONS.OVER_31D_3: // 31D3人以上
            return checkMember(turnData.unitList, "31D") >= 3;
        case CONDITIONS.OVER_31E_3: // 31E3人以上
            return checkMember(turnData.unitList, "31E") >= 3;
        case CONDITIONS.SELECT_CHARA: // 特定キャラを選択
            return unitData.buffTargetCharaId === conditionsId;
        case CONDITIONS.NOT_DIVA_BLESS: // 歌姫の加護以外
            return !checkBuffExist(unitData.buffList, BUFF.DIVA_BLESS);
        case CONDITIONS.NOT_NEGATIVE: // ネガティブ以外
            return !checkBuffExist(unitData.buffList, BUFF.NAGATIVE);
        case CONDITIONS.SP_UNDER_0_ALL: // SP0以下の味方がいる
            return checkUnderSp(turnData, RANGE.ALLY_ALL, 0, unitData);
        case CONDITIONS.SP_UNDER: // SP指定値以下
            return checkUnderSp(turnData, RANGE.SELF, conditionsId, unitData);
        case CONDITIONS.SP_OVER: // SP指定値以上
            return unitData.sp >= conditionsId;
        case CONDITIONS.OD_UNDER: // OD指定値未満
            return turnData.overDriveGauge < conditionsId;
        case CONDITIONS.SARVANT_OVER: // 山脇様のしもべN人以上
            return turnData.unitList.filter((unit) =>
                checkBuffExist(unit.buffList, BUFF.YAMAWAKI_SERVANT)
            ).length >= conditionsId;
        case CONDITIONS.FIRE_STYLE: // 火属性スタイルN人以上
            let fireCount = targetCountInclude(turnData, ELEMENT.FIRE);
            return fireCount >= conditionsId;
        case CONDITIONS.ICE_STYLE: // 氷属性スタイルN人以上
            let iceCount = targetCountInclude(turnData, ELEMENT.ICE);
            return iceCount >= conditionsId;
        case CONDITIONS.THUNDER_STYLE: // 雷属性スタイルN人以上
            let thunderCount = targetCountInclude(turnData, ELEMENT.THUNDER);
            return thunderCount >= conditionsId;
        case CONDITIONS.LIGHT_STYLE: // 光属性スタイルN人以上
            let lightCount = targetCountInclude(turnData, ELEMENT.LIGHT);
            return lightCount >= conditionsId;
        case CONDITIONS.DARK_STYLE: // 闇属性スタイルN人以上
            let darkCount = targetCountInclude(turnData, ELEMENT.DARK);
            return darkCount >= conditionsId;
        case CONDITIONS.USE_COUNT: // 回数以降
            return (conditionsId - 1) <= unitData.useSkillList.filter(id => id === skillId).length;
        case CONDITIONS.TOKEN_OVER: // トークン
            return unitData.token >= conditionsId;
        case CONDITIONS.TOKEN_COST_OVER: // トークンコスト
            return unitData.tokenCost >= conditionsId;
        case CONDITIONS.MOTIVATION: // やる気
            return unitData.buffEffectSelectType >= conditionsId;
        case CONDITIONS.RANDOM_MEAL: // ランダム料理
            return unitData.buffEffectSelectType === conditionsId;
        case CONDITIONS.HAS_PASSIVE: // パッシブ所持
            if (conditionsId === SKILL_ID.FAST_SHOT && turnData.turnNumber > 2) {
                return false
            }
            return checkPassiveExist(unitData.passiveSkillList, conditionsId);
        case CONDITIONS.IS_WEAK: // 弱点を突いている
            // 弱点のみ消費
            let attackInfo = getSkillIdToAttackInfo(turnData, unitData, unitData.selectSkillId);
            if (attackInfo) {
                let physical = getCharaData(unitData.style.styleInfo.chara_id).physical;
                return isWeak(turnData.enemyInfo, physical, attackInfo.attack_element, attackInfo.attack_id)
            }
            return false;
        case CONDITIONS.IS_WEAK_ELEMENT: // 耐性が弱点
            return turnData.enemyInfo[`element_${conditionsId}`] > 100;
        case CONDITIONS.CAMP_DEPLOYMENT: // 陣展開
            return turnData.camp === conditionsId;
        case CONDITIONS.IMMERSION_STATE: // 没入状態
            return common.checkElement(unitData.immersion, null, conditionsId);
        case CONDITIONS.HAS_DEFFENCE_DEBUFF: // 防御デバフ含む
            return isEffectHas(skillId, turnData, unitData,
                [`${EFFECT.GRANT_DEBUFF}-${BUFF.DEFENSEDOWN}`, `${EFFECT.GRANT_DEBUFF}-${BUFF.ETERNAL_DEFENSEDOWN}`]);
        case CONDITIONS.HAS_VENOM_DEBUFF: // 猛毒デバフ含む
            return isEffectHas(skillId, turnData, unitData, [`${EFFECT.VENOM}-${0}`]);
        default:
            break;
    }
    return true;
}

const isEffectHas = (skillId, turnData, unitData, targetList) => {
    return getSkillEffectList(skillId, turnData, unitData).some(
        effectInfo =>
            targetList.includes(`${effectInfo.effect_type}-${effectInfo.effect_no || "0"}`)
    );
};

export const getFieldElement = (turnData) => {
    let field_element = Number(turnData.field);
    if (field_element === FIELD.RICE || field_element === FIELD.SANDSTORM) {
        field_element = 0;
    }
    return field_element;
}

//** ターンデータ部 */
export const unitLoop = (func, unitList, arg1) => {
    unitList.forEach(function (unit) {
        if (!unit.blank) {
            func(unit, arg1);
        }
    });
}

// 対象数判定
export const targetCountInclude = (turnData, targetElement) => {
    let count = 0;
    unitLoop(function (unit) {
        if (checkTargetElement(unit, targetElement)) {
            count++;
        }
    }, turnData.unitList);
    return count;
}

// 条件の名称を取得
export const getConditionName = (targetElement, conditions, conditionsId) => {
    switch (targetElement) {
        case ELEMENT.FIRE:
            return "火属性スタイルの";
        case ELEMENT.ICE:
            return "氷属性スタイルの";
        case ELEMENT.THUNDER:
            return "雷属性スタイルの";
        case ELEMENT.LIGHT:
            return "光属性スタイルの";
        case ELEMENT.DARK:
            return "闇属性スタイルの";
        default:
            break;
    }

    if (!conditions) return "";
    switch (Number(conditions)) {
        case CONDITIONS.FIRST_TURN:
            return `1ターン目のみ`;
        case CONDITIONS.SKILL_INIT:
            return `初回のみ`;
        case CONDITIONS.ADDITIONAL_TURN:
            return `追加ターン中`;
        case CONDITIONS.OVER_DRIVE:
            return `オーバードライブ中`;
        case CONDITIONS.DESTRUCTION_OVER_200:
            return `破壊率200%以上の時`;
        case CONDITIONS.DEFFENCE_DOWN:
            return `防御力低下時`;
        case CONDITIONS.FRAGILE:
            return `脆弱時`;
        case CONDITIONS.BREAK:
            return `ブレイク時`;
        case CONDITIONS.PERCENTAGE_30:
            return `確率30%で`;
        case CONDITIONS.BUFF_DISPEL:
            return `バフ解除時`;
        case CONDITIONS.FIELD_NONE:
            return `フィールド無しの時`;
        case CONDITIONS.FIELD_ELEMENT:
            return `属性フィールド展開中の時`;
        case CONDITIONS.HAS_ABILITY:
            const ability = common.getAbilityInfo(conditionsId);
            return `${ability.ability_name}が発動している時`;
        case CONDITIONS.HAS_SHADOW:
            return `影分身の時`;
        case CONDITIONS.HAS_DODGE:
            return `回避状態の時`;
        case CONDITIONS.TOKEN_OVER:
            return `トークンが${conditionsId}個以上の時`;
        case CONDITIONS.TOKEN_COST_OVER:
            return `トークンが${conditionsId}個以上の時`;
        case CONDITIONS.SARVANT_OVER:
            return `山脇様のしもべ${conditionsId}人以上の時`;
        case CONDITIONS.NOT_ADDITIONAL_TURN:
            return `追加ターン中でない時`;
        case CONDITIONS.MORALE_OVER_LV:
            return `士気Lv${conditionsId}以上の時`;
        case CONDITIONS.LNFANTILIZED_OVER_LV:
            return `幼児退行Lv${conditionsId}以上の時`;
        case CONDITIONS.OVER_31C_3:
            return `31Cが3人以上の時`;
        case CONDITIONS.SELECT_31A:
            return `31Aを選択した時`;
        case CONDITIONS.SELECT_CHARA:
            const chara = getCharaData(conditionsId);
            return `${chara.chara_short_name}を選択した時`;
        case CONDITIONS.NOT_DIVA_BLESS:
            return `歌姫の加護でない時`;
        case CONDITIONS.MOTIVATION:
            const motivation = ["絶不調", "不調", "普通", "好調", "絶好調"][conditionsId];
            return `やる気が${motivation}以上の時`;
        case CONDITIONS.ICE_STYLE:
            return `氷属性スタイルの味方${conditionsId}人以上の時`;
        case CONDITIONS.THUNDER_STYLE:
            return `雷属性スタイルの味方${conditionsId}人以上の時`;
        case CONDITIONS.FIRE_STYLE:
            return `火属性スタイルの味方${conditionsId}人以上の時`;
        case CONDITIONS.LIGHT_STYLE:
            return `光属性スタイルの味方${conditionsId}人以上の時`;
        case CONDITIONS.DARK_STYLE:
            return `闇属性スタイルの味方${conditionsId}人以上の時`;
        case CONDITIONS.HAS_BUFF_TARGET:
            return `${common.getBuffKind(conditionsId).buff_name}発動中の`;
        case CONDITIONS.HAS_BUFF:
            return `${common.getBuffKind(conditionsId).buff_name}状態の時`;
        case CONDITIONS.SP_UNDER:
            return `SPが${conditionsId}以下の時`;
        case CONDITIONS.SP_OVER:
            return `SPが${conditionsId}以上の時`;
        case CONDITIONS.ENEMY_COUNT:
            return `敵の数が${conditionsId}の時`;
        case CONDITIONS.USE_COUNT:
            return `使用回数が${conditionsId}回以上の時`;
        case CONDITIONS.IS_WEAK:
            return `弱点をついた時`;
        case CONDITIONS.IS_WEAK_ELEMENT:
            const elementName = ELEMENT_NAME[conditionsId];
            return `${elementName}耐性が弱点の時`;
        case CONDITIONS.OD_UNDER:
            return `OverDriveゲージが${conditionsId}%以下の時`;
        case CONDITIONS.OD_OVER:
            return `OverDriveゲージが${conditionsId}%以上の時`;
        case CONDITIONS.CAMP_DEPLOYMENT:
            if (conditionsId === 0) {
                return `陣が展開されていない時`;
            } else {
                return `${CAMP[conditionsId]}展開中のとき`;
            }
        case CONDITIONS.HAS_DEFFENCE_DEBUFF:
            return `防御力ダウンを含むアクティブスキルを使用した時`;
        case CONDITIONS.HAS_VENOM_DEBUFF:
            return `猛毒を含むアクティブスキルを使用した時`;
        default:
            return conditions;
    }
}
