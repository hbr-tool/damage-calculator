import charaData from "data/charaData";
import styleList from "data/styleList";
import { compressString, decompressString } from "utils/common";
import { POTENTIAL_KEYS, POTENTIAL_LEVEL_KEY, isPotentialLevel, loadPotential, savePotential } from "utils/potential";

// 保存データは、行の配列を JSON にして圧縮したもの。
// 潜在領域だけは、ほかの画面でも使うので、utils/potential.js の形式で別に保存する。
// 書き出すファイル（.sav）は 1 つで、行に潜在領域の項目も入れる。
// 以前の静的ページ（Handsontable 版）と同じキー・同じ形式で、そのまま読める。
// 画面に出していない基本情報（skill、generate、Exo_R など）も入っているので、消さずに残す
const DATA_KEY = "mgmt_json_data";

// 一覧に出すキャラ。スタイルがまだないキャラ（未実装）は出さない
const STYLE_CHARA_IDS = new Set(styleList.map((style) => style.chara_id));
const CHARA_LIST = charaData.filter((chara) => chara.chara_id < 500 && STYLE_CHARA_IDS.has(chara.chara_id));

// 保存されている行を、今のキャラの一覧に重ねる（保存データにないキャラは初期値）
function mergeCharaData(savedRows) {
    return CHARA_LIST.map((chara) => {
        const saved = savedRows.find((row) => row.chara_id === chara.chara_id);
        return saved ? { ...chara, ...saved } : { ...chara, lv: 120, rein: 0 };
    });
}

/** 潜在領域。表の行では、能力ごとの項目に "1"〜"3"（空は "0"）、潜在力Lv は数値（空は ""）で持つ */
export const potentialField = (key) => `potential_${key}`;
const LEVEL_FIELD = potentialField(POTENTIAL_LEVEL_KEY);
const POTENTIAL_FIELDS = [...POTENTIAL_KEYS.map(potentialField), LEVEL_FIELD];

const toLevel = (value) => (isPotentialLevel(value) ? value : "");

// getValue(row, key) の値を、行の潜在領域の項目に入れる
const fillPotential = (rows, getValue) => rows.map((row) => ({
    ...row,
    ...Object.fromEntries(POTENTIAL_KEYS.map((key) => [potentialField(key), String(getValue(row, key) ?? 0)])),
    [LEVEL_FIELD]: toLevel(getValue(row, POTENTIAL_LEVEL_KEY)),
}));

function toPotential(rows) {
    const saved = rows.map((row) => [
        row.chara_id,
        {
            ...Object.fromEntries(POTENTIAL_KEYS
                .map((key) => [key, Number(row[potentialField(key)])])
                .filter(([, value]) => value >= 1 && value <= 3)),
            ...(isPotentialLevel(row[LEVEL_FIELD]) && { [POTENTIAL_LEVEL_KEY]: row[LEVEL_FIELD] }),
        },
    ]);
    return Object.fromEntries(saved.filter(([, potential]) => Object.keys(potential).length > 0));
}

const removePotential = (rows) => rows.map((row) =>
    Object.fromEntries(Object.entries(row).filter(([field]) => !POTENTIAL_FIELDS.includes(field))));

/** 読み書き */
export function serializeRows(rows) {
    return compressString(JSON.stringify(rows));
}

function readRows(text) {
    const rows = JSON.parse(decompressString(text.trim()));
    if (!Array.isArray(rows)) {
        throw new Error("キャラ管理の保存データではありません");
    }
    return rows;
}

// 書き出したファイルの中身を行の配列に戻す。形式が違うときは例外を投げる。
// 潜在領域や潜在力Lv の項目が入っていない以前のファイルなら、その項目は今の値（currentRows）を残す
export function parseRows(text, currentRows) {
    const saved = readRows(text);
    const current = new Map(currentRows.map((row) => [row.chara_id, row]));
    const savedFields = new Set(saved.flatMap((row) => Object.keys(row)));
    return fillPotential(mergeCharaData(saved), (row, key) => {
        const field = potentialField(key);
        return (savedFields.has(field) ? row : current.get(row.chara_id))?.[field];
    });
}

export function loadRows() {
    const saved = localStorage.getItem(DATA_KEY);
    const rows = mergeCharaData(saved ? readRows(saved) : []);
    const potential = loadPotential();
    // 潜在領域の保存がなければ、行に入っている値を使う
    return fillPotential(rows, (row, key) =>
        (potential ? potential[row.chara_id]?.[key] : row[potentialField(key)]));
}

export function saveRows(rows) {
    savePotential(toPotential(rows));
    localStorage.setItem(DATA_KEY, serializeRows(removePotential(rows)));
}
