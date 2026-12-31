// 称号バッジの表の列
import badgeStoryHardMode from "assets/BadgeStoryHardMode";
import {
    CHECK, achievementClass, choiceColumn, nameColumn, readOnlyColumn, troopsColumn, valueColumn,} from "./columnParts";
import { getTitleRank } from "./logic/titleExp";

/** 達成度の色。[しきい値, 段階] を大きい順に並べる */
const LEVEL_STEPS = [[160, 7], [150, 6], [140, 5], [130, 4], [120, 3], [110, 2], [100, 1]];
const REIN_STEPS = [[20, 7], [15, 6], [10, 5], [5, 4], [1, 2]];
const RANK_STEPS = [[10, 7], [7, 6], [5, 5], [3, 4], [1, 2]];
const LIMIT_STEPS = [[4, 7], [3, 6], [2, 5], [1, 2]];
const ORB_STEPS = [[15, 7], [10, 6], [8, 5], [5, 4], [3, 2], [1, 1]];
const SCORE_STEPS = [[2400000, 7], [2000000, 6], [1600000, 5], [1200000, 4], [1000000, 3], [600000, 2], [400000, 1]];
const BATTLE_STEPS = [[20000, 7], [15000, 6], [10000, 5], [5000, 4], [1000, 2], [100, 1]];
const DUNGEON_STEPS = [[1000, 7], [500, 6], [250, 5], [100, 4], [50, 3], [5, 2]];
const ENCOUNTER_STEPS = [[100000, 7], [80000, 6], [60000, 5], [40000, 4], [20000, 2]];

const levelColumn = valueColumn("lv", { lines: ["Lv"] }, 48, { numeric: true, steps: LEVEL_STEPS });
const reinColumn = valueColumn("rein", { lines: ["転生", "回数"] }, 48, { numeric: true, steps: REIN_STEPS });

const LAYER_WIDTH = 34;
// 異時層。画像は assets/BadgeStoryHardMode の「BadgeStoryHardMode_○○」
const HARD_LAYERS = [
    ["deathSlag", "DeathSlug"],
    ["rotaryMoll", "RotaryMole"],
    // 蒼井えりか（chara_id 7）は対象外
    ["redCrimson", "RedCrimson", 7],
    ["filler", "Feeler"],
    ["flatHand3rd", "FlatHand"],
    ["ultimateFiller", "UltimateFeeler"],
    ["flatHand4th", "UltimateFlatHand"],
    ["dessertDendron", "DesertDendron"],
    ["skullFeather", "SkullFeatherHeadTail"],
    ["skullFeather2nd", "SkullFeatherHead2nd"],
    ["brackenKnot", "BrackenKnot"],
];

// 限界突破はコラボのキャラにはない
const isCollabo = (row) => row.chara_id > 100;
const limitBase = valueColumn("limit_count", { lines: ["限界", "突破"] }, 48, { steps: LIMIT_STEPS });
const LimitComponent = limitBase.component;
const limitColumn = {
    ...limitBase,
    getText: (row) => (isCollabo(row) ? "-" : limitBase.getText(row)),
    disabled: ({ rowData }) => isCollabo(rowData),
    component: (props) =>
        isCollabo(props.rowData) ? <span className="mgmt-text">-</span> : <LimitComponent {...props} />,
    cellClassName: (props) => (isCollabo(props.rowData) ? "" : limitBase.cellClassName(props)),
};

// 縦の二重線（line）は、計算で出る値（NEXT EXP まで）と異時層の前だけに引く
export const BADGE_COLUMNS = [
    troopsColumn,
    nameColumn,
    readOnlyColumn("title_rank", { lines: ["称号", "ランク"] }, 52, (row) => getTitleRank(row).rank,
        { getClassName: (row) => achievementClass(getTitleRank(row).rank, RANK_STEPS) }),
    readOnlyColumn("next_rank", { lines: ["NEXT", "EXP"] }, 56, (row) => getTitleRank(row).nextExp,
        { className: "mgmt-line" }),
    levelColumn,
    limitColumn,
    reinColumn,
    valueColumn("orb_count", { lines: ["オーブ", "取得"] }, 52, { numeric: true, steps: ORB_STEPS }),
    valueColumn("score_attack", { lines: ["スコア", "アタック"] }, 88,
        { numeric: true, comma: true, steps: SCORE_STEPS }),
    valueColumn("battle_count", { lines: ["戦闘", "回数"] }, 68,
        { numeric: true, comma: true, steps: BATTLE_STEPS }),
    valueColumn("dungeon_count", { lines: ["ダン", "ジョン"] }, 56, { steps: DUNGEON_STEPS }),
    valueColumn("encounter_battle", { lines: ["セラフ", "遭遇戦"] }, 76,
        { numeric: true, comma: true, steps: ENCOUNTER_STEPS, line: true }),
    ...HARD_LAYERS.map(([key, image, disabledCharaId], i) => choiceColumn(
        key,
        {
            group: { label: "異時層", index: i, count: HARD_LAYERS.length },
            image: badgeStoryHardMode[`BadgeStoryHardMode_${image}`],
        },
        LAYER_WIDTH,
        { choices: CHECK, colors: [7], disabledCharaId },
    )),
];
