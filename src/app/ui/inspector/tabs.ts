import type { Tab } from "../../store/types";

/** Вкладки инспектора в порядке показа. */
export const TABS: { id: Tab; label: string }[] = [
  { id: "params", label: "Параметры" },
  { id: "dims", label: "Размеры" },
  { id: "bom", label: "Состав" },
  { id: "json", label: "JSON" },
];
