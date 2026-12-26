import React from "react";
import buffIcons from 'assets/buffIcons';
import * as logicBuff from "components/spodSim/logic/buff";

// バフのアイコン。画像がないバフ（影分身など）は、名前の 1 文字目を出す。
// 画像を assets/buffIcons に buff_kind の buff_icon の名前で置けば、画像に変わる
const BuffIcon = ({ buffInfo, className, alt }) => {
    const src = buffIcons[logicBuff.getBuffIconImg(buffInfo)];
    if (src) {
        return <img src={src} alt={alt} className={className} />;
    }
    return (
        <span role="img" aria-label={alt} className={`${className} buff_text_icon`}>
            {logicBuff.getBuffKindName(buffInfo).charAt(0)}
        </span>
    );
};

export default BuffIcon;
