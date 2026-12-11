import React, { useState } from "react";
import ReactModal from "react-modal";
import { useStyleList } from "components/StyleListProvider";
import ModalSkillSelectList from "components/ModalSkillSelectList";
import ModalStyleSelection from "components/ModalStyleSelection";
import StyleIcon from "components/StyleIcon";
import ImageSelect from "components/ImageSelect";
import { getSkillData } from "utils/common";
import * as common from "utils/common";
import { SKILL_ID, STATUS_KBN, COST_TYPE, EFFECT, TACTICS_LIST } from "utils/const";
import { DragDropContext, Droppable, Draggable } from "@hello-pangea/dnd";
import editIcon from 'assets/img/edit.png';
import { checkPawapuroExist } from "components/dmgCalc/logic/member";
import { getBuffKey } from "components/dmgCalc/logic/buffSelection";
import { getCostVariable } from "components/dmgCalc/logic/abilityEffect";

const CharaStatus = ({ argument }) => {
    const {
        attackInfo,
        selectBuffKeyMap,
        buffSettingMap,
        otherSetting,
        setOtherSetting,
        tactics, setTactics,
        burst, setBurst
    } = argument;
    const { styleList, setStyleList, saveStyle, loadStyle,
        setMember, loadTroops, removeMember, setLastUpdatedIndex } = useStyleList();
    const [supportTroops, setSupportTroops] = useState(false);

    // 設定変更
    const setSetting = (index, item, value) => {
        if (styleList.selectStyleList[index]) {
            const updatedStyleList = [...styleList.selectStyleList];
            updatedStyleList[index] = {
                ...updatedStyleList[index],
                [item]: Number(value)
            };
            setLastUpdatedIndex(index);
            setStyleList({ ...styleList, selectStyleList: updatedStyleList });
        }
    }

    // リセットボタン押下
    const resetStyle = () => {
        styleList.selectStyleList.forEach((style, index) => {
            localStorage.removeItem(`troops_${styleList.selectTroops}_${index}`);
        })
        setStyleList({ ...styleList, selectStyleList: Array(6).fill(undefined) });
        resetAutoTactics(getStyleIds(styleList.selectStyleList), []);
    }

    // 部隊変更
    const changeTroops = (e) => {
        if (e.target.value === styleList.selectTroops) {
            return;
        }
        // loadTroops が部隊全体を置き換えるため、事前のメンバー削除は不要
        let selectTroops = e.target.value;
        localStorage.setItem('select_troops', selectTroops);
        loadTroops(selectTroops, setTactics);
        setOtherSetting({ ...otherSetting, collect: { ...otherSetting.collect, statDown: 0, statUp: 0 } });
    }

    // 部隊名変更
    const editTroopsName = () => {
        let troopsName = localStorage.getItem(`troops_${styleList.selectTroops}_name`);
        if (troopsName === null) {
            troopsName = "部隊" + (styleList.selectTroops);
        }
        troopsName = window.prompt("保存名称を入力してください", troopsName);
        if (troopsName === null) {
            return;
        }
        localStorage.setItem(`troops_${styleList.selectTroops}_name`, troopsName);
        setStyleList({ ...styleList, troopsName: troopsName });
    }

    // メンバー入れ替え
    const handleOnDragEnd = (result) => {
        if (!result.destination) return;

        const updatedStyleList = [...styleList.selectStyleList];
        const [removed] = updatedStyleList.splice(result.source.index, 1);
        updatedStyleList.splice(result.destination.index, 0, removed);

        updatedStyleList.forEach((style, index) => {
            let style_id = null;
            if (style) {
                style_id = style.styleInfo.style_id;
            }
            localStorage.setItem(`troops_${styleList.selectTroops}_${index}`, style_id);
        })

        setStyleList({ ...styleList, selectStyleList: updatedStyleList });
    };

    // スキルリストの表示    
    const showSkillList = (index) => {
        if (styleList.selectStyleList[index]) {
            openModal(index, "skill");
        }
    };

    const [modalSetting, setModalSetting] = useState({
        isOpen: false,
        modalIndex: -1,
        modalType: null,
    });
    const openModal = (index, type) => setModalSetting({ isOpen: true, modalIndex: index, modalType: type, });

    const closeModal = () => {
        if (modalSetting.modalType === "skill") {
            setLastUpdatedIndex(modalSetting.modalIndex);
        }
        setModalSetting({ isOpen: false });
    };

    const clickSupportMember = (index) => {
        openModal(index, "support")
        setNarrowStyle({ ...narrowStyle, element: styleList.selectStyleList[index].styleInfo.element });
    }

    const [narrowStyle, setNarrowStyle] = useState({
        physical: null,
        element: null,
        role: null,
        rarity: [true, true, false, false],
        target: "none",
        buff_1: "-1",
        buff_2: "-1",
        buff_3: "-1",
    });

    // メンバーが外れたときのタクティクスの見直し。
    // 外れたスタイルが自動選択するタクティクスを選択中で、残りのメンバーにそのタクティクスのスタイルがいなければ、
    // 部隊の読み込み時と同じく残りのメンバーから決め直す（該当なしは 0）。手で選んだ別のタクティクスはそのまま。
    const resetAutoTactics = (beforeStyleIds, afterStyleIds) => {
        if (!tactics) return;
        const removedAuto = beforeStyleIds
            .filter(id => !afterStyleIds.includes(id))
            .some(id => common.styleIdToTactics(id) === tactics);
        if (!removedAuto) return;
        const remainingTactics = afterStyleIds.map(id => common.styleIdToTactics(id));
        if (remainingTactics.includes(tactics)) return;
        setTactics(Math.max(0, ...remainingTactics));
    }

    const getStyleIds = (list) => list.filter(member => member).map(member => member.styleInfo.style_id);

    const clickSetMember = (index, style_id) => {
        // setMember と同じく、同じキャラがほかの枠にいれば入れ替わる
        const beforeStyleIds = getStyleIds(styleList.selectStyleList);
        const newCharaId = common.getStyleData(style_id)?.chara_id;
        const afterList = [...styleList.selectStyleList];
        afterList.forEach((member, i) => {
            if (i !== index && member?.styleInfo.chara_id === newCharaId) {
                afterList[i] = afterList[index];
            }
        });
        const afterStyleIds = [...getStyleIds(afterList.filter((_, i) => i !== index)), style_id];

        setMember(index, style_id);
        let tactics = common.styleIdToTactics(style_id);
        if (tactics) {
            setTactics(tactics);
        } else {
            resetAutoTactics(beforeStyleIds, afterStyleIds);
        }
        localStorage.setItem(`troops_${styleList.selectTroops}_${index}`, style_id);
        closeModal();
    }

    const clickRemoveMember = (index) => {
        const beforeStyleIds = getStyleIds(styleList.selectStyleList);
        const afterStyleIds = getStyleIds(styleList.selectStyleList.filter((_, i) => i !== index));
        localStorage.removeItem(`troops_${styleList.selectTroops}_${index}`);
        removeMember(index);
        resetAutoTactics(beforeStyleIds, afterStyleIds);
        closeModal();
    }

    // 設定変更
    const setSupportSetting = (index, item, value) => {
        if (styleList.selectStyleList[index]) {
            const updatedStyleList = [...styleList.selectStyleList];
            updatedStyleList[index] = {
                ...updatedStyleList[index],
                support: {
                    ...updatedStyleList[index].support,
                    [item]: Number(value)
                }
            };
            saveStyle(updatedStyleList[index].support, false);
            setLastUpdatedIndex(index);
            setStyleList({ ...styleList, selectStyleList: updatedStyleList });
        }
    }

    const clickSetSupportMember = (index, styleId) => {
        const updatedStyleList = [...styleList.selectStyleList];
        updatedStyleList[index] = {
            ...updatedStyleList[index],
            supportStyleId: styleId,
            support: loadStyle(styleId)
        };
        saveStyle(updatedStyleList[index]);
        setStyleList({ ...styleList, selectStyleList: updatedStyleList });
        closeModal();
    }

    const clickRemoveSupportMember = (index) => {
        const updatedStyleList = [...styleList.selectStyleList];
        updatedStyleList[index] = {
            ...updatedStyleList[index],
            supportStyleId: undefined,
            support: {}
        };
        saveStyle(updatedStyleList[index]);
        setStyleList({ ...styleList, selectStyleList: updatedStyleList });
        closeModal();
    }

    const isPawapuro = checkPawapuroExist(styleList.selectStyleList);
    return (
        <>
            <div id="chara_status" className="grid grid-cols-7 text-center gap-y-px gap-x-0">
                <span className="mt-3 mb-3 small_font">部隊選択</span>
                <div className="col-span-6 flex">
                    {Array.from({ length: 9 }, (_, i) => {
                        let className = "troops_btn " + (i === Number(styleList.selectTroops) ? "selected_troops" : "")
                        return (
                            <input key={i}
                                className={className}
                                aria-pressed={i === Number(styleList.selectTroops)}
                                defaultValue={i}
                                onClick={(e) => changeTroops(e)}
                                type="button"
                            />
                        )
                    })}
                </div>
                <span className="mt-1 small_font">部隊名</span>
                <div className="col-span-3 flex justify-center">
                    <span className="text-base">{styleList.troopsName ? styleList.troopsName : `部隊${styleList.selectTroops}`}</span>
                    <input type="image" className="w-6 h-6" src={editIcon} onClick={editTroopsName} alt="編集" />
                </div>
                <div className="col-span-3 flex justify-center">
                    <input type="checkbox" className="switch" id="mode_switch" onChange={(e) => setSupportTroops(e.target.checked)} />
                    <label htmlFor="mode_switch" className="text-base">サポート設定</label>
                </div>
                <div className="mt-2">
                    ﾀｸﾃｨｸｽ
                </div>
                <div className="col-span-6 flex">
                    <ImageSelect
                        value={tactics}
                        onChange={setTactics}
                        options={TACTICS_LIST}
                        className="w-48"
                    />
                    {tactics !== 0 && tactics < 10 &&
                        <div className="ml-2 flex items-center text-base">
                            <input className="" id="burst100" type="checkbox" checked={burst} onChange={(e) => setBurst(e.target.checked)} />
                            <label htmlFor="burst100" className="checkbox01">100%バースト</label>
                        </div>
                    }
                    {tactics > 10 &&
                        <div className="ml-2 flex items-center text-base">
                            <input className="" id="burst1000" type="checkbox" checked={burst} onChange={(e) => setBurst(e.target.checked)} />
                            <label htmlFor="burst1000" className="checkbox01">1000%バースト</label>
                        </div>
                    }
                </div>
                <div className="mt-2">
                    <span className="small_font">スタイル</span>
                    <input defaultValue="リセット" id="style_reset_btn" type="button" onClick={resetStyle} />
                </div>
                <div className="col-span-6 flex">
                    <DragDropContext onDragEnd={handleOnDragEnd}>
                        <Droppable droppableId="droppable" direction="horizontal">
                            {(provided) => (
                                <ul
                                    {...provided.droppableProps}
                                    ref={provided.innerRef}
                                    className="col-span-6"
                                    style={{
                                        display: 'flex',
                                        flexDirection: 'row',
                                        listStyleType: 'none',
                                        padding: 0,
                                    }}
                                >
                                    {styleList.selectStyleList.map((style, index) => {
                                        let id = `style_${index}`
                                        return (
                                            <Draggable key={id} draggableId={id} index={index}>
                                                {(provided) => (
                                                    <li
                                                        ref={provided.innerRef}
                                                        {...provided.draggableProps}
                                                        {...provided.dragHandleProps}
                                                        style={{
                                                            ...provided.draggableProps.style,
                                                            cursor: 'grab',
                                                            display: 'flex',
                                                            alignItems: 'center',
                                                            justifyContent: 'center',
                                                        }}
                                                    >
                                                        <StyleIcon styleId={style?.styleInfo.style_id} placeNo={index}
                                                            supportStyleId={!supportTroops && style?.supportStyleId}
                                                            onClick={() => { openModal(index, "style") }} />
                                                    </li>
                                                )}
                                            </Draggable>)
                                    })}
                                    {provided.placeholder}
                                </ul>
                            )}
                        </Droppable>
                    </DragDropContext>
                </div>
                {!supportTroops &&
                    <>
                        <div>
                            <span className="label_status">限界突破</span>
                            <span className="label_status">力</span>
                            <span className="label_status">器用さ</span>
                            <span className="label_status">体力</span>
                            <span className="label_status">精神</span>
                            <span className="label_status">知性</span>
                            <span className="label_status">運</span>
                            <span className="label_status">宝珠Lv</span>
                            <span className="label_status">トークン</span>
                            <span className="label_status">士気</span>
                            {isPawapuro &&
                                <span className="label_status">やる気</span>
                            }
                            <span className="label_status">スキル</span>
                            <span className="label_status">消費SP</span>
                        </div>

                        {styleList.selectStyleList.map((value, index) => {
                            let style = value;
                            let charaId = style ? style.styleInfo.chara_id : 0;
                            let rarity = style ? style.styleInfo.rarity : 0;
                            let str = style ? style.str : 600;
                            let dex = style ? style.dex : 600;
                            let con = style ? style.con : 600;
                            let mnd = style ? style.mnd : 600;
                            let int = style ? style.int : 600;
                            let luk = style ? style.luk : 600;
                            let limit = style ? style.limitCount : 2;
                            let jewel = style ? style.jewelLv : 0;
                            let token = style ? style.token ? style.token : 0 : 0;
                            let morale = style ? style.morale ? style.morale : 0 : 0;
                            let motivation = style ? style.motivation ? style.motivation : 0 : 0;
                            let results = [];
                            let useSpCost = {};
                            if (attackInfo && attackInfo.chara_id === charaId) {
                                for (let i = 1; i <= 3; i++) {
                                    if (STATUS_KBN[attackInfo["ref_status_" + i]]) {
                                        results.push(STATUS_KBN[attackInfo["ref_status_" + i]]);
                                    }
                                }
                                useSpCost[attackInfo.skill_id] = [attackInfo.collect];
                            }
                            for (const values of Object.values(selectBuffKeyMap)) {
                                // スキル → バフID → 設定（collect）の一覧。同じスキルの別のバフ（同時に付与するもの）は 1 回分、
                                // 同じバフを複数選んだときは、選んだ数だけ使ったものとして数える
                                let tempCount = {};
                                for (const [key, buffKey] of Object.entries(values)) {
                                    if (!buffKey) continue;
                                    const [kind, buffId, useCharaId] = buffKey.split("_");
                                    if (Number(useCharaId) !== charaId) continue;
                                    if (kind === "ability") continue;
                                    const skillEffect = common.getBuffIdToEffect(Number(buffId));
                                    if (!skillEffect) continue;
                                    const buffKindKey = getBuffKey(skillEffect.effect_type, skillEffect.effect_no);

                                    if (buffSettingMap[buffKindKey] && buffSettingMap[buffKindKey][key][buffKey]) {
                                        let buffSetting = buffSettingMap[buffKindKey][key][buffKey];
                                        if (skillEffect.skill_id !== SKILL_ID.MEGA_DESTROYER) {
                                            const value = buffSetting.collect ?? {};
                                            ((tempCount[skillEffect.skill_id] ??= {})[buffId] ??= []).push(value);
                                        }
                                    }

                                    if (skillEffect.effect_type === EFFECT.GRANT_BUFF || skillEffect.effect_type === EFFECT.GRANT_DEBUFF) {
                                        for (const buffEffect of common.getBuffEffect(skillEffect.effect_no)) {
                                            for (let i = 1; i <= 2; i++) {
                                                const statusKey = buffEffect[`ref_status_${i}`];
                                                if (STATUS_KBN[statusKey]) {
                                                    results.push(STATUS_KBN[statusKey]);
                                                }
                                            }
                                        }
                                    }
                                }
                                for (const [skillId, buffCollects] of Object.entries(tempCount)) {
                                    // 一番多く選んだバフの数を、そのスキルを使った回数とする
                                    const collects = Object.values(buffCollects)
                                        .reduce((max, list) => list.length > max.length ? list : max, []);
                                    if (!useSpCost[skillId] || useSpCost[skillId].length < collects.length ||
                                        getSortKey(useSpCost[skillId][0]) > getSortKey(collects[0]) || getSortKey(useSpCost[skillId][1]) > getSortKey(collects[1])) {
                                        useSpCost[skillId] = collects;
                                    }
                                }
                            };
                            let strClassName = "status " + (results.includes("str") ? "status_active" : "");
                            let dexClassName = "status " + (results.includes("dex") ? "status_active" : "");
                            let conClassName = "status " + (results.includes("con") ? "status_active" : "");
                            let mndClassName = "status " + (results.includes("mnd") ? "status_active" : "");
                            let intClassName = "status " + (results.includes("int") ? "status_active" : "");
                            let lukClassName = "status " + (results.includes("luk") ? "status_active" : "");
                            let spCost = 0;
                            function getSortKey(collect) {
                                if (!collect) return 0; // undefined の場合
                                if (collect.sphalf) return 1;
                                if (collect.spzero) return 2;
                                return 0; // どちらも false
                            }
                            for (const [key, values] of Object.entries(useSpCost)) {
                                let skill = getSkillData(key);
                                if (skill) {
                                    for (const collect of values
                                        .slice()
                                        .sort((a, b) => getSortKey(a) - getSortKey(b))
                                        .slice(0, 2)) {
                                        if (skill.cost_type === COST_TYPE.SP) {
                                            const handlers = {
                                                collect,
                                                skillInfo: skill,
                                                memberInfo: style,
                                            };
                                            spCost += Math.floor(
                                                getCostVariable(argument, handlers)
                                            );
                                        }
                                    }
                                }
                            }
                            return (
                                <div key={`chara_no${index}`}>
                                    <select className="status" value={limit} onChange={(e) => { setSetting(index, "limitCount", e.target.value) }}>
                                        {rarity <= 1 || rarity === 9 ?
                                            Array.from({ length: 5 }, (_, i) => (
                                                <option value={i} key={`limit_${i}`}>{i}</option>
                                            ))
                                            : null
                                        }
                                        {rarity === 2 ? <option value="10">10</option> : null}
                                        {rarity === 3 ? <option value="20">20</option> : null}
                                    </select>
                                    <input className={strClassName} value={str} type="number" onChange={(e) => { setSetting(index, "str", e.target.value) }} />
                                    <input className={dexClassName} value={dex} type="number" onChange={(e) => { setSetting(index, "dex", e.target.value) }} />
                                    <input className={conClassName} value={con} type="number" onChange={(e) => { setSetting(index, "con", e.target.value) }} />
                                    <input className={mndClassName} value={mnd} type="number" onChange={(e) => { setSetting(index, "mnd", e.target.value) }} />
                                    <input className={intClassName} value={int} type="number" onChange={(e) => { setSetting(index, "int", e.target.value) }} />
                                    <input className={lukClassName} value={luk} type="number" onChange={(e) => { setSetting(index, "luk", e.target.value) }} />
                                    <select className="status" value={jewel} onChange={(e) => { setSetting(index, "jewelLv", e.target.value) }}>
                                        {Array.from({ length: 6 }, (_, i) => (
                                            <option value={i} key={`jewel_${i}`}>{i}</option>
                                        ))}
                                    </select>
                                    <select className="status" value={token} onChange={(e) => { setSetting(index, "token", e.target.value) }} >
                                        {Array.from({ length: 11 }, (_, i) => (
                                            <option value={i} key={`token_${i}`}>{i}</option>
                                        ))}
                                    </select>
                                    <select className="status" value={morale} onChange={(e) => { setSetting(index, "morale", e.target.value) }}>
                                        {Array.from({ length: 11 }, (_, i) => (
                                            <option value={i} key={`morale_${i}`}>{i}</option>
                                        ))}
                                    </select>
                                    {isPawapuro &&
                                        <select className="status" style={{ fontSize: "0.75rem" }}
                                            value={motivation} onChange={(e) => { setSetting(index, "motivation", e.target.value) }}>
                                            {["超好調", "好調", "普通", "不調", "絶不調"].map((value, i) => (
                                                <option value={i} key={`motivation_${i}`}>{value}</option>
                                            ))}
                                        </select>
                                    }
                                    <input className="status show_skill" defaultValue="設定" type="button" onClick={() => showSkillList(index)} />
                                    <div>
                                        <span>{spCost}</span>
                                    </div>
                                </div>
                            )
                        })}
                    </>
                }
                {supportTroops &&
                    <>
                        <div className="mt-2">
                            <span className="small_font">サポート</span>
                        </div>
                        {styleList.selectStyleList.map((style, index) => {
                            const styleId = style?.supportStyleId;
                            if (style?.styleInfo?.style_id && (style?.styleInfo?.rarity <= 1 || style?.styleInfo?.rarity === 9)) {
                                return (
                                    <div key={`style_${index}`} className="cursor-pointer flex items-center justify-center">
                                        <StyleIcon styleId={styleId} placeNo={index} onClick={() => { clickSupportMember(index) }} styleClass="support_style" />
                                    </div>
                                )
                            } else {
                                return <div key={`style_${index}`} ></div>
                            }
                        })}
                        <div>
                            <span className="label_status">限界突破</span>
                        </div>

                        {styleList.selectStyleList.map((style, index) => {
                            if (style?.supportStyleId) {
                                const support = style?.support;
                                let rarity = support ? support.styleInfo.rarity : 0;
                                let limit = support ? support.limitCount : 2;
                                return (
                                    <div key={`suppport_chara_no${index}`}>
                                        <select className="status" value={limit} onChange={(e) => { setSupportSetting(index, "limitCount", e.target.value) }}>
                                            {rarity <= 1 || rarity === 9 ?
                                                Array.from({ length: 5 }, (_, i) => (
                                                    <option value={i} key={`limit_${i}`}>{i}</option>
                                                ))
                                                : null
                                            }
                                            {rarity === 2 ? <option value="10">10</option> : null}
                                            {rarity === 3 ? <option value="20">20</option> : null}
                                        </select>
                                    </div>
                                )
                            } else {
                                return <div key={`suppport_chara_no${index}`}></div>
                            }
                        })}
                    </>
                }
                <div>
                    <ReactModal
                        isOpen={modalSetting.isOpen}
                        onRequestClose={closeModal}
                        className={"modal-content modal-narrow " + (modalSetting.isOpen ? "modal-content-open" : "")}
                        overlayClassName={"modal-overlay " + (modalSetting.isOpen ? "modal-overlay-open" : "")}
                    >
                        {
                            modalSetting.modalType === "skill" ?
                                <ModalSkillSelectList index={modalSetting.modalIndex} closeModal={closeModal} />
                                :
                                modalSetting.modalType === "style" ?
                                    <ModalStyleSelection index={modalSetting.modalIndex} closeModal={closeModal}
                                        narrowStyle={narrowStyle} setNarrowStyle={setNarrowStyle}
                                        clickSetMember={clickSetMember} clickRemoveMember={clickRemoveMember} />
                                    :
                                    <ModalStyleSelection index={modalSetting.modalIndex} closeModal={closeModal}
                                        narrowStyle={narrowStyle} setNarrowStyle={setNarrowStyle}
                                        clickSetMember={clickSetSupportMember} clickRemoveMember={clickRemoveSupportMember} />
                        }
                    </ReactModal>
                </div>
            </div>
        </>
    )
};

// argument に state を含めないので、HP/DP/破壊率の変更では再描画されない
export default React.memo(CharaStatus);