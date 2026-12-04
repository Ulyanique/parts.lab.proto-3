import { useState, type RefObject } from "react";
import type { Viewer } from "@/viewer";
import { useAppState, useDispatch } from "../../store/StoreProvider";
import { MEDIA, useMediaQuery } from "../useMediaQuery";
import { IMPLEMENTED, SEARCH_INPUT_ID } from "./actions";
import { HelpDialog } from "./HelpDialog";
import { useHotkeys, type HotkeyHandlers } from "./useHotkeys";

export interface KeyboardShortcutsProps {
  viewerRef: RefObject<Viewer | null>;
}

/**
 * Горячие клавиши parts.lab по общей раскладке LABS (standards/keymap.json) и справка `?`.
 * Чего нет в приложении (сечение, рамка, орто, отмена), того нет и в обработчиках: клавиши остаются
 * закреплены за этими действиями на будущее (UI-40).
 */
export function KeyboardShortcuts({ viewerRef }: KeyboardShortcutsProps) {
  const { view } = useAppState();
  const dispatch = useDispatch();
  const wide = useMediaQuery(MEDIA.lg);
  const [help, setHelp] = useState(false);

  const handlers: HotkeyHandlers = {
    "view.fit": () => viewerRef.current?.fit(),
    "view.iso": () => viewerRef.current?.setView("iso"),
    "view.front": () => viewerRef.current?.setView("front"),
    "view.top": () => viewerRef.current?.setView("top"),
    "view.right": () => viewerRef.current?.setView("right"),
    "view.wire": () => dispatch({ type: "setView", view: { wire: !view.wire } }),
    "view.rotate": () => dispatch({ type: "setView", view: { rotate: !view.rotate } }),
    "app.search": () => {
      // На узком экране поиск в выдвижной панели: сначала открыть её (фокус она поставит сама).
      if (!wide) dispatch({ type: "setPanel", panel: "catalog" });
      else document.getElementById(SEARCH_INPUT_ID)?.focus();
    },
    "app.help": () => setHelp(true),
  };
  useHotkeys(handlers);

  return <HelpDialog open={help} onClose={() => setHelp(false)} ids={IMPLEMENTED} />;
}
