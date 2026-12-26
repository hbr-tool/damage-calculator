import React, { useEffect, useMemo, useRef, useState } from "react";
import enemyList from "data/enemyList";
import { ENEMY_CLASS } from "utils/const";

// 敵の選択の 1 段目（コンテンツ）。並びは画面の表示順
export const ENEMY_CLASS_OPTIONS = [
    { value: ENEMY_CLASS.MAIN_QUEST, label: "メインクエスト" },
    { value: ENEMY_CLASS.HARD_LAYER, label: "異時層" },
    { value: ENEMY_CLASS.HARD_LAYER_EX, label: "異時層EX" },
    { value: ENEMY_CLASS.ORB_BOSS, label: "オーブボス" },
    { value: ENEMY_CLASS.EVENT, label: "イベント" },
    { value: ENEMY_CLASS.CLOCK_TOWER_NORMAL, label: "時計塔(N)" },
    { value: ENEMY_CLASS.CLOCK_TOWER_HARD, label: "時計塔(H)" },
    { value: ENEMY_CLASS.JEWEL_LABYRINTH, label: "宝珠の迷宮" },
    { value: ENEMY_CLASS.VISIONARY_SPIRAL, label: "夢幻の螺旋" },
    { value: ENEMY_CLASS.SCORE_ATTACK, label: "スコアアタック" },
    { value: ENEMY_CLASS.PRISMATIC_BATTLE, label: "プリズムバトル" },
    { value: ENEMY_CLASS.STELLAR_SWEEP_FRONT, label: "恒星掃戦線" },
    { value: ENEMY_CLASS.TIME_TRAINING, label: "時の修練場/アリーナ" },
    { value: ENEMY_CLASS.FREE_INPUT, label: "自由入力", freeInput: true },
];

// 新しいものを先に出すコンテンツ
const REVERSE_CLASS = [ENEMY_CLASS.SCORE_ATTACK, ENEMY_CLASS.EVENT];

// コンテンツの敵（表示順）
export const getClassEnemies = (enemyClass) => {
    const list = enemyList.filter((enemy) => enemy.enemy_class === Number(enemyClass));
    return REVERSE_CLASS.includes(Number(enemyClass)) ? list.reverse() : list;
};

// 一覧に出す敵の名前
export const getEnemyLabel = (enemy) => {
    switch (enemy.enemy_class) {
        case ENEMY_CLASS.SCORE_ATTACK:
            return `#${enemy.sub_no} ${enemy.enemy_name}`;
        case ENEMY_CLASS.CLOCK_TOWER_NORMAL:
        case ENEMY_CLASS.CLOCK_TOWER_HARD:
            return `(${enemy.sub_no}F) ${enemy.enemy_name}`;
        default:
            return enemy.enemy_name;
    }
};

export const getClassLabel = (enemyClass) =>
    ENEMY_CLASS_OPTIONS.find((option) => option.value === Number(enemyClass))?.label ?? "";

// 2 段目の区分（group_no）。新しいものを先に出すコンテンツでも、区分は番号順に並べる
const getGroups = (enemies) => {
    const groups = [];
    enemies.forEach((enemy) => {
        if (enemy.group_no && !groups.some((group) => group.no === enemy.group_no)) {
            groups.push({ no: enemy.group_no, name: enemy.group_name });
        }
    });
    return groups.sort((a, b) => a.no - b.no);
};

const ModalEnemySelect = ({ enemyClass, enemySelect, isFreeInput, onSelect, closeModal }) => {
    const classOptions = ENEMY_CLASS_OPTIONS.filter((option) => !option.freeInput || isFreeInput);
    const current = enemyList.find((enemy) => enemy.enemy_class === enemyClass && enemy.enemy_class_no === enemySelect);
    const [tabClass, setTabClass] = useState(enemyClass);
    const [groupNo, setGroupNo] = useState(current?.group_no ?? null);
    const [keyword, setKeyword] = useState("");
    const rootRef = useRef(null);

    // 開いたときに、選択中のコンテンツ・区分・敵が見えるようにスクロールする
    useEffect(() => {
        rootRef.current?.querySelectorAll(".is_active").forEach((element) =>
            element.scrollIntoView({ block: "nearest", inline: "center" }));
    }, []);

    const classEnemies = useMemo(() => getClassEnemies(tabClass), [tabClass]);
    const groups = useMemo(() => getGroups(classEnemies), [classEnemies]);
    // 区分が選ばれていなければ最初の区分
    const activeGroup = groups.some((group) => group.no === groupNo) ? groupNo : groups[0]?.no ?? null;

    const query = keyword.trim().toLowerCase();
    const searching = query !== "";
    const enemies = searching
        ? classOptions.flatMap((option) => getClassEnemies(option.value))
            .filter((enemy) => getEnemyLabel(enemy).toLowerCase().includes(query))
        : classEnemies.filter((enemy) => activeGroup === null || enemy.group_no === activeGroup);

    const changeClass = (value) => {
        setTabClass(value);
        setGroupNo(null);
    };

    const isCurrent = (enemy) => enemy.enemy_class === enemyClass && enemy.enemy_class_no === enemySelect;

    return (
        <div className="enemy_picker flex flex-col" ref={rootRef}>
            <div className="enemy_picker_head flex items-center">
                <div className="flex-1 text-center font-bold">敵の選択</div>
                <button type="button" className="enemy_picker_close" onClick={closeModal} aria-label="閉じる">×</button>
            </div>
            <div className="px-2 pb-2">
                <input type="search" className="enemy_picker_search w-full" placeholder="敵の名前で検索（すべてのコンテンツ）"
                    value={keyword} onChange={(e) => setKeyword(e.target.value)} />
            </div>
            <div className="flex flex-1 min-h-0 flex-col sm:flex-row">
                {/* 1 段目: スマホは横に並べたタブ、PC は左の縦の一覧 */}
                <nav className={`enemy_picker_class flex sm:flex-col ${searching ? "opacity-40" : ""}`}>
                    {classOptions.map((option) => (
                        <button type="button" key={option.value}
                            className={option.value === tabClass ? "is_active" : ""}
                            onClick={() => { setKeyword(""); changeClass(option.value); }}>
                            {option.label}
                        </button>
                    ))}
                </nav>
                <div className="flex flex-1 min-h-0 min-w-0 flex-col">
                    {/* 2 段目: 区分のあるコンテンツだけ */}
                    {!searching && groups.length > 0 &&
                        <div className="enemy_picker_group flex sm:flex-wrap" key={tabClass}>
                            {groups.map((group) => (
                                <button type="button" key={group.no}
                                    className={group.no === activeGroup ? "is_active" : ""}
                                    onClick={() => setGroupNo(group.no)}>
                                    {group.name}
                                </button>
                            ))}
                        </div>
                    }
                    <ul className="enemy_picker_list flex-1 min-h-0" key={searching ? "search" : `${tabClass}_${activeGroup}`}>
                        {enemies.map((enemy) => (
                            <li key={`${enemy.enemy_class}_${enemy.enemy_class_no}`}>
                                <button type="button" className={isCurrent(enemy) ? "is_active" : ""}
                                    onClick={() => onSelect(enemy.enemy_class, enemy.enemy_class_no)}>
                                    {searching && <span className="enemy_picker_tag">{getClassLabel(enemy.enemy_class)}</span>}
                                    {getEnemyLabel(enemy)}
                                </button>
                            </li>
                        ))}
                        {enemies.length === 0 && <li className="enemy_picker_empty">該当する敵がいません</li>}
                    </ul>
                </div>
            </div>
        </div>
    );
};

export default ModalEnemySelect;
