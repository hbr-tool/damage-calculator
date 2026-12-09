import React from "react";
import EnemySelect from "components/EnemySelect";
import EnemyResistCell, { RESIST_PHYSICAL_KEYS, RESIST_ELEMENT_KEYS } from "components/EnemyResistCell";

const EnemyArea = ({ enemyClass, enemySelect, setEnemyClass, setEnemySelect, enemyInfo, detailSetting }) => {
    const setEnemyStatus = (enemyClass, enemySelect) => {
        setEnemyClass(enemyClass);
        setEnemySelect(enemySelect);
    }

    return (
        <div className="surround_area mx-auto mt-2 adjust_width" id="enemy_area">
            <label className="area_title">敵情報</label>
            <EnemySelect enemyClass={enemyClass} enemySelect={enemySelect} handleChange={setEnemyStatus} isFreeInput={false} />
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