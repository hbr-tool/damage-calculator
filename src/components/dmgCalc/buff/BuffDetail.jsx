import React from "react";
import {
    BUFF, EFFECT, STATUS_KBN, JEWEL_EXPLAIN, COST_TYPE
} from "utils/const";
import { getSkillData, getPassiveInfo, getPassiveEffectList, getAbilityInfo, getAbilityEffectList } from "utils/common";
import { BuffLineChart, DebuffLineChart } from "components/dmgCalc/parts/SimpleLineChart";
import { CHARA_ID, JEWEL_TYPE } from "utils/const";
import * as constant from "utils/const";
import * as common from "utils/common";
import { useDamageState } from "components/dmgCalc/DamageStateContext";
import { getCharaIdToMember, getCharaIdToTroopKbn, getStyleIdToTroopKbn } from "components/dmgCalc/logic/member";
import { getBuffKey } from "components/dmgCalc/logic/buffSelection";
import { getStatAllUp, getStatus } from "components/dmgCalc/logic/status";
import { getEffectSize, getReceiveDisplayRate } from "components/dmgCalc/logic/effectSize";
import { getCostVariable } from "components/dmgCalc/logic/abilityEffect";
import { getPotentialSize, getStrengthenPotentialKey } from "components/dmgCalc/logic/potential";

const BUFF_LIST = [EFFECT.ATTACKUP, EFFECT.CRITICALRATEUP];
const DEBUFF_LIST = [EFFECT.DEFFENCEDOWN, EFFECT.RESISTDOWN];

const BuffDetail = ({ argument: argumentWithoutState, buffInfo, index, closeModal }) => {
    // logic の関数には state 入りの argument を渡す
    const state = useDamageState();
    const argument = { ...argumentWithoutState, state };
    const {
        styleList,
        buffSettingMap, setBuffCollect,
        abilitySettingMap, passiveSettingMap,
    } = argument;
    const charaId = buffInfo.use_chara_id;
    const memberInfo = getCharaIdToMember(styleList, charaId);
    const enemyInfo = state.enemyInfo;
    const buffKey = getBuffKey(buffInfo.effect_type, buffInfo.effect_no);
    const buffSetting = buffSettingMap[buffKey][index][buffInfo.key];
    let skillInfo = {};
    if (buffInfo.kbn === "buff") {
        skillInfo = getSkillData(buffInfo.skill_id);
    }

    let effect = null;
    // バフ強化対象
    let targetStrengthen = false;
    // ジュエル強化対象
    let targetJewelType = 0;

    switch (buffInfo.effect_type) {
        case EFFECT.GRANT_BUFF:
            switch (buffInfo.effect_no) {
                case BUFF.FUNNEL: // 連撃
                    effect = EFFECT.FUNNEL;
                    break;
                case BUFF.CRITICALRATEUP: // クリティカル率アップ
                case BUFF.ELEMENT_CRITICALRATEUP: // 属性クリティカル率アップ
                    effect = EFFECT.CRITICALRATEUP;
                    targetJewelType = JEWEL_TYPE.CRITICALRATE_UP;
                    break;
                case BUFF.THUNDER_ACCEL: // 雷のアッチェレランド（必ずクリティカル。攻撃力アップの行を持たない）
                    effect = EFFECT.CRITICALRATEUP;
                    break;
                case BUFF.CRITICALDAMAGEUP: // クリティカルダメージアップ
                case BUFF.ELEMENT_CRITICALDAMAGEUP: // 属性クリティカルダメージアップ
                    effect = EFFECT.CRITICAL_DAMAGE_UP;
                    break;
                case BUFF.MINDEYE: // 心眼
                    effect = EFFECT.ATTACKUP;
                    break;
                case BUFF.ATTACKUP: // 攻撃アップ
                case BUFF.ELEMENT_ATTACKUP: // 属性攻撃アップ
                case BUFF.ETERNAL_ATTACKUP: // 永続攻撃アップ
                    targetStrengthen = true;
                    targetJewelType = JEWEL_TYPE.ATTACK_UP;
                    effect = EFFECT.ATTACKUP;
                    break;
                default:
                    effect = EFFECT.ATTACKUP;
                    break;
            }
            break;
        case EFFECT.GRANT_DEBUFF:
            targetStrengthen = true;
            targetJewelType = JEWEL_TYPE.SKILL_DEBUFFUP;
            switch (buffInfo.effect_no) {
                case BUFF.FRAGILE: // 脆弱
                case BUFF.ETERNAL_FRAGILE: // 永続脆弱
                    effect = EFFECT.DEFFENCEDOWN;
                    break;
                case BUFF.RESISTDOWN: // 耐性ダウン
                case BUFF.ETERNAL_RESISTDOWN: // 永続耐性ダウン
                    effect = EFFECT.RESISTDOWN;
                    break;
                default:
                    effect = EFFECT.DEFFENCEDOWN;
                    break;
            }
            break;
        default:
            effect = buffInfo.effect_type;
            break;
    }
    let isBuffChart = BUFF_LIST.includes(effect);
    let isDebuffChart = DEBUFF_LIST.includes(effect);

    // 効果量は DamageCalculation で設定から計算し直される
    const changeBuffSetting = (item, value) => {
        setBuffCollect(buffKey, index, buffInfo.key, item, value);
    };
    const handlers = {
        collect: buffSetting.collect,
        skillInfo, memberInfo,
    };
    let statUp = getStatAllUp(argument, handlers);
    let enemyStatDown = 0;
    let enemyStat = 0;
    if (isDebuffChart) {
        enemyStat = Number(enemyInfo.enemy_stat) + (state.correction.stat_up || 0);
        if (buffSetting.collect?.statDown) {
            enemyStatDown = Number(buffSetting.collect.statDown);
        }
    }

    let status = 0;
    let buffEffect = null;
    if (isBuffChart || isDebuffChart) {
        buffEffect = common.getBuffEffect(buffInfo.effect_no).filter((obj) => obj.effect_type === effect)[0];
        if (!buffEffect.ref_status_1) {
            isBuffChart = false;
            isDebuffChart = false;
        } else {
            status = getStatus(argument, handlers, buffEffect, statUp);
        }
    }

    // 受けた側の強化（雷のアッチェレランドなど）は、バフ欄の表示と同じく最終効果量に掛ける
    const displayRate = buffInfo.effect_type === EFFECT.GRANT_BUFF ? getReceiveDisplayRate(argument, buffInfo.effect_no) : 1;
    const effectSize = getEffectSize(argument, buffInfo, buffSetting, memberInfo) * displayRate;

    // 使用者の潜在アビリティ（聡明・衰微）による強化
    const potentialKey = getStrengthenPotentialKey(buffInfo);
    const potentialSize = potentialKey ? getPotentialSize(memberInfo, potentialKey) : 0;

    const jpnName = ["", "力", "器用さ", "体力", "精神", "知性", "運"];

    const effectTypeMap = new Map([
        [EFFECT.GRANT_BUFF, EFFECT.GIVEATTACKBUFFUP],
        [EFFECT.DEFFENCEDOWN, EFFECT.GIVEDEFFENCEDEBUFFUP],
        [EFFECT.FIELD_DEPLOYMENT, EFFECT.FIELD_STRENGTHEN]
    ]);

    function getAbilityListByBuff(buffKind, charaId) {
        for (const [kindList, effectType] of effectTypeMap) {
            if (kindList === buffKind) {
                return Object.values(abilitySettingMap)
                    .filter(ability => ability.chara_id === charaId)
                    .filter(ability => {
                        for (const abilityEffect of getAbilityEffectList(ability.ability_id)) {
                            if (abilityEffect.effect_type === effectType) {
                                return true;
                            }
                        }
                        return false;
                    });
            }
        }
        return [];
    }

    function getPassiveListByBuff(effect, charaId) {
        for (const [targetEffect, effectType] of effectTypeMap) {
            if (targetEffect === effect) {
                return Object.values(passiveSettingMap)
                    .filter(passive => passive.chara_id === charaId)
                    .filter(passive => {
                        for (const passiveEffect of getPassiveEffectList(passive.skill_id)) {
                            if (passiveEffect.effect_type === effectType) {
                                return true;
                            }
                        }
                        return false;
                    });
            }
        }
        return [];
    }

    const abilityList = getAbilityListByBuff(effect, charaId);
    const passiveList = getPassiveListByBuff(effect, charaId);

    // 宝珠レベル
    let jewelLv = 0;
    const jewelType = memberInfo.styleInfo.jewel_type;
    if (jewelType === targetJewelType) {
        jewelLv = memberInfo.jewelLv;
    }

    // 消費SP
    let spCost = 0;
    if (skillInfo.cost_type === COST_TYPE.SP) {
        const handlers = {
            collect: buffSetting.collect,
            skillInfo, styleList,
            memberInfo,
            abilitySettingMap, passiveSettingMap
        };
        spCost = getCostVariable(argument, handlers);
    }

    // バフ強化
    let strengthen = false;
    if (targetStrengthen && EFFECT.ATTACKUP === effect) {
        let troopsBuff = getCharaIdToTroopKbn(styleList, constant.CHARA_ID.STRENGTH_BUFF);
        if (buffInfo.troopKbn === troopsBuff) {
            strengthen = true;
        }
    }
    if (targetStrengthen && isDebuffChart) {
        if (charaId === CHARA_ID.MIYA) {
            strengthen = true;
        }
        let troopsDebuff = getCharaIdToTroopKbn(styleList, constant.CHARA_ID.STRENGTH_DEBUFF);
        if (buffInfo.troopKbn === troopsDebuff) {
            strengthen = true;
        }
        troopsDebuff = getStyleIdToTroopKbn(styleList, constant.STYLE_ID.STRENGTH_STYLE_DEBUFF);
        if (buffInfo.troopKbn === troopsDebuff) {
            strengthen = true;
        }
    }
    return (
        <div className="modal text-left p-6 mx-auto">
            <div>
                <span className="damage_label">スキル詳細</span>
                <button className="modal-close" onClick={closeModal} aria-label="閉じる">&times;</button>
            </div>
            <div className="dmg-modal-body mx-auto grid grid-cols-2 text-center">
                <span>スキル</span>
                <span>{buffInfo.buff_name}</span>
                <span>効果量</span>
                <span>{getBuffEffectDisplay(buffInfo, buffSetting.skill_lv, effect)}</span>
                <div></div>
                <span>(スキルLv{buffSetting.skill_lv})</span>
                <div>消費SP</div>
                <span>{spCost}</span>
                {skillInfo.reduced_cost !== undefined &&
                    <>
                        <span>消費SP {skillInfo.use_cost}→{skillInfo.reduced_cost}</span>
                        <div className="text-center status_checkbox">
                            <input type="checkbox" id="reduced_cost" checked={buffSetting.collect?.reducedCost ?? false}
                                onChange={(e) => changeBuffSetting("reducedCost", e.target.checked)} />
                            <label htmlFor="reduced_cost" className="checkbox01"></label>
                        </div>
                    </>
                }
                {strengthen &&
                    <>
                        <span>強化</span>
                        <div className="text-center status_checkbox">
                            <input type="checkbox" id="strengthen" checked={buffSetting.collect?.strengthen}
                                onChange={(e) => changeBuffSetting("strengthen", e.target.checked)}
                            />
                            <label htmlFor="strengthen" className="checkbox01"></label>
                        </div>
                    </>
                }
                {buffEffect && buffEffect.ref_status_1 &&
                    <>
                        <span>参照ステータス</span>
                        <span>
                            {buffEffect.ref_status_1 !== 0 ? <span className={`ref_status ${STATUS_KBN[buffEffect.ref_status_1]}`}>
                                {jpnName[buffEffect.ref_status_1]}</span> : null}
                            {buffEffect.ref_status_1 !== 0 && buffEffect.ref_status_2 !== 0 ? <span className={`ref_status ${STATUS_KBN[buffEffect.ref_status_1]}`}>
                                {jpnName[buffEffect.ref_status_1]}</span> : null}
                            {buffEffect.ref_status_2 !== 0 ? <span className={`ref_status ${STATUS_KBN[buffEffect.ref_status_2]}`}>
                                {jpnName[buffEffect.ref_status_2]}</span> : null}
                        </span>
                    </>
                }
            </div>
            {isBuffChart &&
                <>
                    <BuffLineChart status={Math.floor(status)} buffInfo={buffInfo} jewelLv={jewelLv} skillLv={buffSetting.skill_lv} effectType={effect} />
                    <div className="text-right text-sm">※バフ強化適用前の効果量です</div>
                </>
            }
            {isDebuffChart &&
                <>
                    <DebuffLineChart status={Math.floor(status)} buffInfo={buffInfo} enemyStat={enemyStat - enemyStatDown}
                        jewelLv={jewelLv} skillLv={buffSetting.skill_lv} effectType={effect} />
                    <div className="text-right text-sm">※デバフ強化適用前の効果量です</div>
                </>
            }
            <>
                <div className="mt-2">
                    <span className="damage_label">使用者情報</span>
                </div>
                <div className="dmg-modal-body mx-auto grid grid-cols-2 text-center">
                    {buffEffect && buffEffect.ref_status_1 &&
                        <>
                            <span>ステータス</span>
                            <span>{Math.floor(status * 100) / 100}</span>
                            {targetJewelType > 0 &&
                                <>
                                    <span>宝珠強化</span>
                                    <span className="explain">{`${JEWEL_EXPLAIN[memberInfo.styleInfo.jewel_type]}(Lv${memberInfo.jewelLv})`}</span>
                                </>
                            }
                            <span>味方ステータス上昇</span>
                            <div className="flex justify-center items-center">
                                <select className="text-center w-16" id="bulkStatUp" value={buffSetting.collect?.statUp}
                                    onChange={(e) => changeBuffSetting("statUp", e.target.value)} >
                                    <option value="0">未設定</option>
                                    <option value="20">20</option>
                                    <option value="50">50</option>
                                    <option value="80">80</option>
                                    {/* <option value="100">100</option> */}
                                </select>
                            </div>
                            {isDebuffChart &&
                                <>
                                    <span>敵ステータス低下</span>
                                    <div className="flex justify-center items-center">
                                        <select className="text-center w-16" id="bulkStatDown" value={buffSetting.collect?.statDown}
                                            onChange={(e) => changeBuffSetting("statDown", e.target.value)} >
                                            <option value="0">未設定</option>
                                            <option value="20">-20</option>
                                            <option value="70">-70</option>
                                            <option value="100">-100</option>
                                            <option value="130">-130</option>
                                        </select>
                                    </div>
                                </>
                            }
                        </>
                    }
                    {potentialSize > 0 &&
                        <>
                            <span>潜在アビリティ</span>
                            <span>{`${potentialKey === "attack_up" ? "聡明" : "衰微"} +${potentialSize}%`}</span>
                        </>
                    }
                    <span>最終効果量</span>
                    <span>{Math.floor(effectSize * 100) / 100}%</span>
                </div>
            </>
            {/* )} */}
            {abilityList.length > 0 &&
                <>
                    <div className="mt-2">
                        <span className="damage_label">関連アビリティ</span>
                    </div>
                    <div className="dmg-modal-body mx-auto">
                        {abilityList.map((ability, index) => {
                            const key = ability.key;
                            const abilityInfo = getAbilityInfo(ability.ability_id);
                            return (
                                <div key={key} className="explain">
                                    <input type="checkbox" className="ability" id={key}
                                        checked={abilitySettingMap[key].checked}
                                        disabled={abilitySettingMap[key].disabled} />
                                    <label htmlFor={key}
                                        className="checkbox01">
                                        {`${abilityInfo.ability_name}:${abilityInfo.ability_short_explan}`}
                                    </label>
                                </div>
                            )
                        })}
                    </div>
                </>
            }
            {passiveList.length > 0 &&
                <>
                    <div className="mt-2">
                        <span className="damage_label">関連パッシブ</span>
                    </div>
                    <div className="dmg-modal-body mx-auto">
                        {passiveList.map((passive, index) => {
                            const key = passive.key;
                            const passiveInfo = getPassiveInfo(passive.skill_id);
                            return (
                                <div key={key} className="explain">
                                    <input type="checkbox" className="ability" id={key} checked={passiveSettingMap[key].checked} />
                                    <label htmlFor={key}
                                        className="checkbox01">
                                        {`${passiveInfo.passive_name}:${passiveInfo.passive_short_explan}`}
                                    </label>
                                </div>
                            )
                        })}
                    </div>
                </>
            }
        </div>
    )
}

const getBuffEffectDisplay = (effect, skillLv, effectType) => {
    const buffEffect = common.getBuffEffectType(effect.effect_no, effectType);

    switch (effect.effect_type) {
        case EFFECT.FIELD_DEPLOYMENT:
            return `${effect.effect_size.toLocaleString()}%`;
        case EFFECT.GRANT_BUFF:
            if (effect.effect_no === BUFF.FUNNEL) {
                return `${effect.effect_size}%×${effect.effect_count}Hit`;
            }
            return getPowerDisplay(effect, buffEffect, skillLv, 0.03, 0.02,);
        case EFFECT.GRANT_DEBUFF:
            return getPowerDisplay(effect, buffEffect, skillLv, 0.05, 0.02,);
        default:
            return;
    }
};

const getPowerDisplay = (effect, buffEffect, skillLv, minRate, maxRate) => {
    const baseMin = buffEffect.effect_size ?? effect.effect_size ?? effect.min_power;
    const baseMax = buffEffect.effect_size ?? effect.effect_size ?? effect.max_power;

    const minPower = baseMin * (1 + minRate * (skillLv - 1));
    const maxPower = baseMax * (1 + maxRate * (skillLv - 1));

    if (minPower === maxPower) {
        return `${minPower.toLocaleString()}%`;
    }

    return `${minPower.toLocaleString()}%～${maxPower.toLocaleString()}%`;
};

export default BuffDetail;
