// 潜在領域の表の列
import attribute from "assets/attribute";
import { TYPE_ELEMENT } from "utils/const";
import {
    getPotentialEffectText, MAX_POTENTIAL_LEVEL, POTENTIAL_GROUPS, POTENTIAL_KEYS, POTENTIAL_LEVEL_KEY, POTENTIAL_SIZES,
} from "utils/potential";
import { CHECK, choiceColumn, integerColumn, nameColumn, readOnlyColumn, troopsColumn } from "./columnParts";
import { potentialField } from "./logic/saveData";

const POTENTIAL_WIDTH = 28;
// 見出し。属性の能力は画像、ほかは縦書きの名前。マウスを乗せると名前と効果を出す
const getHeading = ({ name, lines, element, ...ability }, group) => ({
    group,
    ...(element ? { image: attribute[TYPE_ELEMENT[element]], imageSize: 22 } : { lines }),
    tooltip: `${name}\n${getPotentialEffectText(ability)}`,
});

// 大の数。大だけの能力も数える（どちらも値は "1"）
const countLargePotential = (row) => POTENTIAL_KEYS.filter((key) => row[potentialField(key)] === "1").length;

export const POTENTIAL_COLUMNS = [
    troopsColumn,
    nameColumn,
    readOnlyColumn("large_potential", { lines: ["大の数"] }, 48, countLargePotential,
        { className: "mgmt-line" }),
    integerColumn(potentialField(POTENTIAL_LEVEL_KEY), { lines: ["潜在力", "Lv"] }, 52,
        { max: MAX_POTENTIAL_LEVEL, line: true }),
    ...POTENTIAL_GROUPS.flatMap(({ label, hasSize, abilities }) => abilities.map((ability, i) => choiceColumn(
        potentialField(ability.key),
        getHeading(ability, { label, index: i, count: abilities.length }),
        POTENTIAL_WIDTH,
        // 大だけの能力と、大・中・小がある能力の間に二重線を引く
        hasSize ? { choices: POTENTIAL_SIZES, colors: [7, 5, 2] }
            : { choices: CHECK, colors: [7], line: i === abilities.length - 1 },
    ))),
];
