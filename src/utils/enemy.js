// 敵マスタ（自由入力の敵）の更新。マスタに書き込むのはここだけ
import enemyList from "data/enemyList";

// 敵ステータス更新
export function updateEnemyStatus(enemyClassNo, enemyInfo) {
    const enemyClass = 99;
    let filteredEnemy = enemyList.filter((obj) => obj.enemy_class === enemyClass && obj.enemy_class_no === enemyClassNo);
    let index = enemyList.findIndex((obj) => obj === filteredEnemy[0]);
    Object.assign(enemyList[index], enemyInfo);
}

// 保存済みの自由入力敵をマスタに反映する（初期データを作る前に呼ぶ）
export function loadSavedFreeEnemies() {
    for (let i = 0; i < 10; i++) {
        const freeEnemy = localStorage.getItem("free_enemy_" + i);
        if (freeEnemy !== null) {
            try {
                updateEnemyStatus(i, JSON.parse(freeEnemy));
            } catch (e) {
                // パースエラー時の処理
                console.error(`free_enemy_${i} の取得に失敗しました`, e);
            }
        }
    }
}
