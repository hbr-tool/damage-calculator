import { useCallback, useLayoutEffect, useRef } from "react";

// 参照が変わらない関数を返す。呼ぶと、最後に描画したときの fn が実行される。
// memo した子に渡すイベント処理用（描画中には呼ばないこと。描画中は 1 つ前の fn が呼ばれる）
export const useEventCallback = (fn) => {
    const ref = useRef(fn);
    useLayoutEffect(() => {
        ref.current = fn;
    });
    return useCallback((...args) => ref.current(...args), []);
};
