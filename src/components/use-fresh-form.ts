import { useEffect, useRef, useState } from "react";

/**
 * Next.js conserva el estado de una pantalla al salir de ella. Eso sirve para no
 * perder un formulario a medio completar, pero uno ya enviado tiene que volver vacío.
 */
export function useFreshForm() {
  const [version, setVersion] = useState(0);
  const sent = useRef(false);
  useEffect(
    () => () => {
      if (!sent.current) return;
      sent.current = false;
      setVersion((v) => v + 1);
    },
    [],
  );
  return { version, onSent: () => void (sent.current = true) };
}
