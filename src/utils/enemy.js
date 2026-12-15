// 敵マスタ（自由入力の敵）の更新。マスタに書き込むのはここだけ
import enemyList from "data/enemyList";

// 敵ステータス更新
export function updateEnemyStatus(enemyClassNo, enemyInfo) {
    const enemyClass = 99;
    let filteredEnemy = enemyList.filter((obj) => obj.enemy_class === enemyClass && obj.enemy_class_no === enemyClassNo);
    let index = enemyList.findIndex((obj) => obj === filteredEnemy[0]);
    Object.assign(enemyList[index], enemyInfo);
}

// DP の欄が足りない保存データを、マスタの値で補う。
// マスタの不具合（2026-11-27〜12-15）で DP が 1 欄だけになっていた間に保存したもの。「1E+23」など数字でない欄も、マスタの値にする
const restoreMaxDp = (savedMaxDp, masterMaxDp) => {
    const savedList = String(savedMaxDp).split(",");
    return masterMaxDp.split(",")
        .map((dp, i) => (/^\d+$/.test(savedList[i]) ? savedList[i] : dp))
        .join(",");
}

// 保存済みの自由入力敵をマスタに反映する（初期データを作る前に呼ぶ）
export function loadSavedFreeEnemies() {
    for (let i = 1; i <= 10; i++) { // 自由入力の敵の番号（enemy_class_no）は 1～10
        const freeEnemy = localStorage.getItem("free_enemy_" + i);
        if (freeEnemy !== null) {
            try {
                const saved = JSON.parse(freeEnemy);
                const master = enemyList.find((obj) => obj.enemy_class === 99 && obj.enemy_class_no === i);
                updateEnemyStatus(i, { ...saved, max_dp: restoreMaxDp(saved.max_dp, master.max_dp) });
            } catch (e) {
                // パースエラー時の処理
                console.error(`free_enemy_${i} の取得に失敗しました`, e);
            }
        }
    }
}
