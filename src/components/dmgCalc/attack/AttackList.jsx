import React, { useState, useEffect, useMemo } from "react";
import ReactModal from "react-modal";
import { useStyleList } from "components/StyleListProvider";
import skillAttack from "data/skillAttack";
import * as common from "utils/common";
import { KIND, EXCLUSIVE_KIND, TYPE_PHYSICAL, TYPE_ELEMENT, changeStyle } from "utils/const";
import attribute from "assets/attribute";
import SkillUnique from "./SkillUnique";
import AttackDetail from "./AttackDetail";

// 習得元のスタイルでしか使えないスキルの攻撃なら 1
const isExclusive = (attack) => EXCLUSIVE_KIND.includes(common.getSkillData(attack.skill_id).skill_kind) ? 1 : 0;

const AttackList = ({ argument }) => {
    const { styleList } = useStyleList();
    const [modal, setModal] = useState(false);

    const {
        attackInfo, setAttackInfo,
        selectAttackSkillLv, setSelectAttackSkillLv
    } = argument;

    const handleChangeAttackId = (value) => {
        const masterAttackInfo = getAttackInfo(value);
        if (masterAttackInfo) {
            // skillAttack マスタの行を書き換えないよう、コピーしてから値を加える
            const physical = common.getCharaData(masterAttackInfo.chara_id).physical;
            const selectAttackInfo = { ...masterAttackInfo, attack_physical: physical };
            setSelectAttackSkillLv(selectAttackInfo.max_lv);
            if (attackInfo.collect?.statDown) {
                selectAttackInfo.collect = {
                    statDown: attackInfo.collect.statDown,
                    statUp: attackInfo.collect.statUp,
                };
            }
            setAttackInfo(selectAttackInfo);
        }
    }

    const getAttackInfo = (value) => {
        const filteredAttack = memberAttackList.filter((obj) => obj.attack_id === value);
        return filteredAttack.length > 0 ? filteredAttack[0] : undefined;
    }

    const [checkSpecial, setCheckSpecial] = useState(true);

    const memberAttackList = useMemo(() => {
        let memberAttackList = [];
        for (let memberInfo of styleList.selectStyleList) {
            if (!memberInfo) continue;
            const matchedSkill = skillAttack.filter(skill =>
                common.canUseSkill(common.getSkillData(skill.skill_id), memberInfo.styleInfo)
            ).filter(skill => !(memberInfo.exclusionSkillList.includes(skill.skill_id))
            ).filter(skill => {
                const skillInfo = common.getSkillData(skill.skill_id);
                return !checkSpecial || [KIND.EX_GENERATE, KIND.EX_EXCLUSIVE].includes(skillInfo.skill_kind);
            }
            ).sort((x, y) => // 専用スキルを先に並べる
                isExclusive(y) - isExclusive(x) || y.skill_id - x.skill_id);
            if (matchedSkill.length > 0) {
                memberAttackList.push(...matchedSkill);
            }
        }
        return memberAttackList;
    }, [checkSpecial, styleList.selectStyleList]);

    /* eslint-disable react-hooks/exhaustive-deps */
    useEffect(() => {
        // 可憐とカレンの切り替えで変わった攻撃は、元のスタイルに戻したら切り替え前の攻撃（switchFrom）に戻す
        const returnAttack = attackInfo?.switchFrom && memberAttackList.find(a => a.attack_id === attackInfo.switchFrom);
        if (!attackInfo || returnAttack || !memberAttackList.some(a => a.attack_id === attackInfo.attack_id)) {
            if (memberAttackList.length > 0) {
                // 可憐とカレンの切り替えで専用スキルがなくなったときは、同じキャラの攻撃（専用スキルが先頭）にし、設定を引き継ぐ
                const switchAttack = returnAttack || (attackInfo && styleList.selectStyleList.some(member =>
                    member?.styleInfo.chara_id === attackInfo.chara_id && changeStyle[member.styleInfo.style_id])
                    && memberAttackList.find(attack => attack.chara_id === attackInfo.chara_id));
                const firstAttack = switchAttack || memberAttackList[0];
                const newInfo = {
                    ...firstAttack,
                    attack_physical: common.getCharaData(firstAttack.chara_id).physical,
                };
                if (switchAttack && !returnAttack) {
                    newInfo.switchFrom = attackInfo.switchFrom ?? attackInfo.attack_id;
                }
                if (switchAttack && attackInfo.collect) {
                    const { statDown, statUp } = attackInfo.collect;
                    newInfo.collect = { statDown, statUp };
                }
                setAttackInfo(newInfo);
                setSelectAttackSkillLv(switchAttack && Number(selectAttackSkillLv) < Number(attackInfo.max_lv)
                    ? Math.min(selectAttackSkillLv, newInfo.max_lv) : newInfo.max_lv);
            } else {
                setAttackInfo(undefined);
                setSelectAttackSkillLv(undefined);
            }
        }
    }, [memberAttackList, attackInfo]);
    /* eslint-enable react-hooks/exhaustive-deps */

    return (
        <div className="attack_area surround_area mx-auto mt-2 adjust_width">
            <label className="area_title">攻 撃</label>
            <div className="flex">
                <select className="ml-6 align_left" id="attack_list" value={attackInfo?.attack_id} onChange={e => handleChangeAttackId(Number(e.target.value))}>
                    {styleList.selectStyleList.filter(memberInfo => memberInfo).map((memberInfo, index) => {
                        let charaData = common.getCharaData(memberInfo.styleInfo.chara_id)
                        return (
                            <optgroup key={`chara${memberInfo.styleInfo.chara_id}`} label={charaData.chara_name}>
                                {memberAttackList.filter(obj =>
                                    obj.chara_id === memberInfo.styleInfo.chara_id
                                ).map((skill, index) => {
                                    return (
                                        <option key={`attack${skill.attack_id}`} value={skill.attack_id} data-chara_id={skill.chara_id}>
                                            {skill.attack_name}
                                        </option>
                                    );
                                })}
                            </optgroup>
                        )
                    })}
                </select>
                {attackInfo && (() => {
                    const { attack_element, range_area } = attackInfo;
                    const attack_physical = common.getCharaData(attackInfo.chara_id).physical;
                    return (
                        <>
                            <div className="lv">
                                <select id="skill_lv" value={selectAttackSkillLv} onChange={e => setSelectAttackSkillLv(e.target.value)} >
                                    {attackInfo && (() =>
                                        Array.from({ length: attackInfo.max_lv }, (_, i) => i + 1).map(value => (
                                            <option key={`skill${value}`} value={value}>
                                                {value}
                                            </option>
                                        ))
                                    )()}
                                </select>
                            </div>
                            <img className="w-6 h-6" src={attribute[TYPE_PHYSICAL[attack_physical]]} alt="物理" />
                            <img className="w-6 h-6" src={attribute[TYPE_ELEMENT[attack_element]]} alt="属性" />
                            <span className={`range_area ${range_area === 1 ? "unit" : "all"}`}>
                                {range_area === 1 ? "単体" : "全体"}
                            </span>
                        </>
                    );
                })()}
            </div>
            <div className="ml-6">
                <div className="mb-2">
                    <input id="skill_special_display" type="checkbox" checked={checkSpecial} onChange={e => setCheckSpecial(e.target.checked)} />
                    <label className="checkbox01" htmlFor="skill_special_display">
                        EXスキル以外を非表示にする
                    </label>
                    {attackInfo &&
                        <input type="button" className="w-20 ml-12 default" value="スキル詳細" onClick={() => setModal(true)} />
                    }
                </div>
                <SkillUnique attackInfo={attackInfo} setAttackInfo={setAttackInfo} />
            </div>
            <ReactModal
                isOpen={modal}
                onRequestClose={() => setModal(false)}
                className={"modal-content " + (modal ? "modal-content-open" : "")}
                overlayClassName={"modal-overlay " + (modal ? "modal-overlay-open" : "")}
            >
                <AttackDetail argument={argument} attackInfo={attackInfo} setAttackInfo={setAttackInfo}
                    selectAttackSkillLv={selectAttackSkillLv} closeModal={() => setModal(false)} />
            </ReactModal>
        </div >
    )
};

// argument に state を含めないので、HP/DP/破壊率の変更では再描画されない
export default React.memo(AttackList);
