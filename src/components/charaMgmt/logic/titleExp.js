// 称号ランクの経験値。項目ごとに [しきい値, 加算する経験値] を並べ、値がしきい値以上のものをすべて足す。
// ヘブバンのキャラ
const TITLE_EXP = {
    lv: [[100, 50], [110, 50], [120, 100], [130, 200], [140, 300], [150, 500], [160, 1000]],
    limit_count: [[1, 200], [2, 200], [3, 300], [4, 300]],
    rein: [[1, 100], [5, 250], [10, 500], [15, 500], [20, 500]],
    orb_count: [[1, 100], [3, 250], [5, 500], [8, 500], [10, 500], [15, 1000]],
    score_attack: [[100000, 50], [200000, 50], [400000, 100], [600000, 200], [800000, 500], [1000000, 1000], [1200000, 1500], [1400000, 2000], [1600000, 2500], [1800000, 3000], [2000000, 3500], [2200000, 4000], [2400000, 4500]],
    battle_count: [[10, 50], [100, 100], [1000, 500], [5000, 1000], [10000, 2000], [15000, 2500], [20000, 3000]],
    dungeon_count: [[5, 50], [50, 100], [100, 500], [250, 1000], [500, 2000], [750, 2500], [1000, 3000]],
    encounter_battle: [[10000, 50], [20000, 50], [40000, 100], [60000, 200], [80000, 500], [100000, 1000]],
    deathSlag: [[1, 100]],
    rotaryMoll: [[1, 200]],
    redCrimson: [[1, 200]],
    filler: [[1, 300]],
    flatHand3rd: [[1, 300]],
    ultimateFiller: [[1, 500]],
    flatHand4th: [[1, 500]],
    dessertDendron: [[1, 1000]],
    skullFeather: [[1, 1000]],
    skullFeather2nd: [[1, 1000]],
    brackenKnot: [[1, 1500]],
};

// コラボのキャラ（chara_id が 100 以上）
const TITLE_EXP_COLLABO = {
    lv: [[100, 100], [110, 100], [120, 300], [130, 500]],
    rein: [[1, 200], [5, 300], [10, 500], [15, 500], [20, 500]],
    orb_count: [[1, 200], [3, 300], [5, 500], [8, 500], [10, 500], [15, 1000]],
    score_attack: [[100000, 100], [200000, 100], [400000, 200], [600000, 300], [800000, 500], [1000000, 1000], [1200000, 1500], [1400000, 2000], [1600000, 2500], [1800000, 3000], [2000000, 3500], [2200000, 4000], [2400000, 4500]],
    battle_count: [[10, 100], [100, 200], [1000, 500], [5000, 1000], [10000, 2000], [15000, 2500], [20000, 3000]],
    dungeon_count: [[5, 100], [50, 200], [100, 500], [250, 1000], [500, 2000], [750, 2500], [1000, 3000]],
    encounter_battle: [[10000, 50], [20000, 50], [40000, 100], [60000, 200], [80000, 500], [100000, 1000]],
    deathSlag: [[1, 200]],
    rotaryMoll: [[1, 300]],
    redCrimson: [[1, 300]],
    filler: [[1, 500]],
    flatHand3rd: [[1, 500]],
    ultimateFiller: [[1, 800]],
    flatHand4th: [[1, 800]],
    dessertDendron: [[1, 1000]],
    skullFeather: [[1, 1000]],
    skullFeather2nd: [[1, 1000]],
    brackenKnot: [[1, 1500]],
};

const MAX_RANK = 15;
// ランク n から n + 1 に上がるのに必要な経験値は n * 500
const RANK_EXP = 500;

export function getTitleExp(row) {
    const table = Number(row.chara_id) < 100 ? TITLE_EXP : TITLE_EXP_COLLABO;
    let exp = 0;
    for (const [key, steps] of Object.entries(table)) {
        for (const [threshold, add] of steps) {
            if (row[key] >= threshold) {
                exp += add;
            }
        }
    }
    return exp;
}

// 称号ランクと、次のランクまでに必要な経験値（最大ランクでは 0）
export function getTitleRank(row) {
    let exp = getTitleExp(row);
    let rank = 1;
    while (rank < MAX_RANK && exp >= rank * RANK_EXP) {
        exp -= rank * RANK_EXP;
        rank++;
    }
    return { rank, nextExp: rank < MAX_RANK ? rank * RANK_EXP - exp : 0 };
}
