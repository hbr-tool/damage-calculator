// 潜在領域の「潜在アビリティ」。キャラ管理で入力し、ほかの画面からも読む。
// key は保存データの項目名なので、変えない。
// hasSize: 大・中・小がある（1 人につき、どれか 1 つだけ付けられる）。ないものは持っているかどうかだけ。
// element: 属性（見出しを画像にする）。lines: 縦書きの見出し。values: 大・中・小の効果量。effect: 効果（{n} に効果量が入る）
const elementAbilities = (prefix, suffix, getEffect, values) => ["火", "氷", "雷", "光", "闇"].map((name, i) => ({
    key: `${prefix}_${["fire", "ice", "thunder", "light", "dark"][i]}`,
    name: `${name}の${suffix}`,
    element: i + 1,
    effect: getEffect(name),
    values,
}));
const ability = (key, name, effect, lines = [name]) => ({ key, name, effect, lines });
const sizedAbility = (key, name, effect, values, lines) => ({ ...ability(key, name, effect, lines), values });

export const POTENTIAL_GROUPS = [
    {
        label: "大のみ",
        hasSize: false,
        abilities: [
            ability("unique", "キャラクター固有アビリティ",
                "スタイルのステータス2つを+20（キャラごとに異なるステータス）", ["固有"]),
            ability("critical", "超絶技巧", "自身のクリティカル率を常時+100%"),
            ability("morale", "意気衝天", "初戦開始時 自身の士気レベルを2上昇"),
            ability("seal", "護符", "ターン開始時 自身が封印状態のとき 自身の封印状態を解除（出撃中1回）"),
            ability("ex_dp", "伝播", "自身がEXスキル使用後 前衛のDP+5%"),
            ability("overdrive_sp", "一気呵成", "オーバードライブ発動時 自身のSP+2（SP99まで上限突破可）（出撃中1回）"),
            ability("break_overdrive", "開路先鋒", "自身の攻撃で敵をブレイクしたとき オーバードライブゲージ+10%"),
            ability("provoke", "憎まれ上手", "バトル開始時 敵の攻撃を自身に集中させる（2回）", ["憎まれ", "上手"]),
            ability("charge", "ウォームアップ", "バトル開始時 自身をチャージ（スキルを強化）する", ["ウォーム", "アップ"]),
            // 一番右の列は二重線の分だけ狭いので、見出しが 1 行のものを置く
            ability("break_turn", "虎に翼", "自身の攻撃で敵をブレイクしたとき 自身に追加ターン"),
        ],
    },
    {
        label: "心得",
        hasSize: true,
        abilities: elementAbilities("mastery", "心得", (name) => `自身の${name}属性スキル攻撃力を常時+{n}%`, [60, 30, 10]),
    },
    {
        label: "ポイント",
        hasSize: true,
        abilities: [
            sizedAbility("break_point", "ブレイクポイント", "自身の対DPスキル攻撃力を常時+{n}%", [30, 20, 10], ["ブレイク"]),
            sizedAbility("attack_point", "アタックポイント", "自身の対HPスキル攻撃力を常時+{n}%", [30, 20, 10], ["アタック"]),
            sizedAbility("blast_point", "ブラストポイント", "自身のスキル攻撃時の破壊率上昇量を常時+{n}%", [10, 7, 5], ["ブラスト"]),
        ],
    },
    {
        label: "スキル強化",
        hasSize: true,
        abilities: [
            sizedAbility("heal", "平癒", "自身がかけるDP回復スキルの効果量+{n}%（アクティブスキルのみ）", [10, 7, 5]),
            sizedAbility("defense_down", "衰微", "自身がかける防御力ダウンの効果量+{n}%（アクティブスキルのみ）", [10, 7, 5]),
            sizedAbility("attack_up", "聡明", "自身がかけるスキル攻撃力アップの効果量+{n}%（アクティブスキルのみ）", [10, 7, 5]),
            sizedAbility("overdrive_attack", "剛気", "オーバードライブ中 自身のスキル攻撃力+{n}%", [20, 12, 5]),
        ],
    },
    {
        label: "トークン",
        hasSize: true,
        abilities: [
            sizedAbility("token_attack", "昂奮", "行動開始時 自身のトークン1つにつき 自身の攻撃力+{n}%", [5, 3, 1]),
            sizedAbility("token_blast", "昂然", "行動開始時 自身のトークン1つにつき 自身の破壊率上昇量+{n}%", [3, 2, 1]),
        ],
    },
    {
        label: "DP",
        hasSize: true,
        abilities: [
            sizedAbility("back_dp", "後方待機", "ターン開始時 後衛にいると 自身のDP+{n}%", [7, 5, 3]),
            sizedAbility("victory_dp", "一呼吸", "バトル勝利時 自身のDP+{n}%", [15, 10, 5]),
            sizedAbility("start_dp", "泰然自若", "バトル開始時 敵が2体以上いると 自身のDP+{n}%（120%まで上限突破可）", [20, 15, 10]),
            sizedAbility("back_heal", "休息上手",
                "行動開始時 後衛にいると 自身が受けるDP回復スキルの効果量+{n}%（アクティブスキルのみ）", [30, 20, 10]),
        ],
    },
    {
        label: "救済",
        hasSize: true,
        abilities: elementAbilities("salvation", "救済",
            (name) => `ターン開始時 ${name}属性強化フィールドが展開されていると 味方全体のDPを{n}回復`, [100, 75, 50]),
    },
];

// 大・中・小の表示名。添字 + 1 が保存データの値
export const POTENTIAL_SIZES = ["大", "中", "小"];

// 効果の説明。大・中・小があるものは「+60 / 30 / 10%（大 / 中 / 小）」のように並べる
export const getPotentialEffectText = ({ effect, values }) =>
    values ? `${effect.replace("{n}", values.join(" / "))}（大 / 中 / 小）` : effect;

export const POTENTIAL_KEYS = POTENTIAL_GROUPS.flatMap(({ abilities }) => abilities.map(({ key }) => key));

// 潜在力Lv（0〜15）。下の保存データに、能力と並べて level の名前で入れる
export const POTENTIAL_LEVEL_KEY = "level";
export const MAX_POTENTIAL_LEVEL = 15;
export const isPotentialLevel = (value) => Number.isInteger(value) && value >= 0 && value <= MAX_POTENTIAL_LEVEL;

// 持っている能力と潜在力Lv の保存データ。{ [chara_id]: { [key]: 1〜3, level: 0〜15 } } の JSON で、
// 能力は 1 = 大（大だけの能力も 1）、2 = 中、3 = 小。持っていない能力と、未入力の潜在力Lv は入れない。書き込むのはキャラ管理だけ
const STORAGE_KEY = "potential";

// 保存がないとき（読めないときも）は null
export function loadPotential() {
    try {
        const data = JSON.parse(localStorage.getItem(STORAGE_KEY));
        return data && typeof data === "object" ? data : null;
    } catch {
        return null;
    }
}

// ---- セット中の能力（部隊のメンバーの potentials） ----
// スタイルごとに、同時に付けられるのは 3 つまで（キャラクター固有アビリティも含む）。同じ能力の大・中・小は、どれか 1 つだけ。
// { key, size }（size は 1〜3。上の保存データと同じ）の配列で持ち、style_<styleId> には「key:size|key:size」の文字列で保存する
export const MAX_SET_POTENTIAL = 3;

export const stringifySetPotentials = (potentials) =>
    (potentials ?? []).map(({ key, size }) => `${key}:${size}`).join("|");

// 保存がない以前のデータや、読めない項目は、付けていないものとして扱う
export const parseSetPotentials = (text) => {
    const result = [];
    (text ?? "").split("|").forEach((item) => {
        const [key, sizeText] = item.split(":");
        const size = Number(sizeText);
        if (POTENTIAL_KEYS.includes(key) && [1, 2, 3].includes(size) && !result.some((potential) => potential.key === key)) {
            result.push({ key, size });
        }
    });
    return result.slice(0, MAX_SET_POTENTIAL);
};

export function savePotential(potential) {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(potential));
}
