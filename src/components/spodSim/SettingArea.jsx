
import React, { useState, useCallback, useEffect, useRef } from "react";
import ReactModal from "react-modal";
import { useSearchParams } from "react-router-dom";
import * as common from "utils/common";
import { SYNCHRO_TEAMS } from "utils/const";
import { convertOldScoreAttackEx } from "utils/enemy";
import * as logicInit from "components/spodSim/logic/init";
import { useStyleList } from "components/StyleListProvider";
import CharaSetting from "components/spodSim/setting/CharaSetting";
import EnemyArea from "components/spodSim/setting/EnemyArea";
import DetailSetting from "components/spodSim/setting/DetailSetting";
import ConstraintsList from "components/spodSim/setting/ConstraintsList";
import ModalExplanation from "components/spodSim/modal/ModalExplanation";
import BattleArea from "./BattleArea";
import { useEventCallback } from "./useEventCallback";
import { buildNextTurn, compareUserOperation, rebuildTurn, recreateFollowingTurns, recreateTurnData } from "components/spodSim/logic/replay";
import { SHARE_PARAM, parseShareData } from "components/spodSim/saveData";

// ターンを特定する項目
const getTurnKey = (turnData) => ({
    turnNumber: turnData.turnNumber,
    finishAction: turnData.finishAction,
    endDriveTriggerCount: turnData.endDriveTriggerCount,
    overDriveNumber: turnData.overDriveNumber,
    additionalCount: turnData.additionalCount,
});

// 詳細設定の初期値
const DEFAULT_DETAIL_SETTING = {
    initField: 0,
    initOverDrive: 0,
    initSpAdd: 0,
    changeElement0: 0,
    changeElement1: 0,
    changeElement2: 0,
    changeElement3: 0,
    changeElement4: 0,
    changeElement5: 0,
    stepTurnOverDrive: 1,
    stepOverDriveGauge: 0,
    stepTurnSp: 1,
    stepSpAllAdd: 0,
    stepSpFrontAdd: 0,
    stepSpBackAdd: 0,
    ordinalTurnOverDrive: 1,
    ordinalOverDriveGauge: 0,
    ordinalTurnSp: 1,
    ordinalSpAllAdd: 0,
    ordinalSpFrontAdd: 0,
    ordinalSpBackAdd: 0,
    overDriveGaugeMultiplier: 100,
    // スコアアタックの EX の難易度で戦う（1）。EX のない敵では使わない
    scoreEx: 0,
    // タクティクス（TACTICS_LIST の value）。画面ではスタイルの上で選ぶ
    tactics: 0,
    // 部隊シンクロのゲージの初期値（%）。部隊シンクロを選んだときだけ使う
    synchroGauge: 200,
};

// 保存データの詳細設定を読む。今ある項目だけを取り出し、保存データにない項目は初期値にする
const readSavedDetailSetting = (saved) => {
    const detailSetting = { ...DEFAULT_DETAIL_SETTING };
    Object.keys(DEFAULT_DETAIL_SETTING).forEach(key => {
        if (saved[key] != null && !isNaN(Number(saved[key]))) {
            detailSetting[key] = saved[key];
        }
    });
    return detailSetting;
};

// リスト更新用のReducer
// state のターンは書き換えない（StrictMode の開発時は reducer が 2 回呼ばれるため）。
// droppedCount は、ターンを作り直したときに反映できなかった操作の数（画面に知らせる。次の操作で消える）。
// battleSetting は、今の戦闘を作ったときの敵と詳細設定（保存データに入れる。画面の設定はあとから変えられるため）。
// baseTurn は戦闘の初期データ（最初のターンを作り直すときに使う。書き換えない）
const reducer = (state, action) => {
    switch (action.type) {
        case "INIT_TURN_LIST":
            return {
                ...state,
                turnList: action.turnList,
                droppedCount: action.droppedCount || 0,
                battleSetting: action.battleSetting,
                baseTurn: action.baseTurn,
            };

        case "ADD_TURN_LIST":
            return {
                ...state,
                turnList: [...state.turnList, action.payload],
                droppedCount: 0,
            };

        case "DEL_TURN_LIST": {
            return {
                ...state,
                turnList: state.turnList.slice(0, action.payload + 1),
                droppedCount: 0,
            };
        }
        case "UPDATE_TURN": {
            // ターンを差し替える（action.turnData は呼び出し側で複製して変更したもの）。
            // recreate のときは、後ろのターンも作り直す
            const index = action.payload;
            let turnList = [...state.turnList];
            turnList[index] = action.turnData;
            let droppedCount = 0;
            if (action.recreate && index < turnList.length - 1) {
                ({ turnList, droppedCount } = recreateFollowingTurns(turnList, index));
            }
            return {
                ...state,
                turnList: turnList,
                droppedCount,
            };
        }
        case "CLEAR_DROPPED":
            return { ...state, droppedCount: 0 };
        default:
            return state;
    }
};

const SettingArea = ({ enemyClass, enemySelect, setEnemyClass, setEnemySelect }) => {
    const { styleList, setStyleList, saveStyle, loadMember } = useStyleList();

    const [hideMode, setHideMode] = React.useState(false);
    // 後衛表示拡張（後衛を前衛と同じ幅にし、行動選択を備考の欄に移す）。部隊シンクロは後衛からも行動するので、
    // 戦闘開始と読込のときに、部隊シンクロなら ON、それ以外は OFF にする
    const [expandBack, setExpandBack] = React.useState(false);
    const resetExpandBack = (tactics) => setExpandBack(Boolean(SYNCHRO_TEAMS[tactics]));
    const [settingUpdate, setSettingUpdate] = React.useState(false);

    const [simProc, dispatch] = React.useReducer(reducer, {
        turnList: [],
        enemyInfo: {},
        droppedCount: 0,
        battleSetting: null,
        baseTurn: null,
    });
    let enemyInfo = common.getEnemyInfo(enemyClass, enemySelect);

    // スマホ（768px 以下）では戦闘エリアが設定エリアの下（画面の外）にあるので、戦闘開始後はそこまでスクロールする
    const scrollToBattle = useRef(false);
    useEffect(() => {
        if (!scrollToBattle.current) {
            return;
        }
        scrollToBattle.current = false;
        if (window.matchMedia("(max-width: 768px)").matches) {
            document.getElementById("battle_area")?.scrollIntoView({ behavior: "smooth", block: "start" });
        }
    }, [simProc.turnList]);

    // 戦闘開始前処理
    const startBattle = (update, setUpdate, setConstraintsAbility, setConstraintsPassive) => {
        if (!logicInit.checkStartBattle(styleList, detailSetting.tactics)) {
            return;
        }

        /** 戦闘開始処理 */
        // 初期データ作成
        let turnInit = logicInit.getInitBattleData(
            styleList.selectStyleList, enemyInfo, saveStyle, detailSetting, setConstraintsAbility, setConstraintsPassive);
        // 制約事項更新
        setUpdate(update + 1);
        // 最初のターン（初期データは、最初のターンを作り直すときのために残す）
        const firstTurn = buildNextTurn(turnInit, true);
        dispatch({ type: "INIT_TURN_LIST", turnList: [firstTurn], battleSetting: { enemyClass, enemySelect, detailSetting }, baseTurn: turnInit });
        setSettingUpdate(true);
        resetExpandBack(detailSetting.tactics);
        changeActiveTurn(firstTurn, true);
        scrollToBattle.current = true;
    };

    // 戦闘開始前処理
    const restartBattle = (update, setUpdate, setConstraintsAbility, setConstraintsPassive) => {
        if (!logicInit.checkStartBattle(styleList, detailSetting.tactics)) {
            return;
        }

        /** 戦闘開始処理 */
        // 操作の一覧（再生の中で操作が加わるので、新しい配列で渡す）
        const userOperationList = simProc.turnList.map(turn => turn.userOperation);
        // 初期データ作成
        let turnInit = logicInit.getInitBattleData(
            styleList.selectStyleList, enemyInfo, saveStyle, detailSetting, setConstraintsAbility, setConstraintsPassive);
        // 制約事項更新
        setUpdate(update + 1);
        let turnList = [];
        const droppedCount = recreateTurnData(turnList, turnInit, userOperationList);
        // 画面反映
        dispatch({ type: "INIT_TURN_LIST", turnList: turnList, droppedCount, battleSetting: { enemyClass, enemySelect, detailSetting }, baseTurn: turnInit });
    };

    // 操作を変えて、index のターンを作り直し、後ろのターンも作り直す（BattleArea に渡すので参照を変えない）。
    // 作り直したターンを返す
    const changeOperation = useEventCallback((index, userOperation, unitAdjust) => {
        const source = index === 0 ? simProc.baseTurn : simProc.turnList[index - 1];
        const newTurn = rebuildTurn(source, index === 0, userOperation, unitAdjust);
        dispatch({ type: "UPDATE_TURN", payload: index, turnData: newTurn, recreate: true });
        return newTurn;
    });

    const [modalIsOpen, setModalIsOpen] = React.useState(false);
    const openModal = () => setModalIsOpen(true);
    const closeModal = () => setModalIsOpen(false);
    const [update, setUpdate] = useState(0);
    const [constraintsAbility, setConstraintsAbility] = useState([]);
    const [constraintsPassive, setConstraintsPassive] = useState([]);

    // 読込（BattleArea に渡すので参照を変えない）。
    // 読み込めないときは理由（メッセージ）を返す。そのときは部隊も戦闘も変えない。読み込めたら null
    const loadData = useEventCallback((saveData, key, setKey) => {
        // 部隊情報上書き
        const updatedStyleList = [...styleList.selectStyleList];
        for (const [index, unitData] of saveData.unitDataList.entries()) {
            if (unitData) {
                let memberInfo = loadMember(unitData.style_id);
                if (!memberInfo) {
                    return "保存データのスタイルが見つかりません。削除されたスタイルが含まれている可能性があります。";
                }
                // メンバー情報作成
                memberInfo.limitCount = unitData.limitCount;
                memberInfo.earring = unitData.earring;
                memberInfo.bracelet = unitData.bracelet;
                memberInfo.chain = unitData.chain;
                memberInfo.initSp = unitData.initSp;
                memberInfo.morale = unitData.morale;
                memberInfo.supportStyleId = unitData.supportStyleId;
                memberInfo.exclusionSkillList = unitData.exclusionSkillList || [];
                updatedStyleList[index] = memberInfo;
            } else {
                updatedStyleList[index] = undefined;
            }
        }
        // 敵と詳細設定は、保存データにあればそれを使う（保存データにないとき、敵が今はないときは今の画面の設定）。
        // 旧スコアタEX の敵は、同じ回のスコアアタックの EX にする
        const oldScoreEx = saveData.enemy ? convertOldScoreAttackEx(saveData.enemy.enemyClass, saveData.enemy.enemySelect) : null;
        const savedEnemyKey = oldScoreEx ?? saveData.enemy;
        const savedEnemy = savedEnemyKey ? common.getEnemyInfo(Number(savedEnemyKey.enemyClass), Number(savedEnemyKey.enemySelect)) : null;
        const savedDetailSetting = saveData.detailSetting ? readSavedDetailSetting(saveData.detailSetting) : { ...detailSetting };
        // タクティクスを保存していなかったころのデータは、部隊を選んだときと同じく、読み込む部隊から決める
        savedDetailSetting.tactics = Number(saveData.detailSetting?.tactics
            ?? common.getAutoTactics(updatedStyleList.filter(member => member).map(member => member.styleInfo.style_id)));
        // 戦闘開始と同じ確認（使用できないスタイル、前衛の空き、アドミラルの人数、タクティクス）
        const startError = logicInit.getStartBattleError({ selectStyleList: updatedStyleList }, savedDetailSetting.tactics);
        if (startError) {
            return startError;
        }
        const battleSetting = {
            enemyClass: savedEnemy ? Number(savedEnemyKey.enemyClass) : enemyClass,
            enemySelect: savedEnemy ? Number(savedEnemyKey.enemySelect) : enemySelect,
            detailSetting: oldScoreEx ? { ...savedDetailSetting, scoreEx: 1 } : savedDetailSetting,
        };
        // ターンを作り直す。保存データの操作が今のデータと合わないなどで失敗したら、何も変えない
        let turnList = [];
        let droppedCount = 0;
        let turnInit;
        try {
            turnInit = logicInit.getInitBattleData(
                updatedStyleList, savedEnemy || enemyInfo, saveStyle, battleSetting.detailSetting, setConstraintsAbility, setConstraintsPassive);
            // 操作はターンが持ち、画面の操作でも書き換えないが、モーダルが持つ保存データとは切り離すため複製を渡す
            droppedCount = recreateTurnData(turnList, turnInit, common.deepClone(saveData.userOperationList));
        } catch (e) {
            console.error(e);
            return "保存データを読み込めませんでした。";
        }
        setStyleList({ ...styleList, selectStyleList: updatedStyleList });
        // 敵と詳細設定を画面に反映（敵は、選んだときと同じく次に開いたときのために記録する）
        if (savedEnemy) {
            localStorage.setItem("enemy_class", battleSetting.enemyClass);
            localStorage.setItem("enemy_select", battleSetting.enemySelect);
            setEnemyClass(battleSetting.enemyClass);
            setEnemySelect(battleSetting.enemySelect);
        }
        setDetailSetting(battleSetting.detailSetting);
        // 制約事項更新
        setKey(key + 1);
        // 画面反映。戦闘開始と同じく、ターンを選択してスマホでは戦闘エリアへスクロールする（読み込んだ最後のターンを選択）
        dispatch({ type: "INIT_TURN_LIST", turnList: turnList, droppedCount, battleSetting, baseTurn: turnInit });
        setSettingUpdate(true);
        resetExpandBack(battleSetting.detailSetting.tactics);
        changeActiveTurn(turnList[turnList.length - 1], true);
        scrollToBattle.current = true;
        return null;
    });

    // タクティクスの初期値は、選択中の部隊から決める
    const [detailSetting, setDetailSetting] = React.useState(() => ({
        ...DEFAULT_DETAIL_SETTING,
        tactics: common.getAutoTactics(styleList.selectStyleList.filter(member => member).map(member => member.styleInfo.style_id)),
    }));
    // memo した CharaSetting に渡すので、参照を変えない
    const setTactics = useCallback((tactics) => setDetailSetting(prev => ({ ...prev, tactics })), []);
    const setSynchroGauge = useCallback((synchroGauge) => setDetailSetting(prev => ({ ...prev, synchroGauge })), []);

    // 共有URL（/#/simulator?d=...）で開いたときは、読み込むか確認する。
    // URL からはすぐに消す（再読み込みやブックマークで、また上書きしないため）
    const [searchParams, setSearchParams] = useSearchParams();
    const [sharedLoad, setSharedLoad] = useState(null); // { saveData, error }
    const shareParam = searchParams.get(SHARE_PARAM);
    useEffect(() => {
        if (!shareParam) {
            return;
        }
        const saveData = parseShareData(shareParam);
        setSharedLoad(saveData
            ? { saveData, error: null }
            : { saveData: null, error: "共有URLのデータを読み込めません。URLが途中で切れているか、壊れている可能性があります。" });
        setSearchParams({}, { replace: true });
    }, [shareParam, setSearchParams]);
    const loadShared = () => {
        const error = loadData(sharedLoad.saveData, update, setUpdate);
        setSharedLoad(error ? { ...sharedLoad, error } : null);
    };

    // 選択中のターン（ターンを特定する項目）と、その中で選択中のユニットの位置（未選択は -1）。
    // ユニットの選択は画面上の状態なので、ターンのデータには持たない
    const [activeTurn, setActiveTurn] = useState({});

    // 以下の関数は memo した BattleArea / TurnData に渡すので、参照を変えない（setActiveTurn だけを使う）

    // 選択中のターンを変える。別のターンに変わったら、ユニットの選択は解除する。
    // reset のときは、同じターンでも選択を解除する（戦闘開始時）
    const changeActiveTurn = useCallback((turnData, reset = false) => {
        setActiveTurn(prev => {
            if (!reset && prev.turnNumber !== undefined && compareUserOperation(prev, turnData) === 0) {
                return prev;
            }
            return { ...getTurnKey(turnData), selectedPlaceNo: -1 };
        });
    }, []);

    // ユニットを選択する（placeNo が -1 なら解除）。そのターンも選択中にする
    const selectUnit = useCallback((turnData, placeNo) => {
        setActiveTurn({ ...getTurnKey(turnData), selectedPlaceNo: placeNo });
    }, []);

    // ターンの変更（OD 発動など）でターンを特定する項目が変わったとき、選択中ならそのまま新しいターンを選択中にする
    const retargetActiveTurn = useCallback((oldTurn, newTurn) => {
        if (compareUserOperation(oldTurn, newTurn) === 0) {
            return;
        }
        setActiveTurn(prev => {
            if (prev.turnNumber === undefined || compareUserOperation(prev, oldTurn) !== 0) {
                return prev;
            }
            return { ...getTurnKey(newTurn), selectedPlaceNo: prev.selectedPlaceNo };
        });
    }, []);

    return (
        <>
            {
                hideMode ?
                    null
                    :
                    <div className="setting_area">
                        <div className="unit_setting_area">
                            <input className="w-20" defaultValue="注意事項" type="button"
                                onClick={openModal} />
                            <CharaSetting setSettingUpdate={setSettingUpdate}
                                tactics={detailSetting.tactics} setTactics={setTactics}
                                synchroGauge={detailSetting.synchroGauge} setSynchroGauge={setSynchroGauge} />
                        </div>
                        <div>
                            <EnemyArea enemyInfo={enemyInfo} enemyClass={enemyClass}
                                enemySelect={enemySelect} setEnemyClass={setEnemyClass} setEnemySelect={setEnemySelect}
                                detailSetting={detailSetting} setDetailSetting={setDetailSetting} />
                            <DetailSetting detailSetting={detailSetting} setDetailSetting={setDetailSetting} />
                        </div>
                        <div className="flex justify-center mt-2 text-sm">
                            <input className="battle_start" defaultValue="戦闘開始" type="button" onClick={e =>
                                startBattle(update, setUpdate, setConstraintsAbility, setConstraintsPassive)} />
                            {settingUpdate &&
                                <input className="battle_setting ml-4" defaultValue="設定のみ反映" type="button" onClick={e =>
                                    restartBattle(update, setUpdate, setConstraintsAbility, setConstraintsPassive)} />
                            }
                        </div>
                        <div>
                            <ConstraintsList constraintsAbility={constraintsAbility} constraintsPassive={constraintsPassive} />
                        </div>
                        <div>
                            <ReactModal
                                isOpen={modalIsOpen}
                                onRequestClose={closeModal}
                                className={"modal-content modal-wide " + (modalIsOpen ? "modal-content-open" : "")}
                                overlayClassName={"modal-overlay " + (modalIsOpen ? "modal-overlay-open" : "")}
                            >
                                <ModalExplanation />
                            </ReactModal>
                        </div>
                    </div>
            }
            <ReactModal
                isOpen={!!sharedLoad}
                onRequestClose={() => setSharedLoad(null)}
                className={"modal-content " + (sharedLoad ? "modal-content-open" : "")}
                overlayClassName={"modal-overlay " + (sharedLoad ? "modal-overlay-open" : "")}
            >
                {sharedLoad &&
                    <div className="p-6">
                        <div>
                            <label className="modal_label">共有データの読込</label>
                        </div>
                        {sharedLoad.error ?
                            <>
                                <p className="save_load_message" role="alert">{sharedLoad.error}</p>
                                <div className="text-center mt-2">
                                    <input type="button" className="save_load_cancel" value="閉じる" onClick={() => setSharedLoad(null)} />
                                </div>
                            </>
                            :
                            <>
                                <p>共有されたデータを読み込みます。今の部隊と戦闘の内容は上書きされます。</p>
                                <div className="text-center mt-2">
                                    <input type="button" className="save_load_ok" value="読み込む" autoFocus onClick={loadShared} />
                                    <input type="button" className="save_load_cancel ml-2" value="キャンセル" onClick={() => setSharedLoad(null)} />
                                </div>
                            </>
                        }
                    </div>
                }
            </ReactModal>
            <BattleArea hideMode={hideMode} setHideMode={setHideMode} expandBack={expandBack} setExpandBack={setExpandBack} turnList={simProc.turnList} droppedCount={simProc.droppedCount} battleSetting={simProc.battleSetting} baseTurn={simProc.baseTurn} dispatch={dispatch} loadData={loadData} update={update} setUpdate={setUpdate}
                activeTurn={activeTurn} changeActiveTurn={changeActiveTurn} selectUnit={selectUnit} retargetActiveTurn={retargetActiveTurn} changeOperation={changeOperation} />
        </>
    )
};

export default SettingArea;