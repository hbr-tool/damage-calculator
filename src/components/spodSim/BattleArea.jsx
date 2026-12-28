import React, { useState } from "react";
import ReactModal from "react-modal";
import TurnData from "components/spodSim/battle/TurnData";
import ModalSaveLoad from "components/spodSim/modal/ModalSaveLoad";
import ModalLogHistory from "components/spodSim/modal/ModalLogHistory";
import domtoimage from 'dom-to-image';
import { buildNextTurn, compareUserOperation } from "components/spodSim/logic/replay";
import { getDownloadFileName } from "utils/common";

const BattleArea = React.memo(({ hideMode, setHideMode, expandBack, setExpandBack, turnList, droppedCount, battleSetting, baseTurn, dispatch, loadData, update, setUpdate, activeTurn, changeActiveTurn, selectUnit, retargetActiveTurn, changeOperation }) => {
    const [isCapturing, setIsCapturing] = React.useState(false);  // キャプチャ中の状態を管理
    const elementRef = React.useRef(null); // キャプチャ対象の要素参照

    const clickDownload = async () => {
        if (!elementRef.current) return;

        setIsCapturing(true); // キャプチャ前に表示切替
        try {
            // キャプチャ用の表示が画面に反映されてから撮る
            await new Promise(resolve => requestAnimationFrame(() => resolve()));
            const element = elementRef.current;
            const children = Array.from(element.children);
            const images = await captureChildren(children); // 子要素をキャプチャ
            // 画像を結合
            const finalImage = await mergeImages(images);
            // ダウンロード処理
            downloadImage(finalImage);
        } catch (error) {
            console.error("画像生成に失敗しました", error);
            alert("画像生成に失敗しました");
        } finally {
            setIsCapturing(false); // キャプチャ後に元に戻す
        }
    };
    // 子要素（ターン）をキャプチャして画像データを返す関数。
    // 1 つでも失敗したら全体を失敗にする（ターンが抜けた画像を保存しない）
    const captureChildren = async (children) => {
        const images = [];
        for (let child of children) {
            images.push(await domtoimage.toPng(child));
        }
        return images;
    };

    // 画像をダウンロードする処理
    const downloadImage = (finalImage) => {
        const link = document.createElement("a");
        link.href = finalImage;
        link.download = getDownloadFileName("sim_capture", "png");
        link.click();
    };

    // 画像を結合する関数
    const mergeImages = async (imageDataArray) => {
        if (imageDataArray.length === 0) {
            throw new Error("キャプチャする画像がありません");
        }
        // 画像をすべて読み込む（読み込めなければ失敗にする。終わらないまま待ち続けないように）
        const images = await Promise.all(imageDataArray.map(src => new Promise((resolve, reject) => {
            const img = new Image();
            img.onload = () => resolve(img);
            img.onerror = () => reject(new Error("画像の読み込みに失敗しました"));
            img.src = src;
        })));
        const canvas = document.createElement("canvas");
        const ctx = canvas.getContext("2d");
        const width = images[0].width;
        const totalHeight = images.reduce((sum, img) => sum + img.height, 0) + 3 * (images.length + 1); // 3pxの隙間を追加

        canvas.width = width;
        canvas.height = totalHeight;
        // 背景色を白に設定
        ctx.fillStyle = "white";
        ctx.fillRect(0, 0, canvas.width, canvas.height);

        let offsetY = 3;
        images.forEach((img) => {
            ctx.drawImage(img, 0, offsetY, img.width, img.height);
            offsetY += img.height + 3;
        });
        return canvas.toDataURL("image/png");
    };

    // TurnData に渡す関数をまとめる。
    // TurnData は memo しているので、参照が変わらないようにする（使う関数はどれも参照が変わらない）
    const handlers = React.useMemo(() => ({
        // ターンを進める
        proceedTurn: (turn) => {
            // 次ターン追加（操作は初期値）
            const turnData = buildNextTurn(turn, false);
            dispatch({ type: 'ADD_TURN_LIST', payload: turnData });
            changeActiveTurn(turnData);
        },
        // ターンを戻す
        returnTurn: (seqTurn) => {
            // ターン削除
            dispatch({ type: 'DEL_TURN_LIST', payload: seqTurn });
        },
        // ターン更新（計算に影響しない変更だけ。後ろのターンは作り直さない）
        updateTurn: (seqTurn, turnData) => {
            dispatch({ type: 'UPDATE_TURN', payload: seqTurn, turnData: turnData, recreate: false });
        },
        // 操作を変えて、ターンと後ろのターンを作り直す（作り直したターンを返す）
        changeOperation,
        changeActiveTurn,
        selectUnit,
        retargetActiveTurn,
    }), [dispatch, changeActiveTurn, selectUnit, retargetActiveTurn, changeOperation]);

    const changeHideMode = (e) => {
        const hideMode = e.target.checked;
        setHideMode(hideMode);
    }

    // 後衛表示拡張は、設定画面を隠していないときだけ使う（隠している間も、選んだ状態は残す）
    const isBackExpanded = expandBack && !hideMode;
    let display_class = hideMode ? "hide_mode " : "show_mode" + (isBackExpanded ? " back_expand" : "");

    const [modal, setModal] = useState({
        isOpen: false,
        mode: ""
    });
    const openModal = (mode) => setModal({ isOpen: true, mode: mode });
    const closeModal = () => setModal({ isOpen: false, mode: "" });

    return (
        <div id="battle_area">
            {turnList.length === 0 ?
                <input type="button" className="battle_menu_button" value="読込" onClick={() => openModal("load")} />
                :
                <div className={display_class}>
                    <div className="flex flex-wrap justify-between gap-y-1 mt-1">
                        <div className="flex gap-x-2 mode_button">
                            <input type="checkbox" className="switch" id="hide_setting" onChange={(e) => changeHideMode(e)} /><label htmlFor="hide_setting">設定画面を隠す</label>
                            {!hideMode &&
                                <>
                                    <input type="checkbox" className="switch" id="expand_back" checked={expandBack} onChange={(e) => setExpandBack(e.target.checked)} />
                                    <label htmlFor="expand_back">後衛表示拡張</label>
                                </>
                            }
                        </div>
                        <div>
                            <input type="button" className="battle_menu_button" value="ログ" onClick={() => openModal("log")} />
                            <input type="button" className="battle_menu_button" value="保存" onClick={() => openModal("save")} />
                            <input type="button" className="battle_menu_button" value="読込" onClick={() => openModal("load")} />
                            <input type="button" className="battle_download_button" value="画像として保存" onClick={clickDownload} />
                        </div>
                    </div>
                    {/* ターンを作り直したときに、記録していた操作が合うターンを見つけられず消えたら知らせる（画像には含めない） */}
                    {droppedCount > 0 &&
                        <div className="dropped_notice" role="status">
                            <span>ターンの並びが変わったため、記録していた操作のうち {droppedCount} 件を反映できませんでした。</span>
                            <button type="button" className="dropped_notice_close" aria-label="閉じる"
                                onClick={() => dispatch({ type: "CLEAR_DROPPED" })}>×</button>
                        </div>
                    }
                    <div id="battle_display" className="text-left" ref={elementRef}>
                        {turnList.map((turn, index) => {
                            const isActiveTurn = compareUserOperation(turn, activeTurn) === 0;
                            return <TurnData turn={turn} index={index} key={`turn${index}`}
                                isActiveTurn={isActiveTurn} selectedPlaceNo={isActiveTurn ? activeTurn.selectedPlaceNo : -1}
                                isLastTurn={turnList.length - 1 === index} hideMode={hideMode} isBackExpanded={isBackExpanded} isCapturing={isCapturing} handlers={handlers} />
                        })}
                    </div>
                </div>
            }
            {
                <ReactModal
                    isOpen={modal.isOpen}
                    onRequestClose={closeModal}
                    className={"modal-content modal-narrow " + (modal.isOpen ? "modal-content-open" : "")}
                    overlayClassName={"modal-overlay " + (modal.isOpen ? "modal-overlay-open" : "")}
                >
                    {
                        modal.mode === "log" && <ModalLogHistory turnData={turnList[turnList.length - 1]} />
                    }
                    {
                        modal.mode !== "log" && <ModalSaveLoad mode={modal.mode} handleClose={closeModal} turnList={turnList} battleSetting={battleSetting} baseTurn={baseTurn} loadData={loadData} update={update} setUpdate={setUpdate} />
                    }
                </ReactModal>
            }
        </div>
    )
});

export default BattleArea;