import React from "react";

const YamawakiServant = ({ attackInfo, setAttackInfo }) => {
    const [servantCount, setServantCount] = React.useState(1);
    const handleChangeServantCount = (servantCount) => {
        let val = 0;
        if (servantCount < 2) {
            val = 300;
        } else if (servantCount < 4) {
            val = 350;
        } else {
            val = 400;
        }
        // collect は前の attackInfo と共有しないよう作り直す
        const newAttackInfo = {
            ...attackInfo,
            servantCount: servantCount,
            penetration: val,
            collect: { ...(attackInfo.collect ?? {}), reducedCost: servantCount >= 3 },
        };
        setServantCount(servantCount);
        setAttackInfo(newAttackInfo);
    }

    return (
        <div className="skill_unique">
            <div className="flex">
                山脇様のしもべ
                <select value={servantCount} onChange={e => handleChangeServantCount(Number(e.target.value))} >
                    {[1, 2, 3, 4, 5, 6].map(num => (
                        <option key={num} value={num}>{num}人</option>
                    ))}
                </select>
            </div>
        </div>
    );
}

export default YamawakiServant;
