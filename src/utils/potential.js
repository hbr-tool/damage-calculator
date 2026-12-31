// 潜在領域の「潜在アビリティ」。キャラ管理で入力し、ほかの画面からも読む。
// key は保存データの項目名なので、変えない。
// hasSize: 大・中・小がある（1 人につき、どれか 1 つだけ付けられる）。ないものは持っているかどうかだけ。
// element: 属性（見出しを画像にする）。lines: 縦書きの見出し。effect: 大の効果
const elementAbilities = (prefix, suffix, getEffect) => ["火", "氷", "雷", "光", "闇"].map((name, i) => ({
    key: `${prefix}_${["fire", "ice", "thunder", "light", "dark"][i]}`,
    name: `${name}の${suffix}`,
    element: i + 1,
    effect: getEffect(name),
}));
const ability = (key, name, effect, lines = [name]) => ({ key, name, effect, lines });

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
        abilities: elementAbilities("mastery", "心得", (name) => `大: 自身の${name}属性スキル攻撃力を常時+60%`),
    },
    {
        label: "ポイント",
        hasSize: true,
        abilities: [
            ability("break_point", "ブレイクポイント", "大: 自身の対DPスキル攻撃力を常時+30%", ["ブレイク"]),
            ability("attack_point", "アタックポイント", "大: 自身の対HPスキル攻撃力を常時+30%", ["アタック"]),
            ability("blast_point", "ブラストポイント", "大: 自身のスキル攻撃時の破壊率上昇量を常時+10%", ["ブラスト"]),
        ],
    },
    {
        label: "スキル強化",
        hasSize: true,
        abilities: [
            ability("heal", "平癒", "大: 自身がかけるDP回復スキルの効果量+10%（アクティブスキルのみ）"),
            ability("defense_down", "衰微", "大: 自身がかける防御力ダウンの効果量+10%（アクティブスキルのみ）"),
            ability("attack_up", "聡明", "大: 自身がかけるスキル攻撃力アップの効果量+10%（アクティブスキルのみ）"),
            ability("overdrive_attack", "剛気", "大: オーバードライブ中 自身のスキル攻撃力+20%"),
        ],
    },
    {
        label: "トークン",
        hasSize: true,
        abilities: [
            ability("token_attack", "昂奮", "大: 行動開始時 自身のトークン1つにつき 自身の攻撃力+5%"),
            ability("token_blast", "昂然", "大: 行動開始時 自身のトークン1つにつき 自身の破壊率上昇量+3%"),
        ],
    },
    {
        label: "DP",
        hasSize: true,
        abilities: [
            ability("back_dp", "後方待機", "大: ターン開始時 後衛にいると 自身のDP+7%"),
            ability("victory_dp", "一呼吸", "大: バトル勝利時 自身のDP+15%"),
            ability("start_dp", "泰然自若", "大: バトル開始時 敵が2体以上いると 自身のDP+20%（120%まで上限突破可）"),
            ability("back_heal", "休息上手",
                "大: 行動開始時 後衛にいると 自身が受けるDP回復スキルの効果量+30%（アクティブスキルのみ）"),
        ],
    },
    {
        label: "救済",
        hasSize: true,
        abilities: elementAbilities("salvation", "救済",
            (name) => `大: ターン開始時 ${name}属性強化フィールドが展開されていると 味方全体のDPを100回復`),
    },
];

export const POTENTIAL_KEYS = POTENTIAL_GROUPS.flatMap(({ abilities }) => abilities.map(({ key }) => key));

// 持っている能力の保存データ。{ [chara_id]: { [key]: 1〜3 } } の JSON で、1 = 大（大だけの能力も 1）、2 = 中、3 = 小。
// 持っていない能力は入れない。書き込むのはキャラ管理だけ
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

export function savePotential(potential) {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(potential));
}
