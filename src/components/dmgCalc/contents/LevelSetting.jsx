import React, { useState } from "react";
import { getEnemyInfo } from "utils/common";
import { applyEnemyLevel } from "utils/enemy";

// EX モードの難易度（EX1、EX2 …）。選択欄では「EX」の 1 つにまとめ、数字はスライダーで選ぶ
// （スコアアタックの EX は数字がないので、ほかの難易度と同じく 1 つの選択肢）
const EX_NAME = /^EX(\d+)$/;
const EX_OPTION = "ex";

// 難易度を切り替えられる敵（enemyInfo.levels。恒星掃戦線の終焉を告げる邂逅、スコアアタックの Lv・EX）の難易度の選択。
// inline はスコアアタックの週のタブの横に置くとき（#half_tab の直下の div には枠が付くので span にする）
const LevelSetting = ({ state, dispatch, tactics, burst, inline = false }) => {
    const enemyInfo = state.enemyInfo;
    const levels = enemyInfo.levels;
    const baseLevels = levels.filter((level) => !EX_NAME.test(level.name));
    const exLevels = levels.filter((level) => EX_NAME.test(level.name));
    const exNumber = (level) => Number(level.name.match(EX_NAME)[1]);
    const exMin = Math.min(...exLevels.map(exNumber));
    const exMax = Math.max(...exLevels.map(exNumber));

    const current = levels.find((level) => level.no === state.enemyLevel);
    const isEx = !!current && EX_NAME.test(current.name);
    // EX に切り替えたときの数字（前に選んだ数字を覚えておく）
    const [lastEx, setLastEx] = useState(isEx ? exNumber(current) : exMin);

    const changeLevel = (level) => {
        if (!level) return;
        const master = getEnemyInfo(enemyInfo.enemy_class, enemyInfo.enemy_class_no);
        dispatch({ type: "SET_ENEMY_LEVEL", level, enemyInfo: applyEnemyLevel(master, level), tactics, burst });
    };

    const changeEx = (number) => {
        setLastEx(number);
        changeLevel(exLevels.find((level) => exNumber(level) === number));
    };

    const handleSelectChange = (value) => {
        if (value === EX_OPTION) {
            changeEx(lastEx);
        } else {
            changeLevel(baseLevels.find((level) => level.no === Number(value)));
        }
    };

    const Root = inline ? "span" : "div";
    return (
        <Root className={inline ? "ml-2 inline-flex items-center" : "mt-1 flex items-center"}>
            <label htmlFor="enemy_level" className="mr-2">難易度</label>
            <select id="enemy_level" className="text-center w-16" style={{ textAlignLast: "center" }} value={isEx ? EX_OPTION : state.enemyLevel ?? ""}
                onChange={(e) => handleSelectChange(e.target.value)}>
                {baseLevels.map((level) => (
                    <option key={level.no} value={level.no}>{level.name}</option>
                ))}
                {exLevels.length > 0 && <option value={EX_OPTION}>EX</option>}
            </select>
            {isEx &&
                <>
                    <input type="range" id="enemy_level_ex" className="ml-3 w-40" min={exMin} max={exMax} step={1}
                        value={exNumber(current)} onChange={(e) => changeEx(Number(e.target.value))} />
                    <output htmlFor="enemy_level_ex" className="ml-2 w-12">{current.name}</output>
                </>
            }
        </Root>
    );
};

export default LevelSetting;
