import attribute from 'assets/attribute';
import teamlogo from 'assets/teamlogo';

export const CHARA_ID = {
    MEMBER_31A: [1, 2, 3, 4, 5, 6],
    MEMBER_31C: [13, 14, 15, 16, 17, 18],
    MEMBER_31E: [25, 26, 27, 28, 29, 30],
    MARUYAMA: [15, 16, 28, 32, 40, 47],
    RUKA_SHARO: [1, 42],
    SHADOW_CLONE: [17, 18],
    RISA: 22,
    MINORI: 27,
    MIYA: 45,
    HIKARI: 50,
    STRENGTH_BUFF: 4,
    STRENGTH_DEBUFF: 11,
}

export const STYLE_ID = {
    ONLY_MOON_LIGHT: 145,   // 月光月歌
    WEDING_SHARO: 123,  // ウェディングシャロ
    SERVANT_DANCE: [161, 189],  // ユニソン豊後、魔王山脇
    SERVANT: [162, 163, 178, 189, 192],    // 下僕天音、聖羅、マリ、魔王、神崎
    UNISON_KARENCHAN: 177,  // ユニソンカレンチャン
    KITCHEN_VRITIKA: 181,  // キッチンヴリティカ
    KITCHEN_SHARO: 182,  // キッチンシャロ
    KITCHEN_CAROLE: 200,  // キッチンキャロル
    KITCHEN_MARIA: 201,  // キッチンマリア
    KITCHEN_SHANHUA: 213,  // キッチン映夏
    KITCHEN_IRENE: 223,  // キッチンアイリーン
    TEDUKA: 197,  // 手塚
    YUKATA_SHIKI: 215,  // 浴衣シッキー
    SWIM_MUA: 222,  // 水着六宇亜
    XMAS_KOZUE: 233,  // 聖夜梢
    MAESTRA_SHIKI: 235,  // 熱情のマエストラ
    PAWAPURO: [183, 184, 5092],  // パワプロ月歌、いちご、緋雨
    STRENGTH_STYLE_DEBUFF: 211, // ペルソナ月歌,
}

// タクティクス（TACTICS_LIST の超越ゲージ）を持つスタイル
// コメントは DB の style_name と同じにする（出力時に照合する）
export const TACTICS_STYLE_ID = {
    FIRE: 194, // 勝利を告げる神託の旗
    ICE: 193, // Glorious Blades
    THUNDER: 196, // 約束は暁の彼方で
    LIGHT: 216, // 浜辺のマドモアゼル
    DARK: 203, // アオゾラ全力応援歌
}

// コメントは DB の skill_name と同じにする（出力時に照合する）
export const SKILL_ID = {
    NORMAL_ATTACK: 1, // 通常攻撃
    NONE: 2, // なし
    PURSUIT: 3, // 追撃
    COMMAND_ACTION: 4, // 指揮行動
    AUTO_PURSUIT: 5, // 自動追撃
    // TRICK_CANNON: 50, // トリック・カノン
    ELIMINATE_POSSIBLE: 184, // エリミネイト・ポッシブル
    MEDITATION: 501, // メディテーション
    GOOD_PAIN: 524, // 痛気持ちいぃ～！
    RICE_FIELD: 525, // いつの日かここで
    SOUND_OF_CROWS: 578, // カラスの鳴き声で
    DAWN: 606, // 曙
    DREAMY_GARDEN: 617, // ドリーミー・ガーデン
    MEGA_DESTROYER: 623, // メガデストロイヤー
    CAT_JET_SHOOTING: 633, // ネコジェット・シャテキ
    // BOUQUET_SHOOT: 640, // ファーマメントブーケショット
    SUMMER_FINE_WEATHER: 658, // 夏のひより
    DOMINATION_GRAVITY: 670, //	ドミネーション・グラビティ
    FAST_SHOT: 685, //	速攻◯
    CAFE_TIME: 767, // 熱々！飲茶タイム
    RETSUZAN: 834, // 裂斬
    ATOMIC_FLARE: 755, // アトミックフレア
}

// export const ATTACK_ID = {
//     ELEGANT_AND_SOLEMN: 83, // 唯雅粛正
//     ELEGANT_AND_SOLEMN_CHARGE: 84, // 唯雅粛正(チャージ)
// }

export const SKILL_EFFECT_ID = {
    // TRICK_CANNON: 2,   // トリック・カノン
    MOON_LIGHT: 2607,   // 月光
    MEGA_DESTROYER5: 235,   // メガデストロイヤー5人
    MEGA_DESTROYER6: 236,   // メガデストロイヤー5人
    PERFECT_COLOR: 557,   // 極彩色
}

// 追加SPアビリティ
export const ADD_SP_ABILITY = [
    57001027, // 吉報
    57001131, // 旺盛
    57001266 // 怪童
]

export const ABILITY_ID = {
    TRANSCEND_FIRE: 90000001, // 超越(火)
    TRANSCEND_ICE: 90000002, // 超越(氷)
    TRANSCEND_THUNDER: 90000003, // 超越(雷)
    TRANSCEND_LIGHT: 90000005, // 超越(光)
    TRANSCEND_DARK: 90000006, // 超越(闇)
    KISHIN: 90000004, // 鬼神
    SHINI: 90000007, // 神威
    ADMIRAL_COMMON: 90000008, // 指揮行動
    DOUBLE_LIFT: 57001149, // ダブルリフト
    AUTO_PURSUIT: 57001218, // 自動追撃,
    OVER_GEAR: 57001306, // オーバーギア
    WINGS_TO_TIGER: 57001157, // 獅子に鰭
    LEAP_FORWARD: 57001180, // 飛躍
    INDISCRIMINATE_KILLER: 57001244, // 無差別な殺人鬼
    MAKAI_KIHEI: 57001285, // 魔界騎兵起動！
}

// 超越ゲージを持つスタイルのアビリティ（律動(バースト)）
export const TRANSCEND_ABILITY_LIST = [
    ABILITY_ID.TRANSCEND_FIRE, ABILITY_ID.TRANSCEND_ICE, ABILITY_ID.TRANSCEND_THUNDER, ABILITY_ID.TRANSCEND_LIGHT, ABILITY_ID.TRANSCEND_DARK,
];

export const COST_TYPE = {
    SP: "SP",
    EP: "EP",
    TOKEN: "TK",
    CT: "CT",
    OVERDRIVE: "OD",
}

export const STATUS_KBN = ["", "str", "dex", "con", "mnd", "int", "luk"];

/** ロール */
export const ROLE = {
    ATTACKER: 1,
    BREAKER: 2,
    BLASTER: 3,
    HEALER: 4,
    BUFFER: 5,
    DEBUFFER: 6,
    DEFENDER: 7,
    ADMIRAL: 8,
}
/** 属性 */
export const ELEMENT = {
    NORMAL: 0, // 通常
    FIRE: 1, // 火
    ICE: 2, // 氷
    THUNDER: 3, // 雷
    LIGHT: 4, // 光
    DARK: 5, // 闇
    VOID: 6, // 虚
    NOT_NORMAL: 10, // 無以外
    NOT_FIRE: 11, // 火以外
    NOT_ICE: 12, // 氷以外
    NOT_THUNDER: 13, // 雷以外
    NOT_LIGHT: 14, // 光以外
    NOT_DARK: 15, // 闇以外
    OTHER_FIRE: 21, // 火以外の属性
    OTHER_ICE: 22, // 氷以外の属性
    OTHER_THUNDER: 23, // 雷以外の属性
    OTHER_LIGHT: 24, // 光以外の属性
    OTHER_DARK: 25, // 闇以外の属性
}

// 物理・属性コードに対応する画像キー（assets/attribute）
export const TYPE_PHYSICAL = ["none", "slash", "stab", "strike"];
export const TYPE_ELEMENT = ["none", "fire", "ice", "thunder", "light", "dark"];

// 物理・属性コードの表示名（画像の代替テキストなど）
export const PHYSICAL_NAME = ["", "斬", "突", "打"];
export const ELEMENT_NAME = ["無", "火", "氷", "雷", "光", "闇"];

/** バフ種別 */
export const BUFF = {
    ATTACKUP: 0, // 攻撃力アップ
    ELEMENT_ATTACKUP: 1, // 属性攻撃力アップ
    MINDEYE: 2, // 心眼
    DEFENSEDOWN: 3, // 防御ダウン
    ELEMENT_DEFENSEDOWN: 4, // 属性防御ダウン
    FRAGILE: 5, // 脆弱
    CRITICALRATEUP: 6, // クリ率
    CRITICALDAMAGEUP: 7, // クリダメ
    ELEMENT_CRITICALRATEUP: 8, // 属性クリ率
    ELEMENT_CRITICALDAMAGEUP: 9, // 属性クリダメ
    CHARGE: 10,// チャージ
    DAMAGERATEUP: 12, // 破壊率アップ
    FIGHTINGSPIRIT: 14, // 闘志
    MISFORTUNE: 15, // 厄
    FUNNEL: 16, // 連撃
    DEFENSEDP: 18, // DP防御ダウン
    ETERNAL_DEFENSEDP: 19, // 永続DP防御ダウン
    ETERNAL_RESISTDOWN: 20, // 耐性ダウン
    ETERNAL_DEFENSEDOWN: 21, // 永続防御力ダウン
    ELEMENT_ETERNAL_DEFENSEDOWN: 22, // 永続属性防御ダウン
    RESISTDOWN: 23, // 耐性ダウン
    RECOIL: 24, // 行動不能
    PROVOKE: 25, // 挑発
    COVER: 27, // 注目
    GIVEATTACKBUFFUP: 28, // バフ強化
    GIVEDEBUFFUP: 29, // デバフ強化
    ARROWCHERRYBLOSSOMS: 30, // 桜花の矢
    ETERNAL_OARH: 31, // 永遠なる誓い
    EX_DOUBLE: 32, // EXスキル連続発動
    BABIED: 33, // オギャり
    MORALE: 34, // 士気
    HACKING: 35, // ハッキング
    DIVA_BLESS: 36, // 歌姫の加護
    SHREDDING: 37, // 速弾き
    NAGATIVE: 38, // ネガティブ
    YAMAWAKI_SERVANT: 39, // 山脇様のしもべ 
    HIGH_BOOST: 40, // ハイブースト状態
    SHADOW_CLONE: 41, // 影分身
    MAKEUP: 42, // メイクアップ
    FIRE_MARK: 43, // 火の印 
    CURRY: 44, // カリー
    SHCHI: 45, // シチー
    ICE_MARK: 46, // 氷の印
    THUNDER_MARK: 47, // 雷の印
    ETERNAL_FRAGILE: 48, // 永続脆弱
    LIGHT_MARK: 49, // 光の印
    DARK_MARK: 50, // 闇の印
    DISASTER: 51, // 禍
    VENOM: 52, // 猛毒
    STEAK: 53, // ステーキ
    GELATO: 54, // ジェラート
    UNDERMINE: 55, // 蝕
    RUSH: 56, // ラッシュ
    DIM_SUM: 57, // 点心
    REVENGE: 60, // リベンジ
    TEA: 61, // ティー
    ETERNAL_ATTACKUP: 62, // 永続攻撃力アップ
    LNFANTILIZED: 63, // 幼児退行
    SPRIGHTLY: 64, // 軽快
    SPRIGHTLY_LIGHT: 65, // 軽快(小)
    SANTA_DRESS: 68, // サンタドレス
    HYMN_BLESSING: 69, // 聖歌の祝福
    THUNDER_ACCEL: 70, // 雷のアッチェレランド
    DODGE: 71, // 回避率アップ
    DISPEL: 90, // ディスペル
    CAMP_ATTACKUP: 101, // 晩夏の陣
    ABILITY_FUNNEL: 116, // アビリティ連撃
}

/** アビリティ/パッシブ効果 */
export const EFFECT = {
    ATTACKUP: 1, // 攻撃力アップ
    DEFFENCEDOWN: 2, // 防御力ダウン
    CRITICALRATEUP: 3, // クリティカル率アップ
    CRITICAL_DAMAGE_UP: 4, // クリティカルダメージアップ
    DAMAGERATEUP: 5, // 破壊率上昇量アップ
    FIELD_DEPLOYMENT: 7, // フィールド展開
    GRANT_BUFF: 8, // バフ付与
    OVERDRIVE_SP: 9, // ODSPアップ
    DEFFENCEUP: 11, // 防御力アップ
    HEALSP: 12, // SP回復
    HEALDP: 13, // DP回復
    OVERDRIVEPOINTUP: 14, // ODアップ
    COST_SP_DOWN: 15, // 消費SPダウン
    MORALE: 16, // 士気 TODOバフに統合
    GIVEATTACKBUFFUP: 17, // 攻撃力バフ強化
    GIVEDEFFENCEDEBUFFUP: 18, // 防御力デバフ強化
    GIVEDEBUFFUP: 19, // デバフ強化
    BREAK_GUARD: 20, // ブレイクガード
    STUN: 21, // スタン
    GRANT_DEBUFF: 22, // デバフ付与
    DISASTER: 23, // 禍 TODOデバフに統合
    LNFANTILIZED: 24, // 幼児退行
    STATUSUP_ALL_VALUE: 25, // 能力上昇(固定)
    STATUSUP_RATE: 26, // 能力上昇(%)
    FIELD_STRENGTHEN: 27, // フィールド強化
    ADDITIONAL_TURN_NOT: 28, // 追加ターン(追加ターン除く)
    ADDITIONAL_TURN: 29, // 追加ターン
    TOKEN_UP: 30, // トークンアップ
    STATUSUP_VALUE_STR: 31, // 能力上昇(STR)
    STATUSUP_VALUE_DEX: 32, // 能力上昇(DEX)
    STATUSUP_VALUE_CON: 33, // 能力上昇(CON)
    STATUSUP_VALUE_MND: 34, // 能力上昇(MND)
    STATUSUP_VALUE_INT: 35, // 能力上昇(INT)
    STATUSUP_VALUE_LUK: 36, // 能力上昇(LUK)
    CAMP_DEPLOYMENT: 40, // 陣展開
    RESISTDOWN: 41, // 耐性ダウン
    DP_DEFFENCEDOWN: 42, // DP防御力ダウン
    HP_SPECIAL_EFFECT: 43, // HP特殊効果
    OVERDRIVE_RATE_UP: 46, // OD増加量アップ
    OVERDRIVE_COST_DOWN: 47, // OD消費量ダウン
    PHYSICAL_DOWN: 48, // 武器耐性ダウン
    HEALEP: 52, // EP回復
    OVERDRIVE_EP: 54, // OD時EP回復
    SP_LIMIT_UP: 55, // SP上限アップ
    COST_SP_UP: 56, // 消費SPアップ
    VENOM: 57, // 猛毒 TODOデバフに統合
    // 以下の 3 つは、バフを受けた側でバフの効果が発揮されるときの効果量を割合（effect_size %）で上げる（付与する側の GIVEATTACKBUFFUP と違う）
    ELEMENT_CRITICAL_DAMAGE_BUFF_UP: 58, // 属性CRTダメージアップ強化（buff_kind の effect_no に属性）
    FUNNEL_BUFF_UP: 59, // 連撃数アップ強化（追加ダメージ）
    CHARGE_BUFF_UP: 60, // チャージ強化（与ダメージ増加）
    DISPEL: 90, // ディスペル
}

export const EFFECT_VALUE = {
    CONSTANT: 0, // 固定値
    TOKEN_POWER_UP: 1, // トークン1つにつき
    MOTIVATION_GOOD: 10, // 好調以上
    STYLE_FIRE: 21, // 火属性スタイル
    MEMBER_31C: 33, // 31Cメンバー 
}

/** DP回復（EFFECT.HEALDP）の種類。スキルの効果の effect_no。普通の回復は空欄 */
export const HEAL_DP = {
    REGENERATION: 1, // 継続回復
    REVIVE: 2, // 復活（DPが0でも回復）
    BY_DAMAGE: 3, // 与えたダメージに対する割合（effect_size は %）
}

/** 攻撃スキルに付いているバフの発動の順番（skillEffect の attack_timing）。空欄は、攻撃に関わらない効果 */
export const ATTACK_TIMING = {
    BEFORE: 1, // 攻撃前（このスキルの攻撃に効く）
    AFTER: 2, // 攻撃後（次の攻撃から効く）
}

/** フィールド */
export const FIELD = {
    NORMAL: 0, // 通常
    FIRE: 1, // 火
    ICE: 2, // 氷
    THUNDER: 3, // 雷
    LIGHT: 4, // 光
    DARK: 5, // 闇
    RICE: 6, // 稲穂
    SANDSTORM: 7, // 砂嵐
}

/** 陣 */
export const CAMP = {
    0: "無",
    1: "再生の陣",
    2: "晩夏の陣",
}

/** 対象 */
export const RANGE = {
    FIELD: 0, // 場
    ENEMY_UNIT: 1, // 敵単体
    ENEMY_ALL: 2, // 敵全体
    ALLY_UNIT: 3, // 味方単体
    ALLY_FRONT: 4, // 味方前衛
    ALLY_BACK: 5, // 味方後衛
    ALLY_ALL: 6, // 味方全員
    SELF: 7, // 自分
    SELF_OTHER: 8, // 自分以外
    SELF_AND_UNIT: 9, // 自分と味方単体
    FRONT_OTHER: 10, // 自分以外の前衛
    OTHER_UNIT: 11, // 自分以外の味方単体
    MEMBER_31C: 33, // 31Cメンバー
    MEMBER_31E: 35, // 31Eメンバー
    MARUYAMA_MEMBER: 41, // 丸山部隊
    RUKA_SHARO: 42, // 月歌とシャロ
    OTHER: 99, // その他
}

/** 行動の種類（skill_attribute）。普通のスキルは値なし */
export const ATTRIBUTE = {
    NORMAL_ATTACK: 1, // 通常攻撃
    PURSUIT: 2, // 追撃
    COMMAND_ACTION: 3, // 指揮行動
    PURSUIT_ONLY: 5, // 追撃のみ発動可能
    IMMERSION: 6, // 没入
    INCLUDE_HIT: 7, // HITありスキル
    NOT_ACTION: 99, // 行動無し
}

/** 条件。番号と名前は DB の condition_kind で管理し、ここの名前は const_name と合わせる（出力時に照合する） */
export const CONDITIONS = {
    FIRST_TURN: 1, // 1ターン目
    SKILL_INIT: 2, // 初回
    ADDITIONAL_TURN: 3, // 追加ターン
    OVER_DRIVE: 4, // オーバードライブ中
    DESTRUCTION_OVER: 5, // 破壊率指定値以上
    BREAK: 6, // ブレイク時
    PERCENTAGE: 7, // 確率
    DOWN_TURN: 8, // ダウンターン
    BUFF_DISPEL: 9, // バフ解除
    SUPER_DOWN: 10, // 超ダウン
    DEFFENCE_DOWN: 11, // 防御ダウン中
    FRAGILE: 12, // 脆弱中
    TARGET_COVER: 13, // 集中・挑発状態
    FIELD_NONE: 14, // フィールドなし
    FIELD_ELEMENT: 15, // 属性フィールド
    ICE_STYLE: 16, // 氷属性スタイルN人以上
    THUNDER_STYLE: 17, // 雷属性スタイルN人以上
    LIGHT_STYLE: 18, // 光属性スタイルN人以上
    DARK_STYLE: 19, // 闇属性スタイルN人以上
    HAS_ABILITY: 20, // アビリティ発動中
    TOKEN_COST_OVER: 21, // トークンコスト指定値以上
    HAS_SHADOW: 22, // 影分身中
    HAS_DODGE: 23, // 回避状態
    TOKEN_OVER: 24, // トークン指定値以上
    DP_OVER: 25, // DP指定値以上
    SP_UNDER_0_ALL: 26, // SP0以下の味方がいる
    SARVANT_OVER: 27, // 山脇様のしもべN人以上
    FIRE_STYLE: 28, // 火属性スタイルN人以上
    NOT_ADDITIONAL_TURN: 29, // 追加ターン以外
    MORALE_OVER_LV: 30, // 士気Lv以上
    OVER_31A_3: 31, // 31A3人以上
    OVER_31C_3: 33, // 31C3人以上
    OVER_31D_3: 34, // 31D3人以上
    OVER_31E_3: 35, // 31E3人以上
    SELECT_31A: 37, // 31A選択
    SELECT_CHARA: 38, // 特定キャラを選択
    CAMP_DEPLOYMENT: 40, // 陣展開中
    USE_SKILL: 41, // スキル使用（未使用。アビリティの指定スキルは trigger_skill に入れる）
    NOT_HAS_BUFF: 42, // バフ発動中以外
    NOT_DIVA_BLESS: 43, // 歌姫の加護以外 TODO
    NOT_NEGATIVE: 44, // ネガティブ以外 TODO
    HAS_PASSIVE: 45, // パッシブ発動中
    MOTIVATION: 46, // やる気状態
    COST_SP_UNDER: 47, // 消費SP指定値以下
    COST_SP_OVER: 48, // 消費SP指定値以上
    HAS_BUFF_TARGET: 49, // バフ発動中の味方を対象
    HAS_BUFF: 50, // バフ発動中
    ENEMY_COUNT: 51, // 敵数指定
    USE_COUNT: 52, // 回数以降
    SP_UNDER: 53, // 現在SP指定値以下
    SP_OVER: 54, // 現在SP指定値以上
    OD_UNDER: 55, // OD指定値未満
    OD_OVER: 56, // OD指定値以上
    HAS_DEBUFF: 57, // デバフ発動中
    INVINCIBLE: 58, // インビジブル発動中
    RANDOM_MEAL: 59, // ランダム料理
    IS_WEAK: 60, // 弱点を突いている
    DP_UNDER: 61, // DP指定値以下
    LNFANTILIZED_OVER_LV: 62, // 幼児退行レベル以上
    IMMERSION_STATE: 63, // 没入状態
    IS_WEAK_ELEMENT: 64, // 耐性が弱点
    HAS_DEFFENCE_DEBUFF: 65, // 防御デバフ含む
    HAS_VENOM_DEBUFF: 66, // 猛毒デバフ含む
    SELECT_TACTICS: 67, // タクティクス選択
    DP_BREAK: 68, // DP破損状態
    ENEMY_BREAK: 69, // ブレイク中の敵がいる
    EP_OVER: 70, // EP指定値以上
    USE_OD_COST_SKILL: 71, // ODゲージを消費するスキルを使用
    TRIGGER: 72, // ボタンで発動
    TURN_LIMIT: 73, // ターン制限
    ROLE_ALONE: 74, // 同じロールが自身のみ
    KISHIN: 75, // 鬼神状態
    USED_SKILL: 76, // 指定スキルを使用済み
    BIND_ALLY: 77, // 拘束状態の味方がいる
    COMMAND: 78, // 指揮
    RECEIVE_HEAL_DP: 79, // DP回復効果を受けた
    BIKE_LV_OVER: 80, // バイクレベル指定値以上
    REVENGE_OVER_LV: 81, // リベンジLv指定値以上
    NOT_HAS_BUFF_TARGET: 82, // バフ発動中以外の味方を対象
}

/** 敵リスト*/
export const ENEMY_CLASS = {
    HARD_LAYER: 1, // 異時層
    ORB_BOSS: 2, // オーブボス
    CLOCK_TOWER_NORMAL: 3, // 時計塔(N)
    CLOCK_TOWER_HARD: 4, // 時計塔(H)
    JEWEL_LABYRINTH: 5, // 宝珠の迷宮
    SCORE_ATTACK: 6, // スコアアタック
    PRISMATIC_BATTLE: 7, // プリズムバトル
    STELLAR_SWEEP_FRONT: 8, // 恒星掃戦線
    TIME_TRAINING: 10, // 時の修練場
    EVENT: 13, // イベント
    MAIN_QUEST: 14, // メインクエスト
    HARD_LAYER_EX: 15, // 異時層EX
    VISIONARY_SPIRAL: 17, // 夢幻の螺旋
    FREE_INPUT: 99, // 自由入力
}

/** 敵のゲージの種類（enemyList の gauges の kind。DB の enemy_gauge.gauge_kind） */
export const GAUGE_KIND = {
    DP: 1,
    HP: 2,
}

/** スキル種類 */
export const KIND = {
    NORMAL: 0, // 通常
    EX_EXCLUSIVE: 1, // EX(専用)
    EX_GENERATE: 2, // EX(ジェネライズ)
    NORMAL_EXCLUSIVE: 3, // 通常(専用)
    MASTER: 5, // マスター
    ORB: 7, // オーブ
    COMMON: 9, // 共通行動（通常攻撃、追撃、指揮行動など）
}

/** 習得元のスタイルでしか使えないスキル */
export const EXCLUSIVE_KIND = [KIND.EX_EXCLUSIVE, KIND.NORMAL_EXCLUSIVE];

/** 汎用スキル */
// export const SKILL = {
//     NORMAL_ATTACK: 1, // 通常攻撃
//     NONE: 2, // 無し
//     PURSUIT: 3, // 追撃
//     COMMAND_ACTION: 4, // 指揮行動
//     AUTO_PURSUIT: 5, // 自動追撃
// }

// 単独発動バフ
export const ALONE_ACTIVATION_BUFF_NO = [
    BUFF.ATTACKUP,
    BUFF.ELEMENT_ATTACKUP,
    BUFF.MINDEYE,
    BUFF.CRITICALRATEUP,
    BUFF.CRITICALDAMAGEUP,
    BUFF.ELEMENT_CRITICALRATEUP,
    BUFF.ELEMENT_CRITICALDAMAGEUP,
    BUFF.FUNNEL,
    BUFF.BABIED,
    BUFF.DIVA_BLESS,
    BUFF.SHREDDING,
    BUFF.RUSH,
]
/** 単独発動アビリティ */
export const ALONE_ACTIVATION_ABILITY_LIST = [57001171, 57001121, 57001120, 57001532, 57001533]; // 陰の5球打ち、浄化の喝采、破砕の喝采、麒麟飛翔(小)、麒麟飛翔[アビリティ強化]

export const JEWEL_TYPE = {
    ATTACK_UP: 1,
    HEAL_UP: 2,
    SKILL_ATTACKUP: 3,
    SKILL_DEBUFFUP: 4,
    CRITICALRATE_UP: 5,
    FOCUS_DAMAGE_DOWN: 6,
    DAMAGE_DOWN: 7,
}
export const RANGE_ALL_ABILITY = [
    EFFECT.STATUSUP_ALL_VALUE,
    EFFECT.STATUSUP_RATE,
    EFFECT.COST_SP_DOWN,
    EFFECT.COST_SP_UP,
    EFFECT.GIVEATTACKBUFFUP,
    EFFECT.GIVEDEFFENCEDEBUFFUP,
    EFFECT.GIVEDEBUFFUP,
    EFFECT.FIELD_STRENGTHEN,
];

export const JEWEL_EXPLAIN = {
    1: "スキルダメージの威力を上げる",
    2: "回復スキルの効果量を上げる",
    3: "スキル攻撃力アップの効果量を上げる",
    4: "デバフスキルの効果量を上げる",
    5: "クリティカル率上昇スキルの効果量を上げる",
    6: "挑発・注目状態：ダメージ軽減",
    7: "ダメージ軽減",
}


export const changeStyle = {
    176: 177,
    177: 176
}

// タクティクスの部隊シンクロの値（TACTICS_LIST の value）→ 部隊（charaData の troops）
export const SYNCHRO_TEAMS = {
    12: "31B",
    13: "31C",
    16: "31F",
    18: "30G",
};

export const TACTICS_LIST = [
    { value: 0, label: "タクティクスを選択", image: null },
    { value: 1, label: "超越ゲージ(火)", image: attribute.IconAttributeFire },
    { value: 2, label: "超越ゲージ(氷)", image: attribute.IconAttributeIce },
    { value: 3, label: "超越ゲージ(雷)", image: attribute.IconAttributeElectric },
    { value: 4, label: "超越ゲージ(光)", image: attribute.IconAttributeLight },
    { value: 5, label: "超越ゲージ(闇)", image: attribute.IconAttributeDark },
    { value: 12, label: "部隊シンクロ 31B", image: teamlogo.SynchroGaugeIcon31B },
    { value: 13, label: "部隊シンクロ 31C", image: teamlogo.SynchroGaugeIcon31C },
    { value: 16, label: "部隊シンクロ 31F", image: teamlogo.SynchroGaugeIcon31F },
    { value: 18, label: "部隊シンクロ 30G", image: teamlogo.SynchroGaugeIcon30G },
]
