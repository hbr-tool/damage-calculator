import React, { createContext, useState, useEffect, useContext, useRef, useCallback, useMemo } from "react";
import { getStyleData, styleIdToTactics } from "utils/common";
import { changeStyle } from "utils/const";
import { parseSetPotentials, stringifySetPotentials } from "utils/potential";

const statusKbn = ["", "str", "dex", "con", "mnd", "int", "luk"];
const defaultSelectStyleList = Array(6).fill(undefined);

const StyleListContext = createContext({
  selectTroops: 0,
  styleList: defaultSelectStyleList,
  loadTroops: () => { },
  loadSubTroops: () => { },
  setMember: () => { },
  removeMember: () => { },
  setStyle: () => { },
  setLastUpdatedIndex: () => { },
});

const initialMember = {
  styleInfo: null,
  str: 600,
  dex: 600,
  con: 600,
  mnd: 600,
  int: 600,
  luk: 600,
  jewelLv: 5,
  limitCount: 2,
  earring: 0,
  bracelet: 1,
  chain: 3,
  initSp: 1,
  exclusionSkillList: [],
  supportStyleId: undefined,
  // セット中の潜在アビリティ（utils/potential.js）
  potentials: [],
};

// ----------------- 保存/読み込み処理 -----------------
// style_<styleId> の、サポート（レゾナンス）のスタイル ID の位置
const SUPPORT_INDEX = 13;

// 切り替えできるスタイル（可憐とカレン）は同じ設定を使い、保存するときに両方へ書く（saveStyle）。
// 片方しか保存していないころのデータは、もう片方のものを読む
const loadShared = (prefix, styleId) =>
  localStorage.getItem(`${prefix}_${styleId}`) ?? (changeStyle[styleId] ? localStorage.getItem(`${prefix}_${changeStyle[styleId]}`) : null);

const loadSaveItems = (styleId) => localStorage.getItem(`style_${styleId}`)?.split(",");

// サポートのスタイル ID を読む。別々に保存していたころのデータで違うときは、切り替え前のスタイル（番号の小さい可憐）のものを優先する
const loadSupportStyleId = (styleId) => {
  const styleIds = changeStyle[styleId] ? [styleId, changeStyle[styleId]].sort((a, b) => a - b) : [styleId];
  return styleIds.map((id) => Number(loadSaveItems(id)?.[SUPPORT_INDEX])).find((id) => id) || undefined;
};

const saveStyle = (memberInfo, skill = true) => {
  if (!memberInfo || !memberInfo.styleInfo) return;

  saveStyleItem(memberInfo, skill);
  const pairStyleInfo = getStyleData(changeStyle[memberInfo.styleInfo.style_id]);
  if (pairStyleInfo) {
    saveStyleItem({ ...memberInfo, styleInfo: pairStyleInfo }, skill);
  }
};

const saveStyleItem = (memberInfo, skill) => {
  const { style_id } = memberInfo.styleInfo;
  const saveItem = [
    memberInfo.styleInfo.rarity,
    memberInfo.str,
    memberInfo.dex,
    memberInfo.con,
    memberInfo.mnd,
    memberInfo.int,
    memberInfo.luk,
    memberInfo.limitCount,
    memberInfo.jewelLv,
    memberInfo.earring,
    memberInfo.bracelet,
    memberInfo.chain,
    memberInfo.initSp,
    memberInfo.supportStyleId,
    stringifySetPotentials(memberInfo.potentials),
  ].join(",");

  localStorage.setItem(`style_${style_id}`, saveItem);
  if (skill) {
    saveExclusionSkill(memberInfo);
  }
};

// ----------------- 保存の遅延（debounce） -----------------
// ステータス入力の 1 文字ごとに localStorage へ書かないよう、保存予約は少し遅らせてまとめて書く。
// 保存待ちは style_id ごとに最新のメンバー情報だけを持つ。
// localStorage の style_/exclusion_ を読むのは loadStyle だけなので、loadStyle の前には必ず書き出す
// （部隊の切り替えや、別ページの Provider の初期化で古い値を読まないように）。
const SAVE_DELAY_MS = 500;
const pendingSaves = new Map();
let saveTimer = null;

const flushPendingSaves = () => {
  if (saveTimer !== null) {
    clearTimeout(saveTimer);
    saveTimer = null;
  }
  if (pendingSaves.size === 0) return;
  pendingSaves.forEach((memberInfo) => saveStyle(memberInfo));
  pendingSaves.clear();
};

const scheduleSave = (memberInfo) => {
  if (!memberInfo || !memberInfo.styleInfo) return;
  pendingSaves.set(memberInfo.styleInfo.style_id, memberInfo);
  if (saveTimer !== null) clearTimeout(saveTimer);
  saveTimer = setTimeout(flushPendingSaves, SAVE_DELAY_MS);
};

// 画面を閉じる・再読み込みするときも書き出す
if (typeof window !== "undefined") {
  window.addEventListener("pagehide", flushPendingSaves);
}

// 利用側から直接保存するとき用。保存待ちの古い値で後から上書きされないよう、先に書き出してから保存する
const saveStyleNow = (memberInfo, skill = true) => {
  flushPendingSaves();
  saveStyle(memberInfo, skill);
};

const loadStyle = (styleId) => {
  flushPendingSaves();
  const styleInfo = getStyleData(styleId);
  if (!styleInfo) return null;

  const memberInfo = { ...initialMember, styleInfo };
  const saveItem = loadShared("style", styleId);
  if (saveItem) {
    const items = saveItem.split(",");
    statusKbn.forEach((key, i) => {
      if (i === 0) return;
      memberInfo[key] = Number(items[i]);
    });
    memberInfo.limitCount = Number(items[7]);
    memberInfo.jewelLv = Number(items[8]);
    memberInfo.earring = Number(items[9]) || 0;
    memberInfo.bracelet = Number(items[10]) || 0;
    memberInfo.chain = Number(items[11]) || 0;
    memberInfo.initSp = Number(items[12]) || 1;
    memberInfo.potentials = parseSetPotentials(items[14]);
  }
  memberInfo.supportStyleId = loadSupportStyleId(styleId);

  if (styleInfo.rarity === 2) memberInfo.limitCount = 10;
  else if (styleInfo.rarity === 3) memberInfo.limitCount = 20;

  return memberInfo;
};

const saveExclusionSkill = (memberInfo) => {
  const styleId = memberInfo.styleInfo.style_id;
  localStorage.setItem(`exclusion_${styleId}`, memberInfo.exclusionSkillList.join(","));
};

const loadExclusionSkill = (memberInfo) => {
  const styleId = memberInfo.styleInfo.style_id;
  const data = loadShared("exclusion", styleId);
  memberInfo.exclusionSkillList = data ? data.split(",").map(Number) : [];
};

// ----------------- メンバー処理 -----------------
const loadTroopsList = (troopsNo, setTactics) => {
  const selectStyleList = Array(6).fill(undefined);
  let tactics = 0;
  for (let i = 0; i < 6; i++) {
    const styleId = Number(localStorage.getItem(`troops_${troopsNo}_${i}`));
    if (!isNaN(styleId) && styleId !== 0) {
      setStyleMember(selectStyleList, troopsNo, i, styleId);
      tactics = Math.max(tactics, styleIdToTactics(styleId));
    }
  }
  if (setTactics) {
    setTactics(tactics);
  }
  return selectStyleList;
};

const setStyleMember = (list, troops, index, styleId) => {
  const current = list[index];
  if (current && changeStyle[current.styleInfo.style_id] === styleId) {
    // 可憐とカレンの切り替え。ステータス・サポート・スキル設定などは、今の内容をそのまま引き継ぐ
    list[index] = { ...current, styleInfo: getStyleData(styleId) };
    saveStyleNow(list[index]);
    return;
  }

  const memberInfo = loadStyle(styleId);
  memberInfo.support = loadStyle(memberInfo.supportStyleId);
  if (!memberInfo) return;
  const styleInfo = memberInfo.styleInfo;

  for (let i = 0; i < list.length; i++) {
    if (i !== index && list[i]?.styleInfo.chara_id === styleInfo.chara_id) {
      list[i] = list[index];
      localStorage.setItem(`troops_${troops}_${i}`, list[i]?.styleInfo?.style_id ?? null);
    }
  }

  loadExclusionSkill(memberInfo);
  list[index] = memberInfo;
};

const removeStyleMember = (list, index) => {
  list[index] = undefined;
};

// ----------------- Provider Component -----------------
const StyleListProvider = ({ children }) => {
  // 初期値は初回描画時のみ作る（localStorage の読み込みとスタイル検索を毎回走らせない）
  const [styleList, setStyleList] = useState(() => {
    const selectTroops = Number(localStorage.getItem("select_troops") || 0);
    return {
      selectStyleList: loadTroopsList(selectTroops),
      selectTroops,
      subStyleList: Array(6).fill(undefined),
      troopsName: localStorage.getItem(`troops_${selectTroops}_name`),
      subTroops: "-1",
    };
  });

  // 保存予約されたスロット番号。styleList の更新が確定したあとに保存する。
  // state にすると保存のためだけに再描画が 1 回増えるため ref で持つ。
  const pendingSaveIndexesRef = useRef(new Set());

  // 更新が確定したら、予約されたスロットのメンバーを保存待ちに入れる（実際の書き込みは scheduleSave で遅らせる）
  useEffect(() => {
    const pending = pendingSaveIndexesRef.current;
    if (pending.size === 0) return;
    pending.forEach((index) => scheduleSave(styleList.selectStyleList[index]));
    pending.clear();
  }, [styleList]);

  // ページ遷移などで Provider が外れるときは保存待ちを書き出す
  useEffect(() => flushPendingSaves, []);

  // 指定スロットを、次の styleList 更新の確定後に保存する
  const setLastUpdatedIndex = useCallback((index) => {
    if (index === null || index === undefined) return;
    pendingSaveIndexesRef.current.add(index);
  }, []);

  const loadTroops = useCallback((troops, setTactics) => {
    const updatedList = loadTroopsList(troops, setTactics);
    setStyleList((prev) => ({
      ...prev,
      selectStyleList: updatedList,
      selectTroops: troops,
      subStyleList: Array(6).fill(undefined),
      troopsName: localStorage.getItem(`troops_${troops}_name`),
      subTroops: "-1",
    }));
  }, []);

  const loadSubTroops = useCallback((subTroops) => {
    const updatedList = loadTroopsList(subTroops);
    setStyleList((prev) => ({ ...prev, subStyleList: updatedList, subTroops }));
  }, []);

  // setStyleMember は localStorage に書き込むため、更新関数の中では呼ばずに閉包の styleList を使う
  const setMember = useCallback((index, style_id) => {
    const updatedList = [...styleList.selectStyleList];
    setStyleMember(updatedList, styleList.selectTroops, index, style_id);
    setStyleList({ ...styleList, selectStyleList: updatedList });
  }, [styleList]);

  const removeMember = useCallback((index) => {
    setStyleList((prev) => {
      const updatedList = [...prev.selectStyleList];
      removeStyleMember(updatedList, index);
      return { ...prev, selectStyleList: updatedList };
    });
  }, []);

  const setStyle = useCallback((style, index) => {
    setStyleList((prev) => {
      const updatedList = [...prev.selectStyleList];
      updatedList[index] = style;
      return { ...prev, selectStyleList: updatedList };
    });
  }, []);

  const value = useMemo(() => ({
    styleList,
    setStyleList,
    loadTroops,
    loadSubTroops,
    setMember,
    removeMember,
    loadMember: loadStyle,
    saveStyle: saveStyleNow,
    loadStyle,
    setStyle,
    setLastUpdatedIndex,
  }), [styleList, loadTroops, loadSubTroops, setMember, removeMember, setStyle, setLastUpdatedIndex]);

  return (
    <StyleListContext.Provider value={value}>
      {children}
    </StyleListContext.Provider>
  );
};

export default StyleListProvider;

// ----------------- カスタムフック -----------------
export const useStyleList = () => useContext(StyleListContext);
