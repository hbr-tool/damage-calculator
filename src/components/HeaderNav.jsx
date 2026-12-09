import React, { useState } from 'react';
import { Link, NavLink, useLocation } from 'react-router-dom';
import titleLogo from '../assets/img/title_log.png';
import { ChangeLogModal, NewBadge, PAGE_NAMES, getPageKey, usePageChangeLog } from './ChangeLog';

const linkList = [
  { url: '/damage', title: 'ダメージ計算ツール' },
  { url: '/simulator', title: 'SP/ODシミュレータ' },
  { url: '/checker', title: 'スタイル所持率チェッカー' },
  { url: '/artslist', title: 'アーツデッキ画像生成' },
  { url: '/management', title: 'キャラ管理ツール' },
];

const HeaderNav = () => {
  const [isOpen, setIsOpen] = useState(false);

  // 開いている画面の更新履歴（トップなど、対象でない画面では出さない）
  const page = getPageKey(useLocation().pathname);
  const changeLog = usePageChangeLog(page);
  const openChangeLog = () => {
    setIsOpen(false);
    changeLog.open();
  };

  const toggleNav = () => {
    setIsOpen(!isOpen);
  };

  return (
    <div className="header">
      <div className="hamburger">
        <Link to="/">
          <img className="logo" src={titleLogo} alt="ヘブバン便利ツール" />
        </Link>

        {/* 広い画面: ヘッダーの右上に、この画面の更新履歴を開くリンク */}
        {page &&
          <button type="button" className="change_log_link" onClick={openChangeLog}>
            更新履歴{changeLog.hasNew && <NewBadge />}
          </button>
        }

        {/* 画面が狭いときのメニューの開閉ボタン。開いている間は × の形になる。
            まだ見ていない更新履歴があれば、赤い点を付ける（メニューの中から開ける） */}
        <button type="button" className={`btn-gNav ${isOpen ? 'open' : ''}`} onClick={toggleNav}
          aria-label={changeLog.hasNew ? "メニュー（新しい更新履歴があります）" : "メニュー"}
          aria-expanded={isOpen} aria-controls="global_nav">
          <span></span>
          <span></span>
          <span></span>
          {changeLog.hasNew && !isOpen && <i className="change_log_dot" />}
        </button>

        <nav id="global_nav" className={`gNav ${isOpen ? 'open' : ''}`}>
          <ul className="gNav-menu">
            {linkList.map((link, idx) => (
              <li key={idx}>
                {/* 開いているページの項目には、NavLink が active クラスと aria-current="page" を付ける */}
                <NavLink className='header_link' to={link.url}>{link.title}</NavLink>
              </li>
            ))}
            {page &&
              <li className="change_log_menu">
                <button type="button" className="header_link" onClick={openChangeLog}>
                  この画面の更新履歴{changeLog.hasNew && <NewBadge />}
                </button>
              </li>
            }
          </ul>
        </nav>
      </div>
      {changeLog.isOpen &&
        <ChangeLogModal title={`更新履歴（${PAGE_NAMES[page]}）`} entries={changeLog.entries}
          seenId={changeLog.openedSeenId} onClose={changeLog.close} />
      }
    </div>
  );
};

export default HeaderNav;
