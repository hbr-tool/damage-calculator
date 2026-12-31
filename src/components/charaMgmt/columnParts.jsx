// 称号バッジと潜在領域の表で共通の、列の部品
import { useEffect, useRef } from "react";
import { createTextColumn, keyColumn } from "react-datasheet-grid";

/** 値の変換 */
const normalize = (value) => String(value ?? "").normalize("NFKC").trim();

// 数値の列。桁区切りと全角も受け付ける。数値にできない入力は、そのまま残して赤く表示する
const toNumber = (value) => {
    const text = normalize(value);
    const number = Number(text.replace(/,/g, ""));
    return text === "" || Number.isNaN(number) ? text : number;
};
const isInvalidNumber = (value) => normalize(value) !== "" && Number.isNaN(Number(value));

const withComma = (value) =>
    normalize(value) === "" || isInvalidNumber(value) ? String(value ?? "") : Number(value).toLocaleString("ja-JP");

/** 達成度の色。steps は [しきい値, 段階] を大きい順に並べたもの */
export const achievementClass = (value, steps) => {
    const step = steps?.find(([threshold]) => value >= threshold);
    return step ? `mgmt-achievement${step[1]}` : "";
};

/** 見出し。画面と画像（logic/exportImage.js）の両方で使うので、内容はデータで持つ
    - lines: 見出しの文字（1 行ずつ）
    - group: { label, index, count }。2 段の見出しの上の段。同じ label の列が count 個並ぶうちの index 番目
    - image / imageSize: 文字の代わりに出す画像と、その大きさの上限
    - tooltip: マウスを乗せたときの説明。これがある 2 段の見出しは、文字を縦書きにする（潜在領域） */
const Heading = ({ heading: { lines = [], group, image, imageSize, tooltip }, width }) => {
    const spans = lines.map((line) => <span key={line}>{line}</span>);
    if (!group) {
        return <div className="mgmt-title">{spans}</div>;
    }
    const content = image
        ? <img src={image} alt={tooltip ?? ""} style={{ maxWidth: imageSize, maxHeight: imageSize }} /> : spans;
    // react-datasheet-grid には列をまたぐ見出しがなく、画面の外の列は描かれないので、各列がグループ名の
    // 「自分の幅の分」だけを切り取って描き、並べると 1 つの見出しに見えるようにする
    return (
        <div className={classNames("mgmt-group", group.index === 0 && "mgmt-group-first")}>
            <div className="mgmt-group-top">
                <span style={{ width: width * group.count, left: -width * group.index }}>{group.label}</span>
            </div>
            <div className="mgmt-group-bottom">
                {tooltip ? <div className="mgmt-potential" title={tooltip}>{content}</div> : content}
            </div>
        </div>
    );
};

/** 列の部品。getText は、画像に描く文字 */
// 幅は伸び縮みさせない（2 段の見出しは、列の幅が決まっている前提で描く）
const fixedWidth = (width) => ({ basis: width, grow: 0, shrink: 0, minWidth: width });
const withHeading = (heading, width) => ({
    heading, title: <Heading heading={heading} width={width} />, ...fixedWidth(width),
});
const classNames = (...names) => names.filter(Boolean).join(" ");

export const valueColumn = (key, heading, width, { numeric, comma, steps, line } = {}) => {
    const parse = numeric ? toNumber : normalize;
    return {
        ...keyColumn(key, createTextColumn({
            continuousUpdates: false,
            deletedValue: "",
            parseUserInput: parse,
            parsePastedValue: parse,
            ...(comma && { formatBlurredInput: withComma }),
        })),
        ...withHeading(heading, width),
        getText: (row) => (comma ? withComma(row[key]) : String(row[key] ?? "")),
        headerClassName: line && "mgmt-line",
        cellClassName: ({ rowData }) => classNames(
            line && "mgmt-line",
            achievementClass(rowData[key], steps),
            numeric && isInvalidNumber(rowData[key]) && "mgmt-invalid",
        ),
    };
};

// 0〜max の整数だけの列。当てはまらない入力や貼り付けは受け付けず、元の値のままにする（空にはできる）
export const integerColumn = (key, heading, width, { max, line }) => {
    // 受け付けないときは undefined
    const parse = (value) => {
        const text = normalize(value);
        if (text === "") {
            return "";
        }
        return /^\d+$/.test(text) && Number(text) <= max ? Number(text) : undefined;
    };
    const base = createTextColumn({ continuousUpdates: false, deletedValue: "", parseUserInput: parse });
    const TextComponent = base.component;
    return {
        ...keyColumn(key, {
            ...base,
            component: (props) => (
                <TextComponent {...props} setRowData={(value) => value !== undefined && props.setRowData(value)} />
            ),
            pasteValue: ({ rowData, value }) => parse(value) ?? rowData,
        }),
        ...withHeading(heading, width),
        getText: (row) => String(row[key] ?? ""),
        headerClassName: line && "mgmt-line",
        cellClassName: () => classNames(line && "mgmt-line"),
    };
};

// 表示だけの列（コピーはできる）
export const readOnlyColumn = (id, heading, width, getValue, { className, getClassName } = {}) => ({
    id,
    ...withHeading(heading, width),
    getText: (row) => String(getValue(row)),
    disabled: true,
    headerClassName: className,
    component: ({ rowData }) => <span className="mgmt-text">{getValue(rowData)}</span>,
    copyValue: ({ rowData }) => getValue(rowData),
    cellClassName: ({ rowData }) => classNames(className, getClassName?.(rowData)),
});

/** 選んで入力する列。choices は選択肢の文字の配列。
    選んだセルをもう一度クリックするか Enter で、空 → 1 つ目 → 2 つ目 … → 空 と切り替える。
    保存する値は選択肢の番号（"1" から。空は "0"）で、そのまま入力のキーにもなる */
export const CHECK = ["○"];

// 貼り付けた文字や保存されている値を、選択肢の番号にする。当てはまらないものは 0
const toChoice = (value, choices) => {
    const text = normalize(value).replace(/[〇◯]/, "○");
    const index = choices.indexOf(text);
    if (index >= 0) {
        return index + 1;
    }
    return /^\d$/.test(text) && Number(text) <= choices.length ? Number(text) : 0;
};

// 編集を始めたキー（クリックなら null）。編集に入ったあとの部品からは、どのキーだったか分からないため記録しておく
let startKey = null;
export const handleStartKey = (event) => {
    if (!event.isTrusted) {
        return;
    }
    startKey = null;
    if (event.type !== "keydown") {
        return;
    }
    startKey = event.key;
    // 日本語入力がオンのとき、key は "Process" になり、表は数字のキーで入力を始めない。
    // 入力中でなければ、代わりに F2（入力の開始）を送る。押した数字は、続けて入力欄に入る
    const digit = event.key === "Process" && event.code.match(/^(?:Digit|Numpad)(\d)$/)?.[1];
    if (digit) {
        startKey = digit;
        if (!document.activeElement?.matches("input, textarea, select")) {
            document.dispatchEvent(new KeyboardEvent("keydown", { key: "F2", code: "F2" }));
        }
    }
};

const ChoiceCell = ({ rowData, columnData: { key, choices }, focus, setRowData, stopEditing }) => {
    const wasFocused = useRef(false);
    const current = toChoice(rowData[key], choices);
    useEffect(() => {
        if (focus && !wasFocused.current) {
            const typed = normalize(startKey);
            // 文字のキーは、選択肢の番号だけを受け付ける
            const next = typed.length !== 1 ? (current + 1) % (choices.length + 1)
                : /\d/.test(typed) && Number(typed) <= choices.length ? Number(typed) : current;
            if (next !== current) {
                setRowData({ ...rowData, [key]: String(next) });
            }
            stopEditing({ nextRow: false });
        }
        wasFocused.current = focus;
    }, [focus, rowData, key, choices, current, setRowData, stopEditing]);
    return <span className="mgmt-text">{choices[current - 1] ?? ""}</span>;
};

// colors: 選択肢ごとの色の段階（達成度の色と共通）
export const choiceColumn = (key, heading, width, { choices, colors, disabledCharaId, line }) => {
    const isDisabled = (rowData) => rowData.chara_id === disabledCharaId;
    const getLabel = (rowData) => choices[toChoice(rowData[key], choices) - 1] ?? "";
    return {
        id: key,
        ...withHeading(heading, width),
        getText: (row) => (isDisabled(row) ? "×" : getLabel(row)),
        columnData: { key, choices },
        headerClassName: line && "mgmt-line",
        component: (props) =>
            isDisabled(props.rowData) ? <span className="mgmt-text">×</span> : <ChoiceCell {...props} />,
        disabled: ({ rowData }) => isDisabled(rowData),
        copyValue: ({ rowData }) => (isDisabled(rowData) ? "" : getLabel(rowData)),
        pasteValue: ({ rowData, value }) => ({ ...rowData, [key]: String(toChoice(value, choices)) }),
        deleteValue: ({ rowData }) => ({ ...rowData, [key]: "0" }),
        cellClassName: ({ rowData }) => {
            const choice = isDisabled(rowData) ? 0 : toChoice(rowData[key], choices);
            return classNames(line && "mgmt-line", choice && `mgmt-achievement${colors[choice - 1]}`);
        },
    };
};

/** 共通の列 */
export const TROOPS_WIDTH = 46;
export const NAME_WIDTH = 184;
export const troopsColumn = readOnlyColumn("troops", { lines: ["部隊"] }, TROOPS_WIDTH, (row) => row.troops);
export const nameColumn = readOnlyColumn("chara_name", { lines: ["キャラクター"] }, NAME_WIDTH,
    (row) => row.chara_name, { className: "mgmt-name" });

// 左に固定するキャラ名。画面の外の列は描かれないので、キャラ名の列そのものは固定できない。
// 先頭の余白の列（gutter）だけは必ず描かれて左端に残るので、幅 0 のまま、横にスクロールしたときだけ名前を重ねる
export const FIXED_NAME_COLUMN = {
    ...fixedWidth(0),
    title: nameColumn.title,
    component: nameColumn.component,
    headerClassName: "mgmt-fixed",
    cellClassName: "mgmt-fixed mgmt-name",
};
