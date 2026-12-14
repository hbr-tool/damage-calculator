import React from "react";
import { ENEMY_CLASS } from "utils/const";
import NumberInput from "components/dmgCalc/parts/NumberInput";
import EnemyResistCell, { RESIST_PHYSICAL_KEYS, RESIST_ELEMENT_KEYS } from "components/EnemyResistCell";
import { getApplyGradient, getDamageRateClass, removeComma } from "utils/display";

const EnemyArea = ({ argument, state, dispatch, attackInfo }) => {
    const { tactics, burst } = argument;

    let enemyInfo = state.enemyInfo;
    let max_dp_list = enemyInfo.max_dp.split(",");

    // enemyInfo は敵マスタの行を指していることがあるため、書き換えずに新しいオブジェクトを作る
    const handleEnemyChange = (key, value) => {
        const newEnemyInfo = { ...enemyInfo, [key]: removeComma(value) };
        dispatch({ type: "UPDATE_ENEMY", enemyInfo: newEnemyInfo });
    };

    const handleMaxDpEnemyChange = (index, value) => {
        const newMaxDpList = [...max_dp_list];
        newMaxDpList[index] = removeComma(value);
        const newEnemyInfo = { ...enemyInfo, max_dp: newMaxDpList.join(",") };
        dispatch({ type: "UPDATE_ENEMY", enemyInfo: newEnemyInfo });
    };

    const handleEnemyDamageRateChange = (value) => {
        dispatch({ type: "SET_DAMAGE_RATE", value, tactics, burst });
    };

    const handleHpChange = (value) => {
        dispatch({ type: "RESET_DP" });
        dispatch({ type: "SET_HP", value });
    };

    const handleDpChange = (index, value) => {
        dispatch({ type: "SET_DP", index, value });
    };

    const handleCheckDamageRate = (type, checked) => {
        dispatch({ type: type, checked, tactics, burst });
    };

    const handleMaxDamageRate = (value) => {
        const newEnemyInfo = { ...enemyInfo, destruction_limit: value };
        dispatch({ type: "MAX_DAMAGE_RATE", enemyInfo: newEnemyInfo, tactics, burst });
    };

    // HP補正
    const maxHp = Math.floor(Number(enemyInfo.max_hp) * (1 + state.correction.hp_rate / 100));
    let enemyStat = Number(enemyInfo.enemy_stat) + (state.correction.stat_up || 0);
    let backgroundHp = getApplyGradient("#7C4378", state.hpRate)

    // 破壊率補正
    let destruction = enemyInfo.destruction
    destruction *= (1 - state.correction.destruction_resist / 100);

    // 自由入力時の対応
    let isFreeInput = enemyInfo.enemy_class === ENEMY_CLASS.FREE_INPUT;
    let isStellar = enemyInfo.enemy_class === ENEMY_CLASS.STELLAR_SWEEP_FRONT;

    const [focus, setFocus] = React.useState(undefined);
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
                    <div className="flex">
                        <div className="w-5">DP</div>
                        <div>
                            {max_dp_list.map((dp, index) => {
                                let no = max_dp_list.length - 1 - index;
                                let enemy_id = "enemy_dp_" + no;
                                let range_id = "dp_range_" + no;
                                let dp_rate = state.dpRate[no];
                                let maxDp = Number(max_dp_list[no]);
                                maxDp = Math.floor(maxDp * (1 + state.correction.dp_rate / 100));
                                let background = getApplyGradient("#4F7C8B", dp_rate)
                                return (
                                    <div className="dp_gauge" key={enemy_id}>
                                        <input type="text" className="w-20 text-right comma text-xs"
                                            value={focus === enemy_id ? maxDp : Number(maxDp).toLocaleString()}
                                            id={enemy_id} pattern="\d*" readOnly={!(isFreeInput || isStellar)}
                                            onChange={(e) => handleMaxDpEnemyChange(no, e.target.value)}
                                            onFocus={() => setFocus(enemy_id)}
                                            onBlur={() => handleBlur()} />
                                        <input type="range" className="enemy_dp_range dp_range"
                                            value={dp_rate} id={range_id} max="100" min="0" step="1"
                                            onChange={(e) => handleDpChange(no, e.target.value)}
                                            style={{ background: background }}
                                        />
                                        <output className="gauge_rate">{dp_rate}%</output>
                                    </div>
                                )
                            })}
                        </div>
                    </div>
                    <div className="flex">
                        <div className="w-5">HP</div>
                        <div>
                            <div className="flex">
                                <input type="text" id="enemy_hp" className="w-20 text-right comma text-xs"
                                    value={focus === "enemy_hp" ? maxHp : maxHp.toLocaleString()} readOnly={!(isFreeInput || isStellar)}
                                    onChange={(e) => handleEnemyChange("max_hp", e.target.value)}
                                    onFocus={() => setFocus("enemy_hp")}
                                    onBlur={() => handleBlur()} />
                                <input type="range" className="hp_range"
                                    value={state.hpRate} id="hp_range" max="100" min="0" step="1"
                                    onChange={(e) => handleHpChange(e.target.value)}
                                    style={{ background: backgroundHp }}
                                />
                                <output className="gauge_rate">{state.hpRate}%</output>
                            </div>
                        </div>
                    </div>
                </div>
            </div>
            <div className="resist_area mx-auto mt-2">
                <div className="grid grid-cols-9">
                    {RESIST_PHYSICAL_KEYS.map(key => {
                        let id = `physical_${key}`;
                        let correction = state.correction[`physical_${key}`];
                        let val = enemyInfo[id] - (focus === id ? 0 : correction);
                        if (attackInfo?.penetration && key === attackInfo?.attack_physical) {
                            // 貫通クリティカル
                            val = 100 + Number(attackInfo.penetration);
                        } else {
                            // 武器耐性ダウン
                            val += state.physicalDown[key];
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
                            if (attackInfo?.penetration && key === attackInfo?.attack_element) {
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