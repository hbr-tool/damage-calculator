// 敵マスタ（自由入力の敵）の更新（マスタに書き込むのはここだけ）と、敵の難易度（enemy_level）
import enemyList from "data/enemyList";
import { ENEMY_CLASS, GAUGE_KIND } from "utils/const";

// 難易度（enemyInfo.levels の 1 件）。難易度のない敵や、番号の合わないときは undefined
export const getEnemyLevel = (enemyInfo, levelNo) => enemyInfo?.levels?.find((level) => level.no === levelNo);

// スコアアタックの EX の難易度（EX のない回は undefined）
export const getScoreAttackExLevel = (enemyInfo) =>
    (enemyInfo?.enemy_class === ENEMY_CLASS.SCORE_ATTACK ? enemyInfo.levels?.find((level) => level.ex) : undefined);

// スコアアタックの EX の難易度を選んでいるか（EX は OD5 まで、グレードと予測スコアが EX 用になる）
export const isScoreAttackEx = (enemyInfo, levelNo) =>
    enemyInfo?.enemy_class === ENEMY_CLASS.SCORE_ATTACK && !!getEnemyLevel(enemyInfo, levelNo)?.ex;

// マスタの敵に難易度の値（防御値、DP・HP、破壊係数、破壊率上限）を当てはめた敵情報（マスタの行は書き換えない）。
// 難易度に値がない項目はマスタの値のまま
export const applyEnemyLevel = (master, level) => ({
    ...master,
    enemy_stat: level.enemy_stat,
    gauges: level.gauges ?? master.gauges,
    destruction: level.destruction ?? master.destruction,
    destruction_limit: level.destruction_limit ?? master.destruction_limit,
});

// 2026-12 にスコアタEX（enemy_class 16）を、スコアアタックの EX の難易度にまとめた。
// 旧スコアタEX の n 番目は #(99 + n) の回。保存データの敵を、今の敵（と EX）に読み替える（ないときは null）
export const convertOldScoreAttackEx = (enemyClass, enemySelect) => {
    if (Number(enemyClass) !== 16) return null;
    const enemy = enemyList.find((e) => e.enemy_class === ENEMY_CLASS.SCORE_ATTACK && e.sub_no === 99 + Number(enemySelect));
    return enemy && getScoreAttackExLevel(enemy) ? { enemyClass: enemy.enemy_class, enemySelect: enemy.enemy_class_no } : null;
};

// 敵ステータス更新
export function updateEnemyStatus(enemyClassNo, enemyInfo) {
    const enemyClass = 99;
    let filteredEnemy = enemyList.filter((obj) => obj.enemy_class === enemyClass && obj.enemy_class_no === enemyClassNo);
    let index = enemyList.findIndex((obj) => obj === filteredEnemy[0]);
    Object.assign(enemyList[index], enemyInfo);
}

// 2026-12 より前の保存データ（DP を max_dp にカンマ区切りで、HP を max_hp に持つ）を、
// マスタと同じ並びのゲージ（gauges: 削る順の { kind, value }）にする。
// max_dp は右から削る順で、欄の位置はマスタの max_dp と同じ（左端が最後に削る DP）。
// 欄が足りないものや数字でない欄（マスタの不具合で「1E+23」などになったもの）は、マスタの値にする
const convertOldGauges = (saved, masterGauges) => {
    const savedDp = String(saved.max_dp ?? "").split(",");
    const dpCount = masterGauges.filter((gauge) => gauge.kind === GAUGE_KIND.DP).length;
    let dpNo = 0;
    return masterGauges.map((gauge) => {
        const value = gauge.kind === GAUGE_KIND.DP ? savedDp[dpCount - 1 - dpNo++] : saved.max_hp;
        return /^\d+$/.test(String(value)) ? { ...gauge, value: Number(value) } : { ...gauge };
    });
};

// 保存済みの自由入力敵をマスタに反映する（初期データを作る前に呼ぶ）
export function loadSavedFreeEnemies() {
    for (let i = 1; i <= 10; i++) { // 自由入力の敵の番号（enemy_class_no）は 1～10
        const freeEnemy = localStorage.getItem("free_enemy_" + i);
        if (freeEnemy !== null) {
            try {
                const { max_dp, max_hp, ...saved } = JSON.parse(freeEnemy);
                const master = enemyList.find((obj) => obj.enemy_class === 99 && obj.enemy_class_no === i);
                const gauges = Array.isArray(saved.gauges) ? saved.gauges : convertOldGauges({ max_dp, max_hp }, master.gauges);
                updateEnemyStatus(i, { ...saved, gauges });
            } catch (e) {
                // パースエラー時の処理
                console.error(`free_enemy_${i} の取得に失敗しました`, e);
            }
        }
    }
}
