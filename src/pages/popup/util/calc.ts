// A small calculator for the "=" mode: extension pages can't use eval (and
// shouldn't). Numbers, + - * / % ^ (power), parentheses, unary minus, the
// constants pi and e, and a few functions: sqrt(2), round(2.5)...
const FUNCTIONS: Record<string, (x: number) => number> = {
  sqrt: Math.sqrt,
  abs: Math.abs,
  round: Math.round,
  floor: Math.floor,
  ceil: Math.ceil,
  sin: Math.sin,
  cos: Math.cos,
  tan: Math.tan,
  log: Math.log10,
  ln: Math.log,
};
const CONSTANTS: Record<string, number> = { pi: Math.PI, e: Math.E };

// Returns the result, or throws an Error saying what is wrong.
export function calc(text: string): number {
  const tokens =
    text
      .replace(/×/g, "*")
      .replace(/÷/g, "/")
      .match(/\d*\.?\d+(?:e[+-]?\d+)?|[a-z]+|\S/gi) ?? [];
  let i = 0;
  const peek = () => tokens[i];
  const take = (t?: string) => {
    if (t !== undefined && tokens[i] !== t) throw new Error(`"${t}" missing`);
    return tokens[i++];
  };

  // sum := product (("+" | "-") product)*
  const sum = (): number => {
    let v = product();
    while (peek() === "+" || peek() === "-")
      v = take() === "+" ? v + product() : v - product();
    return v;
  };
  // product := unary (("*" | "/" | "%") unary)*
  const product = (): number => {
    let v = unary();
    while (peek() === "*" || peek() === "/" || peek() === "%") {
      const op = take();
      const w = unary();
      v = op === "*" ? v * w : op === "/" ? v / w : v % w;
    }
    return v;
  };
  // unary := ("-" | "+") unary | power
  const unary = (): number => {
    if (peek() === "-") return (take(), -unary());
    if (peek() === "+") return (take(), unary());
    return power();
  };
  // power := atom ("^" unary)?   (right to left: 2^3^2 = 2^9)
  const power = (): number => {
    const base = atom();
    if (peek() === "^") return (take(), base ** unary());
    return base;
  };
  // atom := number | constant | function "(" sum ")" | "(" sum ")"
  const atom = (): number => {
    const t = take();
    if (t === undefined) throw new Error("Incomplete");
    if (/^\d|^\./.test(t)) return Number(t);
    if (t === "(") {
      const v = sum();
      take(")");
      return v;
    }
    const name = t.toLowerCase();
    if (name in CONSTANTS) return CONSTANTS[name];
    if (name in FUNCTIONS) {
      take("(");
      const v = FUNCTIONS[name](sum());
      take(")");
      return v;
    }
    throw new Error(`Unknown "${t}"`);
  };

  const result = sum();
  if (i < tokens.length) throw new Error(`Unexpected "${tokens[i]}"`);
  if (!Number.isFinite(result)) throw new Error("Not a number");
  // 0.1 + 0.2 shows 0.3, not 0.30000000000000004
  return Number(result.toPrecision(12));
}
