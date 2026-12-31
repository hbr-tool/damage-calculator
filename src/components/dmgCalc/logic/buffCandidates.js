// バフ欄の定義と、バフ・アビリティ・パッシブ・共鳴の候補の生成
import { BUFF, RANGE, CHARA_ID, EFFECT, STYLE_ID, ABILITY_ID, ROLE, SKILL_EFFECT_ID, ELEMENT, ELEMENT_NAME } from "utils/const";
import * as constants from "utils/const";
import * as common from "utils/common";
import skillList from "data/skillList";
import skillEffect from "data/skillEffect";
import { SYNCHRO_BURST_ID, TROOP_KBN, WARM_UP_ID } from "components/dmgCalc/const";
import { checkDuplicationChara, isElementInclude, getCharaIdToMember, isSynchroBurst, isTacticsBurstAttack } from "components/dmgCalc/logic/member";
import { getBuffKey } from "components/dmgCalc/logic/buffSelection";
import { hasPotential } from "components/dmgCalc/logic/potential";

// バフの絞り込み
export const filteredBuffList = (effectList, attackInfo) => {
    if (!attackInfo) return [];
    const ELEMENT_KIND = [
        BUFF.ELEMENT_ATTACKUP,
        BUFF.ELEMENT_DEFENSEDOWN,
        BUFF.ELEMENT_ETERNAL_DEFENSEDOWN,
        BUFF.ELEMENT_CRITICALRATEUP,
        BUFF.ELEMENT_CRITICALDAMAGEUP,
        BUFF.ETERNAL_RESISTDOWN,
        BUFF.RESISTDOWN
    ]
    const OTHER_ONLY_AREA = [
        RANGE.ALLY_BACK,
        RANGE.SELF_OTHER,
        RANGE.FRONT_OTHER,
        RANGE.OTHER_UNIT,
    ]
    return effectList.filter(effect => {
        switch (effect.effect_type) {
            case constants.EFFECT.FIELD_DEPLOYMENT:
                if (effect.element !== 0 && effect.element !== attackInfo.attack_element) {
                    return false;
                }
                break;
            case constants.EFFECT.GRANT_BUFF:
            case constants.EFFECT.GRANT_DEBUFF:
                if (ELEMENT_KIND.includes(effect.effect_no) && attackInfo.attack_element !== effect.element) {
                    return false;
                }
                if (effect.range_area === RANGE.SELF && effect.use_chara_id !== attackInfo.chara_id) {
                    return false;
                }
                // 自分に使用出来ない攻撃バフ
                if (OTHER_ONLY_AREA.includes(effect.range_area) && effect.use_chara_id === attackInfo.chara_id) {
                    return false;
                }
                break;
            default:
                break;
        }
        return true;
    });
}

// オーブ絞り込み
export const filteredOrb = (buffList, isOrb) => {
    return buffList.filter(buff => {
        if (!isOrb && common.isOrbSkill(buff.skill_id)) {
            // オーブスキル
            return false;
        }
        return true;
    });
}

const TARGET_KIND = [
    EFFECT.ATTACKUP, // 攻撃力アップ
    EFFECT.DEFFENCEDOWN, // 防御力ダウン
    EFFECT.DAMAGERATEUP, // 破壊率上昇
    EFFECT.CRITICALRATEUP, // クリティカル率アップ
    EFFECT.CRITICAL_DAMAGE_UP, // クリティカルダメージアップ
    EFFECT.FIELD_DEPLOYMENT, // フィールド展開
    EFFECT.GRANT_BUFF, // バフ付与
    EFFECT.STATUSUP_ALL_VALUE, // 能力固定上昇
    EFFECT.STATUSUP_RATE, // 能力%上昇
    EFFECT.FIELD_STRENGTHEN, // フィールド強化
    EFFECT.GIVEATTACKBUFFUP, // 攻撃力バフ強化
    EFFECT.GIVEDEFFENCEDEBUFFUP, // 防御力デバフ強化
    EFFECT.STATUSUP_VALUE_STR, // 能力上昇(STR)
    EFFECT.STATUSUP_VALUE_DEX, // 能力上昇(DEX)
    EFFECT.STATUSUP_VALUE_CON, // 能力上昇(CON)
    EFFECT.STATUSUP_VALUE_MND, // 能力上昇(MND)
    EFFECT.STATUSUP_VALUE_INT, // 能力上昇(INT)
    EFFECT.STATUSUP_VALUE_LUK, // 能力上昇(LUK)
    EFFECT.HP_SPECIAL_EFFECT, // HP特効
];

const SUB_TARGET_KIND = [
    EFFECT.FIELD_DEPLOYMENT, // フィールド展開
    EFFECT.STATUSUP_ALL_VALUE, // 能力固定上昇
    EFFECT.STATUSUP_RATE, // 能力%上昇
    EFFECT.FIELD_STRENGTHEN, // フィールド強化
    EFFECT.GIVEDEFFENCEDEBUFFUP, // 防御力デバフ強化
    EFFECT.HIGH_BOOST, // ハイブースト状態
];

// 攻撃属性 → 印のバフ種別
const MARK_BY_ELEMENT = {
    [ELEMENT.FIRE]: BUFF.FIRE_MARK,
    [ELEMENT.ICE]: BUFF.ICE_MARK,
    [ELEMENT.THUNDER]: BUFF.THUNDER_MARK,
    [ELEMENT.LIGHT]: BUFF.LIGHT_MARK,
    [ELEMENT.DARK]: BUFF.DARK_MARK,
};

export const getAttackUpBuffs = function (isElement, isWeak, isDamageRate, attackInfo, selectStyleList) {
    const isShadowClone = CHARA_ID.SHADOW_CLONE.includes(attackInfo?.chara_id);
    const isWedingSharo = selectStyleList.some(
        (memberInfo) => memberInfo?.styleInfo.style_id === STYLE_ID.WEDING_SHARO
    );
    const isKitchenVritika = selectStyleList.some(
        (memberInfo) => memberInfo?.styleInfo.style_id === STYLE_ID.KITCHEN_VRITIKA
            || memberInfo?.styleInfo.chara_id === CHARA_ID.MINORI
    );
    const isKitchenSharo = selectStyleList.some(
        (memberInfo) => memberInfo?.styleInfo.style_id === STYLE_ID.KITCHEN_SHARO
            || memberInfo?.styleInfo.chara_id === CHARA_ID.MINORI
    );
    const isKitchenCarole = selectStyleList.some(
        (memberInfo) => memberInfo?.styleInfo.style_id === STYLE_ID.KITCHEN_CAROLE
            || memberInfo?.styleInfo.chara_id === CHARA_ID.MINORI
    );
    const isKitchenMaria = selectStyleList.some(
        (memberInfo) => memberInfo?.styleInfo.style_id === STYLE_ID.KITCHEN_MARIA
            || memberInfo?.styleInfo.chara_id === CHARA_ID.MINORI
    );
    const isKitchenShanhua = selectStyleList.some(
        (memberInfo) => memberInfo?.styleInfo.style_id === STYLE_ID.KITCHEN_SHANHUA
            || memberInfo?.styleInfo.chara_id === CHARA_ID.MINORI
    );
    const isKitchenIrene = selectStyleList.some(
        (memberInfo) => memberInfo?.styleInfo.style_id === STYLE_ID.KITCHEN_IRENE
    );
    const isYukataShiki = selectStyleList.some(
        (memberInfo) => memberInfo?.styleInfo.style_id === STYLE_ID.YUKATA_SHIKI
    );
    const isSwimMua = selectStyleList.some(
        (memberInfo) => memberInfo?.styleInfo.style_id === STYLE_ID.SWIM_MUA
    );
    const attackElement = attackInfo?.attack_element;
    const markKind = MARK_BY_ELEMENT[attackElement];
    const isXmasKozue = selectStyleList.some(
        (memberInfo) => memberInfo?.styleInfo.style_id === STYLE_ID.XMAS_KOZUE
    );
    const isRisa = selectStyleList.some(
        (memberInfo) => memberInfo?.styleInfo.chara_id === CHARA_ID.RISA
    );
    const isMiya = attackInfo?.chara_id === CHARA_ID.MIYA;
    const isServant = selectStyleList.some(
        (memberInfo) => {
            if (!memberInfo) return false;
            if (STYLE_ID.SERVANT_DANCE.includes(memberInfo.styleInfo.style_id)) {
                return true;
            }
            if (attackInfo?.chara_id !== memberInfo.styleInfo.chara_id) {
                return false;
            }
            if (STYLE_ID.SERVANT.includes(memberInfo.styleInfo.style_id)) {
                return true;
            }
            if (memberInfo.styleInfo.resonance === 1 && memberInfo.supportStyleId) {
                const support = memberInfo.support;
                if (support.styleInfo.ability_resonance) {
                    for (const resonanceEffect of common.getResonanceEffectList(support.styleInfo.ability_resonance)) {
                        if (resonanceEffect.effect_type === constants.EFFECT.GRANT_BUFF &&
                            resonanceEffect.effect_no === constants.BUFF.YAMAWAKI_SERVANT) {
                            return true;
                        }
                    }
                }
            }
            return false;
        }
    );
    return [
        { name: "攻撃力UP", effect: EFFECT.GRANT_BUFF, kind: BUFF.ATTACKUP, overlap: true },
        ...(isSwimMua ? [{ name: "攻撃UP(永続)", effect: EFFECT.GRANT_BUFF, kind: BUFF.ETERNAL_ATTACKUP, overlap: false },] : []),
        ...(isElement ? [{ name: "属性攻撃力UP", effect: EFFECT.GRANT_BUFF, kind: BUFF.ELEMENT_ATTACKUP, overlap: true },] : []),
        ...(isElement && markKind !== undefined ? [{ name: `${ELEMENT_NAME[attackElement]}の印`, effect: EFFECT.GRANT_BUFF, kind: markKind, overlap: false },] : []),
        { name: "フィールド", effect: EFFECT.FIELD_DEPLOYMENT, kind: "", overlap: false },
        { name: "チャージ", effect: EFFECT.GRANT_BUFF, kind: BUFF.CHARGE, overlap: false },
        ...(isShadowClone ? [{ name: "影分身", effect: EFFECT.GRANT_BUFF, kind: BUFF.SHADOW_CLONE, overlap: false },] : []),
        ...(isMiya ? [{ name: "桜花の矢", effect: EFFECT.GRANT_BUFF, kind: BUFF.ARROWCHERRYBLOSSOMS, overlap: false },] : []),
        ...(isWedingSharo ? [{ name: "永遠なる誓い", effect: EFFECT.GRANT_BUFF, kind: BUFF.ETERNAL_OARH, overlap: false },] : []),
        ...(isRisa ? [{ name: "オギャり", effect: EFFECT.GRANT_BUFF, kind: BUFF.BABIED, overlap: false },] : []),
        ...(isKitchenVritika ? [{ name: "カリー", effect: EFFECT.GRANT_BUFF, kind: BUFF.CURRY, overlap: false },] : []),
        ...(isKitchenSharo ? [{ name: "シチー", effect: EFFECT.GRANT_BUFF, kind: BUFF.SHCHI, overlap: false },] : []),
        ...(isKitchenCarole ? [{ name: "ステーキ", effect: EFFECT.GRANT_BUFF, kind: BUFF.STEAK, overlap: false },] : []),
        ...(isKitchenMaria ? [{ name: "ジェラート", effect: EFFECT.GRANT_BUFF, kind: BUFF.GELATO, overlap: false },] : []),
        ...(isKitchenShanhua ? [{ name: "点心", effect: EFFECT.GRANT_BUFF, kind: BUFF.DIM_SUM, overlap: false },] : []),
        ...(isKitchenIrene ? [{ name: "ティー", effect: EFFECT.GRANT_BUFF, kind: BUFF.TEA, overlap: false },] : []),
        ...(isYukataShiki ? [{ name: "晩夏の陣", effect: EFFECT.GRANT_BUFF, kind: BUFF.CAMP_ATTACKUP, overlap: false },] : []),
        ...(isXmasKozue ? [{ name: "聖歌の祝福", effect: EFFECT.GRANT_BUFF, kind: BUFF.HYMN_BLESSING, overlap: false },] : []),
        ...(isWeak ? [{ name: "心眼", effect: EFFECT.GRANT_BUFF, kind: BUFF.MINDEYE, overlap: true },] : []),
        ...(isWeak && isServant ? [{ name: "山脇様のしもべ ", effect: EFFECT.GRANT_BUFF, kind: BUFF.YAMAWAKI_SERVANT, overlap: false },] : []),
        { name: "連撃", effect: EFFECT.GRANT_BUFF, kind: BUFF.FUNNEL, overlap: true },
        ...(isDamageRate ? [{ name: "破壊率UP", effect: EFFECT.GRANT_BUFF, kind: BUFF.DAMAGERATEUP, overlap: true },] : []),
    ];
}

export const getDefenseDownBuffs = function (isElement, isWeak, isDp, selectStyleList) {
    const isRisa = selectStyleList.some(
        (memberInfo) => memberInfo?.styleInfo.chara_id === CHARA_ID.RISA
    );
    const isHikari = selectStyleList.some(
        (memberInfo) => memberInfo?.styleInfo.chara_id === CHARA_ID.HIKARI
    );
    return [
        { name: "防御力DOWN", effect: EFFECT.GRANT_DEBUFF, kind: BUFF.DEFENSEDOWN, overlap: true },
        ...(isDp ? [{ name: "DP防御力DOWN", effect: EFFECT.GRANT_DEBUFF, kind: BUFF.DEFENSEDP, overlap: true },] : []),
        ...(isDp && isHikari ? [{ name: "DP防御力DOWN(永)", effect: EFFECT.GRANT_DEBUFF, kind: BUFF.ETERNAL_DEFENSEDP, overlap: true },] : []),
        ...(isElement ? [{ name: "属性防御力DOWN", effect: EFFECT.GRANT_DEBUFF, kind: BUFF.ELEMENT_DEFENSEDOWN, overlap: true },] : []),
        { name: "防御力DOWN(永)", effect: EFFECT.GRANT_DEBUFF, kind: BUFF.ETERNAL_DEFENSEDOWN, overlap: true },
        ...(isElement ? [{ name: "属性防御力DOWN(永)", effect: EFFECT.GRANT_DEBUFF, kind: BUFF.ELEMENT_ETERNAL_DEFENSEDOWN, overlap: true },] : []),
        ...(isRisa ? [{ name: "幼児退行", effect: EFFECT.GRANT_DEBUFF, kind: BUFF.LNFANTILIZED, overlap: false },] : []),
        ...(isWeak ? [{ name: "脆弱", effect: EFFECT.GRANT_DEBUFF, kind: BUFF.FRAGILE, overlap: true },] : []),
        ...(isWeak ? [{ name: "永続脆弱", effect: EFFECT.GRANT_DEBUFF, kind: BUFF.ETERNAL_FRAGILE, overlap: true },] : []),
        ...(isElement ? [{ name: "耐性ダウン", effect: EFFECT.GRANT_DEBUFF, kind: BUFF.RESISTDOWN, overlap: true },] : []),
        ...(isElement ? [{ name: "耐性ダウン(永)", effect: EFFECT.GRANT_DEBUFF, kind: BUFF.ETERNAL_RESISTDOWN, overlap: true },] : []),
    ];

}

export const getCriticalBuffs = function (isElement, selectStyleList) {
    const isMaestraShiki = selectStyleList.some(
        (memberInfo) => memberInfo?.styleInfo.style_id === STYLE_ID.MAESTRA_SHIKI
    );
    return [
        { name: "CRT率UP", effect: EFFECT.GRANT_BUFF, kind: BUFF.CRITICALRATEUP, overlap: true },
        { name: "CRTダメUP", effect: EFFECT.GRANT_BUFF, kind: BUFF.CRITICALDAMAGEUP, overlap: true },
        ...(isElement ? [
            { name: "属性CRT率UP", effect: EFFECT.GRANT_BUFF, kind: BUFF.ELEMENT_CRITICALRATEUP, overlap: true },
            { name: "属性CRTダメUP", effect: EFFECT.GRANT_BUFF, kind: BUFF.ELEMENT_CRITICALDAMAGEUP, overlap: true },
        ] : []),
        ...(isMaestraShiki ? [{ name: "雷のアッチェレランド", effect: EFFECT.GRANT_BUFF, kind: BUFF.THUNDER_ACCEL, overlap: false },] : []),
    ]
}

// 部隊シンクロのバーストの効果（確定クリティカル、CRTダメージアップ 100%）。
// 超越ゲージは律動(バースト)のアビリティで付くが、部隊シンクロにはアビリティがないので、攻撃キャラの候補としてここで作る。
// kbn が ability なので単独発動になる
const getSynchroBurstBuffs = (styleList, attackInfo, tactics, burst) => {
    const memberInfo = attackInfo && getCharaIdToMember(styleList, attackInfo.chara_id);
    if (!isSynchroBurst(tactics, burst, memberInfo)) return [];
    const charaId = attackInfo.chara_id;
    return [BUFF.CRITICALRATEUP, BUFF.CRITICALDAMAGEUP].map(buffNo => ({
        key: `ability_${SYNCHRO_BURST_ID}_${charaId}`,
        kbn: "ability",
        skill_id: SYNCHRO_BURST_ID,
        buff_name: "部隊シンクロ(バースト)",
        chara_name: common.getCharaData(charaId).chara_short_name,
        use_chara_id: charaId,
        range_area: RANGE.SELF,
        effect_type: EFFECT.GRANT_BUFF,
        effect_no: buffNo,
        effect_size: 100,
        element: 0,
        max_lv: 1,
    }));
}

// 潜在アビリティのウォームアップ（自身をチャージ）。マスタにないので、攻撃キャラの候補としてここで作る。
// 効果量の計算は、アビリティによるチャージと同じ
const getWarmUpBuffs = (styleList, attackInfo) => {
    if (!attackInfo || !hasPotential(getCharaIdToMember(styleList, attackInfo.chara_id), "charge")) return [];
    const charaId = attackInfo.chara_id;
    return [{
        key: `ability_${WARM_UP_ID}_${charaId}`,
        kbn: "ability",
        skill_id: WARM_UP_ID,
        buff_name: "ウォームアップ",
        chara_name: common.getCharaData(charaId).chara_short_name,
        use_chara_id: charaId,
        range_area: RANGE.SELF,
        effect_type: EFFECT.GRANT_BUFF,
        effect_no: BUFF.CHARGE,
        element: 0,
        max_lv: 1,
    }];
}

// バフ、アビリティ、パッシブ作成
export function generateBuffAbilityPassiveLists(styleList, attackInfo, tactics, burst) {
    // 2個目の選択欄を持つ種別か。overlap は種別ごとに決まっているので、欄の表示条件（弱点・DP など）をすべて満たした一覧で判定する
    const attackUpBuffs = getAttackUpBuffs(true, true, true, attackInfo, styleList.selectStyleList);
    const defDownBuffs = getDefenseDownBuffs(true, true, true, styleList.selectStyleList);
    const criticalBuffs = getCriticalBuffs(true, styleList.selectStyleList);
    const buffList = [];
    const abilityList = [];
    const passiveList = [];
    addBuffAbilityPassiveLists(
        styleList, styleList.selectStyleList, attackInfo, buffList, abilityList, passiveList, TROOP_KBN.MAIN, tactics, burst
    )

    addBuffAbilityPassiveLists(
        styleList, styleList.subStyleList, attackInfo, buffList, abilityList, passiveList, TROOP_KBN.SUB, tactics, burst
    )

    buffList.push(...getSynchroBurstBuffs(styleList, attackInfo, tactics, burst));
    buffList.push(...getWarmUpBuffs(styleList, attackInfo));

    let filteredBuff = filteredBuffList(buffList, attackInfo)

    // グループ化
    const buffGroup = filteredBuff.reduce((acc, buff) => {
        const key = getBuffKey(buff.effect_type, buff.effect_no);
        if (!acc[key]) {
            acc[key] = [[], []];
        }
        acc[key][0].push(common.deepClone(buff));
        if (isOverlap(attackUpBuffs, defDownBuffs, criticalBuffs, key)) {
            acc[key][1].push(common.deepClone(buff));
        }
        return acc;
    }, {});
    return { buffList, buffGroup, abilityList, passiveList };
}

// レゾナンスリスト作成
export function generateResonanceList(styleList) {
    const resonanceList = [];
    styleList.selectStyleList
        .filter(memberInfo => memberInfo)
        .forEach(memberInfo => {
            const charaId = memberInfo.styleInfo.chara_id;
            const charaName = common.getCharaData(charaId).chara_short_name;

            // レゾナンス判定
            if ((memberInfo.styleInfo.resonance === 1) && memberInfo.supportStyleId) {
                const support = memberInfo.support;
                if (support.styleInfo.ability_resonance) {
                    const resonance = common.deepClone(common.getResonanceInfo(support.styleInfo.ability_resonance));
                    resonance.charaId = charaId;
                    resonance.charaName = charaName;
                    resonance.limitCount = support.limitCount;
                    resonance.targetElement = support.styleInfo.element;
                    resonanceList.push(resonance);
                }
            }
        });
    return resonanceList;
}

// バフ、アビリティ、パッシブ追加
export function addBuffAbilityPassiveLists(styleList, targetStyleList, attackInfo, buffList, abilityList, passiveList, troopKbn, tactics, burst) {
    let attackCharaId = attackInfo?.chara_id;
    let attackMemberInfo = getCharaIdToMember(styleList, attackCharaId);

    targetStyleList
        .filter(memberInfo => memberInfo)
        .filter(memberInfo => !(troopKbn === TROOP_KBN.SUB && checkDuplicationChara(styleList.selectStyleList, memberInfo?.styleInfo.chara_id)))
        .forEach(memberInfo => {
            const charaId = memberInfo.styleInfo.chara_id;
            const styleId = memberInfo.styleInfo.style_id;
            const charaName = common.getCharaData(charaId).chara_short_name;

            const filterBuff = [EFFECT.FIELD_DEPLOYMENT,
            EFFECT.GRANT_BUFF, EFFECT.GRANT_DEBUFF]
            const styleBuffList = skillEffect.filter(buff =>
                common.canUseSkill(common.getSkillData(buff.skill_id), memberInfo.styleInfo) &&
                filterBuff.includes(buff.effect_type)
            ).filter(buff => {
                // 除外スキル
                if (memberInfo.exclusionSkillList.includes(buff.skill_id)) return false;

                switch (buff.effect_id) {
                    case SKILL_EFFECT_ID.MOON_LIGHT: // 月光(歌姫の加護)
                        return styleId === STYLE_ID.ONLY_MOON_LIGHT;
                    case SKILL_EFFECT_ID.MEGA_DESTROYER5: // メガデストロイヤー(5人以上)
                        return attackInfo?.servantCount >= 5;
                    case SKILL_EFFECT_ID.MEGA_DESTROYER6: // メガデストロイヤー(6人以上)
                        return attackInfo?.servantCount === 6;
                    default:
                        break;
                }
                // サブ部隊
                if (troopKbn === TROOP_KBN.SUB) {
                    return buff.effect_type === constants.EFFECT.GRANT_DEBUFF
                }
                if (attackMemberInfo) {
                    if (!isElementInclude(attackMemberInfo.styleInfo, buff.target_element)) return false;
                }
                return true;
            });

            const newStyleBuffList = JSON.parse(JSON.stringify(styleBuffList));
            newStyleBuffList.forEach(buff => {
                buff.key = `buff_${buff.effect_id}_${charaId}`;
                buff.chara_name = charaName;
                buff.use_chara_id = charaId;
                buff.kbn = "buff";
                buff.troopKbn = troopKbn;
            });
            buffList.push(...newStyleBuffList);

            const addBuffAbility = (kbn, skillId, skillName, effectType, buffNo, effect) => {
                buffList.push({
                    ...effect,
                    key: `${kbn}_${skillId}_${charaId}`,
                    chara_name: charaName,
                    use_chara_id: charaId,
                    kbn: kbn,
                    effect_type: effectType,
                    skill_id: skillId,
                    effect_no: buffNo,
                    buff_name: skillName,
                    max_lv: 1,
                });
            };

            const abilityPassiveCommon = (info, id, name, funcEffectList, attackInfo) => {
                if (info.element && info.element !== attackInfo.attack_element) return false;
                if (info.physical && info.physical !== attackInfo.attack_physical) return false;
                if (attackMemberInfo && !isElementInclude(attackMemberInfo.styleInfo, info.target_element)) return false;

                let ret = false;
                const effectList = funcEffectList(id);
                for (const effect of effectList) {
                    if (!TARGET_KIND.includes(effect.effect_type)) continue;

                    if (troopKbn === TROOP_KBN.SUB) {
                        // 他部隊のアビリティは一部のみ許可
                        if (!SUB_TARGET_KIND.includes(effect.effect_type)) {
                            continue;
                        }
                    }

                    if (!constants.RANGE_ALL_ABILITY.includes(effect.effect_type)) {
                        if (effect.range_area === RANGE.SELF && charaId !== attackCharaId) continue;
                    }

                    // 発動条件チェック
                    switch (Number(effect.conditions)) {
                        case constants.CONDITIONS.SELECT_TACTICS:
                            // 超越ゲージのバースト（CRT率・CRTダメージ）。スキルの属性も一致する攻撃だけ
                            if (tactics !== effect.conditions_value) continue;
                            if (!isTacticsBurstAttack(tactics, burst, attackMemberInfo, attackInfo.attack_element)) continue;
                            break;
                        default:
                            break;
                    }

                    switch (effect.effect_type) {
                        case EFFECT.FIELD_DEPLOYMENT: // フィールド展開
                            addBuffAbility("ability", id, name, EFFECT.FIELD_DEPLOYMENT, "", effect);
                            continue;
                        case EFFECT.GRANT_BUFF:
                            switch (effect.effect_no) {
                                case BUFF.EX_DOUBLE: // EXスキル連続発動
                                    // 対象外
                                    continue;
                                case BUFF.ABILITY_FUNNEL: // アビリティ連撃
                                case BUFF.HIGH_BOOST: // ハイブースト
                                    break;
                                // 印（火の印など）もここでバフ欄に入れる。複数人が持っていても効果は 1 つなので、
                                // アビリティ欄のチェックではなく、バフ欄の「○の印」で 1 つだけ選ぶ（欄は getAttackUpBuffs で攻撃属性から決める）
                                default:
                                    addBuffAbility("ability", id, name, EFFECT.GRANT_BUFF, effect.effect_no, effect);
                                    continue;
                            }
                            break;
                        default:
                            break;
                    }
                    ret = true;
                }
                return ret;
            }

            // 限界突破数が足りないものも候補に入れ、limit_border で選べなくする（createAbilitySettingMap）
            const styleAbility = common.getStyleAbilities(memberInfo.styleInfo, memberInfo.limitCount);
            if (memberInfo.styleInfo.role === ROLE.ADMIRAL) {
                // 指揮行動は限界突破に関係しない（limit_border なし）
                styleAbility.push({ abilityId: ABILITY_ID.ADMIRAL_COMMON, limit: undefined });
            }

            if (!attackInfo) return;
            styleAbility.forEach(({ abilityId, limit }) => {
                const abilityInfo = common.getAbilityInfo(abilityId);
                if (!abilityInfo) return;

                const isAddAbility = abilityPassiveCommon(abilityInfo, abilityId, abilityInfo.ability_name, common.getAbilityEffectList, attackInfo)
                if (isAddAbility) {
                    const newAbility = JSON.parse(JSON.stringify(abilityInfo));
                    newAbility.key = `${abilityId}_${charaId}`;
                    newAbility.limit_border = limit;
                    newAbility.chara_id = charaId;
                    newAbility.chara_name = charaName;
                    abilityList.push(newAbility);
                }
            });

            const stylePassiveList = skillList.filter(obj =>
                obj.skill_kind !== constants.KIND.ORB &&
                common.canUseSkill(obj, memberInfo.styleInfo) &&
                obj.skill_active === 1 &&
                !memberInfo.exclusionSkillList.includes(obj.skill_id) // 除外スキル
            );

            stylePassiveList.forEach(skill => {
                if (!attackInfo) return;
                const passiveInfo = common.getPassiveInfo(skill.skill_id);
                if (!passiveInfo) return;

                const isAddPassive = abilityPassiveCommon(passiveInfo, skill.skill_id, passiveInfo.passive_name, common.getPassiveEffectList, attackInfo)
                if (isAddPassive) {
                    const passive = JSON.parse(JSON.stringify(passiveInfo));
                    passive.key = `${skill.skill_id}_${charaId}`;
                    passive.memberInfo = memberInfo;
                    passive.chara_id = charaId;
                    passive.chara_name = charaName;
                    passive.troopKbn = troopKbn;
                    passiveList.push(passive);
                }
            });
            // レゾナンス判定
            if (memberInfo.styleInfo.resonance === 1 && memberInfo.supportStyleId) {
                const support = memberInfo.support;
                if (support.styleInfo.ability_resonance) {
                    const resonanceInfo = common.getResonanceInfo(support.styleInfo.ability_resonance);
                    const resonanceEffectList = common.getResonanceEffectList(resonanceInfo.resonance_id);
                    for (const resonanceEffect of resonanceEffectList) {
                        switch (resonanceEffect.effect_type) {
                            case EFFECT.GRANT_BUFF: // バフ付与
                                // 共鳴は本人のみに効く。以前は resonanceLoop がマスタ行に range_area を書き込んでいたため、
                                // それと同じ結果になるよう明示的に付ける（filteredBuffList で攻撃者本人以外は除外される）
                                addBuffAbility("ability", 0, resonanceInfo.resonance_name, EFFECT.GRANT_BUFF, resonanceEffect.effect_no,
                                    { ...resonanceEffect, range_area: RANGE.SELF });
                                break;
                            default:
                                break;
                        }
                    }
                }
            }
        });
}

export const isOverlap = (attackUpBuffs, defDownBuffs, criticalBuffs, key) => {
    const match1 = attackUpBuffs.find(item => getBuffKey(item.effect, item.kind) === key);
    const match2 = defDownBuffs.find(item => getBuffKey(item.effect, item.kind) === key);
    const match3 = criticalBuffs.find(item => getBuffKey(item.effect, item.kind) === key);
    return match1?.overlap || match2?.overlap || match3?.overlap;
}

export const isExistBuff = (attackUpBuffs, defDownBuffs, criticalBuffs, key) => {
    return (
        attackUpBuffs.some(item => getBuffKey(item.effect, item.kind) === key) ||
        defDownBuffs.some(item => getBuffKey(item.effect, item.kind) === key) ||
        criticalBuffs.some(item => getBuffKey(item.effect, item.kind) === key)
    );
};
