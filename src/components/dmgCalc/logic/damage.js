// ダメージ計算本体
import { BUFF, EFFECT, ENEMY_CLASS, ABILITY_ID, JEWEL_TYPE, CONDITIONS } from "utils/const";
import * as common from "utils/common";
import { isScoreAttackEx } from "utils/enemy";
import { getRestSpCost } from "components/dmgCalc/const";
import { getMaxDamageRate } from "components/dmgCalc/enemyStateReducer";
import { getCharaIdToMember, isSynchroBurst, isTacticsBurst, isTacticsBurstAttack } from "components/dmgCalc/logic/member";
import { abilityLoop, passiveLoop, getSumAbilityEffectSize } from "components/dmgCalc/logic/abilityEffect";
import { getStatus, getStatAllUp } from "components/dmgCalc/logic/status";
import { getSumEffectSize, getReceiveBuffUpRate } from "components/dmgCalc/logic/effectSize";
import { getBuffKey } from "components/dmgCalc/logic/buffSelection";
import { getPotentialEffects } from "components/dmgCalc/logic/potential";
import {
    isDpGauge, getGaugeRest, getCurrentGaugeIndex, isDpRemaining, getReachableGaugeIndex, canReduceEShield
} from "components/dmgCalc/logic/gauge";

// 倍率表示
function convertToPercentage(value) {
    // 引数×100を計算し、小数点以下2桁目以降を四捨五入してパーセント記号を付ける
    const percentage = (Math.floor(value * 10000) / 100).toFixed(2) + "%";
    return percentage;
}

// ピアス効果量取得
function getEarringEffectSize(otherSetting, type, hitCount) {
    hitCount = hitCount < 1 ? 1 : hitCount;
    hitCount = hitCount > 10 ? 10 : hitCount;
    let earring = otherSetting.earring.split("_");
    if (earring.length === 2) {
        if (earring[0] === type) {
            let effectSize = Number(earring[1]);
            return (effectSize - ((effectSize - 5) / 9 * (hitCount - 1)));
        }
    }
    return 0;
}

// チェーン効果量取得
function getChainEffectSize(otherSetting, type) {
    switch (otherSetting.chain) {
        case "1":
        case "2":
        case "3":
        case "4":
        case "5":
            switch (type) {
                case "skill":
                    return 10;
                case "blast":
                    return 10;
                default:
                    break;
            }
            break;
        default:
            break;
    }
    return 0;
}

// スコアタグレードの条件を攻撃キャラが満たすか
// role_<n>: ロールが n（const の ROLE）、role_not_<n>（not_role_<n> も可）: ロールが n 以外。
// それ以外の条件（token など）は判定しない（従来どおり常に適用）
function isGradeConditionMet(conditions, memberInfo) {
    if (!conditions) {
        return true;
    }
    const role = Number(memberInfo.styleInfo.role);
    const notRole = /^(?:role_not|not_role)_(\d+)$/.exec(conditions);
    if (notRole) {
        return role !== Number(notRole[1]);
    }
    const onlyRole = /^role_(\d+)$/.exec(conditions);
    if (onlyRole) {
        return role === Number(onlyRole[1]);
    }
    return true;
}

// スコアタグレードの補正値（攻撃キャラが条件を満たさないときは 0）
function getGradeCorrection(state, kind, memberInfo) {
    const size = Number(state.correction[kind] || 0);
    if (!size) {
        return 0;
    }
    return isGradeConditionMet(state.correctionConditions?.[kind], memberInfo) ? size : 0;
}

// 耐性判定（貫通クリティカルの上書きを除く）。自由入力の敵の耐性は文字列のことがあるので、数値にしてから足す
const getBaseEnemyResist = (attackInfo, state) => {
    const { enemyInfo, correction } = state;
    const physicalResist = Number(enemyInfo[`physical_${attackInfo.attack_physical}`])
        - correction[`physical_${attackInfo.attack_physical}`] + state.physicalDown[attackInfo.attack_physical];
    const elementResist = Number(enemyInfo[`element_${attackInfo.attack_element}`])
        - correction[`element_${attackInfo.attack_element}`] + state.resistDown[attackInfo.attack_element];
    return [physicalResist, elementResist];
}

// 貫通クリティカルで耐性を上書きするか。貫通の補正が、武器×属性の耐性（耐性ダウン込み）を超えるときだけ上書きする
export const isPenetrationApplied = (attackInfo, state) => {
    if (!attackInfo?.penetration) {
        return false;
    }
    const [physicalResist, elementResist] = getBaseEnemyResist(attackInfo, state);
    return (100 + attackInfo.penetration) * 100 > physicalResist * elementResist;
}

// 耐性判定
export const getEnemyResist = (attackInfo, state) => {
    if (isPenetrationApplied(attackInfo, state)) {
        return [100 + attackInfo.penetration, 100];
    }
    return getBaseEnemyResist(attackInfo, state);
}

// この攻撃で破壊率を増やせる上限。強ブレイク・超ダウンと、攻撃がタクティクスのバーストの対象のときは、
// 敵の上限を超えて増やせる
export const getDamageRateLimit = (argument) => {
    const { attackInfo, styleList, state, tactics, burst } = argument;
    const memberInfo = attackInfo && getCharaIdToMember(styleList, attackInfo.chara_id);
    const isTarget = Boolean(attackInfo) && isTacticsBurstAttack(tactics, burst, memberInfo, attackInfo.attack_element);
    return Number(state.maxDamageRate) + getMaxDamageRate(state.strongBreak, state.superDown, tactics, isTarget);
}

// ダメージ計算結果取得
export function getDamageResult(argument, selectSkillLv) {
    const {
        attackInfo, styleList, state, otherSetting,
    } = argument;

    if (!attackInfo) {
        return null;
    }
    const memberInfo = getCharaIdToMember(styleList, attackInfo.chara_id);
    if (!memberInfo) {
        return null;
    }
    let enemyInfo = state.enemyInfo;

    // 引数のfuntionをまとめる
    const handlers = {
        collect: attackInfo.collect,
        skillInfo: common.getSkillData(attackInfo.skill_id),
        memberInfo,
        potential: getPotentialEffects(memberInfo, attackInfo, otherSetting),
    };

    // ステータスアップ
    let statUp = getStatAllUp(argument, handlers);
    // ステータスダウン
    let enemyStatDown = 0;
    if (attackInfo.collect?.statDown) {
        enemyStatDown = Number(attackInfo.collect.statDown);
    }
    let criticalStatDown = Math.max(enemyStatDown, 50);
    let skillPower = getSkillPower(argument, handlers, attackInfo, selectSkillLv, statUp, state, enemyInfo, enemyStatDown);

    let [physical, element] = getEnemyResist(attackInfo, state);

    let buff = getSumBuffEffectSize(argument, handlers);
    let field = getSumEffectSize(argument, EFFECT.FIELD_DEPLOYMENT, EFFECT.FIELD_DEPLOYMENT) / 100;
    buff += field;
    const hpSpecialEffect = getSumAbilityEffectSize(argument, handlers, EFFECT.HP_SPECIAL_EFFECT);

    let debuff = getSumDebuffEffectSize(argument, handlers);
    let debuffDp = getSumEffectSize(argument, EFFECT.GRANT_DEBUFF, EFFECT.DP_DEFFENCEDOWN) / 100;

    let damageRateUp = getDamageRateEffectSize(argument, handlers, attackInfo.hit_count);
    let funnelList = getSumFunnelEffectList(argument, handlers);
    // 連撃の追加ダメージの強化（雷のアッチェレランド）。アビリティの連撃も今は対象にする。破壊率には掛けない
    const funnelDamageRate = getReceiveBuffUpRate(argument, EFFECT.FUNNEL_BUFF_UP);

    let token = getSumTokenEffectSize(attackInfo, memberInfo);
    let enemyDefenceRate = getEnemyDefenceRate(argument);
    let overdrive = 1;
    // スコアアタックの EX は OD5 まであり、倍率も違う
    if (!isScoreAttackEx(enemyInfo, state.enemyLevel)) {
        overdrive = 1 + Number(otherSetting.overdrive) / 10;
    } else {
        const overDroveRate = [0, 50, 150, 200, 250, 300];
        overdrive = 1 + Number(overDroveRate[otherSetting.overdrive]) / 100;
    }

    // 表示用
    const hpSpecial = (attackInfo.hp_damege + hpSpecialEffect) / 100;
    const dpSpecial = attackInfo.dp_damege / 100;
    let funnel = 1 + funnelList.reduce((accumulator, currentValue) => accumulator + currentValue, 0) * funnelDamageRate / 100;
    const dpRemaining = isDpRemaining(state);
    let special = 1 + Number(dpRemaining ? dpSpecial : hpSpecial);

    // 個別設定
    let skillUniqueRate = 1;
    if (attackInfo.rest_dp && attackInfo.dp_rate) {
        let dpRate = attackInfo.dp_rate;
        if (attackInfo.rest_dp === 1) {
            // 残DPが高いほど威力アップ
            dpRate = dpRate < 60 ? 60 : dpRate;
            skillUniqueRate += (dpRate - 100) / 200
        }
        if (attackInfo.rest_dp === 2) {
            // 残DPが低いほど威力アップ
            dpRate = dpRate > 100 ? 100 : dpRate;
            skillUniqueRate += (100 - dpRate) / 100 * 75 / 100;
        }
    }

    if (attackInfo.rest_sp === 1) {
        // 消費SPが多いほど威力アップ（30 で最大）
        const sp = Math.min(getRestSpCost(attackInfo.collect), 30);
        skillUniqueRate = sp / 30;
    }

    // ネガティブ状態のときの攻撃（御祈祷オーバーヒート）は、ネガティブの効果でダメージが半分になる
    if (attackInfo.conditions === CONDITIONS.HAS_BUFF && attackInfo.conditions_value === BUFF.NAGATIVE) {
        skillUniqueRate *= 0.5;
    }

    let criticalPower = getSkillPower(argument, handlers, attackInfo, selectSkillLv, statUp, state, enemyInfo, criticalStatDown);
    let criticalRate = getCriticalRate(argument, handlers);
    let criticalBuff = getCriticalBuff(argument, handlers);

    // スコアタグレード: 最終ダメージ増減（-50 なら 50% 減少）
    const gradeDamageRate = Math.max(1 + getGradeCorrection(state, "damage", memberInfo) / 100, 0);

    let fixed = token * physical / 100 * element / 100 * enemyDefenceRate * skillUniqueRate * overdrive * gradeDamageRate;
    const calcArgs = {
        state, attackInfo, buff, debuff, debuffDp, fixed, damageRateUp, funnelList, funnelDamageRate, otherSetting,
        hpSpecial, dpSpecial, damageRateLimit: getDamageRateLimit(argument),
        reduceEShield: canReduceEShield(enemyInfo, attackInfo, memberInfo.styleInfo),
        potential: handlers.potential,
    }

    const normalAvgResult =
        calculateDamage(calcArgs, skillPower);
    const normalMinResult =
        calculateDamage(calcArgs, skillPower * 0.9);
    const normalMaxResult =
        calculateDamage(calcArgs, skillPower * 1.1);

    fixed *= criticalBuff;
    calcArgs.fixed = fixed;
    const criticalAvgResult =
        calculateDamage(calcArgs, criticalPower);
    const criticalMinResult =
        calculateDamage(calcArgs, criticalPower * 0.9);
    const criticalMaxResult =
        calculateDamage(calcArgs, criticalPower * 1.1);

    if (dpRemaining) {
        debuff += debuffDp;
    }
    // 潜在アビリティのブレイクポイント・アタックポイントも、今削っているゲージの分を攻撃力アップに含めて表示する
    buff += (dpRemaining ? handlers.potential.dpAttackUp : handlers.potential.hpAttackUp) / 100;

    return {
        normalResult: {
            avg: normalAvgResult,
            min: normalMinResult,
            max: normalMaxResult,
            skillPower: skillPower,
        },
        criticalResult: {
            avg: criticalAvgResult,
            min: criticalMinResult,
            max: criticalMaxResult,
            skillPower: criticalPower,
        },
        buff: convertToPercentage(buff),
        debuff: convertToPercentage(debuff),
        special: convertToPercentage(special),
        funnel: convertToPercentage(funnel),
        physical: convertToPercentage(physical / 100),
        element: convertToPercentage(element / 100),
        token: convertToPercentage(token),
        overdrive: convertToPercentage(overdrive),
        damageRate: state.damageRate + "%",
        enemyDefenceRate: convertToPercentage(enemyDefenceRate),
        skillUniqueRate: convertToPercentage(skillUniqueRate),
        // 補正がないとき（1倍）は内訳に出さない
        gradeDamageRate: gradeDamageRate === 1 ? null : convertToPercentage(gradeDamageRate),
        criticalRate: convertToPercentage(criticalRate / 100),
        criticalBuff: convertToPercentage(criticalBuff),
    }
}

// ダメージの詳細計算
function calculateDamage(calcArgs, basePower) {
    const { state, attackInfo, buff, debuff, debuffDp, fixed, damageRateUp, funnelList, funnelDamageRate, otherSetting,
        hpSpecial, dpSpecial, damageRateLimit, reduceEShield, potential
    } = calcArgs;
    let enemyInfo = state.enemyInfo;
    let damageRate = Number(state.damageRate);
    let destruction = Number(enemyInfo.destruction);
    destruction *= (1 - state.correction.destruction_resist / 100);
    const gauges = enemyInfo.gauges;
    // 各ゲージの残り（削る順）
    const rest = getGaugeRest(state);
    // 1 回の攻撃で削れるのは、今削っているゲージと次のゲージまで（次のゲージを削り切っても、その先には進まない。
    // HP を削っているときは、次の HP には進まない）
    const current = getCurrentGaugeIndex(rest);
    const next = getReachableGaugeIndex(gauges, current);
    const getTargetGauge = () => (rest[current] > 0 ? current : next);
    // Eシールドの残り。残っている間は破壊率が増えない
    let eShieldRest = Number(state.eShieldRest || 0);
    let hitCount = attackInfo.hit_count;
    let destruction_size = destruction * attackInfo.destruction * damageRateUp;
    let damage = 0;
    let special;

    // ダメージ処理
    function procDamage(power, addDestruction) {
        let addBuff = 0;
        let addDebuff = 0;
        const target = getTargetGauge();
        if (!isDpGauge(gauges[target])) {
            special = 1 + hpSpecial;
            addBuff = (getEarringEffectSize(otherSetting, "attack", hitCount) + potential.hpAttackUp) / 100;
            addDebuff = 0;
        } else {
            special = 1 + dpSpecial;
            addBuff = (getEarringEffectSize(otherSetting, "break", hitCount) + potential.dpAttackUp) / 100;
            addDebuff = debuffDp;
        }
        let hitDamage = Math.floor(power * (buff + addBuff) * (debuff + addDebuff) * fixed * special * damageRate / 100);

        rest[target] -= hitDamage;
        // Eシールドは 1 Hit ごとに 1 減る（属性が合う攻撃か、属性無視の攻撃のとき）
        if (eShieldRest > 0 && reduceEShield) {
            eShieldRest--;
        }
        // DP を削り終えて HP を削るようになったら（Eシールドがあるときは、なくなったら）、破壊率が増える
        if (!isDpGauge(gauges[getTargetGauge()]) && eShieldRest <= 0) {
            // 上限までしか増えない。すでに上限を超えているときは、増えも減りもしない
            if (damageRate < damageRateLimit) {
                damageRate = Math.min(damageRate + addDestruction, damageRateLimit);
            }
        }
        hitDamage = hitDamage < 1 ? 1 : hitDamage;
        damage += hitDamage
    }
    // 通常分ダメージ処理
    let hitList = [];
    if (attackInfo.damege_distribution) {
        hitList = attackInfo.damege_distribution.split(",");
    } else {
        const value = 100 / hitCount;
        hitList = new Array(hitCount).fill(value);
    }
    hitList.forEach(value => {
        procDamage(basePower * value / 100, destruction_size / hitCount);
    });
    // 連撃分ダメージ処理
    funnelList.forEach(value => {
        procDamage(basePower * value * funnelDamageRate / 100, destruction_size * value / 100);
    });

    const billion = 1_000_000_000;
    if (damage > billion) {
        damage = billion * (2 - Math.exp(0.7 - 0.7 * (damage / billion)));
    }
    if (damage > billion * 2) {
        damage = billion * 2;
    }

    return {
        damage: Math.floor(damage),
        rest: rest,
        eShieldRest: eShieldRest,
        damageRate: Math.round(damageRate * 10) / 10,
    };
}

// 基礎攻撃力取得
export function getSkillPower(argument, handlers, attackInfo, selectSkillLv, statUp, state, enemyInfo, enemyStatDown) {
    const memberInfo = handlers.memberInfo;
    let jewelLv = 0;
    if (memberInfo.styleInfo.jewel_type === JEWEL_TYPE.ATTACK_UP) {
        jewelLv = memberInfo.jewelLv;
    }
    let enemyStat = Math.max(Number(enemyInfo.enemy_stat) + (state.correction.stat_up || 0) - enemyStatDown, 0);
    let status = getStatus(argument, handlers, attackInfo, statUp);
    return calcAttackEffectSize(attackInfo, status, enemyStat, selectSkillLv, jewelLv)
}

// 基礎攻撃力計算
export function calcAttackEffectSize(attackInfo, status, enemyStat, skillLv, jewelLv) {
    let minPower = attackInfo.min_power * (1 + 0.05 * (skillLv - 1));
    let maxPower = attackInfo.max_power * (1 + 0.02 * (skillLv - 1));
    let skillStat = attackInfo.param_limit;
    let basePower;
    // 宝珠分以外
    if (enemyStat > status) {
        basePower = minPower / skillStat * (status - enemyStat + skillStat);
        basePower = basePower < 1 ? 1 : basePower;
    } else if (enemyStat + skillStat > status) {
        basePower = (maxPower - minPower) / skillStat * (status - enemyStat) + minPower;
    } else {
        basePower = maxPower;
        basePower += maxPower * (status - enemyStat - skillStat) * 0.0025;
    }

    // 宝珠分(SLvの恩恵を受けない)
    if (jewelLv > 0) {
        let jewelStat = skillStat + jewelLv * 20;
        let jewelPower = 0;
        if (enemyStat > status) {
            jewelPower += (attackInfo.min_power / jewelStat * (status - enemyStat + jewelStat)) * jewelLv * 0.02;
        } else if (enemyStat + jewelStat > status) {
            jewelPower += ((attackInfo.max_power - attackInfo.min_power) / jewelStat * (status - enemyStat) + attackInfo.min_power) * jewelLv * 0.02;
        } else {
            jewelPower += attackInfo.max_power * jewelLv * 0.02;
        }
        jewelPower = jewelPower < 0 ? 0 : jewelPower;
        basePower += jewelPower;
    }
    return Math.floor(basePower * 100) / 100;
}

// 合計バフ効果量取得
function getSumBuffEffectSize(argument, handlers) {
    const {
        state, attackInfo, otherSetting, tactics, burst
    } = argument;
    const {
        memberInfo,
    } = handlers;
    // スキルバフ合計
    let sumBuff = getSumEffectSize(argument, EFFECT.GRANT_BUFF, EFFECT.ATTACKUP);
    // 攻撃力アップアビリティ
    sumBuff += getSumAbilityEffectSize(argument, handlers, EFFECT.ATTACKUP);
    // 属性リング(0%-10%)
    sumBuff += Number(otherSetting.ring);
    sumBuff += getChainEffectSize(otherSetting, "skill");
    if (isSynchroBurst(tactics, burst, memberInfo)) {
        // タクティクス(部隊シンクロ)のハイブースト状態
        sumBuff += common.getBuffEffectType(BUFF.HIGH_BOOST, EFFECT.ATTACKUP).effect_size;
    } else if (isTacticsBurst(tactics, burst, memberInfo)) {
        // タクティクス(超越ゲージ)。スタイルの強化なので、スキルの属性は問わない
        sumBuff += 300;
    }

    // トークン
    // sumBuff += getSumTokenAbilitySize(handlers, EFFECT.TOKEN_ATTACKUP);
    // 士気
    sumBuff += memberInfo.morale ? memberInfo.morale * 5 : 0;
    // 潜在アビリティ
    sumBuff += handlers.potential.attackUp;
    // スコアタグレード
    sumBuff += getGradeCorrection(state, "power_up", memberInfo);
    sumBuff += getGradeCorrection(state, `element_power_up_${attackInfo.attack_element}`, memberInfo);
    return 1 + sumBuff / 100;
}

// 合計デバフ効果量取得
function getSumDebuffEffectSize(argument, handlers) {
    // スキルデバフ合計
    let sumBuff = getSumEffectSize(argument, EFFECT.GRANT_DEBUFF, EFFECT.DEFFENCEDOWN);
    // // 防御ダウンアビリティ
    sumBuff += getSumAbilityEffectSize(argument, handlers, EFFECT.DEFFENCEDOWN);
    return 1 + sumBuff / 100;
}

// 合計連撃効果量取得
function getSumFunnelEffectList(argument, handlers) {
    // スキル連撃は最大2個分
    const skillFunnelList = [];
    // アビリティ連撃は単独発動
    const abilityFunnelList = [];
    const {
        selectBuffKeyMap,
        abilitySettingMap,
        passiveSettingMap,
        state,
        damageOption
    } = argument;
    const {
        enemyInfo
    } = state;


    // 連撃効果の追加
    const addAbilityFunnel = (size, count) => {
        const currentTotal = abilityFunnelList.reduce((sum, value) => sum + value, 0);
        const newTotal = size * count;

        // 今回の合計値が大きい場合は差し替え
        if (newTotal > currentTotal) {
            abilityFunnelList.length = 0;

            for (let i = 0; i < count; i++) {
                abilityFunnelList.push(size);
            }
        }
    };

    // 自由入力分
    switch (enemyInfo?.enemy_class) {
        case ENEMY_CLASS.VISIONARY_SPIRAL:
        case ENEMY_CLASS.FREE_INPUT:
            switch (damageOption.funnelUp) {
                case 1:
                case 2:
                case 3:
                case 4:
                case 5:
                case 6:
                    addAbilityFunnel(25, damageOption.funnelUp);
                    break;
                case 11:
                case 12:
                case 13:
                case 14:
                case 15:
                case 16:
                    addAbilityFunnel(50, damageOption.funnelUp - 10);
                    break;
                default:
                    break;
            }
            break;
        default:
            break;
    }

    // スキルバフ合計
    const funnelKey = getBuffKey(EFFECT.GRANT_BUFF, BUFF.FUNNEL);
    const selectedKey = selectBuffKeyMap[funnelKey];
    if (selectedKey) {
        selectedKey.forEach(selectedKey => {
            let key = selectedKey.split('_');
            if (key[0] === "buff") {
                let buffId = Number(key[1]);
                let buffInfo = common.getBuffIdToEffect(buffId);
                if (buffInfo) {
                    for (let i = 0; i < buffInfo.effect_count; i++) {
                        skillFunnelList.push(buffInfo.effect_size);
                    }
                }
            } else {
                let abilityId = Number(key[1]);
                switch (abilityId) {
                    case ABILITY_ID.KISHIN:
                    case ABILITY_ID.SHINI:
                        addAbilityFunnel(25, 3);
                        break;
                    default:
                        break;
                }
            }

        })
    }

    passiveLoop((passiveEffect) => {
        if (BUFF.ABILITY_FUNNEL === Number(passiveEffect.effect_no)) {
            addAbilityFunnel(passiveEffect.effect_size, passiveEffect.effect_count);
        }
    }, passiveSettingMap, [EFFECT.GRANT_BUFF], argument, handlers);

    abilityLoop((abilityEffect) => {
        if (BUFF.ABILITY_FUNNEL === Number(abilityEffect.effect_no)) {
            addAbilityFunnel(abilityEffect.effect_size, abilityEffect.effect_count);
        }
    }, abilitySettingMap, [EFFECT.GRANT_BUFF], argument, handlers);

    const funnelList = skillFunnelList.concat(abilityFunnelList);
    // 降順でソート
    funnelList.sort(function (a, b) {
        return b - a;
    });
    return funnelList;
}

// 破壊率上昇
function getDamageRateEffectSize(argument, handlers, hitCount) {
    const {
        state, otherSetting, tactics, burst
    } = argument;
    const {
        memberInfo,
    } = handlers;

    let destructionEffectSize = 100;
    destructionEffectSize += getSumEffectSize(argument, EFFECT.GRANT_BUFF, EFFECT.DAMAGERATEUP);
    destructionEffectSize += getSumAbilityEffectSize(argument, handlers, EFFECT.DAMAGERATEUP);
    destructionEffectSize += getEarringEffectSize(otherSetting, "blast", 11 - hitCount);
    destructionEffectSize += getChainEffectSize(otherSetting, "skill");
    // タクティクス(超越ゲージ)。スタイルの強化なので、スキルの属性は問わない。部隊シンクロには、破壊率上昇量アップはない
    if (isTacticsBurst(tactics, burst, memberInfo) && !isSynchroBurst(tactics, burst, memberInfo)) {
        destructionEffectSize += 10;
    }
    // 潜在アビリティ
    destructionEffectSize += handlers.potential.damageRateUp;
    // スコアタグレード
    if (state.correction.destruction) {
        destructionEffectSize += state.correction.destruction;
    }
    return destructionEffectSize / 100;
}

// クリティカル率取得
function getCriticalRate(argument, handlers) {
    const {
        attackInfo, selectBuffKeyMap,
    } = argument;
    const enemyInfo = argument.state?.enemyInfo;
    const memberInfo = handlers.memberInfo;

    let criticalRate = 1.5;
    if (attackInfo?.penetration) {
        criticalRate = 100;
    } else {
        let diff = (memberInfo.luk - enemyInfo.enemy_stat);
        criticalRate += diff > 0 ? diff * 0.04 : 0;
        criticalRate = criticalRate > 15 ? 15 : criticalRate;
        criticalRate += getSumEffectSize(argument, EFFECT.GRANT_BUFF, EFFECT.CRITICALRATEUP);
        criticalRate += getSumAbilityEffectSize(argument, handlers, EFFECT.CRITICALRATEUP);
        // 潜在アビリティ
        criticalRate += handlers.potential.criticalRateUp;
        // チャージ
        criticalRate += (selectBuffKeyMap[getBuffKey(EFFECT.GRANT_BUFF, BUFF.CHARGE)]?.[0] ?? 0) ? 20 : 0;
        // 永遠なる誓い
        criticalRate += (selectBuffKeyMap[getBuffKey(EFFECT.GRANT_BUFF, BUFF.ETERNAL_OARH)]?.[0] ?? 0) ? 100 : 0;
    }
    return criticalRate > 100 ? 100 : criticalRate;
}

// クリティカルバフ取得
function getCriticalBuff(argument, handlers) {
    let criticalBuff = 50;
    // 属性CRTダメージアップのバフは、getSumEffectSize の中で受けた側の強化（雷のアッチェレランド）を掛ける
    criticalBuff += getSumEffectSize(argument, EFFECT.GRANT_BUFF, EFFECT.CRITICAL_DAMAGE_UP);
    // アビリティの属性CRTダメージアップも、今は強化の対象にする（検証で対象外になる可能性あり）
    criticalBuff += getSumAbilityEffectSize(argument, handlers, EFFECT.CRITICAL_DAMAGE_UP,
        getReceiveBuffUpRate(argument, EFFECT.ELEMENT_CRITICAL_DAMAGE_BUFF_UP));
    return 1 + criticalBuff / 100;
}

// トークン効果量
function getSumTokenEffectSize(attackInfo, attackMemberInfo) {
    // トークン
    let tokenCount = attackMemberInfo.token ? attackMemberInfo.token : 0;
    if (attackInfo.token_power_up === 1) {
        return 1 + tokenCount * 16 / 100;
    }
    return 1;
}

// 敵防御力取得
function getEnemyDefenceRate(argument) {
    const {
        state,
        damageOption
    } = argument;
    const {
        enemyInfo
    } = state;

    let enemyDefenceRate = 1;
    if (state.correction.defense_rate) {
        let count = 1;
        if (state.correction.defense_rate.conditions?.includes("step_turn")) {
            let turn = Number(state.correction.defense_rate.conditions.replace("step_turn", ""));
            count = Math.floor(state.score.turnCount / turn);
        } else if (state.correction.defense_rate.conditions?.startsWith("repeat_")) {
            // 重ねがけ: 画面で選んだ回数（0～上限）
            count = Number(state.correction.defense_rate.repeat ?? 0);
        }
        enemyDefenceRate = (1 - state.correction.defense_rate.size / 100) ** count;
    }
    switch (enemyInfo?.enemy_class) {
        case ENEMY_CLASS.HARD_LAYER:
            // スカルフェザー
            if (enemyInfo?.enemy_class_no === 12 || enemyInfo?.enemy_class_no === 13) {
                const defenceRate = 5 / 100;
                enemyDefenceRate = (1 - defenceRate) ** state.hard.skullFeatherDefense;
            }
            break;
        case ENEMY_CLASS.VISIONARY_SPIRAL:
        case ENEMY_CLASS.FREE_INPUT:
            enemyDefenceRate = damageOption.enemyDefenseRate / 100;
            break;
        default:
            break;
    }
    return enemyDefenceRate;
}
