import React from "react";
import attribute from 'assets/attribute';
import { TYPE_ELEMENT, ELEMENT_NAME } from "utils/const";

const TranscendGauge = ({ turn }) => {
    const { transcendGauge, transcendElement } = turn;

    let src = attribute[TYPE_ELEMENT[transcendElement]];
    return (transcendElement !== 0 &&
        <div className="flex items-center mr-1">
            <label className="flex items-center">
                <img
                    className="w-6 h-6"
                    src={src}
                    alt={ELEMENT_NAME[transcendElement]}
                />
                <span className="font-bold text-sm">
                    {`超越${transcendGauge}%`}
                </span>
            </label>
        </div>
    );
}

export default TranscendGauge;