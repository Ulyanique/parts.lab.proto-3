import {
  buildScope,
  errorMessage,
  resolveParams,
  type Catalog,
  type PartDef,
} from "@/engine";
import profile from "./bolt-pair-v1/profile.json";

/**
 * Явный перенос одного болта между proto-3 и proto-4 — профиль LABS `labs.bolt-pair/1`
 * (автор proto-4, `standards/conformance/bolt-pair-v1/profile.json` на c3ce6ae, без изменений с c637c05; копия побайтная,
 * её sha256 сверяет `tests/conformance/boltPair.test.ts`).
 *
 * В профиле «local» — proto-4 (параметры std, size, l, hand и слот материала main), «peer» — proto-3
 * (size, l, grade, finish). Здесь это одна конфигурация: ISO 4017 M10×40, белый цинк. Никаких общих
 * синонимов (`zinc` ↔ `zinc_clear`) в обычный читатель ссылок не добавляется: он по-прежнему пропускает
 * чужие ключи (LABS URL-STATE), а перенос делается только этим модулем, после проверки и согласия.
 *
 * Перенос отказывает, если разошлось хоть одно закреплённое поле: параметры формы, размеры d, P, l, s, k,
 * плотность или выбранные поля внешнего вида материала. Тогда нужна новая сверка, а не молчаливая замена.
 */
export const BOLT_PAIR = profile;

/** Предел длины вставленного текста — как у читателя ссылок proto-4 (URL-STATE). */
export const BOLT_PAIR_MAX_TEXT = 16384;

type Values = Record<string, string | number>;
const PROTO3: Values = profile.peer.params;
const PROTO4: Values = {
  ...profile.local.values,
  ...Object.fromEntries(
    Object.entries(profile.local.slots).map(([slot, id]) => [`m_${slot}`, id]),
  ),
};

const toHash = (values: Values) =>
  `#${profile.partId}?${new URLSearchParams(Object.entries(values).map(([k, v]) => [k, String(v)]))}`;

/** Две нативные ссылки на один и тот же болт. */
export const boltPairLinks = {
  /** proto-3, все четыре поля явно: сокращённую ссылку (без умолчаний) выделенный приёмник proto-4 не принимает. */
  proto3: toHash(PROTO3),
  /** proto-4 — тот же вид, что выдаёт их блок «LABS · Один болт». */
  proto4: toHash(PROTO4),
};

/** Сравнение значений без учёта порядка ключей объектов. */
function canonical(v: unknown): string {
  if (Array.isArray(v)) return `[${v.map(canonical).join(",")}]`;
  if (v && typeof v === "object")
    return `{${Object.keys(v)
      .sort()
      .map(
        (k) =>
          `${JSON.stringify(k)}:${canonical((v as Record<string, unknown>)[k])}`,
      )
      .join(",")}}`;
  return JSON.stringify(v);
}

/**
 * Почему конфигурация не совпадает с профилем (пустой список — совпадает).
 * `edited` — у детали есть правка описания или это импортированная деталь: такие не переносятся.
 */
export function boltPairIssues(
  def: PartDef | undefined,
  user: Record<string, unknown> | undefined,
  catalog: Catalog,
  edited: boolean,
): string[] {
  const issues: string[] = [];
  if (edited)
    issues.push("У детали есть правка описания (JSON) — она не переносится.");
  if (!def || def.id !== profile.partId)
    return [...issues, "Нужна штатная деталь ISO 4017."];
  let resolved: Record<string, unknown>;
  let scope: Record<string, unknown>;
  try {
    resolved = resolveParams(def, user, catalog);
    scope = buildScope(def, resolved, catalog);
  } catch (e) {
    return [...issues, `Параметры не разрешаются: ${errorMessage(e)}`];
  }
  for (const [k, v] of Object.entries(PROTO3))
    if (String(resolved[k]) !== String(v))
      issues.push(
        `Для этого примера нужно ${k} = ${v} (сейчас ${String(resolved[k])}).`,
      );
  for (const [k, v] of Object.entries(profile.dimensionsMm))
    if (scope[k] !== v)
      issues.push(
        `Размер ${k} = ${String(scope[k])} мм, в профиле ${v} мм — нужна новая сверка.`,
      );
  const mat = catalog.materials[String(PROTO3.finish)] as unknown as
    Record<string, unknown> | undefined;
  if (mat?.density !== profile.densityKgM3)
    issues.push(
      "Плотность материала отличается от профиля — нужна новая сверка.",
    );
  for (const [k, v] of Object.entries(profile.appearance))
    if (canonical(mat?.[k]) !== canonical(v))
      issues.push(
        `Поле материала ${k} отличается от профиля — нужна новая сверка.`,
      );
  return issues;
}

function safeDecode(s: string): string | null {
  try {
    return decodeURIComponent(s);
  } catch {
    return null;
  }
}

/**
 * Разбор ссылки proto-4 на этот болт. Принимается только hash (`#iso4017?…`) или полный адрес http(s)
 * с ним; адрес не открывается. Нужны ровно std, size, l, hand, m_main со значениями профиля — сокращённая
 * ссылка зависит от умолчаний чужого каталога и отклоняется. Ошибка — исключение с понятным текстом.
 */
export function inspectProto4BoltLink(text: string): {
  partId: string;
  params: Values;
} {
  if (text.length > BOLT_PAIR_MAX_TEXT)
    throw new Error(`Текст длиннее ${BOLT_PAIR_MAX_TEXT} знаков.`);
  let fragment = text.trim();
  if (!fragment.startsWith("#")) {
    let url: URL;
    try {
      url = new URL(fragment);
    } catch {
      throw new Error(
        "Вставьте hash (#iso4017?…) или полный адрес http(s) из proto-4.",
      );
    }
    if (
      (url.protocol !== "http:" && url.protocol !== "https:") ||
      url.search ||
      url.username ||
      url.password
    )
      throw new Error(
        "Нужен адрес http(s) без запроса (?…) и учётных данных. Сам адрес не открывается.",
      );
    fragment = url.hash;
  }
  const body = fragment.replace(/^#/, "");
  const q = body.indexOf("?");
  if (safeDecode(q < 0 ? body : body.slice(0, q)) !== profile.partId)
    throw new Error(
      "Нужна ссылка proto-4 на ISO 4017 (#iso4017?…) из блока «LABS · Один болт».",
    );
  const sp = new URLSearchParams(q < 0 ? "" : body.slice(q + 1));
  const keys = [...sp.keys()];
  const expected = Object.keys(PROTO4);
  if (
    keys.length !== expected.length ||
    new Set(keys).size !== keys.length ||
    keys.some((k) => !expected.includes(k))
  )
    throw new Error(
      `Нужны ровно ${expected.join(", ")} — без пропусков, повторов и лишних полей.`,
    );
  for (const [k, v] of Object.entries(PROTO4))
    if (sp.get(k) !== String(v))
      throw new Error(`В этом проверенном примере нужно ${k} = ${v}.`);
  return { partId: profile.partId, params: { ...PROTO3 } };
}
