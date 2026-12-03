import wasmUrl from "manifold-3d/manifold.wasm?url";

/**
 * Двоичный модуль булева ядра. В сборке он встроен в HTML как data URL,
 * при разработке — обычный файл, поэтому загрузка одинакова.
 */
export async function loadWasmBinary(): Promise<ArrayBuffer> {
  const response = await fetch(wasmUrl);
  if (!response.ok) throw new Error(`Не удалось загрузить ядро геометрии (${response.status})`);
  return response.arrayBuffer();
}
