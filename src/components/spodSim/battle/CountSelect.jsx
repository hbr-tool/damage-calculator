import React from "react";

// 回数の選択欄（0～limit 回）。画像の保存中は、選んだ回数だけを出す
const CountSelect = ({ label, count, limit, onChange, isCapturing, className = "text-sm" }) => (
    <div className={`flex items-center ${className}`}>
        <span>{label}</span>
        <select className="mx-1" aria-label={`${label}回数`} value={count} onChange={(e) => onChange(Number(e.target.value))}>
            {[...Array(limit + 1).keys()].filter(value => value === count || !isCapturing)
                .map(value => <option value={value} key={value}>{value}</option>)}
        </select>
        <span>回</span>
    </div>
);

export default CountSelect;
