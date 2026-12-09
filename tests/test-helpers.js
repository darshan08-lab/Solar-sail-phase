export function createMockGradient() {
  return {
    stops: [],
    addColorStop(offset, color) {
      this.stops.push({ offset, color });
    },
  };
}

export function createMockContext() {
  const calls = [];
  return {
    calls,
    fillStyle: "",
    strokeStyle: "",
    lineWidth: 1,
    globalAlpha: 1,
    setTransform(...args) {
      calls.push(["setTransform", ...args]);
    },
    clearRect(...args) {
      calls.push(["clearRect", ...args]);
    },
    fillRect(...args) {
      calls.push(["fillRect", ...args]);
    },
    strokeRect(...args) {
      calls.push(["strokeRect", ...args]);
    },
    beginPath() {
      calls.push(["beginPath"]);
    },
    closePath() {
      calls.push(["closePath"]);
    },
    moveTo(...args) {
      calls.push(["moveTo", ...args]);
    },
    lineTo(...args) {
      calls.push(["lineTo", ...args]);
    },
    quadraticCurveTo(...args) {
      calls.push(["quadraticCurveTo", ...args]);
    },
    arc(...args) {
      calls.push(["arc", ...args]);
    },
    ellipse(...args) {
      calls.push(["ellipse", ...args]);
    },
    fill() {
      calls.push(["fill"]);
    },
    stroke() {
      calls.push(["stroke"]);
    },
    clip() {
      calls.push(["clip"]);
    },
    save() {
      calls.push(["save"]);
    },
    restore() {
      calls.push(["restore"]);
    },
    translate(...args) {
      calls.push(["translate", ...args]);
    },
    rotate(...args) {
      calls.push(["rotate", ...args]);
    },
    scale(...args) {
      calls.push(["scale", ...args]);
    },
    setLineDash(...args) {
      calls.push(["setLineDash", ...args]);
    },
    createLinearGradient() {
      return createMockGradient();
    },
    createRadialGradient() {
      return createMockGradient();
    },
  };
}

export function createMockCanvas(width = 1024, height = 768) {
  const ctx = createMockContext();
  const listeners = new Map();
  return {
    width: 0,
    height: 0,
    style: {},
    parentElement: {
      getBoundingClientRect: () => ({ width, height }),
    },
    getContext(type) {
      return type === "2d" ? ctx : null;
    },
    addEventListener(type, fn) {
      if (!listeners.has(type)) listeners.set(type, new Set());
      listeners.get(type).add(fn);
    },
    removeEventListener(type, fn) {
      listeners.get(type)?.delete(fn);
    },
    _ctx: ctx,
  };
}
