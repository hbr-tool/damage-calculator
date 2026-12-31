import React, { useState } from "react";
import ReactModal from "react-modal";
import { useStyleList } from "components/StyleListProvider";
import ModalPotentialSelect from "components/ModalPotentialSelect";
import ModalSkillSelectList from "components/ModalSkillSelectList";
import ModalStyleSelection from "components/ModalStyleSelection";
import StyleIcon from "components/StyleIcon";
import ImageSelect from "components/ImageSelect";
import { getTacticsAfterRemove, getTacticsAfterSetMember } from "utils/common";
import { TACTICS_LIST } from "utils/const";
import { SYNCHRO_GAUGE_LIST } from "components/spodSim/const";
import { SIMULATOR_POTENTIALS, SIMULATOR_POTENTIAL_NOTES } from "components/spodSim/logic/potential";
import { DragDropContext, Droppable, Draggable } from "@hello-pangea/dnd";
import editIcon from 'assets/img/edit.png';

const CharaSetting = ({ setSettingUpdate, tactics, setTactics, synchroGauge, setSynchroGauge }) => {
    const BRACELET_LIST = ["無し", "火撃", "氷撃", "雷撃", "光撃", "闇撃"];
    const EARRING_LIST = [10, 12, 15];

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
            setStyleList({ ...styleList, selectStyleList: updatedStyleList });
        }
    }

    // リセットボタン押下
    const resetStyle = () => {
        styleList.selectStyleList.forEach((style, index) => {
            localStorage.removeItem(`troops_${styleList.selectTroops}_${index}`);
        })
        setSettingUpdate(false);
        setStyleList({ ...styleList, selectStyleList: Array(6).fill(undefined) });
        setTactics(getTacticsAfterRemove(tactics, styleList.selectStyleList));
    }

    // 部隊変更
    const changeTroops = (e) => {
        if (e.target.value === styleList.selectTroops) {
            return;
        }
        const updatedStyleList = [...styleList.selectStyleList];
        updatedStyleList.forEach((style, index) => {
            removeMember(index);
        })
        let selectTroops = e.target.value;
        localStorage.setItem('select_troops', selectTroops);
        loadTroops(selectTroops, setTactics);
        setSettingUpdate(false);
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

    // 潜在アビリティの選択の表示
    const showPotential = (index) => {
        if (styleList.selectStyleList[index]) {
            openModal(index, "potential");
        }
    };

    const [modalSetting, setModalSetting] = useState({
        isOpen: false,
        modalIndex: -1,
        modalType: null,
    });
    const openModal = (index, type) => setModalSetting({ isOpen: true, modalIndex: index, modalType: type, });

    const closeModal = () => {
        // 潜在アビリティは、戦闘を始めなくてもダメージ計算機に反映されるように、ここで保存する
        if (modalSetting.modalType === "potential") {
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

    const clickSetMember = (index, style_id) => {
        setMember(index, style_id);
        setTactics(getTacticsAfterSetMember(tactics, styleList.selectStyleList, index, style_id));
        localStorage.setItem(`troops_${styleList.selectTroops}_${index}`, style_id);
        setSettingUpdate(false);
        closeModal();
    }

    const clickRemoveMember = (index) => {
        localStorage.removeItem(`troops_${styleList.selectTroops}_${index}`);
        removeMember(index);
        setTactics(getTacticsAfterRemove(tactics, styleList.selectStyleList, index));
        setSettingUpdate(false);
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

    return (
        <div id="chara_setting" className="grid grid-cols-7 text-center gap-y-px gap-x-0">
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
                {/* 部隊シンクロ（11 以降）だけ、ゲージの初期値を選ぶ */}
                {tactics > 10 &&
                    <div className="ml-2 flex items-center gap-x-1 text-base">
                        <label htmlFor="synchro_gauge">初期値</label>
                        <select id="synchro_gauge" className="text-right" value={synchroGauge} onChange={(e) => setSynchroGauge(Number(e.target.value))}>
                            {SYNCHRO_GAUGE_LIST.map(value => (
                                <option value={value} key={`synchro_gauge_${value}`}>{value}%</option>
                            ))}
                        </select>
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
                    <div className="status_rows">
                        <span className="label_status">限界突破</span>
                        <span className="label_status label_two_lines">ドライブ<br />ピアス</span>
                        <span className="label_status label_long text-xs leading-5 whitespace-nowrap">ブレスレット</span>
                        <span className="label_status">チェーン</span>
                        <span className="label_status">初期SP</span>
                        <span className="label_status">初期士気</span>
                        <span className="label_status">スキル</span>
                        <span className="label_status">潜在</span>
                    </div>
                    {styleList.selectStyleList.map((value, index) => {
                        let style = value;
                        let rarity = style ? style.styleInfo.rarity : 1;
                        let bracelet = style ? style.bracelet : 0;
                        let chain = style ? style.chain : 0;
                        let earring = style ? style.earring : 0;
                        let initSp = style ? style.initSp : 1;
                        let limit = style ? style.limitCount : 0;
                        let morale = style ? style.morale ? style.morale : 0 : 0;

                        return (
                            <div key={`chara_no${index}`} className="status_rows">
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
                                <select className="status" value={earring} onChange={(e) => { setSetting(index, "earring", e.target.value) }}>
                                    <option value="0">無し</option>
                                    {EARRING_LIST.map((value, index) => (
                                        <option value={value} key={`earring_${index}`}>{value}%</option>
                                    ))}
                                </select>
                                <select className="status" value={bracelet} onChange={(e) => { setSetting(index, "bracelet", e.target.value) }}>
                                    {BRACELET_LIST.map((value, index) => (
                                        <option value={index} key={`bracelet_${index}`}>{value}</option>
                                    ))}
                                </select>
                                <select className="status" value={chain} onChange={(e) => { setSetting(index, "chain", e.target.value) }}>
                                    {Array.from({ length: 4 }, (_, i) => (
                                        <option value={i} key={`chain_${i}`}>SP+{i}</option>
                                    ))}
                                </select>
                                <input className="status" value={initSp} type="number" onChange={(e) => { setSetting(index, "initSp", e.target.value) }} />
                                <select className="status" value={morale} onChange={(e) => { setSetting(index, "morale", e.target.value) }}>
                                    {Array.from({ length: 11 }, (_, i) => (
                                        <option value={i} key={`morale_${i}`}>{i}</option>
                                    ))}
                                </select>
                                <input className="status show_skill" defaultValue="設定" type="button" onClick={() => showSkillList(index)} />
                                <input className="status show_skill" value={style?.potentials?.length ? `${style.potentials.length}個` : "設定"} type="button"
                                    aria-label={`潜在アビリティ設定（${style?.potentials?.length ?? 0}個）`} onClick={() => showPotential(index)} />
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
                    <div className="status_rows">
                        <span className="label_status">限界突破</span>
                    </div>

                    {styleList.selectStyleList.map((style, index) => {
                        if (style?.supportStyleId) {
                            const support = style?.support;
                            let rarity = support ? support.styleInfo.rarity : 0;
                            let limit = support ? support.limitCount : 2;
                            return (
                                <div key={`suppport_chara_no${index}`} className="status_rows">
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
                            modalSetting.modalType === "potential" ?
                                <ModalPotentialSelect index={modalSetting.modalIndex} closeModal={closeModal}
                                    selectable={SIMULATOR_POTENTIALS} notes={SIMULATOR_POTENTIAL_NOTES} />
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
    )
};

// 設定エリアの部品。ターンの操作で親（SettingArea）が描画し直されても、props が変わらなければ描画しない
export default React.memo(CharaSetting);