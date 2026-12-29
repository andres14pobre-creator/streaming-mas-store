/** Recargas de celular: el cliente las pide y paga desde la tienda, y el dueño las hace en su app. */
export type Recargas = { activa: boolean; operadores: string[]; valores: number[]; extra: number };

export const operadoresPosibles = ["Claro", "Movistar", "Tigo", "WOM", "Virgin", "ETB"];
export const recargasIniciales: Recargas = { activa: false, operadores: ["Claro", "Movistar", "Tigo", "WOM"], valores: [5000, 10000, 20000, 30000, 50000], extra: 0 };

const MINIMO = 1000;
const MAXIMO = 500_000;

export function normalizarRecargas(valor: Partial<Recargas> | undefined): Recargas {
  const extra = Math.round(Number(valor?.extra));
  return {
    activa: valor?.activa === true,
    operadores: Array.isArray(valor?.operadores) ? valor.operadores.filter((nombre) => typeof nombre === "string" && nombre.trim() !== "") : recargasIniciales.operadores,
    valores: Array.isArray(valor?.valores) ? valor.valores.filter((item) => Number.isInteger(item) && item > 0) : recargasIniciales.valores,
    extra: extra > 0 ? extra : 0,
  };
}

export const recargasVisibles = ({ activa, operadores, valores }: Recargas) => activa && operadores.length > 0 && valores.length > 0;

/** "5.000, 10000" se convierte en [5000, 10000], sin repetidos y en orden. */
export const leerValores = (texto: string) =>
  [...new Set(texto.split(/[,;\s]+/).map((parte) => Number(parte.replace(/\D/g, ""))))]
    .filter((valor) => valor >= MINIMO && valor <= MAXIMO)
    .sort((a, b) => a - b)
    .slice(0, 8);

/** Deja solo los 10 dígitos del celular, aunque lo peguen con espacios o con el +57. */
export const limpiarCelular = (texto: string) => texto.replace(/\D/g, "").replace(/^57(?=3\d{9}$)/, "");
export const celularValido = (numero: string) => /^3\d{9}$/.test(numero);
