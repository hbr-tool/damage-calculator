import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { DynamicDataSheetGrid } from "react-datasheet-grid";
import { useLocation, useNavigate } from "react-router-dom";
import { getDownloadFileName } from "utils/common";
import "react-datasheet-grid/dist/style.css";
import "assets/styles/charaMgmt.css";
import { BADGE_COLUMNS } from "./badgeColumns";
import { FIXED_NAME_COLUMN, NAME_WIDTH, TROOPS_WIDTH, handleStartKey } from "./columnParts";
import { createTableImage } from "./logic/exportImage";
import { loadRows, parseRows, saveRows, serializeRows } from "./logic/saveData";
import { POTENTIAL_COLUMNS } from "./potentialColumns";

// 指で操作する端末（スマホなど）では、隣の行を押し間違えないように高くする
const ROW_HEIGHT = window.matchMedia("(pointer: coarse)").matches ? 24 : 20;
const MIN_GRID_HEIGHT = 300;
const HISTORY_LIMIT = 100;

/** 表の種類。先頭は、URL が /management だけのとき（と、知らない URL のとき）の表 */
const createView = (url, label, imageName, columns, headerHeight) => ({
    url, label, imageName, columns, headerHeight, width: columns.reduce((total, column) => total + column.basis, 0),
});
const VIEWS = [
    createView("/management", "称号バッジ", "chara_badge", BADGE_COLUMNS, 44),
    createView("/management/potential", "潜在領域", "chara_potential", POTENTIAL_COLUMNS, 70),
];

const downloadBlob = (blob, fileName) => {
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = fileName;
    link.click();
    URL.revokeObjectURL(url);
};

const isSameRow = (a, b) => {
    const keys = new Set([...Object.keys(a), ...Object.keys(b)]);
    return [...keys].every((key) => a[key] === b[key]);
};

const CharaMgmt = () => {
    const [rows, setRows] = useState(loadRows);
    const navigate = useNavigate();
    const { pathname } = useLocation();
    const urlView = VIEWS.find((item) => item.url === pathname) ?? VIEWS[0];
    const [view, setView] = useState(urlView);
    const rowsRef = useRef(rows);
    const history = useRef({ undo: [], redo: [] });
    const fileRef = useRef(null);
    const gridRef = useRef(null);
    const sheetRef = useRef(null);

    const applyRows = useCallback((next) => {
        rowsRef.current = next;
        setRows(next);
        saveRows(next);
    }, []);

    const commit = useCallback((next) => {
        const { undo } = history.current;
        undo.push(rowsRef.current);
        if (undo.length > HISTORY_LIMIT) {
            undo.shift();
        }
        history.current.redo = [];
        applyRows(next);
    }, [applyRows]);

    // ○ の列などは、値が変わらなくても通知してくる。その分は履歴に残さない
    const handleChange = useCallback((next) => {
        if (next.some((row, i) => !isSameRow(row, rowsRef.current[i]))) {
            commit(next);
        }
    }, [commit]);

    useEffect(() => {
        // Ctrl+Z で戻し、Ctrl+Y / Ctrl+Shift+Z でやり直す。セルの入力中はブラウザの動作に任せる
        const handleKeyDown = (event) => {
            if (!(event.ctrlKey || event.metaKey) || event.altKey
                || document.activeElement?.matches("input:not([type=radio]):not([type=button]), textarea, select")) {
                return;
            }
            const key = event.key.toLowerCase();
            const isRedo = key === "y" || (key === "z" && event.shiftKey);
            if (!isRedo && key !== "z") {
                return;
            }
            event.preventDefault();
            const { undo, redo } = history.current;
            const [from, to] = isRedo ? [redo, undo] : [undo, redo];
            if (from.length > 0) {
                to.push(rowsRef.current);
                applyRows(from.pop());
            }
        };
        document.addEventListener("keydown", handleKeyDown);
        // 表が document で受け取るより先に処理する
        window.addEventListener("keydown", handleStartKey, true);
        window.addEventListener("mousedown", handleStartKey, true);
        return () => {
            document.removeEventListener("keydown", handleKeyDown);
            window.removeEventListener("keydown", handleStartKey, true);
            window.removeEventListener("mousedown", handleStartKey, true);
        };
    }, [applyRows]);

    const exportFile = () =>
        downloadBlob(new Blob([serializeRows(rows)], { type: "text/plain" }), "character_management.sav");

    // 表示中の表を、全員分の画像にする
    const exportImage = async () => {
        try {
            const blob = await createTableImage(view, rowsRef.current, gridRef.current);
            downloadBlob(blob, getDownloadFileName(view.imageName, "png"));
        } catch (error) {
            console.error("画像生成に失敗しました", error);
            alert("画像生成に失敗しました");
        }
    };

    const importFile = async (event) => {
        const input = event.target;
        const file = input.files[0];
        if (!file) {
            return;
        }
        try {
            commit(parseRows(await file.text(), rowsRef.current));
        } catch {
            alert("ファイルを読み込めませんでした。データ出力で保存したファイルを選んでください。");
        }
        // 同じファイルを続けて選べるようにする
        input.value = "";
    };

    // 表は作り直さずに列だけを替える（作り直すと、列の幅が決まるまで表が消える）。
    // 列の数が変わるので、選択中のセルも同時に外す。縦の位置は残し、同じキャラを続けて見られるようにする
    const showView = useCallback((next) => {
        sheetRef.current.setActiveCell(null);
        gridRef.current.querySelector(".dsg-container").scrollLeft = 0;
        setView(next);
    }, []);
    // メニューやブラウザの「戻る」で URL が変わったとき
    useLayoutEffect(() => showView(urlView), [urlView, showView]);
    // 画面で切り替えたとき。URL の変更は少し遅れて反映されるので、先に表を替える
    const selectView = (next) => {
        showView(next);
        navigate(next.url, { replace: true });
    };

    // 部隊の最後の行に二重線を引く
    const rowClassName = useCallback(
        ({ rowData, rowIndex }) => (rows[rowIndex + 1]?.troops !== rowData.troops ? "mgmt-troops-end" : ""),
        [rows],
    );

    // 部隊の先頭の行を、見出しのすぐ下に出す
    const troops = [...new Set(rows.map((row) => row.troops))];
    const scrollToTroops = (name) => {
        gridRef.current.querySelector(".dsg-container")
            .scrollTo({ top: rows.findIndex((row) => row.troops === name) * ROW_HEIGHT });
    };

    // キャラ名の列が左端に来たら、固定のキャラ名を出す
    const handleScroll = useCallback(({ currentTarget }) => {
        gridRef.current.classList.toggle("mgmt-name-fixed", currentTarget.scrollLeft > TROOPS_WIDTH);
    }, []);
    // 固定のキャラ名を押しても、下に隠れているセルを選ばない（選択は外す）
    const handleMouseDown = (event) => {
        if (event.target.closest(".mgmt-fixed")) {
            event.stopPropagation();
            sheetRef.current.setActiveCell(null);
        }
    };
    // 矢印キーで左へ動いたとき、表は選んだセルを左端に合わせるので、固定のキャラ名に隠れない位置まで戻す
    const handleSelectionChange = useCallback(({ selection }) => {
        const active = sheetRef.current?.activeCell;
        if (!selection || !active) {
            return;
        }
        // 範囲選択では、動かしているほうの端
        const col = selection.min.col === active.col ? selection.max.col : selection.min.col;
        const left = view.columns.slice(0, col).reduce((total, column) => total + column.basis, 0);
        const container = gridRef.current.querySelector(".dsg-container");
        if (left >= TROOPS_WIDTH + NAME_WIDTH && left < container.scrollLeft + NAME_WIDTH) {
            container.scrollLeft = left - NAME_WIDTH;
        }
    }, [view]);

    // 見出しを残してスクロールできるように、表の高さは画面に収める（下に .mgmt-page の余白の分を空ける）
    const [gridHeight, setGridHeight] = useState(MIN_GRID_HEIGHT);
    useLayoutEffect(() => {
        const updateHeight = () => {
            const top = gridRef.current.getBoundingClientRect().top + window.scrollY;
            setGridHeight(Math.max(MIN_GRID_HEIGHT, Math.floor(window.innerHeight - top - 8)));
        };
        updateHeight();
        window.addEventListener("resize", updateHeight);
        return () => window.removeEventListener("resize", updateHeight);
    }, []);

    return (
        <div className="mgmt-page">
            <div className="mgmt-toolbar">
                <div className="mgmt-views" role="radiogroup" aria-label="表の種類">
                    {VIEWS.map((item) => (
                        <label key={item.url}>
                            <input type="radio" name="mgmt_view" checked={view === item} onChange={() => selectView(item)} />
                            {item.label}
                        </label>
                    ))}
                </div>
                <div className="mgmt-troops" role="group" aria-label="部隊へ移動">
                    {troops.map((name) => (
                        <button type="button" key={name} onClick={() => scrollToTroops(name)}>{name}</button>
                    ))}
                </div>
                <div className="mgmt-buttons">
                    <input type="button" value="画像として保存" onClick={exportImage} />
                    <input type="button" value="データ出力" onClick={exportFile} />
                    <input type="button" value="データ読込" onClick={() => fileRef.current.click()} />
                    <input type="file" accept=".sav" ref={fileRef} onChange={importFile} hidden />
                </div>
            </div>
            {/* 枠線の 2px を足す */}
            <div className="mgmt-grid" ref={gridRef} onMouseDown={handleMouseDown}
                style={{ width: view.width + 2, "--mgmt-name-width": `${NAME_WIDTH}px` }}>
                <DynamicDataSheetGrid
                    ref={sheetRef}
                    value={rows}
                    onChange={handleChange}
                    columns={view.columns}
                    rowHeight={ROW_HEIGHT}
                    headerRowHeight={view.headerHeight}
                    height={gridHeight}
                    gutterColumn={FIXED_NAME_COLUMN}
                    onScroll={handleScroll}
                    onSelectionChange={handleSelectionChange}
                    lockRows
                    disableSmartDelete
                    rowClassName={rowClassName}
                />
            </div>
        </div>
    );
};

export default CharaMgmt;
