// 判定・検索（バフ・アビリティの有無、発動条件、弱点・耐性、ユニットの検索）
import { ABILITY_TIMING, SHINI_TOKEN } from "components/spodSim/const";
import { ABILITY_ID, ATTRIBUTE, CHARA_ID, SKILL_ID, ELEMENT, BUFF, EFFECT, KIND, RANGE, FIELD, CONDITIONS, ALONE_ACTIVATION_BUFF_NO, CAMP, ELEMENT_NAME } from "utils/const";
import { getCharaData, getAttackInfo } from "utils/common";
import * as common from "utils/common";
import { getSkillEffectList } from "./action";
import { DODGE_BUFF_LIST } from "./buff";
import { isActionPlace } from "./synchro";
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

// 被弾で発動するアビリティ・パッシブを持っているか（被弾回数の選択欄を出すか）
export const hasDamageAbility = (unit) => unit[`ability_${ABILITY_TIMING.RECEIVE_DAMAGE}`].length > 0;

// ブレイク時の効果（条件 6）を持つスキルか
export const hasBreakEffect = (skillId) =>
    common.getEffectList(skillId).some(effect => Number(effect.conditions) === CONDITIONS.BREAK);

// 出撃中の回数制限（first_only は発動できる回数。空欄は制限なし）を使い切ったか
export const isUsedUp = (ability) => Boolean(ability.first_only) && (ability.useCount ?? 0) >= ability.first_only;

// 「ブレイク」を選べるか（チェックを出すか）。このターンに攻撃するユニットで、選んだスキルにブレイク時の効果があるか、
// ブレイク時に発動するアビリティ・パッシブ・共鳴を持つもの。
// ダウンターンの延長（effect_type 0）は、シミュレーターでは扱わないので数えない。
// 回数制限のあるもの（激動など）は、使い切ったら数えない
export const canSelectBreak = (turnData, unit) => {
    if (unit.blank || !isActionPlace(turnData, unit) || checkBuffExist(unit.buffList, BUFF.RECOIL)
        || (turnData.additionalTurn && !unit.additionalTurn)) {
        return false;
    }
    const skillId = unit.selectSkillId;
    const isAttack = common.getSkillData(skillId)?.skill_attribute === ATTRIBUTE.NORMAL_ATTACK
        || Boolean(getSkillIdToAttackInfo(turnData, unit, skillId));
    return isAttack && (hasBreakEffect(skillId)
        || unit[`ability_${ABILITY_TIMING.BREAK}`].some(ability => ability.effect_type && !isUsedUp(ability)));
}

// 敵のターンに回避できる回数（影分身・回避率アップの残り回数の合計。0 なら回避回数の選択欄を出さない）。
// このターンに使うスキル（後衛から行動できるときは、その分も）で付与されるものも、敵のターンには付いているので含める。
// 同じバフは 1 個だけなので、付与し直しても足さず、多いほうの回数にする（grantBuff と同じ）
export const getDodgeLimit = (turnData, unit) => {
    const grantList = turnData.unitList
        .filter(useUnit => !useUnit.blank && isActionPlace(turnData, useUnit))
        .flatMap(useUnit => common.getEffectList(useUnit.selectSkillId).filter(effect =>
            effect.effect_type === EFFECT.GRANT_BUFF && DODGE_BUFF_LIST.includes(effect.effect_no)
            && judgmentCondition(effect, turnData, useUnit, effect.skill_id)
            && getTargetList(turnData, effect.range_area, effect.target_element, useUnit).includes(unit.placeNo)));
    return DODGE_BUFF_LIST.reduce((sum, buffNo) => sum + Math.max(0,
        ...unit.buffList.filter(buff => buff.buff_no === buffNo).map(buff => buff.rest_count),
        ...grantList.filter(effect => effect.effect_no === buffNo).map(effect => effect.effect_count)), 0);
}

// 対象の味方ごとにバフの有無で絞り込む条件（49: 発動中の味方、82: 発動中以外の味方）。
// 使った本人で判定する条件（50・42）と違い、judgmentCondition では判定せず（満たす扱い）、対象の一覧をここで絞る
export function filterTargetByBuffCondition(turnData, targetList, info) {
    const conditions = Number(info.conditions);
    if (conditions !== CONDITIONS.HAS_BUFF_TARGET && conditions !== CONDITIONS.NOT_HAS_BUFF_TARGET) {
        return targetList;
    }
    const hasBuff = conditions === CONDITIONS.HAS_BUFF_TARGET;
    return targetList.filter((targetNo) =>
        checkBuffExist(getUnitData(turnData, targetNo).buffList, Number(info.conditions_value)) === hasBuff
    );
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

// 神威化できるスタイルか
export const hasShini = (unit) => !unit.blank && checkAbilityExist(unit[`ability_${ABILITY_TIMING.BATTLE_START}`], ABILITY_ID.SHINI);

// 魔界騎兵起動を使えるスタイルか
export const hasMakaiKihei = (unit) => !unit.blank && checkAbilityExist(unit[`ability_${ABILITY_TIMING.BATTLE_START}`], ABILITY_ID.MAKAI_KIHEI);

// 神威化を発動できるか（トークンが足りていて、まだ神威状態でない）。token は「調整」で変えた値があればその値
export const canTriggerShini = (unit, token = unit.token) => hasShini(unit) && !unit.isShini && token >= SHINI_TOKEN;

// 神威状態によって、前衛でそのスキルを使えるか。
// 神威状態では攻撃スキルだけを使え、通常攻撃は裂斬に変わる。裂斬は神威状態のときだけ使える
export const isUsableInShini = (unit, skillInfo) => {
    if (skillInfo.skill_id === SKILL_ID.RETSUZAN) {
        return unit.isShini;
    }
    if (!unit.isShini) {
        return true;
    }
    if (skillInfo.skill_kind === KIND.COMMON) {
        // 行動無しなど、スキルではないもの
        return skillInfo.skill_attribute !== ATTRIBUTE.NORMAL_ATTACK;
    }
    return common.getSkillAttackList(skillInfo.skill_id).length > 0;
}

// 後衛専用の行動
const BACK_SKILL_ID_LIST = [SKILL_ID.NONE, SKILL_ID.PURSUIT, SKILL_ID.AUTO_PURSUIT];

// 後衛のユニットが、そのスキルを選べるか。行動できない後衛は無し・追撃・自動追撃だけ。
// 部隊シンクロで後衛から行動できる状態では、対象のメンバーは前衛と同じスキル、ほかの後衛は無しだけ（追撃は発生しない）
export const isUsableInBack = (turnData, unit, skillInfo) => {
    if (isActionPlace(turnData, unit)) {
        return !BACK_SKILL_ID_LIST.includes(skillInfo.skill_id) && isUsableInShini(unit, skillInfo);
    }
    switch (skillInfo.skill_id) {
        case SKILL_ID.NONE:
            return true;
        case SKILL_ID.PURSUIT:
            return !turnData.isBackAction;
        case SKILL_ID.AUTO_PURSUIT:
            return !turnData.isBackAction && checkAbilityExist(unit[`ability_${ABILITY_TIMING.OTHER}`], ABILITY_ID.AUTO_PURSUIT);
        default:
            return false;
    }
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

// スキルIDから攻撃情報を取得。チャージ時など、条件で攻撃が変わるスキルは行が分かれている。
// 条件を満たす行があればそれを使い（複数あれば最後の行。使用回数など、あとの行ほど条件が厳しい）、なければ条件のない行を使う
export function getSkillIdToAttackInfo(turnData, unitData, skillId) {
    const attackList = common.getSkillAttackList(skillId);
    const matched = attackList.filter((obj) => obj.conditions && judgmentCondition(obj, turnData, unitData, skillId));
    return matched.length > 0 ? matched[matched.length - 1] : attackList.find((obj) => !obj.conditions);
}

// 通常攻撃の攻撃情報。曙を持つときは、1Hit の全体攻撃になる（実測）
export const getNormalAttackInfo = (unitData) => {
    const isAll = checkPassiveExist(unitData.passiveSkillList, SKILL_ID.DAWN);
    return {
        attack_id: 0,
        attack_element: unitData.normalAttackElement,
        range_area: isAll ? RANGE.ENEMY_ALL : RANGE.ENEMY_UNIT,
        hit_count: isAll ? 1 : 3,
    };
}

// スキルとして扱う攻撃か（スキルと、曙で全体攻撃になった通常攻撃）。
// OD ゲージとシンクロ率の計算、連撃、バフの消費が、ほかの通常攻撃と違う（実測）
export const isSkillAttack = (attackInfo) =>
    attackInfo.attack_id !== 0 || attackInfo.range_area === RANGE.ENEMY_ALL;

// 攻撃が当たる敵の数
export const getHitEnemyCount = (turnData, attackInfo) =>
    attackInfo.range_area === RANGE.ENEMY_ALL ? turnData.enemyCount : 1;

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
    // 通常攻撃（attackId 0）には攻撃情報の行がない
    if (attackId && getAttackInfo(attackId).penetration) {
        return true;
    }
    let physicalRate = enemyInfo[`physical_${physical}`];
    let elementRate = enemyInfo[`element_${element}`];
    return physicalRate / 100 * elementRate / 100 > 1;
}

// シミュレーターでは判定できず、スキルでは利用者の選択（buffEffectSelectType）で判定する条件。
// アビリティ・パッシブには選択がないので、常に満たす（true）か、満たさない（false）かを決めておく
const ABILITY_SELECT_CONDITIONS = {
    [CONDITIONS.DESTRUCTION_OVER]: false,
    [CONDITIONS.BREAK]: true, // ブレイクしたとき（ABILITY_TIMING.BREAK）にだけ発動するので、条件は満たしている
    [CONDITIONS.PERCENTAGE]: true,
    [CONDITIONS.DOWN_TURN]: false,
    [CONDITIONS.BUFF_DISPEL]: false,
    [CONDITIONS.DP_OVER]: true,
    [CONDITIONS.MOTIVATION]: true,
};

// 条件判定。判定処理がない条件（condition_kind の sim_judge が「未対応」）は、満たす扱い
export const judgmentCondition = (info, turnData, unitData, skillId) => {
    const conditions = Number(info.conditions);
    const conditionsValue = info.conditions_value;
    const isAbility = info.ability_name !== undefined || info.passive_name !== undefined;
    if (isAbility && conditions in ABILITY_SELECT_CONDITIONS) {
        return ABILITY_SELECT_CONDITIONS[conditions];
    }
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
            return Boolean(unitData.isBreak);
        case CONDITIONS.DESTRUCTION_OVER: // 破壊率指定値以上
        case CONDITIONS.PERCENTAGE: // 確率
        case CONDITIONS.DOWN_TURN: // ダウンターン
        case CONDITIONS.BUFF_DISPEL: // バフ解除
        case CONDITIONS.DP_OVER: // DP指定値以上
        case CONDITIONS.SUPER_DOWN: // 超ダウン
        case CONDITIONS.INVINCIBLE: // インビジブル
            return unitData.buffEffectSelectType === 1;
        case CONDITIONS.HAS_SHADOW: // 影分身中
            return checkBuffExist(unitData.buffList, BUFF.SHADOW_CLONE);
        case CONDITIONS.HAS_DODGE: // 回避状態
            return checkBuffExist(unitData.buffList, BUFF.DODGE);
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
            // 稲穂・砂嵐は属性フィールドではない
            return common.checkElement(getFieldElement(turnData), null, conditionsValue);
        case CONDITIONS.HAS_ABILITY: // アビリティ
            return checkAbilityExist(unitData[`ability_${ABILITY_TIMING.OTHER}`], conditionsValue);
        case CONDITIONS.HAS_BUFF: // バフ発動中
            return checkBuffExist(unitData.buffList, conditionsValue);
        case CONDITIONS.NOT_HAS_BUFF: // バフ発動中以外
            return !checkBuffExist(unitData.buffList, conditionsValue);
        case CONDITIONS.HAS_DEBUFF: // デバフ発動中
            return checkBuffExist(turnData.enemyDebuffList, conditionsValue);
        case CONDITIONS.MORALE_OVER_LV: // 士気Lv以上
            return checkBuffExist(unitData.buffList, BUFF.MORALE, conditionsValue);
        case CONDITIONS.LNFANTILIZED_OVER_LV: // 幼児退行Lv以上
            return checkBuffExist(turnData.enemyDebuffList, BUFF.LNFANTILIZED, conditionsValue);
        case CONDITIONS.ENEMY_COUNT: // 敵数指定
            return turnData.enemyCount === conditionsValue;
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
            return unitData.buffTargetCharaId === conditionsValue;
        case CONDITIONS.NOT_DIVA_BLESS: // 歌姫の加護以外
            return !checkBuffExist(unitData.buffList, BUFF.DIVA_BLESS);
        case CONDITIONS.NOT_NEGATIVE: // ネガティブ以外
            return !checkBuffExist(unitData.buffList, BUFF.NAGATIVE);
        case CONDITIONS.SP_UNDER_0_ALL: // SP0以下の味方がいる
            return checkUnderSp(turnData, RANGE.ALLY_ALL, 0, unitData);
        case CONDITIONS.SP_UNDER: // SP指定値以下
            return checkUnderSp(turnData, RANGE.SELF, conditionsValue, unitData);
        case CONDITIONS.SP_OVER: // SP指定値以上
            return unitData.sp >= conditionsValue;
        case CONDITIONS.OD_UNDER: // OD指定値未満
            return turnData.overDriveGauge < conditionsValue;
        case CONDITIONS.SARVANT_OVER: // 山脇様のしもべN人以上
            return turnData.unitList.filter((unit) =>
                checkBuffExist(unit.buffList, BUFF.YAMAWAKI_SERVANT)
            ).length >= conditionsValue;
        case CONDITIONS.FIRE_STYLE: // 火属性スタイルN人以上
            let fireCount = targetCountInclude(turnData, ELEMENT.FIRE);
            return fireCount >= conditionsValue;
        case CONDITIONS.ICE_STYLE: // 氷属性スタイルN人以上
            let iceCount = targetCountInclude(turnData, ELEMENT.ICE);
            return iceCount >= conditionsValue;
        case CONDITIONS.THUNDER_STYLE: // 雷属性スタイルN人以上
            let thunderCount = targetCountInclude(turnData, ELEMENT.THUNDER);
            return thunderCount >= conditionsValue;
        case CONDITIONS.LIGHT_STYLE: // 光属性スタイルN人以上
            let lightCount = targetCountInclude(turnData, ELEMENT.LIGHT);
            return lightCount >= conditionsValue;
        case CONDITIONS.DARK_STYLE: // 闇属性スタイルN人以上
            let darkCount = targetCountInclude(turnData, ELEMENT.DARK);
            return darkCount >= conditionsValue;
        case CONDITIONS.USE_COUNT: // 回数以降
            return (conditionsValue - 1) <= unitData.useSkillList.filter(id => id === skillId).length;
        case CONDITIONS.TOKEN_OVER: // トークン
            return unitData.token >= conditionsValue;
        case CONDITIONS.TOKEN_COST_OVER: // トークンコスト
            return unitData.tokenCost >= conditionsValue;
        case CONDITIONS.MOTIVATION: // やる気
            return unitData.buffEffectSelectType >= conditionsValue;
        case CONDITIONS.RANDOM_MEAL: // ランダム料理
            return unitData.buffEffectSelectType === conditionsValue;
        case CONDITIONS.HAS_PASSIVE: // パッシブ所持
            if (conditionsValue === SKILL_ID.FAST_SHOT && turnData.turnNumber > 2) {
                return false
            }
            return checkPassiveExist(unitData.passiveSkillList, conditionsValue);
        case CONDITIONS.IS_WEAK: // 弱点を突いている
            // 弱点のみ消費
            // 攻撃の行そのものの条件のときは、その行で調べる
            let attackInfo = info.attack_id !== undefined ? info : getSkillIdToAttackInfo(turnData, unitData, unitData.selectSkillId);
            if (attackInfo) {
                let physical = getCharaData(unitData.style.styleInfo.chara_id).physical;
                return isWeak(turnData.enemyInfo, physical, attackInfo.attack_element, attackInfo.attack_id)
            }
            return false;
        case CONDITIONS.IS_WEAK_ELEMENT: // 耐性が弱点
            return turnData.enemyInfo[`element_${conditionsValue}`] > 100;
        case CONDITIONS.CAMP_DEPLOYMENT: // 陣展開
            return turnData.camp === conditionsValue;
        case CONDITIONS.IMMERSION_STATE: // 没入状態
            return common.checkElement(unitData.immersion, null, conditionsValue);
        case CONDITIONS.HAS_DEFFENCE_DEBUFF: // 防御デバフ含む
            return isEffectHas(skillId, turnData, unitData,
                [`${EFFECT.GRANT_DEBUFF}-${BUFF.DEFENSEDOWN}`, `${EFFECT.GRANT_DEBUFF}-${BUFF.ETERNAL_DEFENSEDOWN}`]);
        case CONDITIONS.HAS_VENOM_DEBUFF: // 猛毒デバフ含む
            return isEffectHas(skillId, turnData, unitData, [`${EFFECT.VENOM}-${0}`]);
        case CONDITIONS.USE_OD_COST_SKILL: // ODゲージを消費するスキルを使用
            return common.getEffectList(skillId)
                .some(skill => skill.effect_type === EFFECT.OVERDRIVEPOINTUP && skill.effect_size < 0);
        case CONDITIONS.ENEMY_BREAK: // ブレイク中の敵がいる（判定できないので発動しない）
        case CONDITIONS.TRIGGER: // ボタンで発動（鬼神化は専用の処理で発動する）
        case CONDITIONS.REVENGE_OVER_LV: // リベンジLv以上（リベンジの数を持っていないので発動しない）
        case CONDITIONS.SELECT_TACTICS: // 指定タクティクスを選択（超越ゲージのバーストの CRT のバフ。部隊シンクロと同じく、バフとしては付けない）
            return false;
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
export const getConditionName = (targetElement, conditions, conditionsValue) => {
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
        case CONDITIONS.DESTRUCTION_OVER:
            return `破壊率${conditionsValue}%以上の時`;
        case CONDITIONS.DEFFENCE_DOWN:
            return `防御力低下時`;
        case CONDITIONS.FRAGILE:
            return `脆弱時`;
        case CONDITIONS.BREAK:
            return `ブレイク時`;
        case CONDITIONS.PERCENTAGE:
            return `確率${conditionsValue}%で`;
        case CONDITIONS.BUFF_DISPEL:
            return `バフ解除時`;
        case CONDITIONS.FIELD_NONE:
            return `フィールド無しの時`;
        case CONDITIONS.FIELD_ELEMENT:
            return `属性フィールド展開中の時`;
        case CONDITIONS.HAS_ABILITY:
            const ability = common.getAbilityInfo(conditionsValue);
            return `${ability.ability_name}が発動している時`;
        case CONDITIONS.HAS_SHADOW:
            return `影分身の時`;
        case CONDITIONS.HAS_DODGE:
            return `回避状態の時`;
        case CONDITIONS.TOKEN_OVER:
            return `トークンが${conditionsValue}個以上の時`;
        case CONDITIONS.TOKEN_COST_OVER:
            return `トークンが${conditionsValue}個以上の時`;
        case CONDITIONS.SARVANT_OVER:
            return `山脇様のしもべ${conditionsValue}人以上の時`;
        case CONDITIONS.NOT_ADDITIONAL_TURN:
            return `追加ターン中でない時`;
        case CONDITIONS.MORALE_OVER_LV:
            return `士気Lv${conditionsValue}以上の時`;
        case CONDITIONS.LNFANTILIZED_OVER_LV:
            return `幼児退行Lv${conditionsValue}以上の時`;
        case CONDITIONS.OVER_31C_3:
            return `31Cが3人以上の時`;
        case CONDITIONS.SELECT_31A:
            return `31Aを選択した時`;
        case CONDITIONS.SELECT_CHARA:
            const chara = getCharaData(conditionsValue);
            return `${chara.chara_short_name}を選択した時`;
        case CONDITIONS.NOT_DIVA_BLESS:
            return `歌姫の加護でない時`;
        case CONDITIONS.MOTIVATION:
            const motivation = ["絶不調", "不調", "普通", "好調", "絶好調"][conditionsValue];
            return `やる気が${motivation}以上の時`;
        case CONDITIONS.ICE_STYLE:
            return `氷属性スタイルの味方${conditionsValue}人以上の時`;
        case CONDITIONS.THUNDER_STYLE:
            return `雷属性スタイルの味方${conditionsValue}人以上の時`;
        case CONDITIONS.FIRE_STYLE:
            return `火属性スタイルの味方${conditionsValue}人以上の時`;
        case CONDITIONS.LIGHT_STYLE:
            return `光属性スタイルの味方${conditionsValue}人以上の時`;
        case CONDITIONS.DARK_STYLE:
            return `闇属性スタイルの味方${conditionsValue}人以上の時`;
        case CONDITIONS.HAS_BUFF_TARGET:
            return `${common.getBuffKind(conditionsValue).buff_name}発動中の`;
        case CONDITIONS.NOT_HAS_BUFF_TARGET:
            return `${common.getBuffKind(conditionsValue).buff_name}発動中以外の`;
        case CONDITIONS.HAS_BUFF:
            return `${common.getBuffKind(conditionsValue).buff_name}状態の時`;
        case CONDITIONS.SP_UNDER:
            return `SPが${conditionsValue}以下の時`;
        case CONDITIONS.SP_OVER:
            return `SPが${conditionsValue}以上の時`;
        case CONDITIONS.ENEMY_COUNT:
            return `敵の数が${conditionsValue}の時`;
        case CONDITIONS.USE_COUNT:
            return `使用回数が${conditionsValue}回以上の時`;
        case CONDITIONS.IS_WEAK:
            return `弱点をついた時`;
        case CONDITIONS.IS_WEAK_ELEMENT:
            const elementName = ELEMENT_NAME[conditionsValue];
            return `${elementName}耐性が弱点の時`;
        case CONDITIONS.OD_UNDER:
            return `OverDriveゲージが${conditionsValue}%以下の時`;
        case CONDITIONS.OD_OVER:
            return `OverDriveゲージが${conditionsValue}%以上の時`;
        case CONDITIONS.CAMP_DEPLOYMENT:
            if (conditionsValue === 0) {
                return `陣が展開されていない時`;
            } else {
                return `${CAMP[conditionsValue]}展開中のとき`;
            }
        case CONDITIONS.HAS_DEFFENCE_DEBUFF:
            return `防御力ダウンを含むアクティブスキルを使用した時`;
        case CONDITIONS.HAS_VENOM_DEBUFF:
            return `猛毒を含むアクティブスキルを使用した時`;
        default:
            // 個別の文がない条件は、条件マスタの名前を使う
            const conditionName = common.getConditionKind(conditions)?.condition_name.replace("{0}", conditionsValue);
            if (!conditionName) return "";
            return conditionName.endsWith("時") ? conditionName : `${conditionName}の時`;
    }
}
