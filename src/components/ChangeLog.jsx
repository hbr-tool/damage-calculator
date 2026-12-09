import React, { useEffect, useState } from 'react';
import changeLog from 'data/changeLog';

// 更新履歴の表示（トップの一覧、各画面のヘッダーから開く一覧）と、NEW の印の判定

// 画面の名前（ヘッダーから開く一覧の見出しに使う）
export const PAGE_NAMES = {
    damage: "ダメージ計算ツール",
    simulator: "SP/ODシミュレータ",
    checker: "スタイル所持率チェッカー",
    artslist: "アーツデッキ画像生成",
    management: "キャラ管理ツール",
};

// URL のパス（HashRouter の /damage など）から画面を決める。更新履歴を出さない画面は null
export const getPageKey = (pathname) => {
    const key = pathname.replace(/^\//, "").split("/")[0];
    return PAGE_NAMES[key] ? key : null;
};

// NEW を付けるのは、まだ見ていない履歴のうち、この日数以内のもの
// （初めて開いた人に、昔の履歴まで NEW と出さないため）
const NEW_DAYS = 30;

// 画面ごとの履歴（その画面と、全画面の分）。新しい順
export const getEntries = (page) =>
    changeLog.filter(entry => !page || entry.pages.includes(page) || entry.pages.includes("all"))
        .sort((a, b) => b.id - a.id);

const latestId = (entries) => entries.reduce((max, entry) => Math.max(max, entry.id), 0);

export const isNewEntry = (entry, seenId) =>
    entry.id > seenId && Date.now() - Date.parse(entry.date) < NEW_DAYS * 24 * 60 * 60 * 1000;

// 既読の位置（見た履歴の最大の id）を端末に記録する。storageKey は画面ごと
const readSeenId = (storageKey) => Number(localStorage.getItem(storageKey)) || 0;
const writeSeenId = (storageKey, entries) => localStorage.setItem(storageKey, String(latestId(entries)));

export const NewBadge = () => <span className="new_badge">NEW</span>;

// 履歴の一覧。seenId より新しいものに NEW を付ける
export const ChangeLogList = ({ entries, seenId }) => (
    <ul className="change_log_list">
        {entries.map(entry => (
            <li key={entry.id}>
                <span className="change_log_date">{entry.date.replace(/-/g, "/")}</span>
                {isNewEntry(entry, seenId) && <NewBadge />}
                <span className="change_log_text">{entry.text}</span>
            </li>
        ))}
    </ul>
);

// ヘッダーから開く、その画面の更新履歴。hasNew は NEW の印を出すかどうか、open は一覧を開く関数
export const usePageChangeLog = (page) => {
    const storageKey = `changelog_seen_${page}`;
    const entries = page ? getEntries(page) : [];
    const [seenId, setSeenId] = useState(() => (page ? readSeenId(storageKey) : 0));
    // 一覧を開いている間は、開く前の既読の位置で NEW を付ける
    const [openedSeenId, setOpenedSeenId] = useState(null);

    const hasNew = entries.some(entry => isNewEntry(entry, seenId));
    const open = () => {
        setOpenedSeenId(seenId);
        writeSeenId(storageKey, entries);
        setSeenId(latestId(entries));
    };
    const close = () => setOpenedSeenId(null);
    return { entries, hasNew, isOpen: openedSeenId !== null, openedSeenId, open, close };
};

// 画面ごとの更新履歴の一覧（ヘッダーから開く）
export const ChangeLogModal = ({ title, entries, seenId, onClose }) => {
    // Esc で閉じる
    useEffect(() => {
        const onKeyDown = (e) => { if (e.key === "Escape") onClose(); };
        document.addEventListener("keydown", onKeyDown);
        return () => document.removeEventListener("keydown", onKeyDown);
    }, [onClose]);

    return (
        <div className="change_log_overlay" onClick={onClose}>
            <div className="change_log_modal" role="dialog" aria-modal="true" aria-labelledby="change_log_title"
                onClick={(e) => e.stopPropagation()}>
                <div className="flex items-start">
                    <h2 id="change_log_title" className="text-lg font-bold">{title}</h2>
                    <button type="button" className="change_log_close" aria-label="閉じる" autoFocus onClick={onClose}>×</button>
                </div>
                {entries.length > 0
                    ? <ChangeLogList entries={entries} seenId={seenId} />
                    : <p>更新履歴はまだありません。</p>}
            </div>
        </div>
    );
};

// トップの更新履歴（全画面分）。最初は新しいものを数件だけ出し、「もっと見る」で全件
const INDEX_COUNT = 5;
const INDEX_STORAGE_KEY = "changelog_seen_index";

const ALL_ENTRIES = getEntries(null);

export const IndexChangeLog = () => {
    const entries = ALL_ENTRIES;
    // 表示している間は、開いたときの既読の位置で NEW を付ける（見たことは、表示したら記録する）
    const [seenId] = useState(() => readSeenId(INDEX_STORAGE_KEY));
    const [showAll, setShowAll] = useState(false);
    useEffect(() => {
        writeSeenId(INDEX_STORAGE_KEY, ALL_ENTRIES);
    }, []);

    const shown = showAll ? entries : entries.slice(0, INDEX_COUNT);
    // 画面名を前に付ける（全画面分なので、どの画面の変更か分かるように）
    const withPageName = shown.map(entry => {
        const names = entry.pages.includes("all") ? "全画面"
            : entry.pages.map(page => page === "index" ? "トップ" : PAGE_NAMES[page]).join("・");
        return { ...entry, text: `【${names}】${entry.text}` };
    });
    return (
        <section>
            <h2 className="text-2xl font-bold mt-2">更新履歴</h2>
            <ChangeLogList entries={withPageName} seenId={seenId} />
            {entries.length > INDEX_COUNT &&
                <button type="button" className="change_log_more" onClick={() => setShowAll(!showAll)}>
                    {showAll ? "閉じる" : `もっと見る（全 ${entries.length} 件）`}
                </button>
            }
        </section>
    );
};
