// The soufflé’s shape, shared by the oven and the small portraits.
export const RIM = 240, X = 180, W = 57;

export function shape(h, l = 0, d = 0) {
  const top = RIM - h, cap = 9 + h * 0.2, side = W + 3 + h * 0.11;
  const path =
    `M${X - W} ${RIM + 8}C${X - W} ${RIM - h * 0.4} ${X - side + l} ${top + cap * 1.7} ${X - side + l} ${top + cap}` +
    `C${X - side + l} ${top} ${X - W * 0.82 + l} ${top - cap * 0.35} ${X - W * 0.52 + l} ${top - cap * 0.2 + d * 0.15}` +
    `C${X - W * 0.25 + l} ${top + d} ${X + W * 0.25 + l} ${top + d} ${X + W * 0.52 + l} ${top - cap * 0.2 + d * 0.15}` +
    `C${X + W * 0.82 + l} ${top - cap * 0.35} ${X + side + l} ${top} ${X + side + l} ${top + cap}` +
    `C${X + side + l} ${top + cap * 1.7} ${X + W} ${RIM - h * 0.4} ${X + W} ${RIM + 8}Z`;
  // The eyes stay above the rim however low it sinks. The mouth does not.
  return { path, top, cap, side, eyes: Math.min(top + cap + 22, RIM - 14) };
}

// A still portrait. The face and the ramekin are borrowed from the oven drawing.
export function portrait(svg, h, mood) {
  const { path, top, cap, side, eyes } = shape(h);
  svg.innerHTML = `<path d="${path}" fill="url(#dough)"/>` +
    `<path d="M${X - side} ${top + cap}C${X - side} ${top} ${X - W * 0.82} ${top - cap * 0.35} ${X - W * 0.52} ${top - cap * 0.2}Q${X} ${top + 2} ${X + W * 0.52} ${top - cap * 0.2}C${X + W * 0.82} ${top - cap * 0.35} ${X + side} ${top} ${X + side} ${top + cap}Q${X} ${top + cap * 1.7} ${X - side} ${top + cap}Z" fill="#d9801f"/>` +
    `<g transform="translate(${X} ${eyes})">${document.querySelector('#face .' + mood).innerHTML}</g><use href="#ramekin"/>`;
  // Some moods set their stroke on the group, so carry those over.
  const from = document.querySelector('#face .' + mood), to = svg.querySelector('g');
  for (const { name, value } of from.attributes) if (name !== 'class') to.setAttribute(name, value);
}
