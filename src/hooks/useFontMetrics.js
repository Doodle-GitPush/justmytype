import { useEffect, useState } from 'react';

const EM = 1000;
let ctx;

/** Measured from the letters themselves, as a share of the type size. */
const measure = ({ family, weight, italic }) => {
  ctx ??= document.createElement('canvas').getContext('2d');
  ctx.font = `${italic ? 'italic ' : ''}${weight} ${EM}px "${family}"`;
  const up = (ch) => ctx.measureText(ch).actualBoundingBoxAscent / EM;
  return {
    family,
    // Flat-topped letters: round ones overshoot the line on purpose.
    xHeight: up('x'),
    capHeight: up('H'),
    ascender: up('d'),
    descender: ctx.measureText('p').actualBoundingBoxDescent / EM,
    width: ctx.measureText('abcdefghijklmnopqrstuvwxyz').width / 26 / EM,
    widthOf: (text) => {
      ctx.font = `${italic ? 'italic ' : ''}${weight} ${EM}px "${family}"`;
      return ctx.measureText(text).width / EM;
    },
  };
};

/** A face's proportions once it has loaded; null until then. */
export default function useFontMetrics(family, weight, italic = false) {
  const [metrics, setMetrics] = useState(null);
  useEffect(() => {
    let alive = true;
    const run = () => document.fonts.load(`${italic ? 'italic ' : ''}${weight} 100px "${family}"`, 'Hxdp')
      .then(() => { if (alive) setMetrics(measure({ family, weight, italic })); })
      .catch(() => {});
    run();
    // The stylesheet may still be on its way; measure again as faces land.
    document.fonts.addEventListener('loadingdone', run);
    return () => { alive = false; document.fonts.removeEventListener('loadingdone', run); };
  }, [family, weight, italic]);
  return metrics;
}
