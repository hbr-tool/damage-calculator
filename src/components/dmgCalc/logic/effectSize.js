// バフ・デバフの効果量（1 件ごとの効果量と、選択中のバフの合計）
import { ELEMENT, BUFF, EFFECT, ENEMY_CLASS, JEWEL_TYPE, CONDITIONS } from "utils/const";
import * as common from "utils/common";
import buffEffect from "data/buffEffect";
import { KIND_ATTACKUP, KIND_DEFENSEDOWN } from "components/dmgCalc/const";
import { abilityLoop, passiveLoop, resonanceLoop } from "components/dmgCalc/logic/abilityEffect";
import { getStatus, getStatAllUp, isTacticsBurst } from "components/dmgCalc/logic/status";
import { getDefenseDownBuffs, isExistBuff } from "components/dmgCalc/logic/buffCandidates";
import { targetCountInclude } from "components/dmgCalc/logic/member";
import { getBuffKey } from "components/dmgCalc/logic/buffSelection";
import { getPotentialSize, getStrengthenPotentialKey } from "components/dmgCalc/logic/potential";

// 効果量取得
export function getEffectSize(argument, effect, buffSetting, memberInfo) {
    const handlers = {
        collect: buffSetting.collect,
        skillInfo: common.getSkillData(effect.skill_id),
        memberInfo
    };
    // バフ強化
    let strengthen = getStrengthen(argument, handlers, effect);
    let effectSize = 0;
    switch (effect.effect_type) {
        case EFFECT.GRANT_BUFF:
            switch (effect.effect_no) {
                case BUFF.FUNNEL: // 連撃
                    effectSize = getFunnelEffectSize(effect);
                    break;
                case BUFF.CRITICALRATEUP: // クリティカル率アップ
                case BUFF.ELEMENT_CRITICALRATEUP: // 属性クリティカル率アップ
                case BUFF.THUNDER_ACCEL: // 雷のアッチェレランド（必ずクリティカル）
                    effectSize = getBuffEffectSize(argument, handlers, effect, buffSetting, EFFECT.CRITICALRATEUP);
                    break;
                case BUFF.CRITICALDAMAGEUP: // クリティカルダメージアップ
                case BUFF.ELEMENT_CRITICALDAMAGEUP: // 属性クリティカルダメージアップ
                    effectSize = getBuffEffectSize(argument, handlers, effect, buffSetting, EFFECT.CRITICAL_DAMAGE_UP);
                    break;
                default:
                    // 複数の効果を固定値で持つバフ（印など）は、一覧に攻撃力アップの値を出す
                    effectSize = getMultiEffectFixedSize(argument, effect.effect_no, EFFECT.ATTACKUP)
                        ?? getBuffEffectSize(argument, handlers, effect, buffSetting, EFFECT.ATTACKUP);
                    break;
            }
            break;
        case EFFECT.GRANT_DEBUFF:
            switch (effect.effect_no) {
                case BUFF.RESISTDOWN: // 耐性ダウン
                case BUFF.ETERNAL_RESISTDOWN: // 永続耐性ダウン
                    effectSize = getDebuffEffectSize(argument, handlers, effect, buffSetting, EFFECT.RESISTDOWN);
                    break;
                default:
                    effectSize = getDebuffEffectSize(argument, handlers, effect, buffSetting, EFFECT.DEFFENCEDOWN);
                    break;
            }
            break;
        case EFFECT.FIELD_DEPLOYMENT:
            return effect.effect_size + strengthen;
        default:
            break;
    }
    return effectSize * (1 + strengthen / 100);
}

const getJewelLv = (memberInfo, effect) => {
    let jewelLv = 0;
    let targetJewelType;
    switch (effect.effect_no) {
        case BUFF.ATTACKUP: // 攻撃力アップ
        case BUFF.ELEMENT_ATTACKUP: // 属性攻撃力アップ
        case BUFF.ETERNAL_ATTACKUP: // 永続攻撃力アップ
            targetJewelType = JEWEL_TYPE.SKILL_ATTACKUP;
            break;
        case BUFF.CRITICALRATEUP:	// クリティカル率アップ
        case BUFF.ELEMENT_CRITICALRATEUP:	// 属性クリティカル率アップ
            targetJewelType = JEWEL_TYPE.CRITICALRATE_UP;
            break;
        default:
            break;
    }
    if (memberInfo.styleInfo && memberInfo.styleInfo.jewel_type === targetJewelType) {
        jewelLv = memberInfo.jewelLv;
    }
    return jewelLv;
}

// バフ強化効果量取得
function getStrengthen(argument, handlers, effect) {
    let strengthen = 0;
    const {
        abilitySettingMap, passiveSettingMap, resonanceList, tactics, burst
    } = argument;
    const {
        memberInfo,
    } = handlers;

    switch (effect.effect_type) {
        case EFFECT.GRANT_BUFF:
            // 攻撃力アップ/属性攻撃力アップ
            if (KIND_ATTACKUP.includes(effect.effect_no)) {
                abilityLoop((abilityEffect) => {
                    strengthen += abilityEffect.effect_size;
                }, abilitySettingMap, EFFECT.GIVEATTACKBUFFUP, argument, handlers);

                passiveLoop((passiveEffect) => {
                    strengthen += passiveEffect.effect_size;
                }, passiveSettingMap, EFFECT.GIVEATTACKBUFFUP, argument, handlers);

                resonanceLoop((resonanceEffect, resonance) => {
                    const limitCount = resonance.limitCount;
                    const effectSize = resonanceEffect[`effect_limit_${limitCount}`];
                    strengthen += effectSize;
                }, resonanceList, EFFECT.GIVEATTACKBUFFUP, argument, handlers);

                // タクティクスの補正
                strengthen += isTacticsBurst(tactics, burst, memberInfo) ? 20 : 0;

                strengthen += getDamageOption(argument, EFFECT.GIVEATTACKBUFFUP);
            }
            break;
        case EFFECT.GRANT_DEBUFF:
            // 防御力ダウン/属性防御力ダウン/DP防御力ダウン/永続防御ダウン/永続属性防御ダウン
            if (KIND_DEFENSEDOWN.includes(effect.effect_no)) {
                abilityLoop((abilityEffect) => {
                    strengthen += abilityEffect.effect_size;
                }, abilitySettingMap, EFFECT.GIVEDEFFENCEDEBUFFUP, argument, handlers);

                abilityLoop((abilityEffect) => {
                    strengthen += abilityEffect.effect_size;
                }, abilitySettingMap, EFFECT.GIVEDEBUFFUP, argument, handlers);

                passiveLoop((passiveEffect) => {
                    strengthen += passiveEffect.effect_size;
                }, passiveSettingMap, EFFECT.GIVEDEFFENCEDEBUFFUP, argument, handlers);

                passiveLoop((passiveEffect) => {
                    strengthen += passiveEffect.effect_size;
                }, passiveSettingMap, EFFECT.GIVEDEBUFFUP, argument, handlers);

                resonanceLoop((resonanceEffect, resonance) => {
                    const limitCount = resonance.limitCount;
                    const effectSize = resonanceEffect[`effect_limit_${limitCount}`];
                    strengthen += effectSize;
                }, resonanceList, EFFECT.GIVEDEFFENCEDEBUFFUP, argument, handlers);
                // タクティクスの補正
                strengthen += isTacticsBurst(tactics, burst, memberInfo) ? 20 : 0;

                strengthen += getDamageOption(argument, EFFECT.GIVEDEFFENCEDEBUFFUP);
            }
            // 防御ダウン以外のデバフスキル
            if ([BUFF.FRAGILE, BUFF.ETERNAL_FRAGILE, BUFF.ETERNAL_RESISTDOWN, BUFF.RESISTDOWN].includes(effect.effect_no)) {
                abilityLoop((abilityEffect) => {
                    strengthen += abilityEffect.effect_size;
                }, abilitySettingMap, EFFECT.GIVEDEBUFFUP, argument, handlers);

                passiveLoop((passiveEffect) => {
                    strengthen += passiveEffect.effect_size;
                }, passiveSettingMap, EFFECT.GIVEDEBUFFUP, argument, handlers);
                // タクティクスの補正
                strengthen += isTacticsBurst(tactics, burst, memberInfo) ? 20 : 0;
            }
            break;
        case EFFECT.FIELD_DEPLOYMENT:
            // フィールド強化
            abilityLoop((abilityEffect) => {
                strengthen += abilityEffect.effect_size;
            }, abilitySettingMap, EFFECT.FIELD_STRENGTHEN, argument, handlers);

            passiveLoop((passiveEffect) => {
                strengthen += passiveEffect.effect_size;
            }, passiveSettingMap, EFFECT.FIELD_STRENGTHEN, argument, handlers);
            break;
        default:
            break;
    }
    // 使用者の潜在アビリティ（聡明・衰微）
    const potentialKey = getStrengthenPotentialKey(effect);
    if (potentialKey) {
        strengthen += getPotentialSize(memberInfo, potentialKey);
    }
    if (handlers.collect?.strengthen) {
        strengthen += 20;
    }
    return strengthen;
}

// 効果量合計
// effect_type → buff_kbn の一覧（buffEffect の並び順のまま）。初回アクセス時に作る。
let buffKbnByEffectType = null;

function getBuffKbnListByEffectType(effectType) {
    if (!buffKbnByEffectType) {
        buffKbnByEffectType = new Map();
        for (const buff of buffEffect) {
            if (!buffKbnByEffectType.has(buff.effect_type)) buffKbnByEffectType.set(buff.effect_type, []);
            buffKbnByEffectType.get(buff.effect_type).push(buff.buff_kbn);
        }
    }
    return buffKbnByEffectType.get(effectType) ?? [];
}

// 1 つのバフで複数の効果を固定値で持つもの。効果量は効果ごとに buffEffect から取る。
// （ほかの複数効果のバフは、これまでどおり設定の効果量を使う）
const MULTI_EFFECT_FIXED_BUFFS = [
    BUFF.HYMN_BLESSING, // 聖歌の祝福
    BUFF.FIRE_MARK, BUFF.ICE_MARK, BUFF.THUNDER_MARK, BUFF.LIGHT_MARK, BUFF.DARK_MARK, // 印
    BUFF.THUNDER_ACCEL, // 雷のアッチェレランド（必ずクリティカル）
];

// 受けた側でバフの効果が発揮されるときに効果量を上げる効果 → 上がるバフ
const RECEIVE_BUFF_UP_TARGET = {
    [EFFECT.ELEMENT_CRITICAL_DAMAGE_BUFF_UP]: BUFF.ELEMENT_CRITICALDAMAGEUP, // 属性CRTダメージアップ
    [EFFECT.FUNNEL_BUFF_UP]: BUFF.FUNNEL, // 連撃数アップ（追加ダメージ）
    [EFFECT.CHARGE_BUFF_UP]: BUFF.CHARGE, // チャージ（与ダメージ増加）
};

// 受けた側の強化（雷のアッチェレランドなど）の倍率。選択中の状態のバフの buffEffect の行（effect_type 58〜60）から取る。
// effect_no に属性があるものは、攻撃の属性が同じときだけ効く。
export function getReceiveBuffUpRate(argument, effectType) {
    const { selectBuffKeyMap, attackUpBuffs, defDownBuffs, criticalBuffs, attackInfo } = argument;
    let rate = 0;
    for (const buffKind of getBuffKbnListByEffectType(effectType)) {
        const buffKey = getBuffKey(EFFECT.GRANT_BUFF, buffKind);
        if (!isExistBuff(attackUpBuffs, defDownBuffs, criticalBuffs, buffKey)) {
            continue;
        }
        if (!selectBuffKeyMap?.[buffKey]?.some(Boolean)) {
            continue;
        }
        const row = common.getBuffEffectType(buffKind, effectType);
        if (!row || (row.effect_no != null && row.effect_no !== attackInfo?.attack_element)) {
            continue;
        }
        rate += row.effect_size ?? 0;
    }
    return 1 + rate / 100;
}

// バフ欄・詳細画面で、そのバフの効果量の表示に掛ける受けた側の強化（計算に使う calcEffectSize は変えない）。
// 連撃は追加ダメージに掛かるので、表示でも掛ける
export function getReceiveDisplayRate(argument, buffKind) {
    const entry = Object.entries(RECEIVE_BUFF_UP_TARGET).find(([, targetKind]) => targetKind === buffKind);
    return entry ? getReceiveBuffUpRate(argument, Number(entry[0])) : 1;
}

// getSumEffectSize で、そのバフの効果量に掛ける受けた側の強化
const getReceiveRateOfBuff = (argument, buffKind, effectType) => {
    for (const [upType, targetKind] of Object.entries(RECEIVE_BUFF_UP_TARGET)) {
        if (targetKind !== buffKind) continue;
        // 連撃は効果量ではなく Hit ごとのダメージに掛ける（damage.js）
        if (buffKind === BUFF.FUNNEL) continue;
        // チャージは攻撃力アップとして、属性CRTダメージアップはCRTダメージとして足すときだけ
        if (buffKind === BUFF.CHARGE && effectType !== EFFECT.ATTACKUP) continue;
        if (buffKind === BUFF.ELEMENT_CRITICALDAMAGEUP && effectType !== EFFECT.CRITICAL_DAMAGE_UP) continue;
        return getReceiveBuffUpRate(argument, Number(upType));
    }
    return 1;
};

// buffEffect の発動条件（○属性スタイル N 人以上）→ 数える属性。印のレベルに当たる。
const STYLE_COUNT_CONDITIONS = {
    [CONDITIONS.FIRE_STYLE]: ELEMENT.FIRE,
    [CONDITIONS.ICE_STYLE]: ELEMENT.ICE,
    [CONDITIONS.THUNDER_STYLE]: ELEMENT.THUNDER,
    [CONDITIONS.LIGHT_STYLE]: ELEMENT.LIGHT,
    [CONDITIONS.DARK_STYLE]: ELEMENT.DARK,
};

// 指定した効果の効果量。対象外は undefined。
function getMultiEffectFixedSize(argument, buffKind, effectType) {
    if (!MULTI_EFFECT_FIXED_BUFFS.includes(buffKind)) return undefined;
    const row = common.getBuffEffectType(buffKind, effectType);
    if (!row) return 0;
    const countElement = STYLE_COUNT_CONDITIONS[Number(row.conditions)];
    if (countElement !== undefined && argument.styleList &&
        targetCountInclude(argument.styleList, countElement) < row.conditions_value) {
        return 0;
    }
    return row.effect_size ?? 0;
}

export function getSumEffectSize(argument, grant, effectType) {
    const {
        selectBuffKeyMap,
        buffSettingMap,
        attackUpBuffs,
        defDownBuffs,
        criticalBuffs
    } = argument;
    let effectSize = 0;
    let buffKindList = [];

    if (effectType === EFFECT.FIELD_DEPLOYMENT) {
        buffKindList = [""];
    } else {
        buffKindList = getBuffKbnListByEffectType(effectType);
    }
    buffKindList.forEach(buffKind => {
        const buffKey = getBuffKey(grant, buffKind);
        // バフ一覧に存在しないキーは除外
        if (!isExistBuff(attackUpBuffs, defDownBuffs, criticalBuffs, buffKey)) {
            return;
        }
        const selectedKeys = selectBuffKeyMap[buffKey];
        if (selectedKeys) {
            // 複数の効果を持つバフは、設定の効果量（1 つ目の効果）ではなく、効果ごとの値をマスタから取る
            const fixedSize = getMultiEffectFixedSize(argument, buffKind, effectType);
            // 受けた側の強化（雷のアッチェレランドなど）
            const receiveRate = getReceiveRateOfBuff(argument, buffKind, effectType);
            selectedKeys.forEach((selectedKey, index) => {
                if (selectedKey) {
                    if (fixedSize !== undefined) {
                        effectSize += fixedSize * receiveRate;
                        return;
                    }
                    // バフ設定は候補から描画時に作るため、選択（selectBuffKeyMap）の更新より先に候補が変わることがある
                    effectSize += (buffSettingMap[buffKey]?.[index]?.[selectedKey]?.calcEffectSize || 0) * receiveRate;
                }
            })
        }
    })

    // 自由入力はバフ扱い
    effectSize += getDamageOption(argument, effectType);
    return effectSize;
}

// 耐性ダウンの効果量合計（選択中のバフ + 自由入力）。state.resistDown の元になる。
// 耐性ダウンの欄は属性攻撃のときだけあるので、欄の有無は攻撃属性だけで決まる（isWeak に依存しない）。
// argument には selectBuffKeyMap、buffSettingMap、attackInfo、damageOption、state が必要。
export function getResistDownEffectSize(argument, attackElement) {
    return getSumEffectSize({
        ...argument,
        attackUpBuffs: [],
        defDownBuffs: getDefenseDownBuffs(attackElement, false, false, []),
        criticalBuffs: [],
    }, EFFECT.GRANT_DEBUFF, EFFECT.RESISTDOWN);
}

const getDamageOption = (argument, effectType) => {
    const {
        attackInfo,
        damageOption,
        state
    } = argument;
    const enemyInfo = state.enemyInfo;
    const enemyClass = enemyInfo.enemy_class;
    if (enemyClass === ENEMY_CLASS.VISIONARY_SPIRAL || enemyClass === ENEMY_CLASS.FREE_INPUT) {
        switch (effectType) {
            case EFFECT.ATTACKUP:
                return damageOption.attackUp;
            case EFFECT.CRITICALRATEUP:
                return damageOption.criticalRateUp;
            case EFFECT.CRITICAL_DAMAGE_UP:
                return damageOption.criticalDamageUp;
            case EFFECT.DAMAGERATEUP:
                return damageOption.damageRateUp;
            case EFFECT.GIVEATTACKBUFFUP:
                return damageOption.attackUpEffectUp;
            case EFFECT.GIVEDEFFENCEDEBUFFUP:
                return damageOption.defenseDownEffectUp;
            case EFFECT.PHYSICAL_DOWN:
                return damageOption.physicalDown;
            case EFFECT.RESISTDOWN:
                if (attackInfo?.attack_element === ELEMENT.NORMAL) {
                    return 0;
                }
                return damageOption.elementDown;
            default:
                break;
        }
    }
    return 0;
}

// バフ効果量取得
function getBuffEffectSize(argument, handlers, effect, buffSetting, effectType) {
    const buffEffect = common.getBuffEffectType(effect.effect_no, effectType);
    if (!buffEffect) {
        return 0;
    }
    // ステータスによる補正無し
    if (!buffEffect.ref_status_1) {
        return effect.effect_size ?? buffEffect.effect_size ?? 0;
    }
    // ステータス
    const statUp = getStatAllUp(argument, handlers);
    const status = getStatus(argument, handlers, buffEffect, statUp);
    const skillLv = buffSetting.skill_lv;
    const jewelLv = getJewelLv(handlers.memberInfo, effect);
    // バフ自体の規定値、固定の値、可変の順
    const minPower = buffEffect.effect_size ?? effect.effect_size ?? effect.min_power;
    const maxPower = buffEffect.effect_size ?? effect.effect_size ?? effect.max_power;
    const skillStat = effect.param_limit ?? 0;
    return calcBuffEffectSize(minPower, maxPower, skillStat, status, skillLv, jewelLv);
}

// バフ効果量計算
export function calcBuffEffectSize(skillMinPower, skillMaxPower, skillStat, status, skillLv, jewelLv) {
    let minPower = skillMinPower * (1 + 0.03 * (skillLv - 1));
    let maxPower = skillMaxPower * (1 + 0.02 * (skillLv - 1));
    let effectSize = 0;

    // 宝珠分以外
    if (status < skillStat) {
        effectSize = (maxPower - minPower) / skillStat * status + minPower;
    } else {
        effectSize = maxPower * (1 + (status - skillStat) * 0.0002);
    }
    // 宝珠分(SLvの恩恵を受けない)
    if (jewelLv > 0) {
        let jewelStat = skillStat + jewelLv * 60;
        if (status > jewelStat) {
            effectSize += skillMaxPower * jewelLv * 0.04;
        } else {
            effectSize += ((skillMaxPower - skillMinPower) / jewelStat * status + skillMinPower) * jewelLv * 0.04;
        }
    }
    return effectSize;
}

// デバフ効果量
function getDebuffEffectSize(argument, handlers, effect, buffSetting, effectType) {
    const { memberInfo } = handlers;
    const { state } = argument;
    // 対象チェック
    const buffEffect = common.getBuffEffectType(effect.effect_no, effectType);
    if (!buffEffect) {
        return 0;
    }
    let jewelLv = 0;
    if (memberInfo.styleInfo && memberInfo.styleInfo.jewel_type === JEWEL_TYPE.SKILL_DEBUFFUP) {
        jewelLv = memberInfo.jewelLv;
    }
    // ステータスによる補正無し
    if (!buffEffect.ref_status_1) {
        return (effect.effect_size ?? buffEffect.effect_size ?? 0) * (1 + jewelLv * 0.02);
    }
    if (!state) {
        return 0;
    }
    // ステータス
    let statUp = getStatAllUp(argument, handlers);
    let enemyInfo = state.enemyInfo;
    let enemyStat = Number(Number(enemyInfo.enemy_stat) + (state.correction.stat_up || 0));
    let enemyStatDown = 0;
    if (buffSetting.collect?.statDown) {
        enemyStatDown = Number(buffSetting.collect.statDown);
    }
    enemyStat = Math.max(enemyStat - enemyStatDown, 0);

    let skillLv = buffSetting.skill_lv;
    let status = getStatus(argument, handlers, buffEffect, statUp);
    return calcDebuffEffectSize(effect, status, enemyStat, skillLv, jewelLv);
}

// デバフ効果量
export function calcDebuffEffectSize(effect, status, enemyStat, skillLv, jewelLv) {
    let minPower = effect.min_power * (1 + 0.05 * (skillLv - 1));
    let maxPower = effect.max_power * (1 + 0.02 * (skillLv - 1));
    let skillStat = effect.param_limit;
    let effectSize = 0;
    // 宝珠分以外
    if (status - enemyStat < 0) {
        effectSize = minPower;
    } else if (status - enemyStat < skillStat) {
        effectSize = (maxPower - minPower) / skillStat * (status - enemyStat) + minPower;
    } else {
        effectSize = maxPower * (1 + (status - enemyStat - skillStat) * 0.001);
    }

    // 宝珠分(SLvの恩恵を受けない)
    if (jewelLv > 0) {
        let jewelStat = skillStat + jewelLv * 20;
        let jewelPower = 0;
        if (enemyStat > status) {
            jewelPower = effect.min_power * jewelLv * 0.02;
        } else if (enemyStat + jewelStat > status) {
            jewelPower = ((effect.max_power - effect.min_power) / jewelStat * (status - enemyStat) + effect.min_power) * jewelLv * 0.02;
        } else {
            jewelPower = effect.max_power * jewelLv * 0.02;
        }
        jewelPower = jewelPower < 0 ? 0 : jewelPower;
        effectSize += jewelPower;
    }
    return effectSize;
}

// 連撃効果量
function getFunnelEffectSize(effect) {
    return effect.effect_size * effect.effect_count;
}
