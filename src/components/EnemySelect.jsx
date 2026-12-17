import React, { useState } from "react";
import ReactModal from "react-modal";
import { ENEMY_CLASS } from "utils/const";
import enemyList from "data/enemyList";
import { updateEnemyStatus } from "utils/enemy";
import ModalEnemySelect, { getClassLabel, getEnemyLabel } from "components/ModalEnemySelect";
import "assets/styles/enemySelect.css";

// currentEnemyInfo: 画面で編集中の敵情報（自由入力の保存に使う）。省略時はマスタの値を保存する。
const EnemySelect = ({ enemyClass, enemySelect, handleChange, isFreeInput, currentEnemyInfo }) => {
    const [isOpen, setIsOpen] = useState(false);

    let enemyInfo = enemyList.find((obj) => obj.enemy_class === enemyClass && obj.enemy_class_no === enemySelect);
    if (!enemyInfo) {
        enemyInfo = enemyList[0];
    }

    // モーダルで敵を選んだとき
    const selectEnemy = (newClass, newSelect) => {
        localStorage.setItem("enemy_class", newClass);
        localStorage.setItem("enemy_select", newSelect);
        setIsOpen(false);
        handleChange(Number(newClass), Number(newSelect));
    };

    // 敵保存ボタンクリック
    const clickEnemySave = () => {
        let enemyName = window.prompt("敵名称を入力してください", enemyInfo.enemy_name || ("敵" + enemySelect));
        if (enemyName === null) {
            return;
        }
        const saveEnemyInfo = { ...(currentEnemyInfo ?? enemyInfo), enemy_name: enemyName };
        localStorage.setItem("free_enemy_" + enemySelect, JSON.stringify(saveEnemyInfo));
        // 保存した値をマスタに反映し、再選択したときに読み込まれるようにする
        updateEnemyStatus(Number(enemySelect), saveEnemyInfo);
        handleChange(Number(enemyClass), Number(enemySelect));
    }

    return (
        <>
            <div id="enemy_select">
                <button type="button" id="enemy_select_button" onClick={() => setIsOpen(true)}
                    title={`${getClassLabel(enemyClass)} ／ ${getEnemyLabel(enemyInfo)}`}>
                    <span className="enemy_select_class">{getClassLabel(enemyClass)}</span>
                    <span className="enemy_select_name">{getEnemyLabel(enemyInfo)}</span>
                </button>
                <select value={enemyInfo.enemy_count} disabled id="enemy_select_count" >
                    <option value="1">1体</option>
                    <option value="2">2体</option>
                    <option value="3">3体</option>
                </select>
                {enemyClass === ENEMY_CLASS.FREE_INPUT ?
                    <input id="enemy_save" type="button" value="保存" onClick={clickEnemySave} />
                    : null
                }
            </div>
            <ReactModal
                isOpen={isOpen}
                onRequestClose={() => setIsOpen(false)}
                className={"modal-content enemy_picker_modal " + (isOpen ? "modal-content-open" : "")}
                overlayClassName={"modal-overlay " + (isOpen ? "modal-overlay-open" : "")}
            >
                <ModalEnemySelect enemyClass={enemyClass} enemySelect={enemySelect} isFreeInput={isFreeInput}
                    onSelect={selectEnemy} closeModal={() => setIsOpen(false)} />
            </ReactModal>
        </>
    )
};

export default EnemySelect;
