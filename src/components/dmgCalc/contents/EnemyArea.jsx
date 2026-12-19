import React from "react";
import { ENEMY_CLASS, GAUGE_KIND } from "utils/const";
import { isPenetrationApplied } from "components/dmgCalc/logic/damage";
import { getGaugeMax } from "components/dmgCalc/logic/gauge";
import EShieldIcons from "components/dmgCalc/parts/EShieldIcons";
import NumberInput from "components/dmgCalc/parts/NumberInput";
import EnemyResistCell, { RESIST_PHYSICAL_KEYS, RESIST_ELEMENT_KEYS } from "components/EnemyResistCell";
import { getApplyGradient, getDamageRateClass, removeComma } from "utils/display";

const EnemyArea = ({ argument, state, dispatch, attackInfo }) => {
    const { tactics, burst } = argument;

    let enemyInfo = state.enemyInfo;

    // enemyInfo は敵マスタの行を指していることがあるため、書き換えずに新しいオブジェクトを作る
    const handleEnemyChange = (key, value) => {
        const newEnemyInfo = { ...enemyInfo, [key]: removeComma(value) };
        dispatch({ type: "UPDATE_ENEMY", enemyInfo: newEnemyInfo });
    };

    // ゲージ（DP・HP）の最大値の変更。gauges の配列もマスタと共有しているため、作り直す
    const handleGaugeMaxChange = (index, value) => {
        const gauges = enemyInfo.gauges.map((gauge, i) => (i === index ? { ...gauge, value: Number(removeComma(value)) } : gauge));
        dispatch({ type: "UPDATE_ENEMY", enemyInfo: { ...enemyInfo, gauges } });
    };

    const handleEnemyDamageRateChange = (value) => {
        dispatch({ type: "SET_DAMAGE_RATE", value, tactics, burst });
    };

    const handleGaugeRateChange = (index, value) => {
        dispatch({ type: "SET_GAUGE", index, value });
    };

    // ゲージを、同じ種類が続くまとまり（DP の欄、HP の欄）に分ける。上から削る順に並べる
    const gaugeGroups = [];
    enemyInfo.gauges.forEach((gauge, index) => {
        const last = gaugeGroups[gaugeGroups.length - 1];
        if (last && last.kind === gauge.kind) {
            last.indexes.push(index);
        } else {
            gaugeGroups.push({ kind: gauge.kind, indexes: [index] });
        }
    });

    const handleCheckDamageRate = (type, checked) => {
        dispatch({ type: type, checked, tactics, burst });
    };

    const handleMaxDamageRate = (value) => {
        const newEnemyInfo = { ...enemyInfo, destruction_limit: value };
        dispatch({ type: "MAX_DAMAGE_RATE", enemyInfo: newEnemyInfo, tactics, burst });
    };

    let enemyStat = Number(enemyInfo.enemy_stat) + (state.correction.stat_up || 0);

    // 破壊率補正
    let destruction = enemyInfo.destruction
    destruction *= (1 - state.correction.destruction_resist / 100);

    // 自由入力時の対応
    let isFreeInput = enemyInfo.enemy_class === ENEMY_CLASS.FREE_INPUT;
    let isStellar = enemyInfo.enemy_class === ENEMY_CLASS.STELLAR_SWEEP_FRONT;

    // 貫通クリティカルで、攻撃の武器・属性の耐性を上書きするか
    const penetrationApplied = isPenetrationApplied(attackInfo, state);

    const [focus, setFocus] =React.useState(undefined);
    const handleElementFocus = (id, target) => {
        target.value = enemyInfo[id];
        setFocus(id);
    };
    const handleBlur = () => {
        setFocus(undefined);
    };
    // 耐性値の入力欄（自由入力の敵のときだけ編集できる。入力中は補正前の値を表示する）
    const resistInputProps = (id) => ({
        readOnly: !isFreeInput,
        onChange: (e) => handleEnemyChange(id, e.target.value),
        onFocus: (e) => handleElementFocus(id, e.target),
        onBlur: handleBlur,
    });

    return (
        <div>
            <label className="area_title">敵情報</label>
            <div className="flex">
                <div className="flex flex-wrap gap-1 w-40">
                    <div className="text-right enemy_label">防御値</div>
                    <NumberInput className="w-12 text-center" value={enemyStat} id="enemy_stat" readOnly={!(isFreeInput || isStellar)}
                        onChange={(e) => handleEnemyChange("enemy_stat", e)} />
                    <div className="text-right enemy_label">破壊率上限</div>
                    <NumberInput className="w-12 text-center" value={state.maxDamageRate} id="enemy_destruction_limit" readOnly={!isFreeInput}
                        onChange={(e) => handleMaxDamageRate(e)} />
                    <div className="text-right enemy_label">破壊率</div>
                    <NumberInput className={`w-12 text-center ${getDamageRateClass(state.damageRate, state.maxDamageRate)}`}
                        id="enemy_destruction_rate" min="100" value={state.damageRate}
                        onChange={(e) => handleEnemyDamageRateChange(e)} />
                    <div className="text-right col-span-2 ml-12 md:ml-14 whitespace-nowrap">
                        <input type="checkbox" id="strong_break" onChange={(e) => handleCheckDamageRate("STRONG_BREAK", e.target.checked)} checked={state.strongBreak} />
                        <label className="checkbox01 text-xs font-bold" htmlFor="strong_break">強ブレイク</label>
                    </div>
                    <div className="text-right col-span-2 ml-12 md:ml-14 whitespace-nowrap">
                        <input type="checkbox" id="super_down" onChange={(e) => handleCheckDamageRate("SUPER_DOWN", e.target.checked)} checked={state.superDown} />
                        <label className="checkbox01 text-xs font-bold" htmlFor="super_down">超ダウン</label>
                    </div>
                    <div className="text-right enemy_label">破壊係数</div>
                    <NumberInput className="w-12 text-center" id="enemy_destruction" min="1" value={destruction} readOnly={!isFreeInput}
                        onChange={(e) => handleEnemyChange("destruction", e)} />
                </div>
                <div>
                    {/* Eシールド（DP の代わりに持つもの。0～最大値で残りを設定する） */}
                    {enemyInfo.e_shield > 0 &&
                        <div className="flex">
                            <div className="dp_gauge">
                                <div className="w-[100px] flex justify-end items-center">
                                    <EShieldIcons enemyInfo={enemyInfo} />
                                    <span className="text-xs ml-0.5">/{enemyInfo.e_shield}</span>
                                </div>
                                <input type="range" className="enemy_dp_range dp_range"
                                    value={state.eShieldRest} id="e_shield_range" max={enemyInfo.e_shield} min="0" step="1"
                                    onChange={(e) => dispatch({ type: "SET_E_SHIELD", value: e.target.value })}
                                    style={{ background: getApplyGradient("#8B7B3E", state.eShieldRest / enemyInfo.e_shield * 100) }}
                                />
                                <output className="gauge_rate">{state.eShieldRest}</output>
                            </div>
                        </div>
                    }
                    {gaugeGroups.map(({ kind, indexes }) => {
                        const isDp = kind === GAUGE_KIND.DP;
                        return (
                            <div className="flex" key={`gauge_group_${indexes[0]}`}>
                                <div className="w-5">{isDp ? "DP" : "HP"}</div>
                                <div>
                                    {indexes.map((index) => {
                                        const maxId = `enemy_gauge_${index}`;
                                        const rate = state.gaugeRate[index];
                                        // スコアタグレードの DP・HP の補正込み
                                        const maxValue = Math.floor(getGaugeMax(enemyInfo.gauges[index], state.correction));
                                        const background = getApplyGradient(isDp ? "#4F7C8B" : "#7C4378", rate);
                                        return (
                                            <div className={isDp ? "dp_gauge" : "flex"} key={maxId}>
                                                <input type="text" className="w-20 text-right comma text-xs"
                                                    value={focus === maxId ? maxValue : maxValue.toLocaleString()}
                                                    id={maxId} pattern="\d*" readOnly={!(isFreeInput || isStellar)}
                                                    onChange={(e) => handleGaugeMaxChange(index, e.target.value)}
                                                    onFocus={() => setFocus(maxId)}
                                                    onBlur={() => handleBlur()} />
                                                <input type="range" className={isDp ? "enemy_dp_range dp_range" : "hp_range"}
                                                    value={rate} id={`gauge_range_${index}`} max="100" min="0" step="1"
                                                    onChange={(e) => handleGaugeRateChange(index, e.target.value)}
                                                    style={{ background: background }}
                                                />
                                                <output className="gauge_rate">{rate}%</output>
                                            </div>
                                        )
                                    })}
                                </div>
                            </div>
                        )
                    })}
                </div>
            </div>
            <div className="resist_area mx-auto mt-2">
                <div className="grid grid-cols-9">
                    {RESIST_PHYSICAL_KEYS.map(key => {
                        let id = `physical_${key}`;
                        let correction = state.correction[`physical_${key}`];
                        let val = enemyInfo[id];
                        if (focus !== id) {
                            if (penetrationApplied && key === attackInfo.attack_physical) {
                                // 貫通クリティカル
                                val = 100 + attackInfo.penetration;
                            } else {
                                // 武器耐性ダウン
                                val = val - correction + state.physicalDown[key];
                            }
                        }
                        return <EnemyResistCell key={id} kind="physical" code={key} value={val}
                            selected={attackInfo?.attack_physical === key}
                            inputProps={resistInputProps(id)} />
                    })}
                    {RESIST_ELEMENT_KEYS.map(key => {
                        let id = `element_${key}`;
                        let correction = state.correction[`element_${key}`];
                        let val = enemyInfo[id]
                        if (focus !== id) {
                            // 属性打ち消し
                            if (val < 100 && state.resistDown[key] > 0) {
                                val = 100;
                            }
                            val -= correction - state.resistDown[key];
                            if (penetrationApplied && key === attackInfo.attack_element) {
                                // 貫通クリティカル（ダメージ計算の getEnemyResist と同じく、攻撃属性の耐性を 100 とする）
                                val = 100;
                            }
                        }
                        val = Math.floor(val);
                        return <EnemyResistCell key={id} kind="element" code={key} value={val}
                            selected={attackInfo?.attack_element === key}
                            inputProps={resistInputProps(id)} />
                    })}
                </div>
            </div>
        </div>
    )
};

export default EnemyArea;