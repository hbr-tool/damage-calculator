// 潜在領域の表の列
import attribute from "assets/attribute";
import { TYPE_ELEMENT } from "utils/const";
import { POTENTIAL_GROUPS, POTENTIAL_KEYS } from "utils/potential";
import { CHECK, choiceColumn, nameColumn, readOnlyColumn, troopsColumn } from "./columnParts";
import { potentialField } from "./logic/saveData";

const SIZES = ["大", "中", "小"];
const POTENTIAL_WIDTH = 28;
// 見出し。属性の能力は画像、ほかは縦書きの名前。マウスを乗せると名前と効果を出す
const getHeading = ({ name, lines, element, effect }, group) => ({
    group,
    ...(element ? { image: attribute[TYPE_ELEMENT[element]], imageSize: 22 } : { lines }),
    tooltip: `${name}\n${effect}`,
});

// 大の数。大だけの能力も数える（どちらも値は "1"）
const countLargePotential = (row) => POTENTIAL_KEYS.filter((key) => row[potentialField(key)] === "1").length;

export const POTENTIAL_COLUMNS = [
    troopsColumn,
    nameColumn,
    readOnlyColumn("large_potential", { lines: ["大の数"] }, 48, countLargePotential,
        { className: "mgmt-line" }),
    ...POTENTIAL_GROUPS.flatMap(({ label, hasSize, abilities }) => abilities.map((ability, i) => choiceColumn(
        potentialField(ability.key),
        getHeading(ability, { label, index: i, count: abilities.length }),
        POTENTIAL_WIDTH,
        // 大だけの能力と、大・中・小がある能力の間に二重線を引く
        hasSize ? { choices: SIZES, colors: [7, 5, 2] }
            : { choices: CHECK, colors: [7], line: i === abilities.length - 1 },
    ))),
];
