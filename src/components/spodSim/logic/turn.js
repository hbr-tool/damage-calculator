// ターン進行（次のターンへの移行、ターン・ユニットごとの初期化、バフの経過）
import { ABILITY_TIMING, KB_NEXT } from "components/spodSim/const";
import { ABILITY_ID, SKILL_ID, BUFF, EFFECT } from "utils/const";
import * as constants from "utils/const";
import * as common from "utils/common";
import * as logicBuff from "./buff";
import * as logicAbility from "./ability";
import { checkAbilityExist, isAloneActivation, judgmentCondition, unitLoop } from "./check";
import { startOverDrive } from "./overDrive";
import { setUserOperation } from "./replay";
import { isActionPlace, reduceSynchroGauge, updateBackAction } from "./synchro";

// ターン初期処理
export const startTurn = (turnData) => {
    unitSort(turnData);
    if (turnData.additionalTurn) {
        turnProceed(KB_NEXT.ADDITIONAL_TURN, turnData);
        turnInit(turnData);
        // 追加ターン開始
        logicAbility.abilityAction(ABILITY_TIMING.ADDITIONAL_TURN, turnData);
    } else {
        // 前のターンで実際に行った行動の選択（最初のターンは未設定）
        const kbAction = turnData.kbAction;
        // 最初のターンはターン移行無し
        let turnProgress = true;
        if (turnData.seqTurn >= 0) {
            turnProgress = turnProceed(kbAction, turnData);
            if (turnProgress) {
                // 敵のターン
                enemyAction(turnData);
            }
        }
        if (turnProgress) {
            // ターン進行
            nextTurn(turnData);
        }
        // 敵の攻撃でシンクロ率が減ったあとの値で決める（初期のスキルが変わるので、ターンの初期化より前）
        updateBackAction(turnData);
        turnInit(turnData, turnProgress);
        if (turnProgress) {
            // ターン開始時
            logicAbility.abilityAction(ABILITY_TIMING.SELF_START, turnData);
        }
        // ターン跨ぎ時
        logicAbility.abilityAction(ABILITY_TIMING.STEP_TURN, turnData);
    }
    // 毎ターン処理
    logicAbility.abilityAction(ABILITY_TIMING.EVERY_TURN, turnData);

    // 初期OD値はアビリティ終了後を反映
    turnData.startOverDriveGauge = turnData.overDriveGauge;
    turnData.overDriveCost = 0;
    // 魔界騎兵起動の残り回数から、前のターンで使った分を引く
    turnData.makaiKiheiRest -= turnData.makaiKiheiCount;
    turnData.makaiKiheiCount = 0;
    setUserOperation(turnData);
}

// 敵のターン。前衛が、選んだ回数だけ攻撃を回避・被弾する（回避では、被弾で発動するものは発動しない）
const enemyAction = (turnData) => {
    // 部隊シンクロのゲージ（前衛ごとの被弾の回数とは別に、敵の攻撃の回数で減る）
    reduceSynchroGauge(turnData);
    unitLoop(function (unit) {
        if (unit.placeNo > 2) {
            return;
        }
        const name = common.getCharaData(unit.style.styleInfo.chara_id).chara_short_name;
        for (let i = 0; i < unit.dodgeCount; i++) {
            const buff = logicBuff.consumeDodgeBuff(unit);
            if (!buff) {
                break;
            }
            const buffName = common.getBuffKind(buff.buff_no).buff_name;
            turnData.setLog(`${name}が回避 ${buffName}${buff.rest_count > 0 ? `(残り${buff.rest_count}回)` : "が解除"}`);
        }
        if (!unit.damageCount) {
            return;
        }
        turnData.setLog(`${name}が${unit.damageCount}回被弾`);
        for (let damageIndex = 0; damageIndex < unit.damageCount; damageIndex++) {
            logicAbility.abilityActionUnit(turnData, ABILITY_TIMING.RECEIVE_DAMAGE, unit, { damageIndex });
        }
    }, turnData.unitList);
}

// このターンの行動のあとに、敵のターンが来るか（turnProceed が true を返す条件と同じ）。
// 行動で追加ターンを得たときは、追加ターンのあとになる（行動するまで分からないので、ここでは見ない）
export const isBeforeEnemyTurn = (turn) =>
    turn.kbAction === KB_NEXT.ACTION
    && (turn.overDriveMaxTurn === 0 || (turn.finishAction && turn.overDriveNumber >= turn.overDriveMaxTurn));

// ターンごとに初期化
const turnInit = (turnData, turnProgress) => {
    turnData.triggerOverDrive = false;
    turnData.oldField = turnData.field;
    turnData.seqTurn++;
    turnData.setLog(`■${getTurnNumber(turnData)}`);

    // ユニット単位の初期化
    unitLoop(function (unit) {
        if (unit.noAction) {
            unit.noAction = false;
            return;
        }
        buffConsumption(turnProgress, unit);
        unitTurnInit(turnData, turnProgress, turnData.additionalTurn, unit);
    }, turnData.unitList);
}

// 1:通常戦闘,2:後打ちOD,3:追加ターン
const turnProceed = (kbNext, turn) => {
    let turnProgress = false;
    turn.enemyDebuffList.sort((a, b) => a.buff_no - b.buff_no);
    if (kbNext === KB_NEXT.ACTION) {
        // オーバードライブ
        if (turn.overDriveMaxTurn > 0) {
            turn.overDriveNumber++;
            unitLoop(unitOverDriveTurnProceed, turn.unitList)
            if (turn.overDriveMaxTurn < turn.overDriveNumber) {
                // オーバードライブ終了
                turn.overDriveMaxTurn = 0;
                turn.overDriveNumber = 0;
                turn.endDriveTriggerCount++;
                if (turn.finishAction) {
                    turnProgress = true;
                }
            }
        } else {
            turnProgress = true;
        }
        turn.additionalCount = 0;
    } else if (kbNext === KB_NEXT.ADDITIONAL_TURN) {
        // 追加ターン
        turn.additionalCount++;
    } else {
        // 行動開始＋OD発動
        if (kbNext === KB_NEXT.ACTION_OD_1) {
            startOverDrive(turn, 1);
        } else if (kbNext === KB_NEXT.ACTION_OD_2) {
            startOverDrive(turn, 2);
        } else if (kbNext === KB_NEXT.ACTION_OD_3) {
            startOverDrive(turn, 3);
        } else if (kbNext === KB_NEXT.ACTION_OD_4) {
            startOverDrive(turn, 4);
        } else if (kbNext === KB_NEXT.ACTION_OD_5) {
            startOverDrive(turn, 5);
        }
        turn.finishAction = true;
        turn.endDriveTriggerCount = 0;
        turn.additionalCount = 0;
        unitLoop(unitOverDriveTurnProceed, turn.unitList);
    }
    return turnProgress
}

const nextTurn = (turnData) => {
    // 通常進行
    unitLoop(unitTurnProceed, turnData.unitList, turnData);

    turnData.turnNumber++;
    turnData.finishAction = false;
    turnData.endDriveTriggerCount = 0;
    if (turnData.turnNumber % turnData.stepTurnOverDrive === 0) {
        turnData.overDriveGauge += turnData.stepOverDriveGauge;
    }
    if (turnData.turnNumber === turnData.ordinalTurnOverDrive) {
        turnData.overDriveGauge += turnData.ordinalOverDriveGauge;
    }
    if (turnData.overDriveGauge < -300) {
        turnData.overDriveGauge = -300;
    }
    if (turnData.overDriveGauge > turnData.maxOverDriveGauge) {
        turnData.overDriveGauge = turnData.maxOverDriveGauge;
    }
    // 敵のデバフ消費
    debuffConsumption(turnData);
}

const unitSort = (turn) => {
    turn.unitList.sort((a, b) => a.placeNo - b.placeNo);
}

export const getTurnNumber = (turn) => {
    const defaultTurn = "ターン" + turn.turnNumber;
    // 追加ターン
    if (turn.additionalTurn) {
        return `${defaultTurn} 追加ターン`;
    }
    // オーバードライブ中
    if (turn.overDriveNumber > 0) {
        return `${defaultTurn} OverDrive${turn.overDriveNumber}/${turn.overDriveMaxTurn}`;
    }
    return defaultTurn;
}

const debuffConsumption = (turnData) => {
    for (let i = turnData.enemyDebuffList.length - 1; i >= 0; i--) {
        let debuff = turnData.enemyDebuffList[i];
        if (debuff.effect_turn > 0) {
            if (debuff.rest_turn === 1) {
                turnData.enemyDebuffList.splice(i, 1);
            } else {
                debuff.rest_turn -= 1;
            }
        }
    }
}

const unitTurnInit = (turnData, turnProgress, additionalTurn, unit) => {
    unit.spCostDown = 0;
    unit.spCostUp = 0;
    unit.buffEffectSelectType = 0;
    if (!additionalTurn || unit.additionalTurn) {
        setInitSkill(turnData, unit);
    } else {
        unit.selectSkillId = SKILL_ID.NONE;
    }
    if (turnProgress) {
        const name = common.getCharaData(unit.style.styleInfo.chara_id).chara_short_name;
        // バフによる効果
        unit.buffList.forEach((buff) => {
            const buffEffectList = common.getBuffEffect(buff.buff_no)
                .filter(buffEffect => common.checkActivationPlace(buffEffect.activation_place, unit.placeNo));
            for (const buffEffect of buffEffectList) {
                let effectFunc = null;
                let effectText = null;
                if (buffEffect.effect_type === EFFECT.HEALSP) {
                    if (unit.sp + buffEffect.effect_size < unit.limitSp) {
                        effectFunc = () => {
                            unit.sp += buffEffect.effect_size;
                        }
                        effectText = `SP+${buffEffect.effect_size}`;
                    }
                }
                if (buffEffect.effect_type === EFFECT.COST_SP_UP) {
                    effectFunc = () => {
                        unit.spCostUp += buffEffect.effect_size;
                    }
                    effectText = `消費SP上昇${buffEffect.effect_size}`;
                }
                if (!effectFunc) {
                    continue;
                }
                if (judgmentCondition(buffEffect, turnData, unit, null)) {
                    effectFunc();
                    const buffName = common.getBuffKind(buff.buff_no).buff_name;
                    const log = `${name}:${buffName}の効果 ${effectText}`;
                    turnData.setLog(log);
                }
            };
        });
    }
    // 鬼神化解除
    if (unit.kishinTurn > 0) {
        unit.kishinTurn--;
        if (unit.kishinTurn === 0) {
            // 鬼神化が解除された場合の処理
            const effectInfo = {
                "buff_name": "鬼神化",
                "effect_no": constants.BUFF.RECOIL,
                "effect_turn": 1,
            }
            logicBuff.grantBuff(unit, effectInfo, unit);
        }
    }
}

const unitTurnProceed = (unit, turnData) => {
    buffSort(unit);
    if (unit.nextTurnMinSp > 0) {
        if (unit.nextTurnMinSp > unit.sp) {
            unit.sp = unit.nextTurnMinSp;
            unit.nextTurnMinSp = -1
        }
    }
    if (unit.sp < unit.limitSp) {
        unit.sp += 2;
        if ((turnData.turnNumber + 1) % turnData.stepTurnSp === 0) {
            unit.sp += turnData.stepSpAllAdd;
            if (unit.placeNo < 3) {
                unit.sp += turnData.stepSpFrontAdd;
            } else {
                unit.sp += turnData.stepSpBackAdd;
            }
        }
        if ((turnData.turnNumber + 1) === turnData.ordinalTurnSp) {
            unit.sp += turnData.ordinalSpAllAdd;
            if (unit.placeNo < 3) {
                unit.sp += turnData.ordinalSpFrontAdd;
            } else {
                unit.sp += turnData.ordinalSpBackAdd;
            }
        }
        if (unit.sp > unit.limitSp) {
            unit.sp = unit.limitSp
        }
    }
}

// placeNo の位置での初期のスキル（前衛は通常攻撃・指揮行動、後衛は無し・自動追撃）。
// 部隊シンクロで後衛から行動できる状態では、対象のメンバーは後衛でも前衛と同じ、ほかの後衛は無し（追撃は発生しない）
export const getInitSkillId = (turnData, unit, placeNo) => {
    if (isActionPlace(turnData, unit, placeNo)) {
        return unit.initSkillId;
    }
    if (turnData.isBackAction) {
        return SKILL_ID.NONE;
    }
    // 湯めぐり
    return checkAbilityExist(unit[`ability_${ABILITY_TIMING.OTHER}`], ABILITY_ID.AUTO_PURSUIT) ? constants.SKILL_ID.AUTO_PURSUIT : constants.SKILL_ID.NONE;
}

export const setInitSkill = (turnData, unit) => {
    unit.selectSkillId = getInitSkillId(turnData, unit, unit.placeNo);
    unit.spCost = 0;
    unit.buffEffectSelectType = null;
    unit.buffTargetCharaId = null;
}

const unitOverDriveTurnProceed = (unit) => {
    buffSort(unit);
    // OverDriveゲージをSPに加算
    unit.sp += unit.overDriveSp;
    if (unit.sp > 99) unit.sp = 99;
    unit.overDriveSp = 0;

    unit.ep += unit.overDriveEp;
    if (unit.ep > 20) unit.ep = 20;
    unit.overDriveEp = 0;
}

const buffConsumption = (turnProgress, unit) => {
    for (let i = unit.buffList.length - 1; i >= 0; i--) {
        let buffInfo = unit.buffList[i];
        if (buffInfo.effect_turn > 0) {
            if (!turnProgress) {
                // 単独発動と行動不能
                if (isAloneActivation(buffInfo) || buffInfo.buff_no === BUFF.RECOIL) {
                    if (buffInfo.rest_turn === 1) {
                        unit.buffList.splice(i, 1);
                    } else {
                        buffInfo.rest_turn -= 1;
                    }
                }
            } else {
                // 全バフターン消費
                if (buffInfo.rest_turn === 1) {
                    unit.buffList.splice(i, 1);
                } else {
                    buffInfo.rest_turn -= 1;
                }
            }
        }
    }
}

const buffSort = (unit) => {
    unit.buffList.sort((a, b) => {
        if (a.buff_no === b.buff_no) {
            return a.effect_size - b.effect_size;
        }
        return a.buff_no - b.buff_no;
    });
}
