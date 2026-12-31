import React from 'react';
import HeaderNav from 'components/HeaderNav';
import CharaMgmt from 'components/charaMgmt/CharaMgmt';
import { HeadProvider, Title, Meta } from 'react-head';

const CharaMgmtPage = () => {
  return (
    <>
      <HeadProvider>
        <div>
          <Title>キャラ管理ツール</Title>
          <Meta name="description" content="キャラ管理ツール" />
        </div>
      </HeadProvider>
      <HeaderNav />
      <CharaMgmt />
    </>
  );
};

export default CharaMgmtPage;