import React from 'react';
import { TURN_BONUS, EX_TURN_BONUS } from "data/scoreData";
import { getEnemyLevel } from "utils/enemy";
import NumberInput from "components/dmgCalc/parts/NumberInput";
import DisplayValue from "components/dmgCalc/parts/DisplayValue";

// 最小～最大の行。括弧と「～」を数字に詰め、上の行の値の列（prediction_value）の中央にそろえる
const PredictionRange = ({ min, max }) => (
    <div className="flex">
        <div className="prediction" />
        <div className="prediction_range">
            (<DisplayValue className="prediction_min" value={min} />～<DisplayValue className="prediction_min" value={max} />)
        </div>
    </div>
);

// スコアアタックの予測スコア。難易度スコア・ダメージ上限・ダメージ係数・ノーブレイクボーナスは、
// 選んでいる難易度（enemyInfo.levels。DB の enemy_level）の値。EX はノーブレイクボーナスがなく、ターン数の倍率が違う。
// state は計算に使った（遅延した）もの。ターン数の選択欄は、選んだ直後に戻って見えないよう最新の値（selectTurnCount）を出す
const PredictionScore = ({ damageResult, state, selectTurnCount, dispatch }) => {
    let enemyInfo = state.enemyInfo
    let turnCount = state.score.turnCount;
    let totalGradeRate = state.score.totalGradeRate;
    const [checkNobreak, setCheckNobreak] = React.useState(true);
    const [socreEnemyUnit, setSocreEnemyUnit] = React.useState(enemyInfo.enemy_count);
    const [turnDamage, setTurnDamage] = React.useState(0);

    const level = getEnemyLevel(enemyInfo, state.enemyLevel) ?? {};
    const isEx = !!level.ex;
    const levelBonus = Number(level.level_bonus) || 0;
    const noBreakValue = !isEx && checkNobreak ? Number(level.no_break_bonus) || 0 : 0;
    const damageLimitValue = Number(level.damage_limit) || 0;
    const maxDamageRate = Number(level.damage_rate) || 0;
    const turnBonus = (isEx ? EX_TURN_BONUS : TURN_BONUS)[turnCount];
    let damageBonusAvg = 0;
    let damageBonusMax = 0;
    let damageBonusMin = 0;

    let numTurnDamage = Number(turnDamage) || 0;
    damageBonusAvg = getDamageBonus(damageResult.criticalResult.avg.damage, numTurnDamage, damageLimitValue, maxDamageRate, socreEnemyUnit);
    damageBonusMax = getDamageBonus(damageResult.criticalResult.max.damage, numTurnDamage, damageLimitValue, maxDamageRate, socreEnemyUnit);
    damageBonusMin = getDamageBonus(damageResult.criticalResult.min.damage, numTurnDamage, damageLimitValue, maxDamageRate, socreEnemyUnit);

    let summaryScoreAvg = Math.floor((levelBonus + noBreakValue + damageBonusAvg) * turnBonus * (1 + totalGradeRate / 100));
    let summaryScoreMax = Math.floor((levelBonus + noBreakValue + damageBonusMax) * turnBonus * (1 + totalGradeRate / 100));
    let summaryScoreMin = Math.floor((levelBonus + noBreakValue + damageBonusMin) * turnBonus * (1 + totalGradeRate / 100));

    const gradeBonus = "×" + (1 + totalGradeRate / 100);
    return (
        <div className="surround_area mx-auto my-2 adjust_width">
            <label className="area_title">予測スコア</label>
            <div className="mx-auto w-full max-w-[350px] mt-2">
                <div>
                    <div className="prediction">難易度スコア</div>
                    <DisplayValue className="prediction_value" value={levelBonus.toLocaleString(0)} />
                </div>
                {!isEx &&
                    <div>
                        <div className="prediction prediction_shift">
                            <input id="no_break_bonus_check" type="checkbox" checked={checkNobreak} onChange={(e) => setCheckNobreak(e.target.checked)} />
                            <label className="checkbox01" htmlFor="no_break_bonus_check">ノーブレイクボーナス</label>
                        </div>
                        <DisplayValue className="prediction_value" value={noBreakValue.toLocaleString(0)} />
                    </div>
                }
                <div>
                    <div className="prediction">
                        <div className="prediction">同一ターンダメージ</div>
                    </div>
                    <NumberInput value={turnDamage} onChange={setTurnDamage} className="text-center prediction_value" />
                </div>
                <div>
                    <div className="prediction">
                        <label className="label_damage_bonus">最大ダメージボーナス</label>
                        <select value={socreEnemyUnit} onChange={(e) => setSocreEnemyUnit(e.target.value)}>
                            <option value="1">1体</option>
                            <option value="2">2体</option>
                            <option value="3">3体</option>
                        </select>
                    </div>
                    <DisplayValue className="prediction_value" value={damageBonusAvg.toLocaleString(0)} />
                    <PredictionRange min={damageBonusMin.toLocaleString(0)} max={damageBonusMax.toLocaleString(0)} />
                </div>
                <div>
                    <div className="prediction">
                        <label htmlFor="score_turn" className="label_damage_bonus">ターン数</label>
                        <select id="score_turn" className="text-right w-12" value={selectTurnCount}
                            onChange={(e) => dispatch({ type: "SET_SCORE_TURN", turn: e.target.value })}>
                            {Array.from({ length: 30 }, (_, i) => (
                                <option value={i + 1} key={`turn_${i}`}>{i + 1}</option>
                            ))}
                        </select>
                    </div>
                    <DisplayValue className="prediction_value" value={"×" + turnBonus} />
                </div>
                <div>
                    <div className="prediction">グレードボーナス</div>
                    <DisplayValue className="prediction_value" value={gradeBonus} />
                </div>
                <div className="font-bold">
                    <div className="prediction mt-1">最終スコア</div>
                    <DisplayValue className="prediction_value" value={summaryScoreAvg.toLocaleString(2)} />
                    <PredictionRange min={summaryScoreMin.toLocaleString(2)} max={summaryScoreMax.toLocaleString(2)} />
                </div>
            </div>
        </div>
    )
};

// ダメージボーナス算出
function getDamageBonus(damage, turnDamage, damageLimitValue, maxDamageRate, socreEnemyUnit) {
    damage *= Number(socreEnemyUnit);
    damage += turnDamage;
    // ダメージ上限
    // damage = damage > 2_000_000_000 ? 2_000_000_000 : damage;
    let damageBonus;
    if (damage <= damageLimitValue) {
        damageBonus = damage;
    } else {
        damageBonus = damageLimitValue * (1 + Math.log(damage / damageLimitValue));
    }
    return Math.floor(damageBonus * maxDamageRate);
}

// 計算結果（遅延して計算される）が変わったときだけ描画する
export default React.memo(PredictionScore)