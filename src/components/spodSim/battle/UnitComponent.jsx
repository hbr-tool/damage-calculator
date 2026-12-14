import React from "react";
import { getCharaData, getSkillData } from "utils/common";
import { ABILITY_ID, SKILL_ID, BUFF, ROLE, ATTRIBUTE, COST_TYPE, PHYSICAL_NAME, ELEMENT_NAME } from "utils/const";
import { ABILITY_TIMING } from "components/spodSim/const";
import * as constants from "utils/const";
import BuffIconComponent from "./BuffIconComponent";
import icons from 'assets/thumbnail';
import crossIcon from 'assets/img/cross.png';
import { changeStyle } from "utils/const";
import changeIcon from 'assets/img/IconSwitchSkill.png';
import { canTriggerShini, checkAbilityExist, checkBuffExist, getSkillIdToAttackInfo, isUsableInShini } from "components/spodSim/logic/check";
import { getSpCost } from "components/spodSim/logic/cost";

const UnitSp = ({ unit }) => {
    let unitSp;
    let unitEp = unit.ep;
    let skill = getSkillData(unit.selectSkillId);
    if (unit.spCost >= 90) {
        unitSp = 0;
    } else {
        unitSp = unit.sp + unit.overDriveSp;
        if (unitSp > 99) unitSp = 99;
        unitEp = unit.ep + unit.overDriveEp;
        if (unitEp > 20) unitEp = 20;

        if (skill.cost_type === COST_TYPE.EP) {
            unitEp -= skill.use_cost;
        } else {
            unitSp -= unit.spCost;
        }
    }

    let className = "unit_sp" + (unitSp < 0 ? " minus" : "");
    return (
        <>
            <div className={className}>
                <span>{unitSp + (unit.addSp > 0 ? ("+" + unit.addSp) : "")}</span>
                {
                    (unit.ep !== 0 ? <span className="unit_ep">{`${unitEp}`}</span> : "")
                }
            </div>
        </>
    )
}

// スキル選択欄は選択肢の計算が重いので memo する。props はすべて比較する（changeSkill は TurnData で参照を固定している）。
// 選択中のターンの変更や表示モードの変更では描画し直さない
const UnitSkillSelect = React.memo(({ turn, field, unit, placeNo, selectSkillId, triggerOverDrive, changeSkill, isCapturing }) => {
    if (unit.blank) {
        return (
            <select className={"unit_skill invisible"} >
            </select>
        );
    }
    let skillList = unit.skillList
    if (placeNo < 3) {
        skillList = skillList.filter(skill => {
            switch (skill.skill_attribute) {
                case ATTRIBUTE.NORMAL_ATTACK:
                    // 通常攻撃
                    return unit.style.styleInfo.role !== ROLE.ADMIRAL;
                case ATTRIBUTE.COMMAND_ACTION:
                    // 指揮行動
                    return unit.style.styleInfo.role === ROLE.ADMIRAL;
                case ATTRIBUTE.IMMERSION:
                    // 没入
                    return unit.immersion === 0;
                case ATTRIBUTE.PURSUIT_ONLY:
                    // 追撃のみ発動可能
                    return false;
                default:
                    break;
            }

            const HIDDEN_SKILL_ID = [SKILL_ID.NONE, SKILL_ID.PURSUIT, SKILL_ID.AUTO_PURSUIT]
            if (HIDDEN_SKILL_ID.includes(skill.skill_id)) {
                // 非表示スキルリスト
                return false;
            }
            return isUsableInShini(unit, skill);
        })
    } else {
        skillList = unit.skillList.filter(skill => {
            switch (skill.skill_id) {
                case SKILL_ID.AUTO_PURSUIT:
                    if (checkAbilityExist(unit[`ability_${ABILITY_TIMING.OTHER}`], ABILITY_ID.AUTO_PURSUIT)) {
                        // 自動追撃
                        return true;
                    }
                    break;
                case SKILL_ID.NONE:
                    // なし
                    return true;
                case SKILL_ID.PURSUIT:
                    // 追撃
                    return true;
                default:
                    break;
            }
            return false;
        })
    }

    const recoil = unit.buffList.filter((obj) => obj.buff_no === BUFF.RECOIL);
    let not_action = (recoil.length > 0 || !unit.style || (turn.additionalTurn && !unit.additionalTurn && placeNo <= 2))
    let className = "unit_skill align_left " + (not_action ? "invisible" : "");
    let physical = getCharaData(unit.style.styleInfo.chara_id).physical;
    return (<select className={className}
        onMouseDown={(e) => e.stopPropagation()}
        onClick={(e) => e.stopPropagation()}
        onChange={(e) => changeSkill(Number(e.target.value), placeNo)} value={unit.selectSkillId} >
        {skillList.filter((obj) => obj.skill_id === unit.selectSkillId || !isCapturing).map(skill => {
            let text = skill.skill_name;
            let spCost = 0;
            switch (skill.skill_attribute) {
                case ATTRIBUTE.NORMAL_ATTACK:
                    // 通常攻撃
                    text += `(${PHYSICAL_NAME[physical]}・${ELEMENT_NAME[unit.normalAttackElement]})`;
                    break;
                case ATTRIBUTE.COMMAND_ACTION:
                case ATTRIBUTE.IMMERSION:
                    // 指揮行動・没入
                    break;
                case ATTRIBUTE.PURSUIT:
                    // 追撃
                    text += `(${PHYSICAL_NAME[physical]})`;
                    break;
                default:
                    if (skill.skill_id === SKILL_ID.NORMAL_ATTACK || skill.skill_id === SKILL_ID.NONE) {
                        break;
                    }
                    let attack = "";
                    const attackInfo = getSkillIdToAttackInfo(turn, unit, skill.skill_id);
                    if (attackInfo) {
                        attack = `${PHYSICAL_NAME[physical]}・${ELEMENT_NAME[attackInfo.attack_element]}/`;
                    }
                    switch (skill.cost_type) {
                        case COST_TYPE.EP:
                            text += `(${attack}EP${skill.use_cost})`;
                            break;
                        case COST_TYPE.CT:
                            text += `(${attack}CT${skill.use_cost})`;
                            break;
                        case COST_TYPE.OVERDRIVE:
                            text += `(${attack}OD${skill.use_cost}%)`;
                            break;
                        case COST_TYPE.TOKEN:
                            let tokenCost = skill.use_cost;
                            if (skill.use_cost === 99) {
                                tokenCost = unit.token;
                            }
                            text += `(${attack}token${tokenCost})`;
                            break;
                        default:
                            spCost = getSpCost(turn, skill, unit);
                            text += `(${attack}${spCost})`;
                            break;
                    }
                    break;
            }
            return (<option value={skill.skill_id} key={`skill${skill.skill_id}${skill.attack_id}`}>{text}</option>)
        }
        )}
    </select>
    );
});

const UnitComponent = ({ turn, placeNo, selectedPlaceNo, args }) => {
    const {
        changeUnitStyle, changeSkill, changeSelectUnit, clickBuffIcon, clickUnitConfig, changeKishin, changeShini,
        isActiveTurn, hideMode, isCapturing
    } = args;
    const unit = turn.unitList.filter(unit => unit.placeNo === placeNo)[0];

    let icon = icons[unit?.style?.styleInfo?.image_url] || crossIcon;
    let loopLimit = 3;
    if (hideMode) {
        loopLimit = 4;
    }
    let className = "flex " + (placeNo === selectedPlaceNo ? "unit_selected" : "");
    // 選んだ対象（ターンに反映されているもの）
    let targetIcon = undefined;
    if (unit && !unit.blank && unit.selectSkillId && unit.buffTargetCharaId) {
        const targetUnit = turn.unitList.filter(other => other?.style?.styleInfo.chara_id === unit.buffTargetCharaId)[0];
        targetIcon = icons[targetUnit?.style?.styleInfo?.image_url]
    }

    return (
        <div className="relative unit_select text-xs">
            <UnitSkillSelect turn={turn} field={turn.field}
                unit={unit} placeNo={placeNo} changeSkill={changeSkill} selectSkillId={unit.selectSkillId} triggerOverDrive={turn.triggerOverDrive} isCapturing={isCapturing} />
            <div className={className} style={{ height: '48px' }} onClick={(e) => { changeSelectUnit(e, placeNo) }}>
                <div>
                    <img className="unit_style" src={icon} alt="" />
                    {
                        unit?.style?.styleInfo ? <UnitSp unit={unit} /> : null
                    }
                    {changeStyle[unit?.style?.styleInfo.style_id] &&
                        <img
                            className="absolute style_change mt-[-40px] left-[0px] w-[24px] h-[24px] cursor-grab"
                            src={changeIcon}
                            alt={"変更"}
                            onClick={() => { changeUnitStyle(placeNo, changeStyle[unit?.style?.styleInfo.style_id]) }}
                        />
                    }
                    {targetIcon &&
                        <div className="absolute mt-[-40px] left-[24px] w-[24px] h-[24px] rounded-full ring-2 ring-red-500 overflow-hidden">
                            <img
                                className="absolute style_change"
                                src={targetIcon}
                                alt={"対象"}
                            />
                        </div>
                    }
                </div>
                {(placeNo <= 2 || hideMode) &&
                    <BuffIconComponent buffList={unit.buffList} loopLimit={loopLimit} loopStep={2} placeNo={placeNo} clickBuffIcon={clickBuffIcon} />
                }
            </div>
            {isActiveTurn && !unit.blank ?
                <>
                    <div className="ml-2">
                        <input type="button" value="調整" onClick={() => clickUnitConfig(placeNo)} />
                    </div>
                    {unit.token !== 0 &&
                        <div className="flex text-sm">
                            <span>
                                Token {unit.token}
                            </span>
                        </div>
                    }
                    {unit?.style?.styleInfo?.style_id === constants.STYLE_ID.TEDUKA && (() => {
                        // 行動不能
                        if (checkBuffExist(unit.buffList, BUFF.RECOIL) ) {
                            return null;
                        }
                        if (unit.kishinTurn > 0 && unit.kishinTurn < 3) {
                            return (
                                <div className="flex text-sm">
                                    <span>
                                        鬼神化 {unit.kishinTurn}ターン
                                    </span>
                                </div>
                            );
                        };
                        // ターンに反映されている鬼神化の発動（checked を常に真偽値にする）
                        const kishin = !!turn.triggerKishin;
                        return (
                            <div className="flex text-sm">
                                <span>
                                    <input id="kishin" type="checkbox" checked={kishin} onChange={() => changeKishin(!kishin)} />
                                    <label className="checkbox01" htmlFor="kishin">
                                        鬼神化
                                    </label>
                                </span>
                            </div>
                        );
                    })()}
                    {unit.isShini && !turn.triggerShini &&
                        <div className="flex text-sm">
                            <span>神威状態</span>
                        </div>
                    }
                    {/* このターンに発動した神威化は、チェックを外すと取り消せる */}
                    {(canTriggerShini(unit) || (unit.isShini && turn.triggerShini)) &&
                        <div className="flex text-sm">
                            <span>
                                <input id="shini" type="checkbox" checked={!!turn.triggerShini} onChange={() => changeShini(!turn.triggerShini)} />
                                <label className="checkbox01" htmlFor="shini">
                                    神威化
                                </label>
                            </span>
                        </div>
                    }
                    {/* <div>
                                敵行動
                            </div>
                            <div className="flex text-sm">
                                <span className="">
                                    被弾
                                </span>
                                <select>
                                    {[0, 1, 2, 3].map(value => <option value={value} key={`hit${value}`}>{value}</option>)}</select>
                                回
                            </div>
                            <div className="text-sm">
                                残DP
                                <input type="number" className="w-12" value={100} min={0} max={150}></input>
                                %
                            </div> */}
                </>
                : null
            }
        </div >
    )
};

export default UnitComponent;