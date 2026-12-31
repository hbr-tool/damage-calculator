import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import attribute from "assets/attribute";
import { TYPE_ELEMENT } from "utils/const";
import { getPotentialEffectText, loadPotential, MAX_SET_POTENTIAL, POTENTIAL_GROUPS, POTENTIAL_SIZES } from "utils/potential";
import { useStyleList } from "./StyleListProvider";
import "assets/styles/potentialSelect.css";

const loadOwned = (charaId) => loadPotential()?.[charaId] ?? {};

// 固有は選べない（効果はステータスの入力値に含める）
const ABILITIES = POTENTIAL_GROUPS.flatMap(({ abilities }) => abilities).filter(({ key }) => key !== "unique");

// セットする潜在アビリティの選択（設定は画面共通）。
// selectable: 開いた画面に反映する能力と、名前に添える説明。[{ key, note }]。ほかの能力は、折りたたんで分けて出す
// （ほかの画面で選んだものが、見えないまま枠を使わないように、どの画面でも全部を出す）。notes: その画面だけの注意書き
const ModalPotentialSelect = ({ index, closeModal, selectable, notes }) => {
    const { styleList, setStyleList } = useStyleList();
    const member = styleList.selectStyleList[index];
    const [potentials, setPotentials] = useState(member?.potentials ?? []);
    // キャラ管理で入力した、持っている能力（key → 1〜3）
    const charaId = member?.styleInfo.chara_id;
    const [owned, setOwned] = useState(() => loadOwned(charaId));
    // 「所持設定」で開いた別のタブで変えたら、開いたままでも反映する（storage は、ほかのタブが書き込んだときに起きる）
    useEffect(() => {
        const handleStorage = () => setOwned(loadOwned(charaId));
        window.addEventListener("storage", handleStorage);
        return () => window.removeEventListener("storage", handleStorage);
    }, [charaId]);

    // 持っている能力を先に並べる
    const sortOwned = (abilities) => abilities.sort((a, b) => Boolean(owned[b.key]) - Boolean(owned[a.key]));
    const abilities = sortOwned(selectable.map(({ key, note }) => ({ ...ABILITIES.find((ability) => ability.key === key), note })));
    const otherAbilities = sortOwned(ABILITIES.filter(({ key }) => !selectable.some((item) => item.key === key)));
    const otherCount = potentials.filter(({ key }) => otherAbilities.some((ability) => ability.key === key)).length;
    // 選んでいるものがあれば、開いた状態で始める
    const [isOtherOpen, setIsOtherOpen] = useState(otherCount > 0);
    const isFull = potentials.length >= MAX_SET_POTENTIAL;

    // 同じ能力の大・中・小は、押したものに替える。選択中のものを押すと外す
    const clickSize = (key, size) => {
        const current = potentials.find((potential) => potential.key === key);
        if (!current) {
            setPotentials([...potentials, { key, size }]);
        } else if (current.size === size) {
            setPotentials(potentials.filter((potential) => potential.key !== key));
        } else {
            setPotentials(potentials.map((potential) => potential.key === key ? { key, size } : potential));
        }
    };

    const clickSetBtn = () => {
        const updatedStyleList = [...styleList.selectStyleList];
        updatedStyleList[index] = { ...updatedStyleList[index], potentials };
        setStyleList({ ...styleList, selectStyleList: updatedStyleList });
        closeModal();
    };

    const renderRow = (ability) => {
        const { key, name, element, values, note } = ability;
        const selected = potentials.find((potential) => potential.key === key);
        return (
            <div key={key} className="potential_row">
                <div className="potential_name" title={getPotentialEffectText(ability)}>
                    {element && <img src={attribute[TYPE_ELEMENT[element]]} alt="" />}
                    <span>{name}{note && <small>{note}</small>}</span>
                </div>
                {(values ?? [undefined]).map((value, i) => {
                    const size = i + 1;
                    // 大だけの能力は、効果量の代わりに名前の下の説明を見てもらう
                    const sizeName = values ? `${POTENTIAL_SIZES[i]} ${value}${ability.effect.includes("{n}%") ? "%" : ""}` : POTENTIAL_SIZES[i];
                    return (
                        <button key={size} type="button" className="potential_size"
                            aria-pressed={selected?.size === size} disabled={isFull && !selected}
                            aria-label={`${name} ${sizeName}${owned[key] === size ? "（所持）" : ""}`}
                            onClick={() => clickSize(key, size)}>
                            {sizeName}
                            {owned[key] === size && <span className="potential_owned">所持</span>}
                        </button>
                    );
                })}
            </div>
        );
    };

    return (
        <div className="p-6 potential_select">
            <span className="modal_label">潜在アビリティ設定</span>
            <button className="modal-close" onClick={closeModal} aria-label="閉じる">&times;</button>
            <div className="flex justify-between items-center text-sm mb-2">
                <span>{`選択中 ${potentials.length} / ${MAX_SET_POTENTIAL}`}</span>
                <div className="flex gap-1">
                    {/* 保存されない入力（敵やバフなど）が消えないように、別のタブで開く */}
                    <Link className="potential_link" to="/management/potential" target="_blank" title="キャラ管理の潜在領域を別のタブで開く">所持設定</Link>
                    <input className="w-20" value="全て外す" type="button" onClick={() => setPotentials([])} />
                </div>
            </div>
            {abilities.map(renderRow)}
            <details className="potential_other" open={isOtherOpen} onToggle={(e) => setIsOtherOpen(e.currentTarget.open)}>
                <summary>{`この画面では反映されないもの${otherCount > 0 ? `（選択中 ${otherCount}）` : ""}`}</summary>
                {otherAbilities.map(renderRow)}
            </details>
            <ul className="potential_note">
                <li>「所持」は、「所持設定」（キャラ管理の潜在領域）で入力した能力です。</li>
                {notes.map((note) => <li key={note}>{note}</li>)}
            </ul>
            <div className="text-center mt-2">
                <input type="button" className="w-24" onClick={clickSetBtn} value="設定" />
            </div>
        </div>
    );
};

export default ModalPotentialSelect;
