import React from "react";
import attribute from 'assets/attribute';
import { TYPE_PHYSICAL, TYPE_ELEMENT, PHYSICAL_NAME, ELEMENT_NAME } from "utils/const";

// 敵の耐性欄に並べる物理・属性のコード
export const RESIST_PHYSICAL_KEYS = [1, 2, 3];
export const RESIST_ELEMENT_KEYS = [0, 1, 2, 3, 4, 5];

// 耐性値の色分け（100 より大きいと弱点、小さいと耐性。色は common.css）
const getResistClass = (value) => value < 100 ? "enemy_resist" : value > 100 ? "enemy_weak" : "";

// 敵の耐性欄の 1 マス（アイコンと耐性値）。ダメージ計算機とシミュレーターで共通。
// kind は "physical" か "element"。selected は攻撃の物理・属性の強調（ダメージ計算機のみ）。
// inputProps は耐性値の入力欄に渡す属性（自由入力の敵で編集するときの onChange など。既定は読み取り専用）
const EnemyResistCell = ({ kind, code, value, selected, inputProps }) => {
    const isPhysical = kind === "physical";
    const src = attribute[(isPhysical ? TYPE_PHYSICAL : TYPE_ELEMENT)[code]];
    const alt = (isPhysical ? PHYSICAL_NAME : ELEMENT_NAME)[code];
    return (
        <div className={selected ? "selected" : undefined}>
            <img className="enemy_type_icon inline-block align-baseline" src={src} alt={alt} />
            <input className={`enemy_type_value ${getResistClass(value)}`} type="text" value={value} readOnly {...inputProps} />
        </div>
    );
};

export default EnemyResistCell;
