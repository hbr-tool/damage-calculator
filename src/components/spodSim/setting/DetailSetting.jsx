import React from 'react';

const ELEMENT_WEAK_LIST = [-600, -400, -200, -150, -100, -50, 0, 50, 100, 150];
// 弱点変化の属性（detailSetting の changeElement1〜5）
const WEAK_ELEMENTS = [[1, "火"], [2, "水"], [3, "雷"], [4, "光"], [5, "闇"]];

const DetailSetting = ({ detailSetting, setDetailSetting }) => {

    // 入力値チェック
    const checkNumber = (e) => {
        let value = e.target.value;
        const max = Number(e.target.getAttribute('max'));
        const min = Number(e.target.getAttribute('min'));
        if (isNaN(value)) {
            value = 0;
        }
        if (value < min) {
            value = min;
        } else if (value > max) {
            value = max;
        }
        e.target.value = value;
    }

    const updateDetailSetting = (e) => {
        let kind = e.target.id;
        let value = e.target.value;
        const updatedDetailSetting = { ...detailSetting };
        updatedDetailSetting[kind] = value;
        setDetailSetting(updatedDetailSetting);
    }

    // 数値の入力欄（id は detailSetting の項目名）
    const numberInput = (id, className, min, max, step) => (
        <input id={id} className={className} value={detailSetting[id]}
            max={max} min={min} step={step} type="number"
            onChange={(e) => { checkNumber(e); updateDetailSetting(e) }} />
    );

    // 1 行分。縦に伸びないよう見出しも同じ行に置き、入りきらないときは項目の切れ目で折り返す
    const rowClass = "flex flex-wrap items-center gap-x-1 gap-y-0.5";
    // ラベルと入力欄の組（組の途中では折り返さない）
    const pairClass = "flex items-center gap-x-1 mr-1";
    // 弱点変化の属性名と選択欄の組。PC 幅で 5 属性が 1 行に収まるよう、ほかの組より詰める
    const weakPairClass = "flex items-center gap-x-0.5";
    // 行の見出し
    const headClass = "mr-1 font-bold";

    return (
        <div className="surround_area mx-auto mt-2 adjust_width" id="detail_setting">
            <label className="area_title">詳細設定</label>
            <ul className="text-sm mx-2 mb-1 space-y-0.5">
                <li className={rowClass}>
                    <span className={headClass}>開始時</span>
                    <span className={pairClass}>
                        <label htmlFor="initField">フィールド</label>
                        <select id="initField" value={detailSetting.initField} onChange={(e) => updateDetailSetting(e)}>
                            <option value="0">無し</option>
                            <option value="1">火</option>
                            <option value="2">氷</option>
                            <option value="3">雷</option>
                            <option value="4">光</option>
                            <option value="5">闇</option>
                            <option value="6">稲穂</option>
                            <option value="7">砂嵐</option>
                        </select>
                    </span>
                    <span className={pairClass}>
                        <label htmlFor="initOverDrive">ODゲージ</label>
                        {numberInput("initOverDrive", "step_od_gauge od_value", -300, 300, 0.01)}
                    </span>
                    <span className={pairClass}>
                        <label htmlFor="initSpAdd">SP＋</label>
                        {numberInput("initSpAdd", "step_sp", -20, 20, 1)}
                    </span>
                </li>
                <li className={rowClass}>
                    <span className={headClass}>弱点変化</span>
                    {WEAK_ELEMENTS.map(([no, name]) =>
                        <span key={no} className={weakPairClass}>
                            <label htmlFor={`changeElement${no}`}>{name}</label>
                            <select value={detailSetting[`changeElement${no}`]} id={`changeElement${no}`} className="text-right" onChange={(e) => updateDetailSetting(e)}>
                                {ELEMENT_WEAK_LIST.map((value, index) => {
                                    return <option key={index} value={value}>{value}</option>
                                })}
                            </select>
                        </span>
                    )}
                </li>
                <li className={rowClass}>
                    {numberInput("stepTurnOverDrive", "step_od_gauge w-[30px]", 0, 30, 1)}
                    <label htmlFor="stepOverDriveGauge">ターンごとに ODゲージ</label>
                    {numberInput("stepOverDriveGauge", "step_od_gauge od_value", -300, 300, 5)}
                </li>
                <li className={rowClass}>
                    {numberInput("stepTurnSp", "step_od_gauge w-[30px]", 0, 30, 1)}
                    <span>ターンごとに SP</span>
                    <span className="flex items-center gap-x-1">
                        <label htmlFor="stepSpAllAdd">全体</label>
                        {numberInput("stepSpAllAdd", "step_od_gauge step_sp", -30, 30, 1)}
                        <label htmlFor="stepSpFrontAdd">前衛</label>
                        {numberInput("stepSpFrontAdd", "step_od_gauge step_sp", -30, 30, 1)}
                        <label htmlFor="stepSpBackAdd">後衛</label>
                        {numberInput("stepSpBackAdd", "step_od_gauge step_sp", -30, 30, 1)}
                    </span>
                </li>
                <li className={rowClass}>
                    {numberInput("ordinalTurnOverDrive", "step_od_gauge w-[30px]", 0, 30, 1)}
                    <label htmlFor="ordinalOverDriveGauge">ターン目に ODゲージ</label>
                    {numberInput("ordinalOverDriveGauge", "step_od_gauge od_value", -300, 300, 5)}
                </li>
                <li className={rowClass}>
                    {numberInput("ordinalTurnSp", "step_od_gauge w-[30px]", 0, 30, 1)}
                    <span>ターン目に SP</span>
                    <span className="flex items-center gap-x-1">
                        <label htmlFor="ordinalSpAllAdd">全体</label>
                        {numberInput("ordinalSpAllAdd", "step_od_gauge step_sp", -30, 30, 1)}
                        <label htmlFor="ordinalSpFrontAdd">前衛</label>
                        {numberInput("ordinalSpFrontAdd", "step_od_gauge step_sp", -30, 30, 1)}
                        <label htmlFor="ordinalSpBackAdd">後衛</label>
                        {numberInput("ordinalSpBackAdd", "step_od_gauge step_sp", -30, 30, 1)}
                    </span>
                </li>
                <li className={rowClass}>
                    <label htmlFor="overDriveGaugeMultiplier">ODゲージ上昇量</label>
                    {numberInput("overDriveGaugeMultiplier", "step_od_gauge od_value", 0, 100, 1)}
                    <span>%</span>
                </li>
            </ul>
        </div>
    )
};

// 設定エリアの部品。ターンの操作で親（SettingArea）が描画し直されても、props が変わらなければ描画しない
export default React.memo(DetailSetting);
