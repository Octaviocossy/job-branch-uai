/** What a spreadsheet would run as a formula if a person had typed it as their name. */
const FORMULA = /^[=+\-@\t\r]/;

function celda(valor: string): string {
  const texto = FORMULA.test(valor) ? `'${valor}` : valor;

  return `"${texto.replaceAll('"', '""')}"`;
}

/** A CSV as Excel in Spanish opens it: separated by semicolons, with the mark that tells it the text is UTF-8. */
export function aCsv(encabezados: readonly string[], filas: readonly (readonly string[])[]): Blob {
  const lineas = [encabezados, ...filas].map((fila) => fila.map(celda).join(";"));

  return new Blob([`\uFEFF${lineas.join("\r\n")}`], { type: "text/csv;charset=utf-8" });
}
