import React from "react";
import { TACTICS_LIST } from "utils/const";

// 部隊シンクロのゲージ。タクティクスは 1 つしか選べないので、超越ゲージ（TranscendGauge）と同じ位置に出す
const SynchroGauge = ({ turn }) => {
    const { synchroGauge, synchroTactics } = turn;
    if (!synchroTactics) {
        return null;
    }
    const { image, label } = TACTICS_LIST.find(item => item.value === synchroTactics);
    // 内部では小数第 2 位まで持ち、表示は第 2 位を切り捨てる（先に第 2 位に丸めて、小数の誤差で 0.1 下がるのを防ぐ）
    const displayGauge = Math.floor(Math.round(synchroGauge * 100) / 10) / 10;
    return (
        <div className="flex items-center mr-1">
            {/* アイコンは白いので、選択欄と同じ灰色の地に置く */}
            <img className="w-6 h-6 rounded bg-gray-600" src={image} alt={label} />
            <span className="font-bold text-sm">
                {`${displayGauge.toFixed(1)}%`}
            </span>
        </div>
    );
}

export default SynchroGauge;