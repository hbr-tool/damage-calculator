import React, { useState, useRef } from "react";
import ReactModal from "react-modal";
import { RANGE, CONDITIONS, EFFECT } from "utils/const";
import { KB_NEXT, FIELD_LIST, ENEMY_ATTACK_COUNT_LIMIT, ENEMY_TURN_COUNT_KEYS } from "components/spodSim/const";
import { canUseSkill, getEffectList, getSkillData, getStyleData } from "utils/common";
import { getInitOverDriveGauge } from "components/spodSim/logic/overDrive";
import UnitComponent from "./UnitComponent";
import ModalTargetSelection from "components/spodSim/modal/ModalTargetSelection";
import ModalEffectSelection from "components/spodSim/modal/ModalEffectSelection";
import ModalTriggerOverDrive from "components/spodSim/modal/ModalTriggerOverDrive";
import BuffDetailListComponent from "components/spodSim/modal/ModalBuffDetailList";
import ModalUnitConfig from "components/spodSim/modal/ModalUnitConfig";
import BuffIconComponent from "./BuffIconComponent";
import CountSelect from "./CountSelect";
import OverDriveGauge from "./OverDriveGauge";
import TranscendGauge from "./TranscendGauge";
import SynchroGauge from "./SynchroGauge";
import * as constants from "utils/const";
import { useEventCallback } from "components/spodSim/useEventCallback";
import enemyIcon from 'assets/img/BtnEventBattleActive.webp';
import { getUnitData } from "components/spodSim/logic/check";
import { getCurrentOperation } from "components/spodSim/logic/replay";
import { isActionPlace } from "components/spodSim/logic/synchro";
import { getInitSkillId, getTurnNumber, isBeforeEnemyTurn } from "components/spodSim/logic/turn";

// スキル選択で対象・効果の選択が必要なときに開くモーダル
const SELECT_RANGE = [RANGE.ALLY_UNIT, RANGE.SELF_AND_UNIT, RANGE.OTHER_UNIT];

// スキルを変更する（operation は変更する操作。これを書き換える）。
// 対象・効果の選択が必要なら、それまでの選択を残し（モーダルで選び直す）、開くモーダルを返す
const applySkillChange = (operation, skillId, placeNo) => {
    const current = operation.selectSkill[placeNo];
    const selectSkill = { skill_id: skillId, buffTargetCharaId: null, buffEffectSelectType: null };
    operation.selectSkill[placeNo] = selectSkill;

    let modal = null;
    const buffList = getEffectList(skillId);
    // DP回復だけのスキルは、対象を選んでも結果が変わらないので聞かない
    if (buffList.some(buff => SELECT_RANGE.includes(buff.range_area) && buff.effect_type !== EFFECT.HEALDP)) {
        modal = { type: "target" };
        selectSkill.buffTargetCharaId = current.buffTargetCharaId;
    }

    let effectType = 0;
    let skillInfo = getSkillData(skillId);
    const conditionsList = buffList.map(buff => buff.conditions).filter(condition => condition !== null);
    if (conditionsList.includes(CONDITIONS.DESTRUCTION_OVER) || skillInfo.conditions === CONDITIONS.DESTRUCTION_OVER) {
        effectType = 2;
    }
    if (conditionsList.includes(CONDITIONS.PERCENTAGE)) {
        effectType = 4;
    }
    if (conditionsList.includes(CONDITIONS.DOWN_TURN) || skillInfo.conditions === CONDITIONS.DOWN_TURN) {
        effectType = 6;
    }
    if (conditionsList.includes(CONDITIONS.BUFF_DISPEL) || skillInfo.conditions === CONDITIONS.BUFF_DISPEL) {
        effectType = 7;
    }
    if (conditionsList.includes(CONDITIONS.DP_OVER) || skillInfo.conditions === CONDITIONS.DP_OVER) {
        effectType = 8;
    }
    if (conditionsList.includes(CONDITIONS.SUPER_DOWN) || skillInfo.conditions === CONDITIONS.SUPER_DOWN) {
        effectType = 9;
    }
    if (conditionsList.includes(CONDITIONS.MOTIVATION) || skillInfo.conditions === CONDITIONS.MOTIVATION) {
        effectType = 10;
    }
    if (conditionsList.includes(CONDITIONS.INVINCIBLE) || skillInfo.conditions === CONDITIONS.INVINCIBLE) {
        effectType = 11;
    }
    if (conditionsList.includes(CONDITIONS.RANDOM_MEAL) || skillInfo.conditions === CONDITIONS.RANDOM_MEAL) {
        effectType = 12;
    }

    if (effectType !== 0) {
        // 対象と効果の両方が必要なスキルは、効果の選択を優先する（従来どおり）
        modal = { type: "effect", effectType };
        selectSkill.buffEffectSelectType = current.buffEffectSelectType;
    }
    return modal;
}

// ユニットの入れ替え（operation は変更する操作。これを書き換える）。
// 行動できる位置（前衛と、部隊シンクロで行動できる後衛）とできない位置の間で移ったユニットは、移った先の位置の初期の
// スキルにする。どちらも行動できる（できない）位置なら、スキルはそのまま持っていく。
// ブレイクの選択もスキルと一緒に持っていく。被弾・回避の回数は、前衛同士は入れ替え、後衛と入れ替えたときは 0 に戻す
const swapUnit = (operation, turn, placeNo1, placeNo2) => {
    const { placeStyle, selectSkill, isBreak } = operation;
    ENEMY_TURN_COUNT_KEYS.forEach(key => {
        const count = operation[key];
        if (placeNo1 <= 2 && placeNo2 <= 2) {
            [count[placeNo1], count[placeNo2]] = [count[placeNo2], count[placeNo1]];
        } else if (placeNo1 <= 2 || placeNo2 <= 2) {
            count[Math.min(placeNo1, placeNo2)] = 0;
        }
    });
    [placeStyle[placeNo1], placeStyle[placeNo2]] = [placeStyle[placeNo2], placeStyle[placeNo1]];
    const isKeepSkill = (from, to) => {
        const unit = getUnitData(turn, from);
        return isActionPlace(turn, unit, from) === isActionPlace(turn, unit, to);
    };
    const getMovedSkill = (from, to) => isKeepSkill(from, to)
        ? selectSkill[from] : { skill_id: getInitSkillId(turn, getUnitData(turn, from), to) };
    [isBreak[placeNo1], isBreak[placeNo2]] = [
        isBreak[placeNo2] && isKeepSkill(placeNo2, placeNo1), isBreak[placeNo1] && isKeepSkill(placeNo1, placeNo2)];
    [selectSkill[placeNo1], selectSkill[placeNo2]] = [getMovedSkill(placeNo2, placeNo1), getMovedSkill(placeNo1, placeNo2)];
}

// memo は props をすべて比較する。handlers は BattleArea で参照を固定しているので、
// ターンの変更・選択の変更・表示モードの変更があったターンだけが描画し直される
const TurnData = React.memo(({ turn, index, isLastTurn, isActiveTurn, selectedPlaceNo, hideMode, isBackExpanded, isCapturing, handlers }) => {
    // ターンの変更は、操作（userOperation）だけを変えて、handlers.changeOperation でターンを作り直す
    // （再生と同じ処理でターンを作るので、操作した直後と、保存して読み込んだあとの表示が同じになる）。
    // 変える操作は、今見えている状態（getCurrentOperation）から作る。後ろのターンも作り直す

    // この操作で確定したターン。操作のクリックはこのあとターン全体の onClick（選択中にする）に届くので、
    // そこでは確定後のターンを使う（OD 発動などでターンを特定する項目が変わるため）。同じイベントの間だけ保持する
    const committedTurn = useRef(null);

    // 操作を変えて、ターンを作り直す。change は操作を書き換える関数。unitAdjust は「調整」の値（省略すると今の値のまま）
    const changeOperation = (change, unitAdjust = turn.unitAdjust) => {
        const operation = getCurrentOperation(turn);
        change(operation);
        const newTurn = handlers.changeOperation(index, operation, unitAdjust);
        committedTurn.current = newTurn;
        queueMicrotask(() => { committedTurn.current = null; });
        handlers.retargetActiveTurn(turn, newTurn);
    }

    // 敵の数変更
    const changeEnemyCount = (e) => {
        const enemyCount = Number(e.target.value);
        changeOperation(operation => { operation.enemyCount = enemyCount; });
    }

    // フィールド変更
    const changeField = (e) => {
        const field = Number(e.target.value);
        changeOperation(operation => { operation.field = field; });
    }

    // 行動選択変更
    const changeAction = (e) => {
        const kbAction = Number(e.target.value);
        changeOperation(operation => { operation.kbAction = kbAction; });
    }

    // 対象・効果を選ぶモーダルを開く
    const openSkillModal = (modal, placeNo) => {
        if (modal) {
            openModal(modal.type, placeNo, modal.effectType);
        }
    }

    // スキル変更（memo したスキル選択欄に渡すので、参照を変えない）
    const changeSkill = useEventCallback((skillId, placeNo) => {
        let modal = null;
        changeOperation(operation => { modal = applySkillChange(operation, skillId, placeNo); });
        openSkillModal(modal, placeNo);
    });

    // OD発動/解除
    function triggerOverDrive(checked, overDriveLevel) {
        changeOperation(operation => {
            if (checked) {
                operation.kbAction = KB_NEXT.ACTION;
                operation.overDriveLevel = overDriveLevel;
            }
            operation.triggerOverDrive = checked;
        });
    }

    // ユニット選択/入れ替え
    const changeSelectUnit = ((e, placeNo) => {
        if (e.target.tagName === 'SELECT' || e.target.classList.contains("style_change")) {
            e.stopPropagation();
            return;
        }
        let unit = getUnitData(turn, placeNo);
        if (unit.blank) {
            return;
        }
        // 追加ターンの制約
        if (turn.additionalTurn) {
            // 後衛は、部隊シンクロで後衛から行動できる状態のときだけ入れ替えられる
            if (2 < placeNo && !turn.isBackAction) {
                return;
            }
            if (!unit.additionalTurn) {
                return;
            }
        }
        const oldPlaceNo = selectedPlaceNo;
        if (oldPlaceNo === -1) {
            // 選択
            handlers.selectUnit(turn, placeNo);
            return;
        }
        if (oldPlaceNo === placeNo) {
            // 選択解除
            handlers.selectUnit(turn, -1);
            return;
        }
        // 入れ替え
        handlers.selectUnit(turn, -1);
        changeOperation(operation => swapUnit(operation, turn, placeNo, oldPlaceNo));
    })

    // 備考編集
    // 備考は計算に影響しないので、ターン全体は複製せず、OD の再計算もしない
    // （state のターンは書き換えないので、変わらない部分は前のターンと共有してよい）
    const changeRemark = ((e) => {
        const newTurn = { ...turn, userOperation: { ...turn.userOperation, remark: e.target.value } };
        handlers.updateTurn(index, newTurn);
    })

    // スタイル変更。選んでいるスキル（対象・効果・ブレイクの選択も）は引き継ぎ、変更後に使えないスキルのときは初期のスキルにする
    const changeUnitStyle = (placeNo, styleId) => {
        const unit = getUnitData(turn, placeNo);
        changeOperation(operation => {
            operation.placeStyle[placeNo] = styleId;
            if (!canUseSkill(getSkillData(unit.selectSkillId), getStyleData(styleId))) {
                operation.selectSkill[placeNo] = { skill_id: unit.initSkillId };
                operation.isBreak[placeNo] = false;
            }
        });
    }

    // 鬼神化の発動/解除（初期ODゲージと、選択中のスキルの消費SPが変わる）
    const changeKishin = (value) => {
        changeOperation(operation => { operation.triggerKishin = value; });
    }

    // 神威化の発動/解除（選択中のスキルと消費SPが変わる）
    const changeShini = (value) => {
        changeOperation(operation => { operation.triggerShini = value; });
    }

    // ブレイクの選択の変更（ブレイク時の効果が発動する）
    const changeBreak = (placeNo, value) => {
        changeOperation(operation => { operation.isBreak[placeNo] = value; });
    }

    // 被弾・回避の回数の変更（このターンのあとの敵のターンの分。key は ENEMY_TURN_COUNT_KEYS）
    const changeEnemyTurnCount = (key, placeNo, value) => {
        changeOperation(operation => { operation[key][placeNo] = value; });
    }

    // 魔界騎兵起動の回数の変更（初期ODゲージが変わる）
    const changeMakaiKihei = (value) => {
        changeOperation(operation => { operation.makaiKiheiCount = value; });
    }

    // 敵の攻撃の回数の変更（このターンのあとの敵のターンの分。部隊シンクロのゲージが減る）
    const changeEnemyAttackCount = (value) => {
        changeOperation(operation => { operation.enemyAttackCount = value; });
    }

    // 次ターン
    function clickNextTurn(e) {
        handlers.proceedTurn(turn);
        e.stopPropagation();
    };

    const [modalSetting, setModalSetting] = useState({
        isOpen: false,
        modalIndex: -1,
        modalType: null,
        effect_type: 0
    });

    // 対象の選択（選択中のスキルの消費量は、ターンを作り直すときに計算し直す）
    const handleSelectTarget = (chara_id) => {
        const placeNo = modalSetting.modalIndex;
        changeOperation(operation => { operation.selectSkill[placeNo].buffTargetCharaId = chara_id; });
    };

    // 効果の選択
    const handleSelectEffect = (effect_type) => {
        const placeNo = modalSetting.modalIndex;
        changeOperation(operation => { operation.selectSkill[placeNo].buffEffectSelectType = effect_type; });
    };

    const clickBuffIcon = (buffList) => {
        openModal("buff", 0, buffList);
    };

    const handleOverDrive = (checked) => {
        if (checked) {
            const overDriveGauge = getInitOverDriveGauge(turn);
            if (Math.floor(overDriveGauge / 100) >= 2) {
                openModal("overdrive");
            } else {
                triggerOverDrive(checked, 1);
            }
        } else {
            triggerOverDrive(checked);
        }
    };

    const clickUnitConfig = (placeNo) => {
        openModal("unitConfig", placeNo);
    }

    // 調整（SP・EP・トークンを一時的に変える）。値は操作には入れず、ターンに持つ（このターンを作り直すときは残る。
    // 前のターンを変えたときや読込では、元の値に戻る）。ユニットはキャラで特定する（入れ替えても付いていく）
    const updateUnitData = (placeNo, newData) => {
        const unit = getUnitData(turn, placeNo);
        const unitAdjust = { ...turn.unitAdjust, [unit.style.styleInfo.chara_id]: newData };
        changeOperation(() => { }, unitAdjust);
    }

    const openModal = (type, index, effect_type) => setModalSetting({ isOpen: true, modalIndex: index, modalType: type, effect_type: effect_type });
    const closeModal = () => setModalSetting({ isOpen: false });

    const turnClass = "turn_area" + (turn.additionalTurn ? " additional_turn" : turn.overDriveMaxTurn > 0 ? " overdrive_turn" : "");
    // 選択中のターンの目印。「画像として保存」の画像には入れない
    const activeTurnClass = isActiveTurn && !isCapturing ? " active_turn" : "";

    const initOverDriveGauge = getInitOverDriveGauge(turn);

    // 引数をまとめる
    const args = {
        changeUnitStyle, changeSkill, changeSelectUnit, clickBuffIcon, clickUnitConfig, changeKishin, changeShini, changeBreak, changeEnemyTurnCount,
        isActiveTurn, hideMode, isBackExpanded, isCapturing,
    }
    // 行動選択と次ターンのボタン。後衛の右に置き、後衛表示拡張のときは備考の欄に置く
    const actionArea = (
        <div className="action_area">
            <select className="action_select" value={turn.kbAction} onChange={(e) => changeAction(e)}>
                {turn.kbAction === KB_NEXT.ACTION || !isCapturing ?
                    <option value={KB_NEXT.ACTION}>行動開始</option> : null}
                {turn.kbAction === KB_NEXT.ACTION_OD_1 ||
                    (turn.calcOverDriveGauge >= 100 && turn.overDriveMaxTurn === 0) ?
                    <option value={KB_NEXT.ACTION_OD_1}>行動開始+OD1</option> : null}
                {turn.kbAction === KB_NEXT.ACTION_OD_2 ||
                    (turn.calcOverDriveGauge >= 200 && turn.overDriveMaxTurn === 0) ?
                    <option value={KB_NEXT.ACTION_OD_2}>行動開始+OD2</option> : null}
                {turn.kbAction === KB_NEXT.ACTION_OD_3 ||
                    (turn.calcOverDriveGauge >= 300 && turn.overDriveMaxTurn === 0) ?
                    <option value={KB_NEXT.ACTION_OD_3}>行動開始+OD3</option> : null}
                {turn.kbAction === KB_NEXT.ACTION_OD_4 ||
                    (turn.calcOverDriveGauge >= 400 && turn.maxOverDriveGauge >= 400 && turn.overDriveMaxTurn === 0) ?
                    <option value={KB_NEXT.ACTION_OD_4}>行動開始+OD4</option> : null}
                {turn.kbAction === KB_NEXT.ACTION_OD_5 ||
                    (turn.calcOverDriveGauge >= 500 && turn.maxOverDriveGauge >= 500 && turn.overDriveMaxTurn === 0) ?
                    <option value={KB_NEXT.ACTION_OD_5}>行動開始+OD5</option> : null}
            </select>
            <div
                className="flex"
                style={{
                    justifyContent: "flex-end",
                }}>
                {/* 発動済みなら、ゲージが足りなくなっていても解除できるように出す */}
                {(initOverDriveGauge >= 100 || turn.triggerOverDrive) && !turn.additionalTurn && (turn.overDriveNumber === 0 || turn.triggerOverDrive) ?
                    <input type="checkbox" className="trigger_over_drive" checked={turn.triggerOverDrive} onChange={(e) => handleOverDrive(e.target.checked)} />
                    : null}
                {isLastTurn ?
                    <input className="turn_button next_turn" defaultValue="次ターン" type="button" onClick={(e) => clickNextTurn(e)} />
                    :
                    <input className="turn_button return_turn" defaultValue="戻す" type="button" onClick={() => handlers.returnTurn(turn.seqTurn)} />
                }
            </div>
            {/* 選択中のターンは残り回数があるとき、ほかのターンは使ったターンだけに出す */}
            {(isActiveTurn ? turn.makaiKiheiRest : turn.makaiKiheiCount) > 0 &&
                <CountSelect className="turn_count text-sm" label="魔界騎兵" count={turn.makaiKiheiCount} limit={turn.makaiKiheiRest}
                    isCapturing={isCapturing} onChange={changeMakaiKihei} />}
            {/* 部隊シンクロで、行動のあとに敵のターンが来るときだけ出す。選択中でないターンは、回数を選んだときだけ */}
            {turn.synchroTactics > 0 && isBeforeEnemyTurn(turn) && (isActiveTurn || turn.enemyAttackCount > 0) &&
                <CountSelect className="turn_count text-sm" label="敵の攻撃" count={turn.enemyAttackCount} limit={ENEMY_ATTACK_COUNT_LIMIT}
                    isCapturing={isCapturing} onChange={changeEnemyAttackCount} />}
        </div>
    );
    return (
        <div className={turnClass + activeTurnClass} onClick={() => handlers.changeActiveTurn(committedTurn.current || turn)}>
            <div className="turn_header_area">
                <div className="turn_header_top">
                    <div>
                        <div className="turn_number">{getTurnNumber(turn)}</div>
                        <div className="left flex">
                            <img className="enemy_icon" src={enemyIcon} alt="敵の数" />
                            <div className="text-xs">
                                <select className="enemy_count" aria-label="敵の数" value={turn.enemyCount} onChange={(e) => changeEnemyCount(e)}>
                                    {[1, 2, 3].filter(value => value === turn.enemyCount || !isCapturing)
                                        .map(enemyCount => <option value={enemyCount} key={`enemy_count${enemyCount}`}>{`${enemyCount}体`}</option>)}
                                </select>
                                <span className="ml-1">フィールド</span>
                                <select className="enemy_count" aria-label="フィールド" value={turn.field} onChange={(e) => changeField(e)}>
                                    {Object.keys(FIELD_LIST)
                                        .filter(value => Number(value) === turn.field || !isCapturing)
                                        .map(field => <option value={field} key={`field${field}`}>{FIELD_LIST[field]}</option>)}
                                </select>
                                {turn.camp !== 0 ? <span className="ml-1">{constants.CAMP[turn.camp]}</span> : null}
                            </div>
                        </div>
                    </div>
                    <OverDriveGauge turn={turn} />
                </div>
                <div className="turn_header_top">
                    <BuffIconComponent buffList={turn.enemyDebuffList} loopLimit={7} loopStep={2} placeNo={7} clickBuffIcon={clickBuffIcon} />
                    <TranscendGauge turn={turn} />
                    <SynchroGauge turn={turn} />
                </div>
            </div>
            <div className="party_member">
                <div className="flex front_area">
                    {[0, 1, 2].map(placeNo =>
                        <UnitComponent turn={turn} key={`unit${placeNo}`} placeNo={placeNo} selectedPlaceNo={selectedPlaceNo} args={args} />
                    )}
                </div>
                <div className="flex back_area">
                    {[3, 4, 5].map(placeNo =>
                        <UnitComponent turn={turn} key={`unit${placeNo}`} placeNo={placeNo} selectedPlaceNo={selectedPlaceNo} args={args} />
                    )}
                    {!isBackExpanded && actionArea}
                </div>
            </div>
            <div className="remark_area">
                {isBackExpanded && actionArea}
                <textarea className="remark_text" aria-label="備考" placeholder={isCapturing ? undefined : "備考"}
                    onChange={(e) => changeRemark(e)} value={turn.userOperation.remark} />
            </div>
            <div>
                <ReactModal
                    isOpen={modalSetting.isOpen}
                    onRequestClose={closeModal}
                    className={"modal-content " + (modalSetting.isOpen ? "modal-content-open" : "")}
                    overlayClassName={"modal-overlay " + (modalSetting.isOpen ? "modal-overlay-open" : "")}
                >
                    {
                        modalSetting.modalType === "target" ?
                            <ModalTargetSelection closeModal={closeModal} onSelect={handleSelectTarget} unitList={turn.unitList} />
                            : modalSetting.modalType === "effect" ?
                                <ModalEffectSelection closeModal={closeModal} onSelect={handleSelectEffect} effectType={modalSetting.effect_type} />
                                : modalSetting.modalType === "buff" ?
                                    <BuffDetailListComponent buffList={modalSetting.effect_type} />
                                    : modalSetting.modalType === "overdrive" ?
                                        <ModalTriggerOverDrive triggerOverDrive={triggerOverDrive} closeModal={closeModal}
                                            overDriveLevel={Math.floor(initOverDriveGauge / 100)} maxOverDriveGauge={turn.maxOverDriveGauge} />
                                        : modalSetting.modalType === "unitConfig" &&
                                        <ModalUnitConfig turn={turn} placeNo={modalSetting.modalIndex} closeModal={closeModal} updateUnitData={updateUnitData} />
                    }
                </ReactModal>
            </div>
        </div>
    )
});

export default TurnData
