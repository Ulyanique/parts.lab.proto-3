// Операторы вычисляются через таблицу функций: никакого динамического кода.

type BinaryFn = (a: any, b: any) => any;

export const BINARY: Record<string, BinaryFn> = {
  "+": (a, b) => a + b,
  "-": (a, b) => a - b,
  "*": (a, b) => a * b,
  "/": (a, b) => a / b,
  "%": (a, b) => a % b,
  "**": (a, b) => a ** b,
  "==": (a, b) => a == b,
  "!=": (a, b) => a != b,
  "===": (a, b) => a === b,
  "!==": (a, b) => a !== b,
  "<": (a, b) => a < b,
  ">": (a, b) => a > b,
  "<=": (a, b) => a <= b,
  ">=": (a, b) => a >= b,
  "&": (a, b) => a & b,
  "|": (a, b) => a | b,
  "^": (a, b) => a ^ b,
  "<<": (a, b) => a << b,
  ">>": (a, b) => a >> b,
  ">>>": (a, b) => a >>> b,
};

export const SHORT_CIRCUIT = new Set(["&&", "||", "??"]);

type UnaryFn = (a: any) => any;

export const UNARY: Record<string, UnaryFn> = {
  "-": (a) => -a,
  "+": (a) => +a,
  "!": (a) => !a,
  "~": (a) => ~a,
};
