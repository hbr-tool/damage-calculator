import { createContext, useContext } from "react";

// ダメージ計算機の敵まわりの state（reducer の state + resistDown）。
// argument には state を入れず（HP/DP/破壊率の変更で CharaStatus などを再描画しないため）、
// state が必要なところ（モーダルなど）はこの context から読む。
export const DamageStateContext = createContext(null);

export const useDamageState = () => useContext(DamageStateContext);
