import React from "react";
import { ENEMY_CLASS } from "utils/const";
import scoreGrade from "data/scoreGrade";
import { getScoreBonusList } from "components/dmgCalc/logic/status";
import attribute from 'assets/attribute';
import { getScoreAttack, getScoreHpDp, SCORE_STATUS } from "data/scoreData";
import { isDpGauge } from "components/dmgCalc/logic/gauge";
import { getEnemyInfo } from "utils/common";

const ScoreSetting = ({ argument, state, dispatch, enemyClass }) => {
    const selectHalf = state.score.half
    const [checkedGrades, setCheckedGrades] = React.useState(0);
    const { tactics, burst } = argument;

    let enemyInfo = state.enemyInfo;

    /* eslint-disable react-hooks/exhaustive-deps */
    React.useEffect(() => {
        setCheckedGrades(0);
        if (enemyClass === ENEMY_CLASS.SCORE_ATTACK) {
            handleScoreChange(40);
        }
    }, [enemyInfo.sub_no]);
    /* eslint-enable react-hooks/exhaustive-deps */

    const getFilteredGrade = (scoreAttackNo) => {
        return scoreGrade.filter((obj) => obj.score_attack_no === scoreAttackNo);
    }
    const scoreAttackNo = Number(enemyInfo.sub_no);
    // スコアタNoが取得出来ない場合は900にする(EX)
    let filteredGrade = getFilteredGrade(scoreAttackNo);
    if (!filteredGrade || filteredGrade.length === 0) {
        filteredGrade = getFilteredGrade(900);
    }

    const uniqueHalf = [...new Set(filteredGrade.map(item => item.half))];
    let filteredBonus = getScoreBonusList(scoreAttackNo, selectHalf);

    let halfGrade = filteredGrade.filter((obj) => obj.half === selectHalf);

    // タブ変更
    const handleTabChange = (half) => {
        setCheckedGrades(0);
        dispatch({ type: "RESET_COLLECT", half });
    }

    // ターン変更
    const handleTurnChange = (turn) => {
        dispatch({ type: "SET_SCORE_TURN", turn });
    }

    // レベル変更
    const handleScoreChange = (lv) => {
        let status = SCORE_STATUS[Number(lv) - 20]
        let scoreAttack = getScoreAttack(enemyInfo.sub_no);
        // 同じ種類のゲージが 1 本ならスコアタの値をそのまま使う。複数（HP が複数の敵）なら、
        // マスタの値を Lv40 の値とみなし、Lv40 に対する比率で増減させる
        const master = getEnemyInfo(enemyInfo.enemy_class, enemyInfo.enemy_class_no);
        const gauges = master.gauges.map((gauge) => {
            const kbn = isDpGauge(gauge) ? "dp_rate" : "hp_rate";
            const value = getScoreHpDp(Number(lv), scoreAttack, kbn);
            const sameKind = master.gauges.filter((g) => g.kind === gauge.kind).length;
            return {
                ...gauge,
                value: sameKind === 1 ? value : Math.floor(gauge.value * value / scoreAttack[kbn][40]),
            };
        });
        dispatch({ type: "SET_SCORE_LV", lv, status, gauges });
    }

    // グレード変更
    const handleGradeChange = (grade) => {
        setCheckedGrades(grade.grade_no);

        // チェックされているgradeの合計を計算
        const totalGradeRate = halfGrade
            .filter(g => g.grade_no === grade.grade_no)
            .reduce((sum, g) => sum + g.grade_rate, 0);

        dispatch({ type: "SET_COLLECT", grade, totalGradeRate, tactics, burst });
    };

    const getImg = (conditions) => {
        let img = "";
        switch (conditions) {
            case "physical_1":
                img += "slash";
                break;
            case "physical_2":
                img += "stab";
                break;
            case "physical_3":
                img += "strike";
                break;
            case "element_1":
                img += "fire";
                break;
            case "element_2":
                img += "ice";
                break;
            case "element_3":
                img += "thunder";
                break;
            case "element_4":
                img += "light";
                break;
            case "element_5":
                img += "dark";
                break;
            default:
                break;
        }
        return img;
    }

    const getStr = (bonus) => {
        let str = "";
        switch (bonus.effect_kind) {
            case "STAT_UP":
                str += "全能力+";
                break;
            default:
                break;
        }
        str += bonus.effect_size;
        return str;
    }

    return (
        <div className="score_attack mx-auto">
            <div id="half_tab">
                {uniqueHalf.map((half, index) => (
                    <React.Fragment key={half}>
                        <input defaultChecked={index === 0} id={`half_tab_${half}`} name="rule_tab" type="radio" onChange={() => handleTabChange(half)} />
                        <label htmlFor={`half_tab_${half}`}>
                            {half}週目
                        </label>
                    </React.Fragment>
                ))}

                <span id="score_turn">
                    ターン数
                    <select className="text-right w-12" value={state.score.turnCount} onChange={(e) => handleTurnChange(e.target.value)}>
                        {Array.from({ length: 30 }, (_, i) => (
                            <option value={i + 1} key={`turn_${i}`}>{i + 1}</option>
                        ))}
                    </select>
                </span>
                {enemyClass === ENEMY_CLASS.SCORE_ATTACK &&
                    <span id="score_turn">
                        Lv
                        <select className="text-right w-12" value={state.score.lv} onChange={(e) => handleScoreChange(e.target.value)}>
                            {Array.from({ length: 20 }, (_, i) => (
                                <option value={40 - i} key={`score_lv_${i}`}>{40 - i}</option>
                            ))}
                        </select>
                    </span>
                }
                <div>
                    <input className={`half_check half_tab_${selectHalf}`} type="radio" name="half_grade" value="0" checked={checkedGrades === 0} onChange={() => handleGradeChange({ grade_no: 0 })} id={`halfGrade0`} />
                    <label className="ml-1" htmlFor={`halfGrade0`}>設定無し</label>
                    {halfGrade.map((grade, index) => (
                        <div key={`grade_${selectHalf}_${index}`}>
                            <input className={`half_check half_tab_${selectHalf}`} type="radio" name="half_grade" id={`halfGrade${grade.grade_no}`}
                                data-grade_no={grade.grade_no}
                                checked={checkedGrades === grade.grade_no}
                                onChange={(e) => handleGradeChange(grade)} />
                            <label className="ml-1" htmlFor={`halfGrade${grade.grade_no}`}>
                                {grade.grade_name}(グレード:{grade.grade_rate})
                            </label>
                        </div>
                    ))}
                </div>
            </div>
            <div className="mt-1">
                <label>ボーナス(ステータスは自動的に加算されます)</label>
                <div className="flex flex-wrap">
                    {filteredBonus.map((bonus, index) => (
                        <div className="flex items-center" key={`bunus_${index}`}>
                            <img className="ml-1" src={attribute[getImg(bonus.conditions)]} style={{ width: 20, height: 20 }}
                                alt={getImg(bonus.conditions)} />
                            <label className="">{getStr(bonus)}</label>
                        </div>
                    ))}
                </div>
            </div>
        </div>
    )
};

export default ScoreSetting;