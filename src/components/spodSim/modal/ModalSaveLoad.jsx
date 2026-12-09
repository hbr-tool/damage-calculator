import React, { useMemo, useState } from "react";
import { getDownloadFileName } from "utils/common";
import { createSaveData, createShareUrl, parseSaveData, stringifySaveData } from "components/spodSim/saveData";

const SLOT_COUNT = 10;
const FILE_SLOT = "file";
const UNREADABLE_MESSAGE = "このデータは読み込めません。データが壊れているか、保存データのファイルではありません。";

// 保存・読込のモーダル。
// 保存名の入力・上書きの確認・エラーは、ブラウザのダイアログ（prompt/confirm/alert）を使わずモーダルの中に出す
// （アプリ内ブラウザではダイアログが出ずに、何も起きないことがあるため）
const ModalSaveLoad = ({ mode, handleClose, turnList, battleSetting, baseTurn, loadData, update, setUpdate }) => {
    // 選択中のスロット（スロット番号、またはファイル）と、その下に出す内容
    // { slot, name, saveData, error }
    const [selected, setSelected] = useState(null);
    const [dataName, setDataName] = useState("");

    // スロットの一覧。保存するとモーダルを閉じるので、開いている間は変わらない
    const slots = useMemo(() => readSlots(mode), [mode]);

    // スロットを選ぶ
    const selectSlot = (slot) => {
        if (mode === "save") {
            setDataName(slot.saveData ? slot.name : `データ${slot.index + 1}`);
            setSelected({ slot: slot.index, name: slot.name, saveData: slot.saveData });
        } else if (!slot.saveData) {
            setSelected({ slot: slot.index, error: UNREADABLE_MESSAGE });
        } else {
            setSelected({ slot: slot.index, name: slot.name, saveData: slot.saveData });
        }
    };

    // 保存
    const saveToSlot = (e) => {
        e?.preventDefault();
        const i = selected.slot;
        const saveData = {
            dataName: dataName.trim() || `データ${i + 1}`,
            ...createSaveData(turnList, battleSetting, baseTurn),
        };
        localStorage.setItem(`sim_data_${i}`, stringifySaveData(saveData));
        handleClose();
    };

    // 読込。読み込めなかったときは loadData が理由を返すので、モーダルの中に出す
    const loadSelected = () => {
        const error = loadData(selected.saveData, update, setUpdate);
        if (error) {
            setSelected({ ...selected, error });
            return;
        }
        handleClose();
    };

    // ファイルへ出力
    const clickOutput = () => {
        const saveData = createSaveData(turnList, battleSetting, baseTurn);
        downloadStringAsFile(stringifySaveData(saveData), getDownloadFileName("sim_data", "sav"));
        handleClose();
    };

    // 共有URL。作ったらクリップボードへのコピーを試し、コピーできなかったとき（アプリ内ブラウザなど）は手でコピーできるよう欄に出す
    const [share, setShare] = useState(null); // { url, copied }
    const clickShare = async () => {
        setSelected(null);
        const url = createShareUrl(turnList, battleSetting, baseTurn);
        let copied = false;
        try {
            await navigator.clipboard.writeText(url);
            copied = true;
        } catch (e) {
            copied = false;
        }
        setShare({ url, copied });
    };

    // ファイルから読み込み
    const clickRead = () => {
        readFileAsString((content, fileName) => {
            const saveData = parseSaveData(content);
            setSelected(saveData
                ? { slot: FILE_SLOT, name: fileName, saveData }
                : { slot: FILE_SLOT, error: UNREADABLE_MESSAGE });
        });
    };

    // 選択中のスロットの下に出す内容
    const actionPanel = () => {
        if (selected.error) {
            return <p className="save_load_action save_load_message" role="alert">{selected.error}</p>;
        }
        const cancel = <input type="button" className="save_load_cancel" value="キャンセル" onClick={() => setSelected(null)} />;
        if (mode === "save") {
            return (
                <form className="save_load_action" onSubmit={saveToSlot}>
                    {selected.saveData && <p className="w-full">「{selected.name}」を上書きします。</p>}
                    <label htmlFor="save_data_name">保存名</label>
                    <input type="text" id="save_data_name" value={dataName} maxLength={30} autoFocus
                        onChange={(e) => setDataName(e.target.value)} />
                    <input type="button" className="save_load_ok" value="保存" onClick={saveToSlot} />
                    {cancel}
                </form>
            );
        }
        return (
            <div className="save_load_action">
                <p className="w-full">「{selected.name}」を読み込みます。今の部隊と戦闘の内容は上書きされます。</p>
                <input type="button" className="save_load_ok" value="読み込む" autoFocus onClick={loadSelected} />
                {cancel}
            </div>
        );
    };

    return (
        <div className="p-6">
            <div>
                <label className="modal_label">データ選択</label>
            </div>
            <div>
                <p>■保存されるもの</p>
                <p>・スタイル/スタイルごとの設定(限界突破数/装備/スキル/初期SP)</p>
                <p>・選択した敵、詳細設定(戦闘開始・設定のみ反映のときのもの)</p>
                <p>・各ターンのキャラクターの配置、行動</p>
                {mode === "load" &&
                    <p className="text-sm text-red-700">※敵・詳細設定を保存する前に保存したデータは、今の画面の敵・詳細設定で読み込みます。</p>
                }
                <ul className="save_load">
                    {slots.map((slot) => {
                        const isSelected = selected?.slot === slot.index;
                        return (
                            <li key={slot.index}>
                                <button type="button" className={"save_slot" + (isSelected ? " selected" : "")}
                                    aria-expanded={isSelected} onClick={() => selectSlot(slot)}>
                                    {slot.name}
                                </button>
                                {isSelected && actionPanel()}
                            </li>
                        );
                    })}
                </ul>
                {mode === "save" ?
                    <>
                        <input type="button" className="text-sm" onClick={clickOutput} value="ファイルへ出力" />
                        <input type="button" className="text-sm ml-2" onClick={clickShare} value="共有URLをコピー" />
                        {share &&
                            <div className="save_load_action">
                                <p className="w-full" role="status">
                                    {share.copied ? "共有URLをコピーしました。" : "コピーできませんでした。下のURLを選択してコピーしてください。"}
                                    （{share.url.length.toLocaleString()}文字）
                                </p>
                                <textarea className="w-full text-xs break-all" rows={3} readOnly value={share.url}
                                    aria-label="共有URL" onFocus={(e) => e.target.select()} />
                            </div>
                        }
                    </>
                    :
                    <>
                        <input type="button" className="text-sm" onClick={clickRead} value="ファイルから読み込み" />
                        {selected?.slot === FILE_SLOT && actionPanel()}
                    </>
                }
            </div>
        </div>
    );
};

export default ModalSaveLoad;

// 保存スロットの一覧を読む。読込では空のスロットは出さない。
// 壊れたデータがあっても一覧は出す（保存では上書きできる、読込では選ぶと読めない旨を出す）
const readSlots = (mode) => {
    const slots = [];
    for (let i = 0; i < SLOT_COUNT; i++) {
        const item = localStorage.getItem(`sim_data_${i}`);
        if (item) {
            const saveData = parseSaveData(item);
            const name = saveData ? (saveData.dataName || `データ${i + 1}`) : "（読み込めないデータ）";
            slots.push({ index: i, name, saveData });
        } else if (mode === "save") {
            slots.push({ index: i, name: "無し", saveData: null });
        }
    }
    return slots;
};

// ダウンロード
const downloadStringAsFile = (content, filename) => {
    const blob = new Blob([content], { type: 'text/plain' });
    // ダウンロード用のリンクを作成
    const downloadLink = document.createElement('a');
    downloadLink.href = window.URL.createObjectURL(blob);
    downloadLink.download = filename;
    // ダウンロードリンクをクリックしてダウンロードを開始
    downloadLink.click();
    // 不要になったURLオブジェクトを解放する。クリック直後に解放すると、ブラウザによってはダウンロードが始まらないので少し待つ
    setTimeout(() => window.URL.revokeObjectURL(downloadLink.href), 10000);
};

// アップロード。callback にはファイルの内容とファイル名を渡す
const readFileAsString = (callback) => {
    // ファイル選択用のinput要素を動的に作成
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = '.sav';
    // ファイルが選択された時の処理
    input.addEventListener('change', function (event) {
        const file = event.target.files[0];
        if (!file) {
            return;
        }
        const reader = new FileReader();
        // ファイルの読み込みが完了した時の処理
        reader.onload = function (event) {
            callback(event.target.result, file.name);
        };
        // ファイルの読み込みを開始
        reader.readAsText(file);
    });
    // ファイル選択用のinput要素をクリックしてファイルを選択するダイアログを表示
    input.click();
};
