import * as common from "utils/common";
import { ATTRIBUTE, STATUS_KBN, JEWEL_TYPE, JEWEL_EXPLAIN, COST_TYPE, TYPE_PHYSICAL, TYPE_ELEMENT } from "utils/const";
import attribute from "assets/attribute";
import { AttackLineChart } from "components/dmgCalc/parts/SimpleLineChart";
import { useDamageState } from "components/dmgCalc/DamageStateContext";
import { getCharaIdToMember } from "components/dmgCalc/logic/member";
import { getStatAllUp, getStatus } from "components/dmgCalc/logic/status";
import { getSkillPower } from "components/dmgCalc/logic/damage";
import { getCostVariable } from "components/dmgCalc/logic/abilityEffect";

const AttackDetail = ({ argument: argumentWithoutState, attackInfo, setAttackInfo, selectAttackSkillLv, closeModal }) => {
    // logic の関数には state 入りの argument を渡す
    const state = useDamageState();
    const argument = { ...argumentWithoutState, state };
    const styleList = argument.styleList;
    const minPower = attackInfo.min_power * (1 + 0.05 * (selectAttackSkillLv - 1));
    const maxPower = attackInfo.max_power * (1 + 0.02 * (selectAttackSkillLv - 1));

    const memberInfo = getCharaIdToMember(styleList, attackInfo.chara_id);
    const enemyInfo = state.enemyInfo;
    const skillInfo = common.getSkillData(attackInfo.skill_id);

    const handlers = {
        collect: attackInfo.collect,
        attackInfo, skillInfo, memberInfo,
    };
    let statUp = getStatAllUp(argument, handlers);
    let enemyStatDown = 0;
    if (attackInfo.collect?.statDown) {
        enemyStatDown = Number(attackInfo.collect.statDown);
    }

    let criticalStatDown = Math.max(enemyStatDown, 50);
    let skillPower = getSkillPower(argument, handlers, attackInfo, selectAttackSkillLv, statUp, state, enemyInfo, enemyStatDown);
    let criticalPower = getSkillPower(argument, handlers, attackInfo, selectAttackSkillLv, statUp, state, enemyInfo, criticalStatDown);

    let enemyStat = Number(enemyInfo.enemy_stat) + (state.correction.stat_up || 0);
    let status = getStatus(argument, handlers, attackInfo, statUp);

    const jpnName = ["", "力", "器用さ", "体力", "精神", "知性", "運"];
    // 宝珠レベル
    let jewelLv = 0;
    const jewelType = memberInfo.styleInfo.jewel_type;
    if (jewelType === JEWEL_TYPE.ATTACK_UP) {
        jewelLv = memberInfo.jewelLv;
    }
    // 消費SP
    let spCost = 0;
    if (skillInfo.cost_type === COST_TYPE.SP) {
        spCost = getCostVariable(argument, handlers);
    }
    return (
        <div className="modal text-left mx-auto p-6">
            <div>
                <span className="damage_label">スキル詳細</span>
                <button className="modal-close" onClick={closeModal} aria-label="閉じる">&times;</button>
            </div>
            <div className="dmg-modal-body mx-auto grid grid-cols-[2fr_3fr] text-center">
                <span>スキル</span>
                <span>{attackInfo.attack_name}</span>
                <div></div>
                <div className="flex justify-center items-center h-full">
                    <div className="flex">
                        <img className="w-6 h-6" src={attribute[TYPE_PHYSICAL[attackInfo.attack_physical]]} alt="物理" />
                        <img className="w-6 h-6" src={attribute[TYPE_ELEMENT[attackInfo.attack_element]]} alt="属性" />
                        <span className={`range_area ${attackInfo.range_area === 1 ? "unit" : "all"}`}>
                            {attackInfo.range_area === 1 ? "単体" : "全体"}
                        </span>
                    </div>
                </div>
                <span>攻撃力</span>
                <span>{`${minPower.toLocaleString()}～${maxPower.toLocaleString()}`}</span>
                <div></div>
                <span>(スキルLv{selectAttackSkillLv})</span>
                <span>破壊係数</span>
                <span>{attackInfo.destruction}%</span>
                <span>HIT数</span>
                <span>{attackInfo.hit_count}</span>
                <span>消費SP</span>
                <span>{spCost}</span>
                {skillInfo.skill_attribute === ATTRIBUTE.SP_HALF &&
                    <>
                        <span>消費SP半減</span>
                        <div className="text-center status_checkbox">
                            <input type="checkbox" id="sphalf" checked={attackInfo.collect?.sphalf}
                                onChange={(e) => setAttackInfo({ ...attackInfo, collect: { ...attackInfo.collect, sphalf: e.target.checked } })} />
                            <label htmlFor="sphalf" className="checkbox01"></label>
                        </div>
                    </>
                }
                {skillInfo.skill_attribute === ATTRIBUTE.SP_ZERO &&
                    <>
                        <span>消費SP無し</span>
                        <div className="text-center status_checkbox">
                            <input type="checkbox" id="spzero" checked={attackInfo.collect?.spzero}
                                onChange={(e) => setAttackInfo({ ...attackInfo, collect: { ...attackInfo.collect, spzero: e.target.checked } })} />
                            <label htmlFor="spzero" className="checkbox01"></label>
                        </div>
                    </>
                }
                <span>参照ステータス</span>
                <span>
                    {attackInfo.ref_status_1 !== 0 ? <span className={`ref_status ${STATUS_KBN[attackInfo.ref_status_1]}`}>
                        {jpnName[attackInfo.ref_status_1]}</span> : null}
                    {attackInfo.ref_status_1 !== 0 && attackInfo.ref_status_2 !== 0 ? <span className={`ref_status ${STATUS_KBN[attackInfo.ref_status_1]}`}>
                        {jpnName[attackInfo.ref_status_1]}</span> : null}
                    {attackInfo.ref_status_2 !== 0 ? <span className={`ref_status ${STATUS_KBN[attackInfo.ref_status_2]}`}>
                        {jpnName[attackInfo.ref_status_2]}</span> : null}
                    {attackInfo.ref_status_3 !== 0 ? <span className={`ref_status ${STATUS_KBN[attackInfo.ref_status_3]}`}>
                        {jpnName[attackInfo.ref_status_3]}</span> : null}
                </span>
                {attackInfo.dp_damege !== 0 ? (
                    <>
                        <span>DP補正</span>
                        <span>+{attackInfo.dp_damege}%</span>
                    </>
                ) : null}
                {attackInfo.hp_damege !== 0 ? (
                    <>
                        <span>HP補正</span>
                        <span>+{attackInfo.hp_damege}%</span>
                    </>
                ) : null}
                {attackInfo.penetration && (
                    <>
                        <span>貫通クリティカル</span>
                        <span>+{attackInfo.penetration}%</span>
                    </>
                )}
            </div>
            <AttackLineChart status={Math.floor(status)} attackInfo={attackInfo} enemyStat={enemyStat} enemyStatDown={enemyStatDown} jewelLv={jewelLv} skillLv={selectAttackSkillLv} />
            <div className="mt-2">
                <span className="damage_label">使用者情報</span>
            </div>
            <div className="dmg-modal-body mx-auto grid grid-cols-2 text-center">
                <span>ステータス</span>
                <span>{Math.floor(status * 100) / 100}</span>
                <span>宝珠強化</span>
                <span className="explain">{`${JEWEL_EXPLAIN[memberInfo.styleInfo.jewel_type]}(Lv${memberInfo.jewelLv})`}</span>
                <span>味方ステータス上昇</span>
                <div className="flex justify-center items-center">
                    <select className="text-center w-16" id="bulkStatUp" value={attackInfo.collect?.statUp}
                        onChange={(e) => setAttackInfo({ ...attackInfo, collect: { ...attackInfo.collect, statUp: e.target.value } })} >
                        <option value="0">未設定</option>
                        <option value="20">20</option>
                        <option value="50">50</option>
                        <option value="80">80</option>
                        {/* <option value="100">100</option> */}
                    </select>
                </div>
                <span>敵ステータス低下</span>
                <div className="flex justify-center items-center">
                    <select className="text-center w-16" id="bulkStatDown" value={attackInfo.collect?.statDown}
                        onChange={(e) => setAttackInfo({ ...attackInfo, collect: { ...attackInfo.collect, statDown: e.target.value } })} >
                        <option value="0">未設定</option>
                        <option value="20">-20</option>
                        <option value="70">-70</option>
                        <option value="100">-100</option>
                        <option value="130">-130</option>
                    </select>
                </div>
            </div>
            <div className="mt-2">
                <label className="damage_label">スキル攻撃力</label>
            </div>
            <div className="dmg-modal-body mx-auto grid grid-cols-2 text-center">
                <span>クリティカル</span>
                <span>{criticalPower}</span>
                <span>通常ダメージ</span>
                <span>{skillPower}</span>
            </div>
        </div>
    )
}

export default AttackDetail;
