import React from "react";
import buffIcons from 'assets/buffIcons';
import * as logicBuff from "components/spodSim/logic/buff";

// バフのアイコン。画像がないバフは、名前の 1 文字目を出す。
// 画像を assets/buffIcons に buff_kind の buff_icon の名前で置けば、画像に変わる。
// 画像の大きさは問わず、中央の 53×53 だけを表示する（simulator.css の buff_icon）ので、余白は削らなくてよい
const BuffIcon = ({ buffInfo, className, alt }) => {
    const src = buffIcons[logicBuff.getBuffIconImg(buffInfo)];
    if (src) {
        return (
            <span className={`${className} buff_icon`}>
                <img src={src} alt={alt} />
            </span>
        );
    }
    return (
        <span role="img" aria-label={alt} className={`${className} buff_text_icon`}>
            {logicBuff.getBuffKindName(buffInfo).charAt(0)}
        </span>
    );
};

export default BuffIcon;
