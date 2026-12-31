// 潜在アビリティ（メンバーがセット中のもの）の効果量
import { EFFECT } from "utils/const";
import { POTENTIAL_GROUPS } from "utils/potential";
import { KIND_ATTACKUP, KIND_DEFENSEDOWN } from "components/dmgCalc/const";

const ELEMENT_KEYS = ["mastery_fire", "mastery_ice", "mastery_thunder", "mastery_light", "mastery_dark"];

// ダメージ計算機に反映する能力（選択画面で先に並べる）と、名前に添える説明。ここに足すときは、getPotentialEffects などで効果を計算に入れること。
// 固有（ステータスの入力値に含める）と意気衝天（士気の欄で選ぶ）は、選択画面の注意書きで案内する
export const DAMAGE_POTENTIALS = [
    ...ELEMENT_KEYS.map((key) => ({ key })),
    { key: "break_point", note: "対DP攻撃力" },
    { key: "attack_point", note: "対HP攻撃力" },
    { key: "blast_point", note: "破壊率上昇量" },
    { key: "overdrive_attack", note: "OD中の攻撃力" },
    { key: "token_attack", note: "トークン毎の攻撃力" },
    { key: "token_blast", note: "トークン毎の破壊率" },
    { key: "attack_up", note: "攻撃力UPスキル強化" },
    { key: "defense_down", note: "防御DOWNスキル強化" },
    { key: "critical", note: "クリティカル率+100%" },
    { key: "charge", note: "チャージを付与" },
];

export const DAMAGE_POTENTIAL_NOTES = [
    "固有（ステータス2つ+20）は選択できません。ステータスに+20を含めた値を入力してください。固有も3つの枠を1つ使います。",
    "意気衝天を選んでも、士気は変わりません。士気の欄で選んでください。",
];

const VALUES = new Map(POTENTIAL_GROUPS.flatMap(({ abilities }) => abilities.map(({ key, values }) => [key, values])));

export const hasPotential = (memberInfo, key) => Boolean(memberInfo?.potentials?.some((potential) => potential.key === key));

// 大・中・小がある能力の効果量（%）。セットしていなければ 0
export const getPotentialSize = (memberInfo, key) => {
    const potential = memberInfo?.potentials?.find((potential) => potential.key === key);
    return potential ? VALUES.get(key)[potential.size - 1] : 0;
};

// バフ・デバフ（effect）に効く、使用者の聡明・衰微の key。アクティブスキル（kbn が buff）だけが対象で、アビリティによる付与には効かない
export const getStrengthenPotentialKey = (effect) => {
    if (effect.kbn !== "buff") return undefined;
    if (effect.effect_type === EFFECT.GRANT_BUFF && KIND_ATTACKUP.includes(effect.effect_no)) return "attack_up";
    if (effect.effect_type === EFFECT.GRANT_DEBUFF && KIND_DEFENSEDOWN.includes(effect.effect_no)) return "defense_down";
    return undefined;
};

// 攻撃キャラがセット中の能力の効果量（%）。自身の攻撃にだけ効くもの。
// 対DP・対HP は、ピアスと同じく、削っているゲージに合わせて Hit ごとに攻撃力アップへ足す
export const getPotentialEffects = (memberInfo, attackInfo, otherSetting) => {
    const getSize = (key) => getPotentialSize(memberInfo, key);
    const token = Number(memberInfo.token ?? 0);
    const mastery = ELEMENT_KEYS[attackInfo.attack_element - 1];
    return {
        attackUp: (mastery ? getSize(mastery) : 0)
            + (Number(otherSetting.overdrive) > 0 ? getSize("overdrive_attack") : 0)
            + getSize("token_attack") * token,
        dpAttackUp: getSize("break_point"),
        hpAttackUp: getSize("attack_point"),
        damageRateUp: getSize("blast_point") + getSize("token_blast") * token,
        // 大だけの能力（値の一覧がない）
        criticalRateUp: hasPotential(memberInfo, "critical") ? 100 : 0,
    };
};
