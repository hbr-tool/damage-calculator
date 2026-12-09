import React, { useEffect, useLayoutEffect } from 'react';
import ReactModal from 'react-modal';
import StyleListProvider from 'components/StyleListProvider';
import DamageCalculation from 'components/dmgCalc/DamageCalculation';
import HeaderNav from 'components/HeaderNav';
import 'assets/styles/damage.css';
import { HeadProvider, Title, Meta } from 'react-head';
import AdLayout from 'components/AdLayout';

const DmgCalcPage = () => {
  // damage.css の専用スタイルは :where(.dmg-calc-page) で限定しているので、表示中だけ body に付ける。
  // モーダル（body 直下に描画される）にも効かせるため、ページの div ではなく body に付ける。
  // 描画前に付けて、スタイルなしの一瞬の表示を避ける
  useLayoutEffect(() => {
    document.body.classList.add("dmg-calc-page");
    return () => document.body.classList.remove("dmg-calc-page");
  }, []);

  useEffect(() => {
    ReactModal.setAppElement("#root");
    // 保存済みの自由入力敵は DamageCalculation の初期化時に読み込む
  }, []);

  return (
    <>
      <HeadProvider>
        <div>
          <Title>ダメージ計算ツール</Title>
          <Meta name="description" content="ダメージ計算ツール" />
        </div>
      </HeadProvider>
      <HeaderNav />
      <AdLayout>
        <StyleListProvider>
          <DamageCalculation />
        </StyleListProvider>
      </AdLayout>
    </>
  );
};

export default DmgCalcPage;