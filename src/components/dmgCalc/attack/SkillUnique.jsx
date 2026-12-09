import { SKILL_ID } from "utils/const";
import { getApplyGradient } from "utils/display";
import YamawakiServant from "./YamawakiServant";
import { REST_SP_DEFAULT } from "components/dmgCalc/const";

const SkillUnique = ({ attackInfo, setAttackInfo }) => {
    if (!attackInfo) return null;

    const { skill_id } = attackInfo;

    if (skill_id === SKILL_ID.MEGA_DESTROYER) {
        return <YamawakiServant attackInfo={attackInfo} setAttackInfo={setAttackInfo} />;
    }

    if (attackInfo.rest_dp) {
        let dpRate = attackInfo.dp_rate ? attackInfo.dp_rate : 100;
        let background = getApplyGradient("#4F7C8B", dpRate / 1.5);
        return (
            <div className="skill_unique">
                <div className="flex">
                    自身のDP
                    <div className="dp_gauge">
                        <input type="range" className="player_dp_range dp_range w-[160px]"
                            value={dpRate} max="150" min="0" step="1" style={{ background: background }}
                            onChange={e => { setAttackInfo({ ...attackInfo, dp_rate: e.target.value }); }}
                        />
                        <output className="gauge_rate">{dpRate}%</output>
                    </div>
                </div>
            </div>
        );
    }

    if (attackInfo.rest_sp) {
        // 初期値は 30。欄を空にしたときは 0 として計算する
        let costSp = attackInfo.collect?.costSp ?? REST_SP_DEFAULT;
        return (
            <div className="skill_unique">
                <div className="flex">
                    残りSP
                    <input type="number" className="ml-2 w-12" max="30" min="0" id="skill_unique_sp" value={costSp} placeholder="0"
                        onChange={(e) => setAttackInfo({ ...attackInfo, collect: { ...attackInfo.collect, costSp: e.target.value } })} />
                </div>
            </div>
        );
    }
    return null;
}

export default SkillUnique;
