import React from "react";
import attribute from 'assets/attribute';
import { ELEMENT_NAME } from "utils/const";
import { getEShieldElements } from "components/dmgCalc/logic/gauge";

// Eシールドのアイコン（属性ごと）
const SHIELD_ICON = {
    1: "ShieldAttributeFire",
    2: "ShieldAttributeIce",
    3: "ShieldAttributeElectric",
    4: "ShieldAttributeLight",
    5: "ShieldAttributeDark",
};

// 敵の Eシールドを減らせる属性のアイコンを並べる
const EShieldIcons = ({ enemyInfo, size = 20 }) => (
    <>
        {getEShieldElements(enemyInfo).map((element) =>
            <img key={element} style={{ width: size, height: size }} className="inline-block"
                src={attribute[SHIELD_ICON[element]]}
                alt={`Eシールド(${ELEMENT_NAME[element]})`} title={`Eシールド(${ELEMENT_NAME[element]})`} />
        )}
    </>
);

export default EShieldIcons;
