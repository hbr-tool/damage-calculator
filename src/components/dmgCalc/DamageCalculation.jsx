import React, { useState, useMemo, useReducer, useRef, useLayoutEffect, useCallback, useDeferredValue } from "react";
import { useStyleList } from "components/StyleListProvider";
import AttackList from "./attack/AttackList";
import CharaStatus from "./chara/CharaStatus";
import ContentsArea from "./contents/ContentsArea";
import OtherSetting from "./chara/OtherSetting";
import PredictionScore from "./result/PredictionScore";
import DamageResult from "./result/DamageResult";
import BuffArea from "./buff/BuffArea";
import { DamageStateContext } from "./DamageStateContext";
import { ENEMY_CLASS } from "utils/const";
import { getBaseStyleId } from "utils/common";
import { isScoreAttackEx } from "utils/enemy";
import { reducer, createInitialState, getInitialEnemyData, getInitialTactics } from "./enemyStateReducer";
import { getDamageRateLimit, getDamageResult, getEnemyResist } from "components/dmgCalc/logic/damage";
import { getCharaIdToMember } from "components/dmgCalc/logic/member";
import { isDpRemaining } from "components/dmgCalc/logic/gauge";
import { hasPotential } from "components/dmgCalc/logic/potential";
import { generateBuffAbilityPassiveLists, generateResonanceList, getAttackUpBuffs, getCriticalBuffs, getDefenseDownBuffs } from "components/dmgCalc/logic/buffCandidates";
import { applyChecked, buildBuffSettingMap, createAbilitySettingMap, createPassiveSettingMap, getBuffEntryKey } from "components/dmgCalc/logic/buffSettings";
import { getEffectSize, getResistDownEffectSize } from "components/dmgCalc/logic/effectSize";

// 変更分がないときの共有オブジェクト（書き換えないこと）
const EMPTY_ENTRIES = Object.freeze({});

const DamageCalculation = () => {
    const { styleList } = useStyleList();
    const [attackInfo, setAttackInfo] = useState(undefined);
    const [selectAttackSkillLv, setSelectAttackSkillLv] = useState(undefined);

    // 初期データ取得（初回描画時のみ）
    const [initialEnemyData] = useState(getInitialEnemyData);
    const [initialTactics] = useState(getInitialTactics);

    // 状態管理
    const [enemyClass, setEnemyClass] = useState(initialEnemyData.enemyClass);
    const [enemySelect, setEnemySelect] = useState(initialEnemyData.enemySelect);
    // reducerState には resistDown を持たない（選択中のバフから描画時に計算して state に合成する）
    const [reducerState, dispatch] = useReducer(reducer, { enemyInfo: initialEnemyData.info, tactics: initialTactics }, createInitialState);

    const [selectBuffKeyMap, setSelectBuffKeyMap] = useState({});
    // 利用者が変えたバフ設定（skill_lv、collect）だけを持つ。候補が変わったら（selectionBase）破棄する
    const [buffOverrides, setBuffOverrides] = useState({ base: null, entries: {} });
    // 利用者が変えたアビリティ/パッシブのチェックだけを持つ。候補が変わったら（selectionBase）破棄する
    const [abilityOverrides, setAbilityOverrides] = useState({ base: null, checked: {} });
    const [passiveOverrides, setPassiveOverrides] = useState({ base: null, checked: {} });

    const [tactics, setTacticsValue] = useState(initialTactics);
    const [burst, setBurstValue] = useState(true);

    const [otherSetting, setOtherSetting] = useState({
        ring: "0",
        earring: "0",
        chain: "0",
        overdrive: "0",
        collect: {
            statDown: 0,
            statUp: 0,
        },
    });
    const [damageOption, setDamageOption] = useState({
        attackUp: 0,
        criticalRateUp: 0,
        criticalDamageUp: 0,
        attackUpEffectUp: 0,
        defenseDownEffectUp: 0,
        damageRateUp: 0,
        physicalDown: 0,
        elementDown: 0,
        funnelUp: 0,
        enemyDefenseRate: 100,
    });

    let attackCharaId = attackInfo?.chara_id;
    let selectList = styleList.selectStyleList.concat(styleList.subStyleList).map(style => {
        return style?.styleInfo.style_id + style?.exclusionSkillList.map(skill => skill).join(',');
    }).join(',');

    // 可憐とカレンを同じスタイルとして扱った selectList
    const baseSelectList = styleList.selectStyleList.concat(styleList.subStyleList).map(style => {
        return getBaseStyleId(style?.styleInfo.style_id) + style?.exclusionSkillList.join(',');
    }).join(',');
    // 切り替えで攻撃が変わったときは、切り替え前の攻撃（AttackList が入れる）
    const baseAttackId = attackInfo?.switchFrom ?? attackInfo?.attack_id;

    let limitList = styleList.selectStyleList.map(style => {
        const limitCount = style?.limitCount ?? "";
        return `${limitCount}`;
    }).join(',');

    let supportList = styleList.selectStyleList.map(style => {
        const styleId = style?.support?.styleInfo?.style_id ?? "";
        const limitCount = style?.support?.limitCount ?? "";
        return `${styleId},${limitCount}`;
    }).join(',');

    // 攻撃キャラが潜在アビリティのウォームアップ（チャージ）をセットしているか
    const isWarmUp = Boolean(attackInfo) && hasPotential(getCharaIdToMember(styleList, attackCharaId), "charge");

    // バフ・アビリティ・パッシブの候補。isWeak/isDp には依存しない（耐性ダウンの選択 → isWeak → 候補、の循環を作らないため）
    const { buffGroup, abilityList, passiveList } = useMemo(() => {
        return generateBuffAbilityPassiveLists(styleList, attackInfo, tactics, burst);
        // styleList/attackInfo は下の値が変わったときだけ見直す（ステータス入力のたびにバフ設定を初期化しないため。従来どおり）
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [attackInfo?.attack_id, attackInfo?.servantCount, limitList, selectList, tactics, burst, isWarmUp]);

    // 利用者の変更分（buffOverrides・abilityOverrides・passiveOverrides）が有効な範囲の目印。
    // 上の候補と同じ条件で作り直すが、可憐とカレンの切り替えと、ウォームアップの付け外し（候補が 1 つ増減するだけ）では変えない（変更分を引き継ぐ。候補にないものは使われない）
    const selectionBase = useMemo(() => ({}),
        // eslint-disable-next-line react-hooks/exhaustive-deps
        [baseAttackId, attackInfo?.servantCount, limitList, baseSelectList, tactics, burst]);

    const resonanceList = useMemo(() => {
        return generateResonanceList(styleList);
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [attackInfo?.attack_id, selectList, supportList]);

    // ---- アビリティ/パッシブ設定（既定値 + 利用者の変更分） ----
    // 既定値はアビリティ候補・攻撃キャラ・限界突破数が変わったときだけ作り直す。
    // 既定値が styleList から読むのは各メンバーの限界突破数だけなので、ステータス入力ではチェックを初期化しない。
    const abilityDefaults = useMemo(
        () => createAbilitySettingMap(abilityList, styleList, attackCharaId, tactics, burst),
        // eslint-disable-next-line react-hooks/exhaustive-deps
        [abilityList, limitList, attackCharaId, tactics, burst]);
    const abilitySettingMap = useMemo(
        () => abilityOverrides.base === selectionBase ? applyChecked(abilityDefaults, abilityOverrides.checked) : abilityDefaults,
        [abilityDefaults, abilityOverrides, selectionBase]);
    const passiveDefaults = useMemo(() => createPassiveSettingMap(passiveList), [passiveList]);
    const passiveSettingMap = useMemo(
        () => passiveOverrides.base === selectionBase ? applyChecked(passiveDefaults, passiveOverrides.checked) : passiveDefaults,
        [passiveDefaults, passiveOverrides, selectionBase]);

    // ---- バフ設定（候補 + 利用者の変更分 + 効果量） ----
    // 効果量の計算（getEffectSize）が読む state の項目だけで作り直す。HP/DP/破壊率の変更では再計算しない
    const effectState = useMemo(() => reducerState,
        // eslint-disable-next-line react-hooks/exhaustive-deps
        [reducerState.enemyInfo, reducerState.correction, reducerState.hard, reducerState.hardEx, reducerState.score]);
    const buffEntries = buffOverrides.base === selectionBase ? buffOverrides.entries : EMPTY_ENTRIES;
    // 前回の結果。値が変わらない設定は同じオブジェクトを使い回し、React.memo の子を再描画させない
    const prevBuffSettingMapRef = useRef(null);
    const buffSettingMap = useMemo(() => {
        const effectArgument = {
            styleList, state: effectState, abilitySettingMap, passiveSettingMap, resonanceList, tactics, burst, damageOption,
        };
        const result = buildBuffSettingMap(buffGroup, buffEntries, (setting) => {
            const memberInfo = getCharaIdToMember(styleList, setting.buffInfo.use_chara_id);
            return getEffectSize(effectArgument, setting.buffInfo, setting, memberInfo);
        }, prevBuffSettingMapRef.current);
        prevBuffSettingMapRef.current = result;
        return result;
    }, [buffGroup, buffEntries, styleList, effectState, abilitySettingMap, passiveSettingMap, resonanceList, tactics, burst, damageOption]);

    // ---- 耐性ダウン（選択中のバフから計算） ----
    const attackElement = attackInfo?.attack_element;
    const resistDownSize = attackInfo
        ? getResistDownEffectSize({ selectBuffKeyMap, buffSettingMap, attackInfo, damageOption, state: reducerState }, attackElement)
        : 0;
    const state = useMemo(() => {
        const resistDown = [0, 0, 0, 0, 0, 0];
        if (attackElement !== undefined) {
            resistDown[attackElement] = Number(resistDownSize);
        }
        return { ...reducerState, resistDown };
    }, [reducerState, attackElement, resistDownSize]);

    // 元々BUFFAREAの計算
    let isElement = false;
    let isWeak = false;
    // 破壊率が、この攻撃で増やせる上限（強ブレイク・超ダウン・タクティクスのバーストによる上乗せ込み）に達していなければ、破壊率UPの欄を出す
    const damageRateLimit = getDamageRateLimit({ attackInfo, styleList, state, tactics, burst });
    let isDamageRate = Number(state.damageRate) < damageRateLimit;
    if (attackInfo) {
        isElement = attackInfo.attack_element;
        const [physicalResist, elementResist] = getEnemyResist(attackInfo, state);
        isWeak = physicalResist * elementResist > 10000;
    }
    let isDp = isDpRemaining(state);

    // バフ欄の定義。選択中の部隊は、スタイル構成（selectList/supportList）が変わったときだけ見直す。
    const attackUpBuffs = useMemo(() => {
        return getAttackUpBuffs(isElement, isWeak, isDamageRate, attackInfo, styleList.selectStyleList);
        // attackInfo は chara_id、selectStyleList はスタイル構成しか使わないため、それぞれの値で判定する
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [isElement, isWeak, isDamageRate, attackCharaId, selectList, supportList]);
    const defDownBuffs = useMemo(() => {
        return getDefenseDownBuffs(isElement, isWeak, isDp, styleList.selectStyleList);
        // selectStyleList はキャラ構成しか使わないため、selectList で判定する
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [isElement, isWeak, isDp, selectList]);
    const criticalBuffs = useMemo(() => {
        return getCriticalBuffs(isElement, styleList.selectStyleList);
        // selectStyleList はスタイル構成しか使わないため、selectList で判定する
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [isElement, selectList]);

    // ---- 設定の更新（イベントハンドラから呼ぶ。参照は変わらない） ----
    const latestRef = useRef(null);
    useLayoutEffect(() => {
        latestRef.current = { buffGroup, selectionBase, selectBuffKeyMap, tactics, burst };
    });

    // タクティクス/バーストの変更。破壊率も同じイベントで計算し直す（敵の難易度やグレードはそのまま）
    const setTactics = useCallback((value) => {
        const { tactics, burst } = latestRef.current;
        if (value === tactics) return;
        latestRef.current = { ...latestRef.current, tactics: value };
        setTacticsValue(value);
        dispatch({ type: "SET_TACTICS", tactics: value, burst, prevTactics: tactics, prevBurst: burst });
    }, []);
    const setBurst = useCallback((value) => {
        const { tactics, burst } = latestRef.current;
        if (value === burst) return;
        latestRef.current = { ...latestRef.current, burst: value };
        setBurstValue(value);
        dispatch({ type: "SET_TACTICS", tactics, burst: value, prevTactics: tactics, prevBurst: burst });
    }, []);

    // 現在の候補に対する変更分を更新する。候補が変わっていたら（selectionBase）古い変更分は捨てる
    const updateBuffEntries = useCallback((updater) => {
        setBuffOverrides(prev => {
            const base = latestRef.current.selectionBase;
            const entries = prev.base === base ? prev.entries : EMPTY_ENTRIES;
            return { base, entries: updater(entries) };
        });
    }, []);

    // スキルレベル変更。1個目・2個目の両方に同じスキルレベルを反映する
    const setBuffSkillLv = useCallback((buffKindKey, buffKey, lv) => {
        updateBuffEntries(entries => {
            const newEntries = { ...entries };
            [0, 1].forEach(index => {
                const key = getBuffEntryKey(buffKindKey, index, buffKey);
                newEntries[key] = { ...newEntries[key], skill_lv: lv };
            });
            return newEntries;
        });
    }, [updateBuffEntries]);

    // 「詳細」での強化設定の変更
    const setBuffCollect = useCallback((buffKindKey, index, buffKey, item, value) => {
        updateBuffEntries(entries => {
            const key = getBuffEntryKey(buffKindKey, index, buffKey);
            const current = entries[key];
            return { ...entries, [key]: { ...current, collect: { ...(current?.collect ?? {}), [item]: value } } };
        });
    }, [updateBuffEntries]);

    const setAbilityChecked = useCallback((key, checked) => {
        setAbilityOverrides(prev => {
            const base = latestRef.current.selectionBase;
            const current = prev.base === base ? prev.checked : {};
            return { base, checked: { ...current, [key]: checked } };
        });
    }, []);

    const setPassiveChecked = useCallback((key, checked) => {
        setPassiveOverrides(prev => {
            const base = latestRef.current.selectionBase;
            const current = prev.base === base ? prev.checked : {};
            return { base, checked: { ...current, [key]: checked } };
        });
    }, []);

    const bulkSetting = useCallback((collect) => {
        setAttackInfo(prev => ({
            ...prev,
            collect: {
                ...prev.collect, // 既存の項目を保持
                ...collect,      // 渡された項目で上書き
            },
        }));
        // 選択欄が存在する位置のバフ設定にだけ一括設定を反映する
        const { buffGroup, selectBuffKeyMap } = latestRef.current;
        updateBuffEntries(entries => {
            const newEntries = { ...entries };
            Object.keys(buffGroup).forEach(buffKindKey => {
                buffGroup[buffKindKey].forEach((buffList, index) => {
                    if (!selectBuffKeyMap[buffKindKey] || selectBuffKeyMap[buffKindKey].length <= index) return;
                    buffList.forEach(buff => {
                        const key = getBuffEntryKey(buffKindKey, index, buff.key);
                        newEntries[key] = { ...newEntries[key], collect };
                    });
                });
            });
            return newEntries;
        });
    }, [updateBuffEntries]);

    // 子に渡す argument。state は入れない（HP/DP/破壊率の変更で、state を使わない CharaStatus/AttackList/BuffArea を
    // 再描画しないため）。state が必要なところは props か DamageStateContext から読む。
    // 関数はすべて参照が変わらないので、値が変わったときだけ作り直される
    const argument = useMemo(() => ({
        styleList, dispatch, otherSetting, setOtherSetting, tactics, setTactics, burst, setBurst,
        attackInfo, setAttackInfo,
        selectAttackSkillLv, setSelectAttackSkillLv,
        selectBuffKeyMap, setSelectBuffKeyMap,
        buffSettingMap, setBuffSkillLv, setBuffCollect,
        abilitySettingMap, setAbilityChecked,
        passiveSettingMap, setPassiveChecked,
        damageOption, setDamageOption,
        resonanceList, attackUpBuffs, defDownBuffs, criticalBuffs,
    }), [styleList, otherSetting, tactics, setTactics, burst, setBurst, attackInfo, selectAttackSkillLv,
        selectBuffKeyMap, buffSettingMap, setBuffSkillLv, setBuffCollect, abilitySettingMap, setAbilityChecked,
        passiveSettingMap, setPassiveChecked, damageOption, resonanceList, attackUpBuffs, defDownBuffs, criticalBuffs]);
    // 計算用（logic の関数に渡す）は state 入り
    const calcArgument = useMemo(() => ({ ...argument, state }), [argument, state]);

    // ダメージ計算は入力より優先度を下げる。入力中（スライダーのドラッグやステータスの入力）は前回の結果を表示したまま、
    // 入力の描画を先に済ませ、計算は後から行う。結果の表示（DamageResult/PredictionScore）は計算に使った state と揃える。
    const deferredArgument = useDeferredValue(calcArgument);
    const damageResult = useMemo(
        () => getDamageResult(deferredArgument, deferredArgument.selectAttackSkillLv), [deferredArgument]);
    const resultState = deferredArgument.state;
    // 予測スコアの表示判定も計算に使った state の敵で行う（最新の enemyClass を使うと、敵の切り替え直後に
    // 「スコアアタックなのに敵情報は前の敵」という組み合わせになり、PredictionScore が存在しない値を読む）
    const resultEnemyClass = resultState.enemyInfo.enemy_class;

    return (
        <DamageStateContext.Provider value={state}>
            <div className="damage_frame pt-3">
                <div className="display_area mx-auto">
                    <div className="status_area mx-auto">
                        <CharaStatus argument={argument} />
                        <AttackList argument={argument} />
                        <ContentsArea argument={argument} attackInfo={attackInfo} enemyClass={enemyClass}
                            enemySelect={enemySelect} setEnemyClass={setEnemyClass} setEnemySelect={setEnemySelect}
                            state={state} dispatch={dispatch} />
                        <OtherSetting attackInfo={attackInfo} isScoreAttackEx={isScoreAttackEx(state.enemyInfo, state.enemyLevel)}
                            otherSetting={otherSetting} setOtherSetting={setOtherSetting} bulkSetting={bulkSetting} />
                        {resultEnemyClass === ENEMY_CLASS.SCORE_ATTACK && damageResult ?
                            <PredictionScore damageResult={damageResult} state={resultState}
                                selectTurnCount={state.score.turnCount} dispatch={dispatch} />
                            : null
                        }
                    </div>
                    <BuffArea argument={argument}
                        buffGroup={buffGroup} abilityList={abilityList} passiveList={passiveList} resonanceList={resonanceList}
                        isWeak={isWeak} isDp={isDp} selectList={selectList} selectionBase={selectionBase} tactics={tactics} burst={burst} isWarmUp={isWarmUp}
                        enemyName={state.enemyInfo.enemy_name} />
                </div>
                <DamageResult damageResult={damageResult} state={resultState} dispatch={dispatch}
                    tactics={tactics} burst={burst} />
            </div>
        </DamageStateContext.Provider>
    );
}

export default DamageCalculation;
