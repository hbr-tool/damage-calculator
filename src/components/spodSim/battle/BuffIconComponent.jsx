import React from "react";
import buffIcons from 'assets/buffIcons';
import * as logicBuff from "components/spodSim/logic/buff";

// アイコン 1 個の幅（px）と、1 個分スクロールする秒数
const ICON_WIDTH = 24;
const SECONDS_PER_ICON = 0.5;

const BuffIconComponent = ({ buffList, loopLimit, loopStep, placeNo, clickBuffIcon }) => {
    // 枠に収まらないときは、同じアイコン列を 2 回並べて横に流し続ける。
    // アニメーション（simulator.css の buff-icon-scroll）は全アイコン共通で、1 周の移動量（アイコン列 1 つ分の幅）を CSS 変数で渡す
    const scroll = buffList.length > loopLimit * loopStep;
    const scrollStyle = scroll ? {
        "--buff-icon-scroll-x": `-${buffList.length * ICON_WIDTH}px`,
        animation: `buff-icon-scroll ${buffList.length * SECONDS_PER_ICON}s linear infinite`,
    } : undefined;

    const renderIcons = () => buffList.map((buffInfo, index) => (
        <img
            key={index}
            src={buffIcons[logicBuff.getBuffIconImg(buffInfo)]}
            alt={buffInfo.buff_name}
            className="unit_buff"
        />
    ));

    return (
        <div className={(placeNo === 7 ? "enemy_icon_list" : "icon_list")}>
            {buffList.length > 0 ?
                <div className="scroll-container" onClick={() => clickBuffIcon(buffList)}>
                    <div className={scroll ? "scroll-content" : "scroll-content flex-wrap"} style={scrollStyle}>
                        {renderIcons()}
                        {scroll ? renderIcons() : null}
                    </div>
                </div>
                : null}
        </div>
    );
}

export default BuffIconComponent;
