
import { ROLE, BUFF } from "utils/const";
import * as constants from "utils/const";
import * as common from "utils/common";
import { applyEnemyLevel, getScoreAttackExLevel } from "utils/enemy";
import { ABILITY_TIMING, NOT_USE_STYLE, CONSTRAINTS_ABILITY, CONSTRAINTS_PASSIVE, MAKAI_KIHEI_LIMIT } from "components/spodSim/const";
import skillList from "data/skillList";
import * as logicAbility from "./ability";
import { checkPassiveExist, hasMakaiKihei } from "./check";
import { getPotentialAbilityList } from "./potential";
import { setUserOperation } from "./replay";

// 戦闘初期データ作成
export const getInitBattleData = (selectStyleList, enemyInfo, saveStyle, detailSetting, setConstraintsAbility, setConstraintsPassive) => {
    // 初期データ作成
    let turnInit = {
        turnNumber: 0,
        seqTurn: -1,
        overDriveNumber: 0,
        endDriveTriggerCount: 0,
        overDriveMaxTurn: 0,
        triggerOverDrive: false,
        additionalTurn: false,
        additionalCount: 0,
        enemyDebuffList: [],
        unitList: [],
        startOverDriveGauge: 0,
        stepOverDriveGauge: 0,
        maxOverDriveGauge: 300,
        overDriveGauge: 0,
        initAddOverDriveGauge: 0,
        makaiKiheiRest: 0, // 魔界騎兵起動の残り回数（ターン開始時。そのターンで使う分を含む）
        makaiKiheiCount: 0, // そのターンで使う回数
        calcOverDriveGauge: 0,
        overDriveGaugeMultiplier: 100,
        enemyCount: 1,
        finishAction: false,
        field: 0,
        fieldTurn: 0,
        transcendGauge: 0,
        transcendElement: 0,
        synchroTactics: 0, // 選んだ部隊シンクロ（TACTICS_LIST の value）。部隊シンクロでないときは 0
        synchroGauge: 0, // 部隊シンクロのゲージ（%）
        isSynchroMaxTriggered: false, // シンクロ率が最大になったときの OD ゲージの増加を使ったか（戦闘中 1 回）
        isBackAction: false, // 部隊シンクロで、後衛から行動できる状態か（追撃は発生しない）
        enemyAttackCount: 0, // このターンのあとの敵のターンに受ける攻撃の回数（部隊シンクロのゲージが減る）
        camp: 0,
        userOperation: {},
        log: [],
        setLog: function (msg) {
            this.log.push(msg);
        },
    }
    let unitList = [];
    let constraintsAbility = [];
    let constraintsPassive = [];

    let initSpAdd = Number(detailSetting.initSpAdd);
    // スタイル情報を作成
    selectStyleList.forEach((member, index) => {
        if (index >= 6) {
            return false;
        }
        let unit = {
            placeNo: 99,
            sp: 1,
            ep: 0,
            token: 0,
            overDriveSp: 0,
            overDriveEp: 0,
            addSp: 0,
            spCost: 0,
            buffList: [],
            additionalTurn: false,
            normalAttackElement: 0,
            earringEffectSize: 0,
            skillList: [],
            passiveSkillList: [],
            blank: false,
            useSkillList: [],
            buffTargetCharaId: null,
            buffEffectSelectType: 0,
            spCostDown: 0,
            spCostUp: 0,
            overDriveRateUp: 0,
            nextTurnMinSp: -1,
            selectSkillId: 0,
            initSkillId: 0,
            noAction: false,
            immersion: 0, // 没入
            isShini: false, // 神威状態
            limitSp: 20,
        };
        unit.placeNo = index;
        if (member) {
            saveStyle(member);

            unit.style = common.deepClone(member);
            unit.sp = member.initSp;
            unit.sp += member.chain + initSpAdd;
            unit.normalAttackElement = member.bracelet;
            unit.earringEffectSize = member.earring;
            // 裂斬は、神威状態で通常攻撃の代わりになるので、除外されていても入れる
            unit.skillList = skillList.filter(obj =>
                common.canUseSkill(obj, member.styleInfo) &&
                obj.skill_active === 0 &&
                (!member.exclusionSkillList.includes(obj.skill_id) || obj.skill_id === constants.SKILL_ID.RETSUZAN)
            ).map(obj => {
                const copiedObj = common.deepClone(obj);
                if (copiedObj.chara_id === 0) {
                    copiedObj.chara_id = member.styleInfo.chara_id;
                }
                return copiedObj;
            });
            unit.passiveSkillList = skillList.filter(obj =>
                common.canUseSkill(obj, member.styleInfo) &&
                obj.skill_active === 1 &&
                !member.exclusionSkillList.includes(obj.skill_id)
            )
            if (unit.style.styleInfo.role === ROLE.ADMIRAL) {
                unit.initSkillId = 4; // 指揮行動
            } else {
                unit.initSkillId = 1; // 通常攻撃
            }
            // 曙
            if (checkPassiveExist(unit.passiveSkillList, constants.SKILL_ID.DAWN)) {
                unit.normalAttackElement = 4;
            }
            // アビリティ設定
            Object.values(ABILITY_TIMING).forEach(timing => {
                unit[`ability_${timing}`] = [];
            });

            // パッシブスキル設定(アビリティより優先)
            unit.passiveSkillList.forEach(skill => {
                if (CONSTRAINTS_PASSIVE.includes(skill.skill_id)) {
                    constraintsPassive.push(skill.skill_id);
                }
                let passiveInfo = common.getPassiveInfo(skill.skill_id);
                if (!passiveInfo) {
                    return;
                }
                let passiveList = common.getPassiveEffectList(skill.skill_id);
                passiveList.forEach(passiveEffect => {
                    passiveEffect = {
                        ...passiveEffect,
                        ...passiveInfo
                    };
                    unit[`ability_${passiveEffect.activation_timing}`].push(passiveEffect);
                });
            });

            common.getStyleAbilities(member.styleInfo, member.limitCount).forEach(({ abilityId, limit }) => {
                if (limit <= member.limitCount) {
                    if (CONSTRAINTS_ABILITY.includes(abilityId)) {
                        constraintsAbility.push(abilityId);
                    }
                    let abilityInfo = common.getAbilityInfo(abilityId);
                    if (!abilityInfo) {
                        return;
                    }
                    if (constants.TRANSCEND_ABILITY_LIST.includes(abilityId)
                        && member.styleInfo.element === Number(detailSetting.tactics)) {
                        // 超越ゲージ（律動(バースト)。ability_orgn にはほかの固有アビリティも入るので、ID で判定する）。
                        // タクティクスで、その属性の超越ゲージを選んだときだけ使う
                        const targetElement = member.styleInfo.element;
                        turnInit.transcendElement = targetElement;
                        const targetList = selectStyleList.filter((member) => {
                            return common.checkElement(member?.styleInfo.element, member?.styleInfo.element2, targetElement);
                        });
                        turnInit.transcendGauge = targetList.length * 15;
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

            // レゾナンス判定
            if (member.styleInfo.resonance === 1 && member.supportStyleId) {
                const support = member.support;
                if (support?.styleInfo.ability_resonance) {
                    let resonanceInfo = common.getResonanceInfo(support.styleInfo.ability_resonance);
                    let resonanceList = common.getResonanceEffectList(support.styleInfo.ability_resonance);
                    for (let resonanceEffect of resonanceList) {
                        if (resonanceEffect.activation_timing !== undefined) {
                            const resonance = common.deepClone(resonanceEffect);
                            resonance.ability_name = resonanceInfo.resonance_name;
                            resonance.element = constants.ELEMENT.NORMAL;
                            resonance.range_area = constants.RANGE.SELF;
                            resonance.effect_size = resonanceEffect[`effect_limit_${support.limitCount}`];
                            unit[`ability_${resonanceEffect.activation_timing}`].push(resonance);
                        }
                    }
                }
            }

            // 潜在アビリティ
            getPotentialAbilityList(member).forEach(potential => {
                unit[`ability_${potential.activation_timing}`].push(potential);
            });

            unit[`ability_${ABILITY_TIMING.PASSIVE}`].forEach(abilityEffect => {
                if (abilityEffect.effect_type === constants.EFFECT.OVERDRIVE_RATE_UP) {
                    unit.overDriveRateUp += abilityEffect.effect_size;
                }
            });
            if (member.morale > 0) {
                let morale = {
                    buff_no: BUFF.MORALE,
                    element: 0,
                    rest_turn: 0,
                    lv: member.morale,
                    buff_name: "初期設定",
                }
                unit.buffList.push(morale);
            }
        } else {
            unit.blank = true;
        }
        unitList.push(unit);
    });

    // 初期設定を読み込み
    turnInit.field = Number(detailSetting.initField);
    if (turnInit.field > 0) {
        turnInit.fieldTurn = -1;
    }
    turnInit.overDriveGauge = Number(detailSetting.initOverDrive);
    assignNumberProperties(turnInit, detailSetting);
    turnInit.enemyCount = Number(enemyInfo.enemy_count);
    turnInit.unitList = unitList;
    if (unitList.some(hasMakaiKihei)) {
        turnInit.makaiKiheiRest = MAKAI_KIHEI_LIMIT;
    }
    // スコアアタックの EX の難易度で戦うときは、敵に EX の値を当てはめ、OD ゲージの最大値を 500% にする
    const scoreExLevel = Number(detailSetting.scoreEx) === 1 ? getScoreAttackExLevel(enemyInfo) : undefined;
    const newEnemyInfo = scoreExLevel ? applyEnemyLevel(enemyInfo, scoreExLevel) : { ...enemyInfo };
    for (let i = 0; i <= 5; i++) {
        newEnemyInfo[`element_${i}`] += Number(detailSetting[`changeElement${i}`]);
    }
    turnInit.enemyInfo = newEnemyInfo;
    if (scoreExLevel) {
        turnInit.maxOverDriveGauge = 500;
    }
    // 部隊シンクロのゲージ
    if (constants.SYNCHRO_TEAMS[detailSetting.tactics]) {
        turnInit.synchroTactics = Number(detailSetting.tactics);
        turnInit.synchroGauge = Number(detailSetting.synchroGauge);
    }
    // 戦闘開始アビリティ
    turnInit.setLog("■戦闘開始");
    logicAbility.abilityAction(ABILITY_TIMING.BATTLE_START, turnInit);
    setUserOperation(turnInit);

    setConstraintsAbility(constraintsAbility);
    setConstraintsPassive(constraintsPassive);
    return turnInit;
}

const assignNumberProperties = (turnInit, detailSetting) => {
    const TURN_INIT_KEYS = [
        'initOverDrive',
        'stepTurnOverDrive',
        'stepOverDriveGauge',
        'stepTurnSp',
        'stepSpFrontAdd',
        'stepSpBackAdd',
        'stepSpAllAdd',
        'ordinalTurnOverDrive',
        'ordinalOverDriveGauge',
        'ordinalTurnSp',
        'ordinalSpFrontAdd',
        'ordinalSpBackAdd',
        'ordinalSpAllAdd',
        'overDriveGaugeMultiplier'
    ];
    TURN_INIT_KEYS.forEach(key => {
        turnInit[key] = Number(detailSetting[key]);
    });
}

// 戦闘を始められるか確かめる。始められないときはメッセージを出して false
export const checkStartBattle = (styleList, tactics) => {
    const error = getStartBattleError(styleList, tactics);
    if (error) {
        alert(error);
        return false;
    }
    return true;
}

// 戦闘を始められない理由。始められるときは null
export const getStartBattleError = (styleList, tactics) => {
    for (let i = 0; i < styleList.selectStyleList.length; i++) {
        let style = styleList.selectStyleList[i]?.styleInfo;
        if (NOT_USE_STYLE.includes(style?.style_id)) {
            let chara_data = common.getCharaData(style.chara_id);
            return `[${style.style_name}]${chara_data.chara_name}は現在使用できません。`;
        }
    };
    // 後衛が居る場合、前衛に空き不可
    const hasBlankFront = styleList.selectStyleList.some(function (style, index) {
        return style === undefined && index <= 2
    });
    const hasBack = styleList.selectStyleList.some(function (style, index) {
        return style !== undefined && index >= 3
    });
    if (hasBlankFront && hasBack) {
        return "後衛がいるとき 前衛には3名必要です。";
    }

    const countAdmiral = styleList.selectStyleList.filter(function (style, index) {
        return style?.styleInfo?.role === ROLE.ADMIRAL
    }).length;
    if (countAdmiral > 1) {
        return "アドミラルは部隊に1人のみ設定可能です。";
    }
    return getTacticsError(styleList.selectStyleList, Number(tactics));
}

// 選んだタクティクスを使えない理由。使えるときと、タクティクスを選んでいないときは null
const getTacticsError = (selectStyleList, tactics) => {
    const styleInfoList = selectStyleList.filter(member => member).map(member => member.styleInfo);
    const label = constants.TACTICS_LIST.find(item => item.value === tactics)?.label;
    const synchroTeam = constants.SYNCHRO_TEAMS[tactics];
    if (synchroTeam) {
        return styleInfoList.some(styleInfo => common.getCharaData(styleInfo.chara_id).troops === synchroTeam)
            ? null : `${label}を選択していますが、${synchroTeam}のメンバーが部隊にいません。`;
    }
    if (tactics >= 1 && tactics <= 5) {
        return styleInfoList.some(styleInfo => common.styleIdToTactics(styleInfo.style_id) === tactics)
            ? null : `${label}を選択していますが、${label}を持つスタイルが部隊にいません。`;
    }
    return null;
}
