import { useEffect, useState } from "react";

/**
 * Counts down from the seconds the server last said were left, starting over with each new figure. It measures with
 * `performance.now()`, which the browser's clock cannot move.
 */
export function useCuentaRegresiva(segundos: number): number {
  const [restante, setRestante] = useState(segundos);

  useEffect(() => {
    const fin = performance.now() + segundos * 1000;
    const medir = () => setRestante(Math.max(0, Math.ceil((fin - performance.now()) / 1000)));
    medir();
    const intervalo = setInterval(medir, 250);

    return () => clearInterval(intervalo);
  }, [segundos]);

  return restante;
}
