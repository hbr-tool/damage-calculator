import React from 'react';
import frend from 'assets/img/frend.png';
import AmazonButton from './AmazonButton';
import Calendar from './Calendar.js';
import { IndexChangeLog } from './ChangeLog';

const Index = () => {

  return (
    <>
      <div className="frame static w-screen index-page overflow-y-scroll">
        <div className="flex">
          {/* min-w-0: flex の子は中身（横に長いカレンダー）の幅より縮まないので、画面幅に収めてカレンダーを枠内でスクロールさせる */}
          <div className="p-6 max-w-[1000px] mx-auto min-w-0">
            <h1 className="text-4xl font-bold">このサイトについて</h1>
            <p>
              このサイトは、ヘブバン（ヘブンバーンズレッド）をプレイするうえで役立つツールを提供しています。
            </p>
            <p>各ツールで入力した内容は、お使いの端末（ブラウザ）に保存されます。</p>
            <div className="pb-12">
              <Calendar />
            </div>
            <div className="pb-6">
              <IndexChangeLog />
            </div>
            <h2 className="text-2xl font-bold mt-2">ダメージ計算ツール</h2>
            <p>
              部隊のスタイルと敵を選び、攻撃スキルやバフ・デバフ、アビリティなどを設定すると、与えるダメージを自動で計算します。
              通常時とクリティカル時のダメージの幅や、敵の HP・DP・破壊率の変化を確認できます。
            </p>
            <p>
              高難度やスコアアタックの設定、自由入力の敵にも対応しています。計算は以下のサイトの情報に基づいています。
            </p>
            <p>
              参考サイト：
              <a
                className="text-blue-700 underline hover:text-blue-900 hover:underline focus:outline-none focus:underline"
                href="https://note.com/gazou774/n/n82b99b359f2b">
                ヘブバン攻略情報まとめ
              </a>
            </p>
            <p>
              限界突破数・ステータス・宝珠レベルや、編成した部隊は端末に保存され、次に開いたときにも引き継がれます。
              部隊は OD/SP シミュレータと共通です。
            </p>
            <h2 className="text-2xl font-bold mt-2">OD/SPシミュレータ</h2>
            <p>
              部隊と敵を選んで戦闘を開始し、ターンごとに使うスキルや行動を選ぶと、SP や OD ゲージの増減、バフ・デバフの状態をターンを追って確認できます。
            </p>
            <p>
              OD の発動や追加ターン、前衛・後衛の入れ替えなどにも対応しています。途中のターンの操作を変えると、それ以降のターンも自動で計算し直します。
            </p>
            <p>
              シミュレーションした内容は端末に保存できるほか、ファイルとしてダウンロードして保存・読み込みもできます。
            </p>
            <h2 className="text-2xl font-bold mt-2">スタイル所持率チェッカー</h2>
            <p>実装済みの SS スタイルの一覧から、所持しているスタイルを選ぶと、所持数とコンプリート率を表示します。</p>
            <p>結果は画像として出力したり、X（旧Twitter）にポストしたりできます。</p>
            <p>所持状況は端末に保存されます。</p>
            <h2 className="text-2xl font-bold mt-2">アーツデッキ画像生成</h2>
            <p>アーツバトルのアーツの所持状況を登録し、デッキの画像を生成するツールです。</p>
            <p>出力するアーツはシーズンごとに選べます。所持状況は端末に保存されます。</p>
            <h2 className="text-2xl font-bold mt-2">キャラクター管理ツール</h2>
            <p>
              キャラクターごとのレベル上限やオーブスキルの習得状況、称号バッジを一覧で管理するツールです。
            </p>
            <p>
              設定内容は端末に保存されます。データを出力して保存したり、読み込んだりできるので、バックアップや別の端末への移行にも使えます。
            </p>
            <h2 className="text-xl font-bold mt-10">制作者を支援</h2>
            <AmazonButton />
            <div>
              <p>また、招待コードを置いておきますので、良ければ使用してください。</p>
              <p className="font-bold ml-2">2a7adc6ps3n0ib1s</p>
              <img src={frend} alt='招待コード' />
            </div>
          </div>
        </div>
      </div>
      <div>
        <div className="text-right mr-5">
          <p className="text-blue-700 underline hover:text-blue-900 hover:underline focus:outline-none focus:underline">
            <a href="#/privacy">プライバシーポリシー</a>
          </p>
          ©VisualArt's/Key/Angel Beats! Project　©WFS Developed by WRIGHT FLYER
          STUDIOS ©VISUAL ARTS/Key
        </div>
      </div>
    </>
  );
};

export default Index;
