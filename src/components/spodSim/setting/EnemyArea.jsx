import React from "react";
import EnemySelect from "components/EnemySelect";
import EnemyResistCell, { RESIST_PHYSICAL_KEYS, RESIST_ELEMENT_KEYS } from "components/EnemyResistCell";
import { getScoreAttackExLevel } from "utils/enemy";

const EnemyArea = ({ enemyClass, enemySelect, setEnemyClass, setEnemySelect, enemyInfo, detailSetting, setDetailSetting }) => {
    // EX のあるスコアアタックの回は、EX の難易度で戦えるようにする（OD ゲージの上限が 500%）
    const hasScoreEx = !!getScoreAttackExLevel(enemyInfo);
    const setEnemyStatus = (enemyClass, enemySelect) => {
        setEnemyClass(enemyClass);
        setEnemySelect(enemySelect);
    }

    return (
        <div className="surround_area mx-auto mt-2 adjust_width" id="enemy_area">
            <label className="area_title">敵情報</label>
            <EnemySelect enemyClass={enemyClass} enemySelect={enemySelect} handleChange={setEnemyStatus} isFreeInput={false} />
            {hasScoreEx &&
                <div className="mt-1 text-center">
                    <input id="score_ex" type="checkbox" checked={Number(detailSetting.scoreEx) === 1}
                        onChange={(e) => setDetailSetting({ ...detailSetting, scoreEx: e.target.checked ? 1 : 0 })} />
                    <label className="checkbox01" htmlFor="score_ex">EX（OD5 まで）</label>
                </div>
            }
            <div className="resist_area mx-auto mt-2">
                <div className="grid grid-cols-9">
                    {RESIST_PHYSICAL_KEYS.map(key =>
                        <EnemyResistCell key={`physical_${key}`} kind="physical" code={key}
                            value={enemyInfo[`physical_${key}`]} />
                    )}
                    {RESIST_ELEMENT_KEYS.map(key =>
                        <EnemyResistCell key={`element_${key}`} kind="element" code={key}
                            value={enemyInfo[`element_${key}`] + Number(detailSetting[`changeElement${key}`])} />
                    )}
                </div>
            </div>
        </div>
    )
};

// 設定エリアの部品。ターンの操作で親（SettingArea）が描画し直されても、props が変わらなければ描画しない
export default React.memo(EnemyArea);