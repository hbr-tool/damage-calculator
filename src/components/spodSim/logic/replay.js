// ユーザー操作の記録・反映と、ターンの複製・作り直し
import { ABILITY_TIMING, DAMAGE_COUNT_LIMIT, ENEMY_ATTACK_COUNT_LIMIT, ENEMY_TURN_COUNT_KEYS, KB_NEXT } from "components/spodSim/const";
import { COST_TYPE, SKILL_ID, changeStyle } from "utils/const";
import { getSkillData, deepClone, getStyleData } from "utils/common";
import * as constants from "utils/const";
import * as common from "utils/common";
import skillList from "data/skillList";
import { startAction } from "./action";
import { canSelectBreak, canTriggerShini, checkBuffExist, getDodgeLimit, hasShini, isUsableInBack, isUsableInShini } from "./check";
import { getSpCost } from "./cost";
import { addMakaiKiheiOverDrive, getOverDrive, startOverDrive } from "./overDrive";
import { getInitSkillId, startTurn, setInitSkill } from "./turn";

// スキルデータ更新
export const skillUpdate = (turnData, skillId, placeNo) => {
    const unit = turnData.unitList.filter(unit => unit.placeNo === placeNo)[0];
    unit.selectSkillId = skillId;
    if (skillId !== 0) {
        const skillInfo = getSkillData(skillId);
        if (skillInfo.cost_type === COST_TYPE.TOKEN) {
            if (skillInfo.use_cost === 99) {
                unit.tokenCost = unit.token;
            }
        }
        unit.spCost = getSpCost(turnData, skillInfo, unit);
    } else {
        unit.spCost = 0;
    }
}

// ユーザ操作の取得。turnData に合う操作を一覧から探してターンに設定し、反映した操作として usedSet に入れる。
// 合う操作がなければ、ターン開始時の初期値の操作を一覧に加える
const updateUserOperation = (userOperationList, turnData, usedSet) => {
    let userOperation = userOperationList.find((item) => compareUserOperation(item, turnData) === 0);
    if (!userOperation) {
        userOperation = turnData.userOperation;
        userOperationList.push(userOperation);
        userOperationList.sort((a, b) => compareUserOperation(a, b));
    }
    turnData.userOperation = userOperation;
    usedSet.add(userOperation);
}

export const changeStyleInfo = (unit, styleId) => {
    let styleInfo = getStyleData(styleId);
    unit.style.styleInfo = styleInfo;
    let member = unit.style;
    unit.skillList = skillList.filter(obj =>
        common.canUseSkill(obj, member.styleInfo) &&
        obj.skill_active === 0 &&
        !member.exclusionSkillList.includes(obj.skill_id)
    ).map(obj => {
        const copiedObj = deepClone(obj);
        if (copiedObj.chara_id === 0) {
            copiedObj.chara_id = member.styleInfo.chara_id;
        }
        return copiedObj;
    });
    // アビリティ設定
    Object.values(ABILITY_TIMING).forEach(timing => {
        // スタイルのアビリティだけを入れ替える。パッシブ（切り替えできるスタイルは同じキャラで、共通のものだけを持つ）と、
        // 共鳴（サポートは切り替えても同じ）は、そのまま残す
        unit[`ability_${timing}`] = unit[`ability_${timing}`].filter(ability => ability.ability_id === undefined);
    });
    common.getStyleAbilities(styleInfo, member.limitCount).forEach(({ abilityId, limit }) => {
        if (limit <= member.limitCount) {
            let abilityInfo = common.getAbilityInfo(abilityId);
            if (!abilityInfo) {
                return;
            }
            let abilityList = common.getAbilityEffectList(abilityId);
            abilityList.forEach(abilityEffect => {
                abilityEffect = {
                    ...abilityEffect,
                    ...abilityInfo
                };
                unit[`ability_${abilityEffect.activation_timing}`].push(abilityEffect);
            });
        }
    });
}

// 配置の操作が、追加ターンで行える入れ替えか（前衛のうち、追加ターンを得たユニット同士だけ。
// 部隊シンクロで後衛から行動できる状態では、追加ターンを得たユニット同士なら後衛とも入れ替えられる）
const isValidAdditionalPlace = (turnData, placeList) =>
    turnData.unitList.every(unit => {
        if (unit.blank) return true;
        const placeNo = placeList.get(unit);
        return placeNo === unit.placeNo || (unit.additionalTurn && (turnData.isBackAction || (unit.placeNo <= 2 && placeNo <= 2)));
    });

// 鬼神化を発動できるか（画面で鬼神化のチェックを出す条件と同じ。鬼神化中・行動不能のときはできない）
const canTriggerKishin = (unit) => !unit.kishinTurn && !checkBuffExist(unit.buffList, constants.BUFF.RECOIL);

// 神威化。戦闘が終わるまで続き、通常攻撃が裂斬に変わる（連撃は action.js の styleUniqueAction で付ける）
const startShini = (unit) => {
    unit.isShini = true;
    unit.initSkillId = SKILL_ID.RETSUZAN;
}

// ユーザ操作をターンに反映する。操作（userOperation）は書き換えず、実際に反映した結果はターンの側に持つ:
// 行動の選択（kbAction）、OD の発動（triggerOverDrive）、鬼神化・神威化の発動（triggerKishin、triggerShini）、
// 魔界騎兵起動の回数（makaiKiheiCount）、各ユニットの配置とスキル。
// 操作のうち、今のターンでは行えないもの（持っていないスキル、追加ターン・OD 中の OD 発動など）は反映しない。
// ただし「行動開始+OD」と OD の発動は、OD ゲージが足りなくても操作どおりに行う（ゲージはマイナスになる。
// 前のターンを変えたときに、後ろのターンの操作を変えないため）。
// unitAdjust は「調整」で一時的に変えたユニットの値（キャラ ID → 値）
const reflectUserOperation = (turnData, unitAdjust) => {
    const userOperation = turnData.userOperation;
    // 敵の数・フィールド（画面で変えたターンだけ値がある。スキルや OD の計算で使うので最初に反映する）
    if (userOperation.enemyCount != null) {
        turnData.enemyCount = userOperation.enemyCount;
    }
    if (userOperation.field != null) {
        turnData.field = userOperation.field;
    }

    // スタイル変更と、操作での配置
    const placeList = new Map();
    turnData.unitList.forEach((unit) => {
        if (unit.blank) return;
        const styleId = unit.style.styleInfo.style_id;
        const operationPlaceNo = userOperation.placeStyle.findIndex((item) => item === styleId || item === changeStyle[styleId]);
        if (operationPlaceNo < 0) {
            placeList.set(unit, unit.placeNo);
            return;
        }
        const operationStyleId = userOperation.placeStyle[operationPlaceNo];
        if (styleId !== operationStyleId) {
            changeStyleInfo(unit, operationStyleId);
        }
        placeList.set(unit, operationPlaceNo);
    });
    // 配置変更（追加ターンは、行える入れ替えのときだけ）
    if (!turnData.additionalTurn || isValidAdditionalPlace(turnData, placeList)) {
        placeList.forEach((placeNo, unit) => {
            unit.placeNo = placeNo;
        });
    }

    // 鬼神化
    turnData.triggerKishin = false;
    const unitTezuka = turnData.unitList.find(unit => !unit.blank && unit.style.styleInfo.style_id === constants.STYLE_ID.TEDUKA);
    if (userOperation.triggerKishin && unitTezuka && canTriggerKishin(unitTezuka)) {
        unitTezuka.kishinTurn = 3;
        turnData.initAddOverDriveGauge += 15;
        turnData.triggerKishin = true;
    }

    // 神威化（トークンは「調整」で変えた値で判定する。調整の反映はこのあとなので、先に見る）
    turnData.triggerShini = false;
    const unitShini = turnData.unitList.find(hasShini);
    if (userOperation.triggerShini && unitShini
        && canTriggerShini(unitShini, unitAdjust?.[unitShini.style.styleInfo.chara_id]?.token)) {
        startShini(unitShini);
        turnData.triggerShini = true;
    }

    // 魔界騎兵起動（回数のない以前の保存データは 0 回。前のターンで使った分を引いた残り回数まで）
    const makaiKiheiCount = userOperation.makaiKiheiCount;
    turnData.makaiKiheiCount = Number.isInteger(makaiKiheiCount) && makaiKiheiCount > 0
        ? Math.min(makaiKiheiCount, turnData.makaiKiheiRest) : 0;
    addMakaiKiheiOverDrive(turnData);

    // オーバードライブ発動（追加ターンと OD 中は発動できない。OD ゲージが足りなくても、操作したレベルで発動する）
    turnData.overDriveLevel = 0;
    if (userOperation.triggerOverDrive && !turnData.additionalTurn && turnData.overDriveNumber === 0) {
        turnData.overDriveLevel = userOperation.overDriveLevel || 1;
        startOverDrive(turnData, turnData.overDriveLevel);
    }

    // スキル設定（持っていないスキル、神威状態によって使えないスキル、後衛で選べないスキルは、その位置の初期のスキル）
    turnData.unitList.forEach((unit) => {
        if (unit.blank) return;
        const skill = userOperation.selectSkill[unit.placeNo];
        const skillInfo = skill && unit.skillList.find(obj => obj.skill_id === skill.skill_id);
        if (skillInfo && (unit.placeNo > 2 ? isUsableInBack(turnData, unit, skillInfo) : isUsableInShini(unit, skillInfo))) {
            unit.buffTargetCharaId = skill.buffTargetCharaId;
            unit.buffEffectSelectType = skill.buffEffectSelectType;
            skillUpdate(turnData, skill.skill_id, unit.placeNo);
        } else {
            unit.buffTargetCharaId = null;
            unit.buffEffectSelectType = null;
            skillUpdate(turnData, getInitSkillId(turnData, unit, unit.placeNo), unit.placeNo);
        }
    });

    // ブレイク（行動で敵をブレイクするか。選べるのは canSelectBreak のときだけ）
    turnData.unitList.forEach((unit) => {
        unit.isBreak = Boolean(userOperation.isBreak?.[unit.placeNo]) && canSelectBreak(turnData, unit);
    });

    // 被弾・回避の回数（前衛だけ。敵のターンに turn.js の enemyAction で使う。回数のない以前の保存データは 0 回）。
    // 回避の上限は選んだスキルで変わるので、スキルの設定のあとに反映する
    turnData.unitList.forEach((unit) => {
        const isFront = !unit.blank && unit.placeNo <= 2;
        const limit = {
            damageCount: isFront ? DAMAGE_COUNT_LIMIT : 0,
            dodgeCount: isFront ? getDodgeLimit(turnData, unit) : 0,
        };
        ENEMY_TURN_COUNT_KEYS.forEach(key => {
            const count = userOperation[key]?.[unit.placeNo];
            unit[key] = Number.isInteger(count) && count > 0 ? Math.min(count, limit[key]) : 0;
        });
    });

    // 敵の攻撃の回数（部隊シンクロのときだけ。敵のターンに turn.js の enemyAction で使う。回数のない以前の保存データは 0 回）
    const enemyAttackCount = userOperation.enemyAttackCount;
    turnData.enemyAttackCount = turnData.synchroTactics && Number.isInteger(enemyAttackCount) && enemyAttackCount > 0
        ? Math.min(enemyAttackCount, ENEMY_ATTACK_COUNT_LIMIT) : 0;

    // 調整（選択中のスキルの消費量は、調整した値で計算し直す）
    turnData.unitAdjust = unitAdjust || null;
    if (unitAdjust) {
        turnData.unitList.forEach((unit) => {
            const adjust = !unit.blank && unitAdjust[unit.style.styleInfo.chara_id];
            if (adjust) {
                Object.assign(unit, adjust);
                skillUpdate(turnData, unit.selectSkillId, unit.placeNo);
            }
        });
    }

    // OD再計算と、行動の選択の反映（OD ゲージが足りなくても、操作どおり）
    turnData.calcOverDriveGauge = getOverDrive(turnData);
    turnData.kbAction = userOperation.kbAction;
}

// 前のターン（最初のターンは戦闘の初期データ）から、次のターンを始める（行動とターン開始の処理）。
// 操作はまだ反映しない（ターン開始時の初期値の操作が入る）。source は書き換えない
const startNextTurn = (source, isFirst) => {
    const turnData = cloneTurn(source);
    if (!isFirst) {
        startAction(turnData);
    }
    startTurn(turnData);
    return turnData;
}

// 次のターンを作る（操作は初期値）。isFirst は、source が戦闘の初期データのとき
export const buildNextTurn = (source, isFirst) => {
    const turnData = startNextTurn(source, isFirst);
    reflectUserOperation(turnData);
    return turnData;
}

// ターンを、操作を変えて作り直す。source はそのターンの前のターン（最初のターンなら戦闘の初期データで、isFirst を true）。
// 画面の操作は、操作（userOperation）だけを変えてこれを呼ぶ。再生（recreateTurnData）と同じ処理でターンを作るので、
// 操作した直後の表示と、保存して読み込んだあとの表示が同じになる
export const rebuildTurn = (source, isFirst, userOperation, unitAdjust) => {
    const turnData = startNextTurn(source, isFirst);
    // ターンを特定する項目は、作り直したターンのもの（同じ前のターンから作るので、元の操作と変わらない）
    const { turnNumber, finishAction, endDriveTriggerCount, overDriveNumber, additionalCount } = turnData.userOperation;
    turnData.userOperation = { ...userOperation, turnNumber, finishAction, endDriveTriggerCount, overDriveNumber, additionalCount };
    reflectUserOperation(turnData, unitAdjust);
    return turnData;
}

// ターンに実際に反映されている内容を、操作の形で返す（新しいオブジェクト）。
// 画面の操作は、これを変えて rebuildTurn に渡す（今見えている状態に、その操作を加えたものを記録する）
export const getCurrentOperation = (turn) => {
    const units = [0, 1, 2, 3, 4, 5].map(placeNo => turn.unitList.find(unit => unit.placeNo === placeNo));
    return {
        ...turn.userOperation,
        selectSkill: units.map(unit => !unit || unit.blank ? null : {
            skill_id: unit.selectSkillId,
            buffTargetCharaId: unit.buffTargetCharaId ?? null,
            buffEffectSelectType: unit.buffEffectSelectType ?? null,
        }),
        placeStyle: units.map(unit => !unit || unit.blank ? 0 : unit.style.styleInfo.style_id),
        kbAction: turn.kbAction,
        triggerOverDrive: !!turn.triggerOverDrive,
        overDriveLevel: turn.triggerOverDrive ? turn.overDriveLevel : turn.userOperation.overDriveLevel,
        triggerKishin: !!turn.triggerKishin,
        triggerShini: !!turn.triggerShini,
        makaiKiheiCount: turn.makaiKiheiCount,
        enemyAttackCount: turn.enemyAttackCount,
        isBreak: units.map(unit => Boolean(unit?.isBreak)),
        damageCount: units.slice(0, 3).map(unit => unit?.damageCount ?? 0),
        dodgeCount: units.slice(0, 3).map(unit => unit?.dodgeCount ?? 0),
    };
}

// ユーザ操作の比較
export const compareUserOperation = (comp1, comp2) => {
    if (comp1.turnNumber !== comp2.turnNumber) {
        return comp1.turnNumber - comp2.turnNumber;
    }
    if (comp1.finishAction !== comp2.finishAction) {
        return comp1.finishAction - comp2.finishAction;
    }
    if (comp1.endDriveTriggerCount !== comp2.endDriveTriggerCount) {
        return comp1.endDriveTriggerCount - comp2.endDriveTriggerCount;
    }
    if (comp1.overDriveNumber !== comp2.overDriveNumber) {
        return comp1.overDriveNumber - comp2.overDriveNumber;
    }
    if (comp1.additionalCount !== comp2.additionalCount) {
        return comp1.additionalCount - comp2.additionalCount;
    }
    return 0;
}

// ターンの複製。ログ（log）は戦闘開始からの全履歴で長くなるので、要素（文字列）は複製せず配列だけ作り直す
export const cloneTurn = (turn) => {
    const { log, ...rest } = turn;
    const clone = deepClone(rest);
    clone.log = log ? log.slice() : [];
    return clone;
}

// ターンデータ再生成。turnData から後ろのターンを、操作の一覧（userOperationList）を再生して作り、turnList に加える。
// turnList が空のときは、turnData は戦闘の初期データ（最初のターンから作る）。
// 操作の一覧には、合う操作がなかったターンの初期値の操作が加わる（一覧の操作そのものは書き換えない）。
// 反映できなかった操作のうち、ユーザーが何か選んでいたものの数を返す（hasUserChoice）
export const recreateTurnData = (turnList, turnData, userOperationList) => {
    // 反映した操作（turnData までのものは反映済み）
    const usedSet = new Set(userOperationList.filter((item) => compareUserOperation(item, turnData) <= 0));

    while (compareUserOperation(turnData.userOperation, userOperationList[userOperationList.length - 1]) < 0) {
        turnData = startNextTurn(turnData, turnList.length === 0);
        turnList.push(turnData);
        // ユーザ操作の更新
        updateUserOperation(userOperationList, turnData, usedSet);
        // ユーザ操作をターンに反映
        reflectUserOperation(turnData);
    }
    // 反映できなかった操作（前のターンを変えてターンの並びが変わり、合うターンがなくなったもの）のうち、
    // ユーザーが何か選んでいたものの数を返す
    let droppedCount = 0;
    let lastUsed = null;
    userOperationList.forEach((item, index) => {
        if (usedSet.has(item)) {
            lastUsed = item;
        } else if (hasUserChoice(item, userOperationList[index - 1], lastUsed)) {
            droppedCount++;
        }
    });
    return droppedCount;
}

// 選ばなくても初めから入っているスキル（前衛の通常攻撃・指揮行動・裂斬（神威状態）、後衛の無し・自動追撃）
const DEFAULT_SKILL_IDS = [SKILL_ID.NORMAL_ATTACK, SKILL_ID.COMMAND_ACTION, SKILL_ID.RETSUZAN, SKILL_ID.NONE, SKILL_ID.AUTO_PURSUIT];

// ユーザーが何か選んだ操作か（初期値のままの操作は、反映できなくても結果が変わらないので知らせない）。
// 配置（スタイルの変更を含む）は前のターンから引き継ぐので、入れ替えたかは前のターンの操作（prev）と比べる。
// ただし、反映された最後の操作（lastUsed）と同じ配置に戻すだけなら、消えても結果は変わらないので数えない
const hasUserChoice = (operation, prev, lastUsed) => {
    const samePlace = (other) => !!other && operation.placeStyle.every((styleId, i) => styleId === other.placeStyle[i]);
    return !!operation.triggerOverDrive || !!operation.triggerKishin || !!operation.triggerShini
        || operation.makaiKiheiCount > 0
        || operation.enemyAttackCount > 0
        || operation.kbAction !== KB_NEXT.ACTION
        || operation.enemyCount != null || operation.field != null
        || !!operation.remark
        || Boolean(operation.isBreak?.some(isBreak => isBreak))
        || ENEMY_TURN_COUNT_KEYS.some(key => operation[key]?.some(count => count > 0))
        || operation.selectSkill.some(skill => skill && (!DEFAULT_SKILL_IDS.includes(skill.skill_id)
            || skill.buffTargetCharaId != null || skill.buffEffectSelectType != null))
        || (!!prev && !samePlace(prev) && !samePlace(lastUsed));
}

// index のターンより後ろのターンを作り直した、新しいターンリストと、反映できなかった操作の数を返す。
// 引数の turnList と、その中のターン・ユーザ操作は書き換えない（reducer から呼ぶため）
export const recreateFollowingTurns = (turnList, index) => {
    // 一覧には操作が加わるので、新しい配列で渡す（操作そのものは書き換えないので、複製しない）
    const userOperationList = turnList.map(turn => turn.userOperation);
    const newTurnList = turnList.slice(0, index + 1);
    const droppedCount = recreateTurnData(newTurnList, turnList[index], userOperationList);
    return { turnList: newTurnList, droppedCount };
}

export const setUserOperation = (turn) => {
    // 初期値を設定
    turn.userOperation = {
        field: null,
        enemyCount: null,
        selectSkill: turn.unitList.map(function (unit) {
            if (unit.blank) {
                return null;
            }
            setInitSkill(turn, unit)
            return { skill_id: unit.selectSkillId };
        }),
        placeStyle: turn.unitList.map(function (unit) {
            return unit.blank ? 0 : unit.style.styleInfo.style_id;
        }),
        triggerOverDrive: false,
        makaiKiheiCount: 0,
        enemyAttackCount: 0,
        isBreak: [false, false, false, false, false, false],
        damageCount: [0, 0, 0],
        dodgeCount: [0, 0, 0],
        selectedPlaceNo: -1,
        kbAction: KB_NEXT.ACTION,
        finishAction: turn.finishAction,
        endDriveTriggerCount: turn.endDriveTriggerCount,
        turnNumber: turn.turnNumber,
        additionalCount: turn.additionalCount,
        overDriveNumber: turn.overDriveNumber,
        remark: "",
    }
}
