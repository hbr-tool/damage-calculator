// 敵のゲージ（DP・HP）。
// enemyInfo.gauges は削る順（index 0 が最初に削るゲージ）の { kind, value }、
// state.gaugeRate は同じ並びで、各ゲージの残り（%）
import { GAUGE_KIND, SKILL_ID, ABILITY_ID } from "utils/const";

export const isDpGauge = (gauge) => gauge.kind === GAUGE_KIND.DP;

// 敵を選んだときの難易度の番号（難易度のない敵は null）。難易度の値は utils/enemy.js の applyEnemyLevel で当てはめる
export const getDefaultLevelNo = (enemyInfo) =>
    enemyInfo.levels?.find((level) => level.default)?.no ?? enemyInfo.levels?.[0]?.no ?? null;

// gauges を持つ敵情報（マスタの行は書き換えず、ゲージがなければ空のゲージをコピーに付ける）
export const withGauges = (enemyInfo) => (enemyInfo.gauges ? enemyInfo : { ...enemyInfo, gauges: [] });

// 敵を選んだときの値: DP は 0%（破壊済み）、HP は 100%
export const getInitialGaugeRate = (gauges) => gauges.map((gauge) => (isDpGauge(gauge) ? 0 : 100));

// DP をすべて 0% にする（HP はそのまま）
export const breakAllDp = (gauges, gaugeRate) => gauges.map((gauge, i) => (isDpGauge(gauge) ? 0 : gaugeRate[i]));

// index のゲージを value% にする。それより前のゲージは削り終えたもの（0%）、後ろはまだ削っていないもの（100%）にする
export const setGaugeRateAt = (gaugeRate, index, value) =>
    gaugeRate.map((rate, i) => (i < index ? 0 : i === index ? value : 100));

// ゲージの最大値（スコアタグレードの DP・HP の補正込み）
export const getGaugeMax = (gauge, correction) =>
    Number(gauge.value) * (1 + Number((isDpGauge(gauge) ? correction.dp_rate : correction.hp_rate) || 0) / 100);

// 各ゲージの残りの実数値
export const getGaugeRest = (state) =>
    state.enemyInfo.gauges.map((gauge, i) => getGaugeMax(gauge, state.correction) * Number(state.gaugeRate[i]) / 100);

// 今削っているゲージ（残りがある最初のゲージ。すべて削り終えていれば最後のゲージ）
export const getCurrentGaugeIndex = (rest) => {
    const index = rest.findIndex((value) => value > 0);
    return index < 0 ? rest.length - 1 : index;
};

// 攻撃の前に DP が残っているか（DP 特攻や DP 防御ダウンの判定に使う）
export const isDpRemaining = (state) =>
    isDpGauge(state.enemyInfo.gauges[getCurrentGaugeIndex(getGaugeRest(state))]);

// 1 回の攻撃で削れるゲージの範囲。今削っているゲージが DP なら次のゲージ（DP か HP）まで。
// HP なら次の HP には進まない
export const getReachableGaugeIndex = (gauges, current) =>
    (isDpGauge(gauges[current]) ? Math.min(current + 1, gauges.length - 1) : current);

// Eシールド（enemyInfo.e_shield 回。state.eShieldRest が残り）。DP とは併用されず、残っている間も HP は削れるが、
// 破壊率は増えない。属性が合う攻撃か「Eシールド属性無視」の攻撃が、1 Hit ごとに 1 減らす
export const getEShieldElements = (enemyInfo) =>
    [1, 2, 3, 4, 5].filter((element) => Number(enemyInfo[`e_shield_element_${element}`]) === 1);

// Eシールド属性無視のスキル
const E_SHIELD_IGNORE_SKILLS = [SKILL_ID.RETSUZAN, SKILL_ID.ATOMIC_FLARE];

// この攻撃で Eシールドを減らせるか。属性無視は、スキルか、攻撃者のアビリティ（無差別な殺人鬼。初期アビリティ）
export const canReduceEShield = (enemyInfo, attackInfo, styleInfo) =>
    getEShieldElements(enemyInfo).includes(Number(attackInfo.attack_element))
    || E_SHIELD_IGNORE_SKILLS.includes(attackInfo.skill_id)
    || [styleInfo?.ability0, styleInfo?.ability00, styleInfo?.ability000].includes(ABILITY_ID.INDISCRIMINATE_KILLER);
