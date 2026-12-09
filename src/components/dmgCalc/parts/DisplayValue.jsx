// 計算結果などの表示専用の値。
// 以前は readOnly の input で表示していたため、見た目をそろえる（中央寄せ、縦中央、はみ出しは隠す）。
// 幅・高さ・文字サイズは className（.damage、.magnification_value など）で指定する。
const DisplayValue = ({ value, className = "" }) => (
    <output className={`inline-flex items-center justify-center whitespace-nowrap overflow-hidden ${className}`}>
        {value}
    </output>
);

export default DisplayValue;
