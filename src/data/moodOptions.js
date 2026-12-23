import { Gem, Newspaper, Radio, Shuffle, Smile, Terminal } from 'lucide-react';
import { MOODS } from '../lib/pairing';

const ICONS = { any: Shuffle, editorial: Newspaper, tech: Terminal, playful: Smile, luxury: Gem, retro: Radio };

/** The moods as options for a segmented control. */
export const MOOD_OPTIONS = MOODS.map((m) => ({ id: m.id, label: m.label, Icon: ICONS[m.id] }));
