import { useEffect, useState } from "react";
import { button } from "../styles";

type Status = "idle" | "copied" | "failed";

/**
 * Кнопка «Ссылка»: адрес страницы уже содержит деталь и её параметры (см. `store/urlState`),
 * кнопка только передаёт его. На сенсорных устройствах — системное меню «Поделиться»,
 * иначе — копирование в буфер обмена. Без безопасного контекста (http) буфер недоступен,
 * тогда пользователь видит подсказку скопировать адрес из строки браузера.
 */
export function ShareButton() {
  const [status, setStatus] = useState<Status>("idle");

  useEffect(() => {
    if (status === "idle") return;
    const timer = setTimeout(() => setStatus("idle"), 2500);
    return () => clearTimeout(timer);
  }, [status]);

  const share = async () => {
    const url = location.href;
    const touch = typeof matchMedia === "function" && matchMedia("(pointer: coarse)").matches;
    try {
      if (touch && typeof navigator.share === "function") {
        await navigator.share({ title: document.title, url });
        return;
      }
      await navigator.clipboard.writeText(url);
      setStatus("copied");
    } catch (e) {
      // Пользователь закрыл меню «Поделиться» — это не ошибка.
      if (e instanceof DOMException && e.name === "AbortError") return;
      setStatus("failed");
    }
  };

  return (
    <>
      <button className={button} title="Ссылка на деталь с текущими параметрами" onClick={share}>
        Ссылка
      </button>
      <span role="status" className="font-mono text-label text-ink-faint empty:hidden">
        {status === "copied" ? "скопировано" : status === "failed" ? "скопируйте адрес из строки браузера" : ""}
      </span>
    </>
  );
}
