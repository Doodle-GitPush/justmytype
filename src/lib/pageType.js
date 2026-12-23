import { CONTROL_DEFAULTS, faceOf } from './typeStyles';

/**
 * Type for the views laid out like real pages (Article, Hero).
 *
 * Their sizes belong to the layout, moved in proportion by the Size and Line
 * height settings, so turning those up still turns the page up. Returns:
 *
 *   display(size, lineHeight)  the heading face; `size` in px or any CSS size
 *   copy(size, lineHeight)     the text face
 *   label, plate               just the faces, for captions and big letterforms
 *   headline(text, steps)      a size for a headline by how long it is
 *   big, small                 how far the Size settings have been moved
 */
export function pageType({ pStyle, sStyle, pControls, sControls, bodyLineHeight }) {
  const big = pControls.size / CONTROL_DEFAULTS.heading.size;
  const small = sControls.size / CONTROL_DEFAULTS.subtext.size;
  const tight = pControls.lh / CONTROL_DEFAULTS.heading.lh;
  const loose = bodyLineHeight / CONTROL_DEFAULTS.subtext.lh;

  return {
    big,
    small,
    display: (size, lineHeight = 1.04) => ({
      ...pStyle, fontSize: typeof size === 'number' ? `${size * big}px` : size, lineHeight: lineHeight * tight, letterSpacing: `${pControls.ls - 0.02}em`,
    }),
    copy: (size, lineHeight = 1.62) => ({ ...sStyle, fontSize: `${size * small}px`, lineHeight: lineHeight * loose }),
    label: { ...faceOf(sStyle), letterSpacing: sStyle.letterSpacing },
    plate: { ...faceOf(pStyle), fontWeight: pStyle.fontWeight },
    // steps: [[longer than, smallest px, vw, largest px]…], longest first.
    headline: (text, steps) => {
      const [, lo, vw, hi] = steps.find(([over]) => text.length > over) ?? steps[steps.length - 1];
      return `clamp(${lo * big}px, ${vw * big}vw, ${hi * big}px)`;
    },
  };
}
