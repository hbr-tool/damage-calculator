// ダメージ計算機の敵まわりの状態（reducer）と、その初期値
import { getEnemyInfo } from "utils/common";
import * as common from "utils/common";
import { loadSavedFreeEnemies, convertOldScoreAttackEx } from "utils/enemy";
import { isDpGauge, getInitialGaugeRate, breakAllDp, setGaugeRateAt, withGauges, getDefaultLevelNo } from "components/dmgCalc/logic/gauge";
import enemyList from "data/enemyList";

// 敵を設定し、敵に関する状態（難易度、グレードの補正など）を初期化する。敵を選んだときだけ使う
const setEnemy = (state, action) => {
    const enemy = withGauges(action.enemyInfo);
    const maxDamageRateUp = getMaxDamageRate(state.strongBreak, state.superDown, action.tactics, action.burst);
    return {
        ...state,
        enemyInfo: enemy,
        // 難易度（enemy_level）。マスタの行は初期値の難易度の値なので、その番号にする
        enemyLevel: getDefaultLevelNo(enemy),
        gaugeRate: getInitialGaugeRate(enemy.gauges),
        eShieldRest: 0,
        damageRate: Number(enemy.destruction_limit) + maxDamageRateUp,
        maxDamageRate: Number(enemy.destruction_limit),
        strongBreak: false,
        superDown: false,
        correction: Object.fromEntries(Object.keys(state.correction).map(k => [k, 0])),
        correctionConditions: {},
        physicalDown: [0, 0, 0, 0],
    };
};

// タクティクス・バーストの変更。上限の上乗せが変わるので、破壊率だけを計算し直す（難易度、グレードの補正、
// 強ブレイク・超ダウン、ゲージの残りはそのまま）。
// 破壊率が変更前の上限に達していれば変更後の上限に合わせ、達していなければ変更後の上限を超える分だけ下げる
const setTactics = (state, action) => {
    const getLimit = (tactics, burst) =>
        Number(state.maxDamageRate) + getMaxDamageRate(state.strongBreak, state.superDown, tactics, burst);
    const newLimit = getLimit(action.tactics, action.burst);
    const isMax = Number(state.damageRate) >= getLimit(action.prevTactics, action.prevBurst);
    return { ...state, damageRate: isMax ? newLimit : Math.min(Number(state.damageRate), newLimit) };
};

// ゲージ（削る順の index）の残りを設定する。前のゲージは 0%、後ろのゲージは 100% にする。
// DP が残っている間は破壊率が増えないため、DP を設定したら破壊率を 100% にする
const setGauge = (state, action) => {
    const { index, value } = action;
    return {
        ...state,
        gaugeRate: setGaugeRateAt(state.gaugeRate, index, Number(value)),
        damageRate: isDpGauge(state.enemyInfo.gauges[index]) ? 100 : state.damageRate,
    };
};

const setCollect = (state, action) => {
    const updated = Object.fromEntries(Object.keys({ ...state.correction }).map(k => [k, 0]))
    // 効果の種類 → 条件（role_<n> など）。条件付きの効果だけを持つ
    const updatedConditions = {};
    for (let i = 1; i <= 5; i++) {
        const kind = action.grade[`effect_kind${i}`];
        if (kind) {
            const size = action.grade[`effect_size${i}`];
            const conditions = action.grade[`conditions${i}`];
            updated[kind] = size;
            if (conditions) {
                updatedConditions[kind] = conditions;
            }
            if (kind === "defense_rate") {
                updated[kind] = {
                    size: size,
                    conditions: conditions,
                    // 重ねがけの回数（conditions が repeat_<上限> のとき、画面で選んだ回数）
                    repeat: action.repeat,
                }
            }
        }
    }
    // 破壊率上限 = 敵の上限 ＋グレードの補正。補正のないグレード（「設定無し」を含む）でも敵の上限は残す
    // （以前は補正のあるグレードのときだけ設定し、それ以外では上限が 0 になっていた）
    const collectDamageRate = Number(state.enemyInfo.destruction_limit) + Number(updated.destruction_limit || 0);
    let newMaxDamageRateUp = getMaxDamageRate(state.strongBreak, state.superDown, action.tactics, action.burst);
    let newMaxDamageRate = collectDamageRate + newMaxDamageRateUp;
    let newDamageRate = newMaxDamageRate < state.damageRate ? newMaxDamageRate : state.damageRate;
    return {
        ...state,
        correction: updated,
        correctionConditions: updatedConditions,
        maxDamageRate: collectDamageRate,
        damageRate: newDamageRate,
        score: { ...state.score, totalGradeRate: action.totalGradeRate }
    };
};

// 破壊率上限の上乗せ分（強ブレイク・超ダウン・タクティクスのバースト）。
// 敵の状態としての上限は state.maxDamageRate ＋この値。攻撃で増やせる上限は logic/damage.js の getDamageRateLimit
export const getMaxDamageRate = (strongBreak, superDown, tactics, burst) => {
    let tacticsBonus = 0;
    if (tactics > 0 && burst) {
        tacticsBonus = 300;
    }
    let rateUp = 0;
    if (strongBreak) {
        rateUp += 300;
    }
    if (superDown) {
        rateUp += 300;
    }
    return Math.max(tacticsBonus, rateUp);
};

export const reducer = (state, action) => {
    switch (action.type) {
        case "SET_ENEMY": return setEnemy(state, action);
        case "SET_TACTICS": return setTactics(state, action);
        case "SET_GAUGE": return setGauge(state, action);
        // ダメージ詳細の「敵情報に反映」。各ゲージの残りをまとめて設定する
        case "SET_GAUGE_RATE": return { ...state, gaugeRate: action.gaugeRate, eShieldRest: action.eShieldRest };
        // Eシールドの残り。残っている間は破壊率が増えないため、設定したら破壊率を 100% にする
        case "SET_E_SHIELD": {
            const value = Number(action.value);
            return { ...state, eShieldRest: value, damageRate: value > 0 ? 100 : state.damageRate };
        }
        case "SET_DAMAGE_RATE": {
            let value = Number(action.value);
            const maxDamageRateUp = getMaxDamageRate(state.strongBreak, state.superDown, action.tactics, action.burst);
            return {
                ...state,
                maxDamageRate: state.maxDamageRate,
                damageRate: Math.min(value, state.maxDamageRate + maxDamageRateUp),
                gaugeRate: value > 100 ? breakAllDp(state.enemyInfo.gauges, state.gaugeRate) : state.gaugeRate,
                eShieldRest: value > 100 ? 0 : state.eShieldRest,
            };
        }
        case "MAX_DAMAGE_RATE": {
            const base = Number(action.enemyInfo.destruction_limit || 0);
            const correction = Number(state.correction.destruction_limit || 0);
            const maxDamageRateUp = getMaxDamageRate(action.strongBreak, state.superDown, action.tactics, action.burst);
            return {
                ...state,
                enemyInfo: action.enemyInfo,
                maxDamageRate: base + correction,
                damageRate: base + correction + maxDamageRateUp,
                gaugeRate: breakAllDp(state.enemyInfo.gauges, state.gaugeRate),
                eShieldRest: 0,
            };
        }
        case "STRONG_BREAK": {
            const base = Number(state.enemyInfo.destruction_limit || 0);
            const correction = Number(state.correction.destruction_limit || 0);
            const maxDamageRateUp = getMaxDamageRate(action.checked, state.superDown, action.tactics, action.burst);
            return {
                ...state,
                strongBreak: action.checked,
                maxDamageRate: base + correction,
                damageRate: base + correction + maxDamageRateUp,
                gaugeRate: breakAllDp(state.enemyInfo.gauges, state.gaugeRate),
                eShieldRest: 0,
            };
        }
        case "SUPER_DOWN": {
            const base = Number(state.enemyInfo.destruction_limit || 0);
            const correction = Number(state.correction.destruction_limit || 0);
            const maxDamageRateUp = getMaxDamageRate(state.strongBreak, action.checked, action.tactics, action.burst);
            return {
                ...state,
                superDown: action.checked,
                maxDamageRate: base + correction,
                damageRate: base + correction + maxDamageRateUp,
                gaugeRate: breakAllDp(state.enemyInfo.gauges, state.gaugeRate),
                eShieldRest: 0,
            };
        }
        case "UPDATE_ENEMY":
            return {
                ...state,
                enemyInfo: action.enemyInfo
            };

        // 難易度の変更。防御値、DP・HP、破壊係数、破壊率上限を、その難易度の値にする（action.enemyInfo は
        // utils/enemy.js の applyEnemyLevel で作ったもの）。ゲージの並びは難易度で変わらないので、残りの % はそのまま。
        // 破壊率上限が変わったときは、敵を選んだときと同じく破壊率を上限にする
        case "SET_ENEMY_LEVEL": {
            const enemy = action.enemyInfo;
            const limitChanged = Number(enemy.destruction_limit) !== Number(state.enemyInfo.destruction_limit);
            const maxDamageRate = Number(enemy.destruction_limit) + Number(state.correction.destruction_limit || 0);
            return {
                ...state,
                enemyInfo: {
                    ...state.enemyInfo,
                    enemy_stat: enemy.enemy_stat,
                    gauges: enemy.gauges,
                    destruction: enemy.destruction,
                    destruction_limit: enemy.destruction_limit,
                },
                enemyLevel: action.level.no,
                ...(limitChanged ? {
                    maxDamageRate,
                    damageRate: maxDamageRate + getMaxDamageRate(state.strongBreak, state.superDown, action.tactics, action.burst),
                } : {}),
            };
        }

        case "SET_SCORE_TURN":
            return { ...state, score: { ...state.score, turnCount: action.turn } };

        case "SET_SCORE_HALF":
            return { ...state, score: { ...state.score, half: action.half } };

        case "RESET_COLLECT":
            return {
                ...state,
                correction: Object.fromEntries(Object.keys(state.correction).map(k => [k, 0])),
                correctionConditions: {},
                score: { ...state.score, totalGradeRate: 0, half: action.half },
            };

        case "SET_COLLECT": {
            return setCollect(state, action)
        }

        case "SET_TEARS_OF_DREAMS":
            return {
                ...state,
                hard: { ...state.hard, tearsOfDreams: action.value }
            };

        case "SET_SKULL_FEATHER_DEFENSE_DOWN":
            return {
                ...state,
                hard: { ...state.hard, skullFeatherDefense: action.value }
            };

        case "SET_BONUS_ELEMENT":
            return {
                ...state,
                hardEx: { ...state.hardEx, bonusElement: action.value }
            };

        case "SET_PHYSICAL_DOWN": {
            const newPhysical = [0, 0, 0, 0];
            newPhysical[action.element] = Number(action.value);
            return {
                ...state,
                physicalDown: newPhysical,
            };
        }

        default: return state;
    }
};

// 敵の初期値を決める（初回描画時のみ呼ぶ）
export const getInitialEnemyData = () => {
    // 保存済みの自由入力敵をマスタに反映してから読み込む
    loadSavedFreeEnemies();

    let enemyClass = Number(localStorage.getItem("enemy_class")) || 1;
    let enemySelect = Number(localStorage.getItem("enemy_select")) || 1;

    // 旧スコアタEX の敵は、同じ回のスコアアタックにする
    const converted = convertOldScoreAttackEx(enemyClass, enemySelect);
    if (converted) {
        ({ enemyClass, enemySelect } = converted);
        localStorage.setItem("enemy_class", String(enemyClass));
        localStorage.setItem("enemy_select", String(enemySelect));
    }

    let info = getEnemyInfo(enemyClass, enemySelect);

    // マスタにない敵（まとめた敵など）は、同じコンテンツの最初の敵にする
    const classFirst = info ? null : enemyList.find((enemy) => enemy.enemy_class === enemyClass);
    if (classFirst) {
        enemySelect = classFirst.enemy_class_no;
        localStorage.setItem("enemy_select", String(enemySelect));
        info = classFirst;
    }

    // コンテンツもない場合は 1,1 に強制
    if (!info) {
        enemyClass = 1;
        enemySelect = 1;
        localStorage.setItem("enemy_class", "1");
        localStorage.setItem("enemy_select", "1");
        info = getEnemyInfo(enemyClass, enemySelect);
    }

    return { enemyClass, enemySelect, info };
};

// 選択中の部隊からタクティクスの初期値を決める（初回描画時のみ呼ぶ）
export const getInitialTactics = () => {
    let initialTactics = 0;
    const troopsNo = Number(localStorage.getItem("select_troops") || 0);
    for (let i = 0; i < 6; i++) {
        const styleId = Number(localStorage.getItem(`troops_${troopsNo}_${i}`));
        initialTactics = Math.max(initialTactics, common.styleIdToTactics(styleId));
    }
    return initialTactics;
};

// reducer の初期 state を作る（useReducer の第3引数として初回のみ呼ばれる）。
// タクティクスによる破壊率上限の補正も含めるため、最後に SET_ENEMY と同じ初期化を通す。
export const createInitialState = ({ enemyInfo, tactics }) => {
    const enemy = withGauges(enemyInfo);
    return setEnemy(createBaseState(enemy), { enemyInfo: enemy, tactics, burst: true });
};

const createBaseState = (initEnemyInfo) => ({
    enemyInfo: initEnemyInfo,
    gaugeRate: getInitialGaugeRate(initEnemyInfo.gauges),
    // Eシールドの残り（DP と同じく、初めは破壊済み）
    eShieldRest: 0,
    damageRate: initEnemyInfo.destruction_limit,
    maxDamageRate: initEnemyInfo.destruction_limit,
    strongBreak: false,
    superDown: false,
    score: {
        turnCount: 1,
        totalGradeRate: 0,
        half: 1,
    },
    correction: {
        physical_1: 0,
        physical_2: 0,
        physical_3: 0,
        element_0: 0,
        element_1: 0,
        element_2: 0,
        element_3: 0,
        element_4: 0,
        element_5: 0,
        hp_rate: 0,
        dp_rate: 0,
        destruction_limit: 0,
        destruction_resist: 0,
    },
    // スコアタグレードの効果の条件（効果の種類 → role_<n> など）
    correctionConditions: {},
    hard: {
        tearsOfDreams: 0,
        skullFeatherDefense: 0,
    },
    hardEx: {
        bonusElement: [false, false, false, false, false, false],
    },
    physicalDown: [0, 0, 0, 0],
});
