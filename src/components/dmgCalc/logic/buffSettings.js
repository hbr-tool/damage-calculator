// バフ設定マップ、アビリティ・パッシブ設定（既定値 + 利用者の変更分）の組み立て
import { RANGE } from "utils/const";
import * as common from "utils/common";
import { canAttackFromBack, getCharaIdToMember } from "components/dmgCalc/logic/member";

// バフ設定マップ（バフ種別キー → [1個目, 2個目] → バフキー → 設定）の各設定を
// updater で作り直した新しいマップを返す。元のマップと設定オブジェクトは書き換えない。
// updater(setting, buffKindKey, index, buffKey) が undefined を返した設定はそのまま残す。
// バフ設定の変更分（buffOverrides.entries）のキー
export const getBuffEntryKey = (buffKindKey, index, buffKey) => `${buffKindKey}|${index}|${buffKey}`;

// バフ設定マップ（バフ種別キー → [1個目, 2個目] → バフキー → 設定）を候補から作る。
// 設定は既定値（skill_lv = max_lv）に利用者の変更分（entries）を重ね、calcEffectSize を計算して持たせる。
// prevMap（前回の結果）と値が同じ設定・内側のマップ・種別ごとの配列は前回の参照を使い回す（React.memo の子が再描画されないように）。
export const buildBuffSettingMap = (buffGroup, entries, calcEffectSize, prevMap) => {
    let mapChanged = !prevMap || Object.keys(prevMap).length !== Object.keys(buffGroup).length;
    const newMap = {};
    Object.keys(buffGroup).forEach(buffKindKey => {
        const prevKind = prevMap?.[buffKindKey];
        let kindChanged = !prevKind || prevKind.length !== buffGroup[buffKindKey].length;
        const newKind = buffGroup[buffKindKey].map((buffList, index) => {
            const prevInner = prevKind?.[index];
            let innerChanged = !prevInner;
            const newInner = {};
            buffList.forEach(buff => {
                const entry = entries[getBuffEntryKey(buffKindKey, index, buff.key)];
                const setting = {
                    effect_id: buff.effect_id,
                    skill_lv: entry?.skill_lv ?? buff.max_lv,
                    buffInfo: buff,
                    troopKbn: buff.troopKbn,
                };
                if (entry?.collect !== undefined) {
                    setting.collect = entry.collect;
                }
                setting.calcEffectSize = calcEffectSize(setting);
                const prev = prevInner?.[buff.key];
                if (prev && prev.buffInfo === setting.buffInfo && prev.skill_lv === setting.skill_lv
                    && prev.collect === setting.collect && prev.calcEffectSize === setting.calcEffectSize) {
                    newInner[buff.key] = prev;
                } else {
                    newInner[buff.key] = setting;
                    innerChanged = true;
                }
            });
            if (!innerChanged && Object.keys(newInner).length === Object.keys(prevInner).length) {
                return prevInner;
            }
            kindChanged = true;
            return newInner;
        });
        newMap[buffKindKey] = kindChanged ? newKind : prevKind;
        if (kindChanged) mapChanged = true;
    });
    return mapChanged ? newMap : prevMap;
};

// アビリティ設定の既定値を作る（チェック状態と、チェックできるか）
export const createAbilitySettingMap = (abilityList, styleList, attackCharaId, tactics, burst) => {
    const settingMap = {};
    const isBackAttack = canAttackFromBack(tactics, burst, getCharaIdToMember(styleList, attackCharaId));
    abilityList.forEach(ability => {
        const key = `${ability.ability_id}-${ability.chara_id}`
        let checked = true;
        const abilityEffectList = common.getAbilityEffectList(ability.ability_id);
        // 条件も指定スキル（trigger_skill）も回数制限（first_only）もない効果は常に発動するので、チェックを外せない
        let disabled = abilityEffectList.some(effect => !effect.conditions && !effect.trigger_skill && !effect.first_only);
        let limitBorder = ability.limit_border;
        let memberInfo = getCharaIdToMember(styleList, ability.chara_id);
        let limitCount = memberInfo.limitCount;
        switch (abilityEffectList[0].range_area) {
            case RANGE.SELF:	// 自分
                disabled = limitCount < limitBorder || (ability.chara_id === attackCharaId && disabled);
                checked = limitCount >= limitBorder && ability.chara_id === attackCharaId;
                break
            case RANGE.ALLY_FRONT:	// 味方前衛
            case RANGE.ALLY_BACK:	// 味方後衛
                // 前衛または後衛かつ、本人以外
                if (((ability.activation_place === 1 || ability.activation_place === 2) && ability.chara_id !== attackCharaId) || !disabled) {
                    disabled = false;
                } else {
                    disabled = true;
                }
                checked = limitCount >= limitBorder && ability.chara_id === attackCharaId;
                break
            case RANGE.ALLY_ALL:	// 味方全体
            case RANGE.ENEMY_ALL:	// 敵全体
            case RANGE.OTHER:	    // その他
                // 前衛または後衛かつ、本人以外
                if (((ability.activation_place === 1 || ability.activation_place === 2) && ability.chara_id !== attackCharaId) || !disabled) {
                    disabled = false;
                } else {
                    disabled = true;
                }
                if (limitCount < limitBorder) {
                    disabled = true;
                    checked = false;
                }
                break;
            default:
                break;
        }
        // 後衛から攻撃できるときは、攻撃キャラ本人の前衛で発動するアビリティも外せる（限界突破数が足りないものは除く）
        if (isBackAttack && ability.chara_id === attackCharaId && ability.activation_place === 1 && !(limitCount < limitBorder)) {
            disabled = false;
        }
        settingMap[key] = {
            key: key,
            ability_id: ability.ability_id,
            chara_id: ability.chara_id,
            checked: checked,
            disabled: disabled,
            name: ability.chara_name,
        }
    });
    return settingMap;
};

// パッシブ設定の既定値を作る（すべてチェック）
export const createPassiveSettingMap = (passiveList) => {
    const settingMap = {};
    passiveList.forEach(passive => {
        settingMap[passive.key] = {
            key: passive.key,
            skill_id: passive.skill_id,
            chara_id: passive.chara_id,
            name: passive.chara_name,
            troopKbn: passive.troopKbn,
            checked: true,
        }
    });
    return settingMap;
};

// 既定値に利用者のチェック変更（key → checked）を重ねた新しいマップを返す。既定値は書き換えない
export const applyChecked = (defaults, checkedMap) => {
    const keys = Object.keys(checkedMap).filter(key => defaults[key]);
    if (keys.length === 0) return defaults;
    const settingMap = { ...defaults };
    keys.forEach(key => {
        settingMap[key] = { ...defaults[key], checked: checkedMap[key] };
    });
    return settingMap;
};
