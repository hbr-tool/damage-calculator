import React, { useState, useRef, useEffect, useCallback } from "react";
import ReactModal from "react-modal";
import {
    BUFF, EFFECT
} from "utils/const";
import BuffField from "./BuffField";
import AbilityCheckbox from "./AbilityCheckbox";
import PassiveCheckbox from "./PassiveCheckbox";
import Resonance from "./Resonance";
import BuffBulkSetting from "./BuffBulkSetting";
import BuffDetail from "./BuffDetail";
import { getBestBuffKeys, getBuffKey, isAloneActivation, isOnlyBuff, isOnlyUse } from "components/dmgCalc/logic/buffSelection";
import { filteredOrb, isOverlap } from "components/dmgCalc/logic/buffCandidates";
import { getReceiveDisplayRate } from "components/dmgCalc/logic/effectSize";

// React.memo の子に渡す空配列。描画のたびに新しい [] を渡すと memo が効かないため共有する（書き換えないこと）
const EMPTY_LIST = Object.freeze([]);

// 弱点になったときに選び直すバフ（心眼・脆弱）
const WEAK_BUFF_KEY_LIST = [
    getBuffKey(EFFECT.GRANT_BUFF, BUFF.MINDEYE),
    getBuffKey(EFFECT.GRANT_DEBUFF, BUFF.FRAGILE),
    getBuffKey(EFFECT.GRANT_DEBUFF, BUFF.ETERNAL_FRAGILE),
];
// DP が残っているときに選び直すバフ（DP 防御力ダウン）
const DP_BUFF_KEY_LIST = [
    getBuffKey(EFFECT.GRANT_DEBUFF, BUFF.DEFENSEDP),
    getBuffKey(EFFECT.GRANT_DEBUFF, BUFF.ETERNAL_DEFENSEDP),
];
const CHARGE_BUFF_KEY = getBuffKey(EFFECT.GRANT_BUFF, BUFF.CHARGE);
const FUNNEL_BUFF_KEY = getBuffKey(EFFECT.GRANT_BUFF, BUFF.FUNNEL);

const BuffArea = ({ argument, buffGroup, abilityList, passiveList, resonanceList, isWeak, isDp, selectList, selectionBase, tactics, burst, isWarmUp, enemyName }) => {
    const {
        attackInfo,
        selectBuffKeyMap, setSelectBuffKeyMap,
        buffSettingMap, setBuffSkillLv,
        abilitySettingMap, setAbilityChecked,
        passiveSettingMap, setPassiveChecked,
        attackUpBuffs, defDownBuffs, criticalBuffs,
    } = argument;

    const [checkUpdate, setCheckUpdate] = useState(true);

    let buffKeyList = {};
    attackUpBuffs.forEach(buff => {
        buffKeyList[getBuffKey(buff.effect, buff.kind)] = [];
    });
    defDownBuffs.forEach(buff => {
        buffKeyList[getBuffKey(buff.effect, buff.kind)] = [];
    });
    criticalBuffs.forEach(buff => {
        buffKeyList[getBuffKey(buff.effect, buff.kind)] = [];
    });

    // スキルレベル変更（1個目・2個目の両方に反映する）
    const handleChangeSkillLv = useCallback((buffKindKey, buffKey, lv) => {
        setBuffSkillLv(buffKindKey, buffKey, lv);
    }, [setBuffSkillLv]);

    const handleSelectChange = useCallback((buffKey, newSelect) => {
        setSelectBuffKeyMap(prev => ({ ...prev, [buffKey]: newSelect }));
    }, [setSelectBuffKeyMap]);

    const handleAbilityChange = useCallback((e, key) => {
        setAbilityChecked(key, e.target.checked);
    }, [setAbilityChecked]);

    const handlePassiveChange = useCallback((e, key) => {
        setPassiveChecked(key, e.target.checked);
    }, [setPassiveChecked]);

    // 全て外す
    const selectNoneBuff = () => {
        Object.keys(selectBuffKeyMap).forEach((buffKey) => {
            handleSelectChange(buffKey, []);
        })
    }

    // 指定したバフの中から最良の組み合わせを選ぶ
    const getBestKeys = (buffKey, buffItemList) => {
        const overlap = isOverlap(attackUpBuffs, defDownBuffs, criticalBuffs, buffKey);
        return getBestBuffKeys(buffKey, buffItemList, buffSettingMap, overlap);
    }

    // 種別の全候補から最良の組み合わせを選ぶ
    const getBestKeysOfKind = (buffKey) => {
        let kindBuffList = buffGroup[buffKey] ? buffGroup[buffKey][0] : [];
        kindBuffList = filteredOrb(kindBuffList, false);

        const buffItemList = [
            ...kindBuffList.filter(buffInfo =>
                !isOnlyUse(attackInfo, buffInfo)
            ),
            ...kindBuffList.filter(buffInfo =>
                !(isAloneActivation(buffInfo) || isOnlyBuff(attackInfo, buffInfo) || isOnlyUse(attackInfo, buffInfo))
            ),
        ];
        return getBestKeys(buffKey, buffItemList);
    }

    // バフ一括設定
    const setMultiBuff = (settingBuffList) => {
        Object.keys(buffKeyList).forEach(buffKey => {
            const buffItemList = Object.entries(settingBuffList).flatMap(([key, count]) => {
                if (count === 0) return [];
                const buffList = [];
                Object.keys(buffGroup).forEach(key => {
                    buffGroup[key][0].forEach(buff => {
                        buffList.push(buff);
                    });
                })
                const [skillId, charaId] = key.split('-').map(Number);
                const matchedBuffs = buffList.filter(buffInfo =>
                    getBuffKey(buffInfo.effect_type, buffInfo.effect_no) === buffKey &&
                    buffInfo.skill_id === skillId &&
                    buffInfo.use_chara_id === charaId
                );
                // countが1なら1回、2なら2回追加（同じ要素を重複追加）
                return Array(count).fill(matchedBuffs).flat();
            });
            handleSelectChange(buffKey, getBestKeys(buffKey, buffItemList));
        });
        closeModal();
    };

    // ---- 最適バフの自動選択 ----
    // 条件（部隊・攻撃スキル・敵・タクティクス・弱点・DP・しもべ数）が変わったら、1 回の setSelectBuffKeyMap でまとめて選び直す。
    // バフ設定（効果量）は同じ描画で計算済みの値なので、最新の効果量で選ぶ。
    const prevTriggerRef = useRef(null);
    useEffect(() => {
        const trigger = {
            selectList, attackId: attackInfo?.attack_id, enemyName, tactics, burst,
            isWeak, isDp, servantCount: attackInfo?.servantCount, selectionBase, isWarmUp,
        };
        const prev = prevTriggerRef.current;
        prevTriggerRef.current = trigger;
        const changed = (name) => !prev || prev[name] !== trigger[name];
        const mainChanged = ["selectList", "attackId", "enemyName", "tactics", "burst"].some(changed);
        // 可憐とカレンの切り替え（部隊や専用スキルは変わったが、selectionBase は同じ）。選んでいるバフを引き継ぐ
        const isStyleSwitch = mainChanged && !["selectionBase", "enemyName"].some(changed);

        setSelectBuffKeyMap(current => {
            let next = current;
            const set = (buffKey, keys) => { next = { ...next, [buffKey]: keys }; };

            // 弱点になったら心眼・脆弱を選び直す
            if (changed("isWeak") && attackInfo && isWeak) {
                WEAK_BUFF_KEY_LIST.forEach(buffKey => set(buffKey, checkUpdate ? getBestKeysOfKind(buffKey) : []));
            }
            // DP が残っていたら DP 防御力ダウンを選び直す
            if (changed("isDp") && attackInfo && isDp) {
                DP_BUFF_KEY_LIST.forEach(buffKey => set(buffKey, checkUpdate ? getBestKeysOfKind(buffKey) : []));
            }
            // 攻撃キャラの潜在アビリティ（ウォームアップ）の付け外しで、チャージを選び直す。自動選択しないときは、なくなった選択だけ外す
            if (changed("isWarmUp") && attackInfo) {
                set(CHARGE_BUFF_KEY, checkUpdate ? getBestKeysOfKind(CHARGE_BUFF_KEY)
                    : (next[CHARGE_BUFF_KEY] ?? []).filter(key => buffSettingMap[CHARGE_BUFF_KEY]?.[0]?.[key]));
            }
            if (mainChanged) {
                if (isStyleSwitch && checkUpdate) {
                    // なくなったバフを選んでいた種別だけ選び直す
                    Object.keys(buffKeyList).forEach(buffKey => {
                        const isExist = next[buffKey]?.every(key => !key || buffSettingMap[buffKey]?.[0]?.[key]);
                        if (!isExist) set(buffKey, getBestKeysOfKind(buffKey));
                    });
                } else if (checkUpdate) {
                    next = { ...buffKeyList };
                    if (attackInfo) {
                        Object.keys(buffKeyList).forEach(buffKey => set(buffKey, getBestKeysOfKind(buffKey)));
                    }
                } else {
                    // 存在しないバフの選択を外す
                    Object.keys(next).forEach(buffKey => {
                        set(buffKey, next[buffKey].map(selectedKey => buffSettingMap[buffKey]?.[0]?.[selectedKey] ? selectedKey : ""));
                    });
                }
            }
            // 山脇様のしもべ変更
            if (changed("servantCount") && checkUpdate && buffGroup[FUNNEL_BUFF_KEY]) {
                set(FUNNEL_BUFF_KEY, getBestKeys(FUNNEL_BUFF_KEY, buffGroup[FUNNEL_BUFF_KEY][0]));
            }
            return next;
        });
        // 選び直しのきっかけになる値だけを deps にする（効果量やチェックの変更では選び直さない。従来どおり）
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [selectList, attackInfo?.attack_id, enemyName, tactics, burst, isWeak, isDp, attackInfo?.servantCount, isWarmUp]);

    const [modal, setModal] = React.useState({
        isOpen: false,
        mode: "",
        buffInfo: {},
        index: 0,
    });
    const openModal = useCallback((mode, buffInfo, index) =>
        setModal({ isOpen: true, mode: mode, buffInfo: buffInfo, index: index }), []);
    const closeModal = () => setModal({ isOpen: false, mode: "" });

    return (
        <div className="buff_area text-right mx-auto">
            <div className="flex justify-between items-center w-full">
                {/* 押し間違えないよう、2 つのボタンの間を空ける（狭い画面では縦に並ぶ） */}
                <div className="ml-6 flex flex-col sm:flex-row gap-1 sm:gap-2">
                    <input
                        className="buff_btn"
                        defaultValue="全て外す"
                        type="button"
                        onClick={selectNoneBuff}
                    />
                    <input
                        className="buff_btn"
                        defaultValue="一括設定"
                        onClick={() => openModal("bulkSetting")}
                        type="button"
                    />
                </div>
                <div className="flex items-center">
                    <input id="auto_skill" type="checkbox" checked={checkUpdate} onChange={(e) => setCheckUpdate(e.target.checked)} />
                    <label className="checkbox01 ml-2" htmlFor="auto_skill">
                        スタイル/攻撃スキル/敵選択時に最適スキルを自動選択する
                    </label>
                </div>
            </div>
            <div className="text-center">
                <table className="buff_table">
                    <colgroup>
                        <col className="title_column pc_only" />
                        <col className="type_column" />
                        <col className="skill_name_column" />
                        <col className="reinforce_column" />
                        <col className="skill_lv_column" />
                    </colgroup>
                    <tbody>
                        <tr className="sp_only">
                            <td className="kind" colSpan="4">
                                バフ
                            </td>
                        </tr>
                        {attackUpBuffs.map((buffDef, index) => {
                            const buffKey = `${getBuffKey(buffDef.effect, buffDef.kind)}`
                            const totalRowCount = attackUpBuffs.reduce((sum, buff) => {
                                return sum + (buff.overlap ? 2 : 1);
                            }, 0);
                            return (
                                <BuffField key={buffKey}
                                    index={index}
                                    buffDef={buffDef}
                                    rowSpan={totalRowCount}
                                    buffKey={buffKey}
                                    attackInfo={attackInfo}
                                    buffInnerList={buffGroup[buffKey] || EMPTY_LIST}
                                    buffSettingMap={buffSettingMap[buffKey] || EMPTY_LIST}
                                    handleChangeSkillLv={handleChangeSkillLv}
                                    selectedKey={selectBuffKeyMap[buffKey] || EMPTY_LIST}
                                    handleSelectChange={handleSelectChange}
                                    openModal={openModal}
                                    displayRate={buffDef.effect === EFFECT.GRANT_BUFF ? getReceiveDisplayRate(argument, buffDef.kind) : 1}
                                />
                            )
                        })}
                        <tr className="sp_only">
                            <td className="kind" colSpan="4">
                                デバフ
                            </td>
                        </tr>
                        {defDownBuffs.map((buffDef, index) => {
                            const buffKey = `${getBuffKey(buffDef.effect, buffDef.kind)}`
                            const totalRowCount = defDownBuffs.reduce((sum, buff) => {
                                return sum + (buff.overlap ? 2 : 1);
                            }, 0);
                            return (
                                <BuffField key={buffKey}
                                    index={index}
                                    rowSpan={totalRowCount}
                                    buffDef={buffDef}
                                    buffKey={buffKey}
                                    attackInfo={attackInfo}
                                    buffInnerList={buffGroup[buffKey] || EMPTY_LIST}
                                    buffSettingMap={buffSettingMap[buffKey] || EMPTY_LIST}
                                    handleChangeSkillLv={handleChangeSkillLv}
                                    selectedKey={selectBuffKeyMap[buffKey] || EMPTY_LIST}
                                    handleSelectChange={handleSelectChange}
                                    openModal={openModal}
                                    displayRate={buffDef.effect === EFFECT.GRANT_BUFF ? getReceiveDisplayRate(argument, buffDef.kind) : 1}
                                />
                            )
                        })}
                        <tr className="sp_only">
                            <td className="kind" colSpan="4">
                                CRT
                            </td>
                        </tr>
                        {criticalBuffs.map((buffDef, index) => {
                            const buffKey = `${getBuffKey(buffDef.effect, buffDef.kind)}`
                            const totalRowCount = criticalBuffs.reduce((sum, buff) => {
                                return sum + (buff.overlap ? 2 : 1);
                            }, 0);
                            return (
                                <BuffField key={buffKey}
                                    index={index}
                                    rowSpan={totalRowCount}
                                    buffDef={buffDef}
                                    buffKey={buffKey}
                                    attackInfo={attackInfo}
                                    buffInnerList={buffGroup[buffKey] || EMPTY_LIST}
                                    buffSettingMap={buffSettingMap[buffKey] || EMPTY_LIST}
                                    handleChangeSkillLv={handleChangeSkillLv}
                                    selectedKey={selectBuffKeyMap[buffKey] || EMPTY_LIST}
                                    handleSelectChange={handleSelectChange}
                                    openModal={openModal}
                                    displayRate={buffDef.effect === EFFECT.GRANT_BUFF ? getReceiveDisplayRate(argument, buffDef.kind) : 1}
                                />
                            )
                        })}
                        <tr className="sp_only">
                            <td className="kind" colSpan="5">
                                アビリティ
                            </td>
                        </tr>
                        <tr>
                            <td className="kind pc_only" rowSpan="4">
                                アビリティ
                            </td>
                            <td>攻撃者</td>
                            <td className="text-left" colSpan="3">
                                <AbilityCheckbox attackInfo={attackInfo} abilityList={abilityList} rengeArea={0}
                                    abilitySettingMap={abilitySettingMap} handleAbilityChange={handleAbilityChange} />
                            </td>
                        </tr>
                        <tr>
                            <td>前衛</td>
                            <td className="text-left" colSpan="3">
                                <AbilityCheckbox attackInfo={attackInfo} abilityList={abilityList} rengeArea={1}
                                    abilitySettingMap={abilitySettingMap} handleAbilityChange={handleAbilityChange} />
                            </td>
                        </tr>
                        <tr>
                            <td>後衛</td>
                            <td className="text-left" colSpan="3">
                                <AbilityCheckbox attackInfo={attackInfo} abilityList={abilityList} rengeArea={2}
                                    abilitySettingMap={abilitySettingMap} handleAbilityChange={handleAbilityChange} />
                            </td>
                        </tr>
                        <tr>
                            <td>全体</td>
                            <td className="text-left" colSpan="3">
                                <AbilityCheckbox attackInfo={attackInfo} abilityList={abilityList} rengeArea={3}
                                    abilitySettingMap={abilitySettingMap} handleAbilityChange={handleAbilityChange} />
                            </td>
                        </tr>
                        <tr className="sp_only">
                            <td className="kind" colSpan="5">
                                パッシブ
                            </td>
                        </tr>
                        <tr>
                            <td className="kind pc_only">パッシブ</td>
                            <td className="text-left" colSpan="4">
                                <PassiveCheckbox passiveList={passiveList}
                                    passiveSettingMap={passiveSettingMap} handlePassiveChange={handlePassiveChange} />
                            </td>
                        </tr>
                        <tr className="sp_only">
                            <td className="kind" colSpan="5">
                                共鳴アビリティ
                            </td>
                        </tr>
                        <tr>
                            <td className="kind pc_only">共鳴</td>
                            <td className="text-left" colSpan="4">
                                <Resonance resonanceList={resonanceList} />
                            </td>
                        </tr>
                    </tbody>
                </table>
            </div>
            <div className="mt-1 mx-auto text-left">
                <div className="font-bold">＜＜注意事項＞＞</div>
                <ul>
                    <li>・バフ強化/デバフ強化/桜花の矢によるデバフ強化は、「詳細」ボタンで設定してください。</li>
                    <li>・一括設定は全てのスキルに適用されます。</li>
                    <li>・異時層EX3章のダメージ減衰は現在未対応です。</li>
                    <li>・スコアアタックの難易度で EX を選んだときのみ、専用のオーバードライブ補正が適用されます。</li>
                    <li>・味方ステータス上昇は、闘志・吉兆・吉兆強化が該当します。</li>
                    <li>・敵ステータス低下は、厄・ハッキング・魔王への畏怖・蝕・禍・猛毒が該当します。</li>
                    <li className="text-base font-bold text-red-500 underline">
                        <a href="https://hbr-tool.github.io/old-damage-calculator/">旧ダメージ計算ツール</a>
                    </li>
                </ul>
                <div className="mx-auto text-right">
                    <a
                        className="text-blue-700 underline hover:text-blue-900"
                        href="https://marshmallow-qa.com/ldboixq5xyndo94">
                        不具合/要望受付フォーム
                    </a>
                </div>
            </div>
            <ReactModal
                isOpen={modal.isOpen}
                onRequestClose={closeModal}
                className={"modal-content " + (modal.isOpen ? "modal-content-open" : "")}
                overlayClassName={"modal-overlay " + (modal.isOpen ? "modal-overlay-open" : "")}
            >
                {
                    modal.mode === "bulkSetting" && <BuffBulkSetting buffGroup={buffGroup} attackInfo={attackInfo} setMultiBuff={setMultiBuff} />
                }
                {
                    modal.mode === "buffDetail" &&
                    (
                        <BuffDetail argument={argument} buffInfo={modal.buffInfo} index={modal.index} closeModal={closeModal} />
                    )
                }
            </ReactModal>
        </div >
    )
};

// argument に state を含めないので、HP/DP/破壊率の変更では再描画されない
export default React.memo(BuffArea);
