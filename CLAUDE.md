# CLAUDE.md

このファイルは、Claude Code (claude.ai/code) がこのリポジトリのコードを扱う際のガイドです。

## 概要

ゲーム「ヘブンバーンズレッド」のファン製ツールサイト（https://www.hbr-tool.com/ で公開）。ダメージ計算機、ターンシミュレーター（コード上では SP/OD と呼ぶ）、スタイルチェッカー、アーツ一覧、キャラ管理を備える。UI テキストとコードコメントは日本語。バックエンドのない Create React App プロジェクト（React 19、react-router-dom 7、Tailwind 3）で、ユーザーデータはすべて `localStorage` に保存する。

## コマンド

- `npm start`: http://localhost:3000 で開発サーバーを起動
- `npm run build`: `build/` に本番ビルドを出力（`.env` で `GENERATE_SOURCEMAP=false` を設定）
- `npm run deploy`: ビルド後、`gh-pages` で `build/` を GitHub Pages に公開する。カスタムドメインは `public/CNAME` で設定。
- `npm test`: CRA/Jest のテストランナー。現在リポジトリにテストファイルはない。
- Lint: ESLint（`react-app` 設定）が `npm start` と `npm run build` の中で実行される。単独の lint スクリプトはない。

ソースファイルは UTF-8 で日本語を含む。Windows PowerShell 5.1 では `-Encoding utf8` なしの `Get-Content` だと文字化けするため、読み込みと検索はファイルツールを使うこと。コミットメッセージは日本語の短い要約（例: `破壊率調整`、`20261127更新分`）。

## アーキテクチャ

**ルーティング**: [src/App.js](src/App.js) は `HashRouter` を使うため、URL は `/#/damage` のような形になる。各ルートは `src/pages/` の薄いラッパーに対応し、実際の UI は `src/components/<機能>/` にある:
- `/damage` → `components/dmgCalc/`（ダメージ計算機）
- `/simulator` → `components/spodSim/`（ターン制バトルシミュレーター）
- `/checker` → `components/styleChecker/`
- `/artslist` → `components/artsList/`
- `/management` → 旧来の静的ページ `public/chara_mgmt.html` の iframe。このページは `public/js/*.js` と `public/css/*` を使い、キャラデータも `public/js/chara_data.js` に独自のコピーを持っていて、React アプリとは独立している。

**インポート**: `jsconfig.json` で `baseUrl: "src"` を設定しているため、インポートは `src` からの絶対パスで書く（例: `import skillList from "data/skillList"`、`"utils/common"`、`"components/StyleListProvider"`）。jsconfig にある `@components`/`@data`/`@utils` エイリアスは CRA の webpack 設定に反映されて**いない**ので使わないこと。

**ゲームマスターデータ**（`src/data/*.js`）: JSON 風オブジェクトの巨大なフラット配列で、それぞれ default export されている。外部ソースから生成またはエクスポートしたものと思われる。編集は通常、行の追加か変更になる。各行は数値 ID で互いを参照する:
- `styleList`（`style_id`、`chara_id`、`ability*` の各 ID、`element`、`role`）
- `skillList`（`skill_id`、`chara_id`/`style_id`）は `skillAttack`、`skillBuff`、`skillEffect` を引くキーになる
- `abilityList`/`abilityEffect`、`passiveList`/`passiveEffect`、`resonanceList`/`resonanceEffect`
- `enemyList` と、スコア関連データ（`scoreData`、`scoreBonus`、`scoreGrade`）

数値 enum の意味（バフ種別、効果タイプ、属性/物理コード、アビリティ ID、敵クラス）は [src/utils/const.js](src/utils/const.js) にある。`getStyleData` や `getEnemyInfo` などの検索ヘルパーは [src/utils/common.js](src/utils/common.js) にある。

**パーティ状態の共有**: [src/components/StyleListProvider.jsx](src/components/StyleListProvider.jsx) は React コンテキスト（`useStyleList()`）。これでコンテンツを包んでいるのは `DmgCalcPage` と `SpodSimPage` のみで、それぞれ別インスタンスなので、2 つのページは `localStorage` 経由でのみ部隊状態を共有する。コンテキストは選択中の部隊（6 人）と、任意のサブ部隊を保持し、`localStorage` を直接読み書きする:
- `troops_<n>_<i>`: スロット i のスタイル ID、`troops_<n>_name`: 部隊名
- `select_troops`: 選択中の部隊
- `style_<styleId>`: スタイルごとのステータスと装備を、カンマ区切りの位置依存リストで保持する。後方互換性のためフィールド順が重要なので、新しいフィールドは必ず末尾に追加すること。
- `exclusion_<styleId>`: 除外したスキル

**ダメージ計算機**（`components/dmgCalc/`）: `DamageCalculation.jsx` が状態を持つ最上位コンポーネント。純粋な計算処理は `logic.js`（`getDamageResult`、`getSkillPower`、ステータスや効果量の計算式）にある。バフ候補の選定と最適バフの自動選択は `buffLogic.js` と `logicBuff.js` にある。

**シミュレーター**（`components/spodSim/`）: `turnData` オブジェクトを扱うターンエンジン。
- `logicInit.js`: 初期バトルデータを構築
- `logic.js`: ターン進行（`startTurn`、`startAction`、`recreateTurnData`、OD ゲージ、ターゲット選択、SP 消費）
- `logicBuff.js`: バフ・デバフの付与と消費
- `logicAbility.js`: タイミングに応じたアビリティの発動（`spodSim/const.js` の `ABILIRY_TIMING`）
- `logicOverDrive.js`: OD ゲージの処理

ユーザーの操作はユーザー操作リストとして記録され、それを再生することでターンリストを再構築する（`recreateTurnData`）。保存と読み込みは `ModalSaveLoad.jsx` で行う。`pako` による圧縮ヘルパーは `utils/common.js` にある。

**アセット**: 画像は `src/assets/<カテゴリ>/` 以下の `.webp` ファイル。各フォルダの `index.js` が `require.context` でフォルダ内の `.webp` をすべて自動で読み込み、拡張子を除いたファイル名をキーにする。画像を追加するにはファイルを置くだけでよい。データの各行はこのキーで画像を参照する（例: `styleList` の `image_url`）。
