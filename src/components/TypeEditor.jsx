import { useCallback, useState } from 'react';
import { RotateCcw, X } from 'lucide-react';
import FontSection from './FontSection';
import SidePanel, { PanelButton } from './SidePanel';
import { CONTROL_DEFAULTS } from '../lib/typeStyles';
import { cn } from '@/lib/utils';

const TARGETS = [
  { id: 'heading', label: 'Heading' },
  { id: 'subtext', label: 'Subtext' },
];

/**
 * The editor that opens beside the type when you click it: everything
 * about that line — font, size, weight, spacing, case, colour, axes and
 * OpenType — in one column on the right (a bottom sheet on phones).
 *
 * It stays while you work, New Pair included, and leaves on ×, Esc or a
 * click on the empty page.
 */
export default function TypeEditor({ target, setTarget, heading, subtext, fontList }) {
  // Keep showing the line it was on while it animates out.
  const [last, setLast] = useState(target ?? 'heading');
  if (target && target !== last) setLast(target);
  const line = last === 'subtext' ? subtext : heading;
  const defaults = CONTROL_DEFAULTS[last];
  const close = useCallback(() => setTarget(null), [setTarget]);

  return (
    <SidePanel
      open={!!target}
      label="Type editor"
      onClose={close}
      // Clicking the other line switches to it rather than closing.
      keep="[data-type-target]"
      className="lg:w-[288px]"
      header={
        <>
          <div role="tablist" aria-label="Line to edit" className="flex p-0.5 rounded-full bg-muted">
            {TARGETS.map((t) => (
              <button
                key={t.id}
                type="button"
                role="tab"
                aria-selected={t.id === last}
                onClick={() => setTarget(t.id)}
                className={cn('h-7 px-3 rounded-full text-[12px] font-medium transition-colors', t.id === last ? 'bg-foreground text-background' : 'text-muted-foreground hover:text-foreground')}
              >
                {t.label}
              </button>
            ))}
          </div>
          <PanelButton
            label="Reset styling, keeping the font and weight"
            className="ml-auto"
            onClick={() => {
              line.setControls({ ...defaults, weight: line.controls.weight });
              line.setLh(defaults.lh);
            }}
          >
            <RotateCcw size={13} />
          </PanelButton>
          <PanelButton label="Close type editor" onClick={close}><X size={15} /></PanelButton>
        </>
      }
    >
      <FontSection
        key={last}
        font={line.font}
        setFont={line.setFont}
        controls={line.controls}
        setControls={line.setControls}
        lhValue={line.lh}
        setLh={line.setLh}
        sizeBase={last === 'heading' ? defaults.size : undefined}
        fontList={fontList}
      />
    </SidePanel>
  );
}
