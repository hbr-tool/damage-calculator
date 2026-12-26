import React from "react";
import { BUFF } from "utils/const";
import BuffIcon from "components/spodSim/battle/BuffIcon";
import * as logicBuff from "components/spodSim/logic/buff";

const BuffDetailLabelComponent = ({ buff }) => {
    let buffKindName = logicBuff.getBuffKindName(buff);
    let buffText = buff.buff_name;
    switch (buff.buff_no) {
        case BUFF.MORALE: // 士気
        case BUFF.DISASTER: // 禍
        case BUFF.LNFANTILIZED: // 幼児退行
            buffText += `(Lv${buff.lv})`;
            break;
        case BUFF.SHADOW_CLONE: // 影分身
        case BUFF.DODGE: // 回避率アップ
            buffText += `(残り${buff.rest_count}回)`;
            break;
        default:
            if (buff.rest_turn > 0) {
                buffText += `(残りターン${buff.rest_turn})`;
            }
            break;
    }
    return (
        < div className="flex detail_line_height" >
            <BuffIcon buffInfo={buff} alt={buffKindName} className="icon_buff_detail" />
            <label>
                {buffKindName}
                <br />
                {buffText}
            </label>
        </div >
    )
};

const BuffDetailListComponent = ({ buffList }) => {
    return (
        <div className="p-6">
            <div className="mb-4">
                <label className="modal_label">バフ一覧</label>
                {buffList.map((buff, index) => {
                    return <BuffDetailLabelComponent buff={buff} key={`buff_detail_label${index}`} />
                })}
            </div>
        </div>
    )
};

export default BuffDetailListComponent