import React, { useState } from 'react';
import SettingArea from './SettingArea';
import { getEnemyInfo } from "utils/common";
import enemyList from "data/enemyList";
import { convertOldScoreAttackEx } from "utils/enemy";

// 前に選んだ敵。マスタにない敵は、ダメージ計算機と同じく、同じコンテンツの最初の敵にする
// （まとめた敵など）。コンテンツもなければ（廃止したコンテンツなど）異時層の 1 体目にする。
// 旧スコアタEX の敵は、同じ回のスコアアタックにする
const getInitialEnemy = () => {
    const converted = convertOldScoreAttackEx(localStorage.getItem("enemy_class"), localStorage.getItem("enemy_select"));
    if (converted) {
        localStorage.setItem("enemy_class", String(converted.enemyClass));
        localStorage.setItem("enemy_select", String(converted.enemySelect));
    }
    const enemyClass = Number(localStorage.getItem("enemy_class")) || 1;
    const enemySelect = Number(localStorage.getItem("enemy_select")) || 1;
    if (getEnemyInfo(enemyClass, enemySelect)) {
        return { enemyClass, enemySelect };
    }
    const classFirst = enemyList.find((enemy) => enemy.enemy_class === enemyClass);
    if (classFirst) {
        localStorage.setItem("enemy_select", String(classFirst.enemy_class_no));
        return { enemyClass, enemySelect: classFirst.enemy_class_no };
    }
    localStorage.setItem("enemy_class", "1");
    localStorage.setItem("enemy_select", "1");
    return { enemyClass: 1, enemySelect: 1 };
};

const SpOdSimulation = () => {
    // 敵選択
    const [initialEnemy] = useState(getInitialEnemy);
    const [enemyClass, setEnemyClass] = useState(initialEnemy.enemyClass);
    const [enemySelect, setEnemySelect] = useState(initialEnemy.enemySelect);

    return (
        <div className="sim_frame pt-3">
            <SettingArea enemyClass={enemyClass}
                enemySelect={enemySelect} setEnemyClass={setEnemyClass} setEnemySelect={setEnemySelect} />
        </div>
    );
}
export default SpOdSimulation;
