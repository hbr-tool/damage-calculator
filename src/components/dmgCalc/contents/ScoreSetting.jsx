import React from "react";
import scoreGrade from "data/scoreGrade";
import { getScoreBonusList } from "components/dmgCalc/logic/status";
import attribute from 'assets/attribute';
import { isScoreAttackEx } from "utils/enemy";
import LevelSetting from "./LevelSetting";

// EX の難易度のグレード（全回共通。DB の grade の score_attack_no 900）
const EX_GRADE_NO = 900;

// 重ねがけの回数を選ぶグレード（conditions が repeat_<上限>）の上限。ないときは 0
const getRepeatMax = (grade) => {
    for (let i = 1; i <= 5; i++) {
        const match = String(grade[`conditions${i}`] ?? "").match(/^repeat_(\d+)$/);
        if (match) return Number(match[1]);
    }
    return 0;
};

// スコアアタックの設定（難易度、グレード、ボーナス）。難易度（Lv・EX）の選択欄は週のタブの横に置く。
// ターン数は予測スコア（PredictionScore）で選ぶ
const ScoreSetting = ({ argument, state, dispatch }) => {
    const selectHalf = state.score.half
    const [checkedGrades, setCheckedGrades] = React.useState(0);
    // 重ねがけの回数（grade_no → 回数）。変えていないグレードは 0 回（不利な効果なので、できるだけ少ない回数で使うため）
    const [repeatCounts, setRepeatCounts] = React.useState({});
    const { tactics, burst } = argument;

    let enemyInfo = state.enemyInfo;
    const isEx = isScoreAttackEx(enemyInfo, state.enemyLevel);

    // 回か、通常と EX を切り替えたら、グレードを外して 1 週目にする（グレードの一覧が変わるため）
    /* eslint-disable react-hooks/exhaustive-deps */
    React.useEffect(() => {
        setCheckedGrades(0);
        setRepeatCounts({});
        dispatch({ type: "RESET_COLLECT", half: 1 });
        dispatch({ type: "SET_COLLECT", grade: { grade_no: 0 }, totalGradeRate: 0, tactics, burst });
    }, [enemyInfo.sub_no, isEx]);
    /* eslint-enable react-hooks/exhaustive-deps */

    const scoreAttackNo = Number(enemyInfo.sub_no);
    const gradeNo = isEx ? EX_GRADE_NO : scoreAttackNo;
    const filteredGrade = scoreGrade.filter((obj) => obj.score_attack_no === gradeNo);

    const uniqueHalf = [...new Set(filteredGrade.map(item => item.half))];
    let filteredBonus = getScoreBonusList(scoreAttackNo, selectHalf);

    let halfGrade = filteredGrade.filter((obj) => obj.half === selectHalf);

    // タブ変更
    const handleTabChange = (half) => {
        setCheckedGrades(0);
        setRepeatCounts({});
        dispatch({ type: "RESET_COLLECT", half });
    }

    const getRepeatCount = (grade) => repeatCounts[grade.grade_no] ?? 0;

    // グレード変更
    const handleGradeChange = (grade, repeat = getRepeatCount(grade)) => {
        setCheckedGrades(grade.grade_no);

        // チェックされているgradeの合計を計算
        const totalGradeRate = halfGrade
            .filter(g => g.grade_no === grade.grade_no)
            .reduce((sum, g) => sum + g.grade_rate, 0);

        dispatch({ type: "SET_COLLECT", grade, totalGradeRate, tactics, burst, repeat });
    };

    // 重ねがけの回数の変更。そのグレードを選んだことにする
    const handleRepeatChange = (grade, repeat) => {
        setRepeatCounts({ ...repeatCounts, [grade.grade_no]: repeat });
        handleGradeChange(grade, repeat);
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
                        <input checked={selectHalf === half} id={`half_tab_${half}`} name="rule_tab" type="radio" onChange={() => handleTabChange(half)} />
                        <label htmlFor={`half_tab_${half}`}>
                            {half}週目
                        </label>
                    </React.Fragment>
                ))}

                {enemyInfo.levels?.length > 0 &&
                    <LevelSetting state={state} dispatch={dispatch} tactics={tactics} burst={burst} inline />}
                <div>
                    <input className={`half_check half_tab_${selectHalf}`} type="radio" name="half_grade" value="0" checked={checkedGrades === 0} onChange={() => handleGradeChange({ grade_no: 0 })} id={`halfGrade0`} />
                    <label className="ml-1" htmlFor={`halfGrade0`}>設定無し</label>
                    {halfGrade.map((grade) => (
                        <div key={`grade_${selectHalf}_${grade.grade_no}`}>
                            <input className={`half_check half_tab_${selectHalf}`} type="radio" name="half_grade" id={`halfGrade${grade.grade_no}`}
                                data-grade_no={grade.grade_no}
                                checked={checkedGrades === grade.grade_no}
                                onChange={(e) => handleGradeChange(grade)} />
                            <label className="ml-1" htmlFor={`halfGrade${grade.grade_no}`}>
                                {grade.grade_name}(グレード:{grade.grade_rate})
                            </label>
                            {getRepeatMax(grade) > 0 &&
                                <div className="ml-6">
                                    <label htmlFor={`gradeRepeat${grade.grade_no}`}>回数</label>
                                    <select className="ml-1" id={`gradeRepeat${grade.grade_no}`} value={getRepeatCount(grade)}
                                        onChange={(e) => handleRepeatChange(grade, Number(e.target.value))}>
                                        {Array.from({ length: getRepeatMax(grade) + 1 }, (_, i) => i).map((count) => (
                                            <option key={count} value={count}>{count}</option>
                                        ))}
                                    </select>
                                </div>}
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