const GRADIENT_TYPES = new Set(["linear", "radial", "conic"]);
const RADIAL_POSITIONS = new Set(["center", "top", "right", "bottom", "left"]);
const CLIP_SHAPES = new Set(["circle", "ellipse", "inset", "polygon"]);

function clampPercent(value) {
  return Math.min(100, Math.max(0, Number(value)));
}

export function buildGradientCss({ type, angle, radialPosition = "center", stops }) {
  if (!GRADIENT_TYPES.has(type) || !Array.isArray(stops) || stops.length < 2) {
    throw new TypeError("Choose a supported gradient with at least two color stops.");
  }
  if (
    stops.some(
      ({ color }) => !/^#(?:[\da-f]{3}|[\da-f]{4}|[\da-f]{6}|[\da-f]{8})$/i.test(color),
    )
  ) {
    throw new TypeError("Gradient colors must be hexadecimal colors.");
  }

  const stopList = stops
    .map(({ color, position }) => `${color} ${clampPercent(position)}%`)
    .join(", ");
  if (type === "linear") return `linear-gradient(${Number(angle)}deg, ${stopList})`;
  if (type === "conic") return `conic-gradient(from ${Number(angle)}deg, ${stopList})`;
  const position = RADIAL_POSITIONS.has(radialPosition) ? radialPosition : "center";
  return `radial-gradient(circle at ${position}, ${stopList})`;
}

export function buildClipPath({ shape, points = [], size = 45 }) {
  if (!CLIP_SHAPES.has(shape)) throw new TypeError("Choose a supported clip-path shape.");
  if (shape === "circle") return `circle(${clampPercent(size)}% at 50% 50%)`;
  if (shape === "ellipse") {
    return `ellipse(${clampPercent(size)}% ${clampPercent(Number(size) * 0.65)}% at 50% 50%)`;
  }
  if (shape === "inset") {
    const inset = clampPercent((100 - Number(size)) / 2);
    return `inset(${inset}% round 8%)`;
  }
  if (points.length < 3) throw new TypeError("A polygon needs at least three points.");

  const coordinates = points
    .map(({ x, y }) => `${clampPercent(x)}% ${clampPercent(y)}%`)
    .join(", ");
  return `polygon(${coordinates})`;
}
