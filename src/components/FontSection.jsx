import { useEffect } from 'react';
import { FONTS } from '../data/fonts';
import { loadFont } from '../lib/fontLoader';
import DialFontPicker from './dial/DialFontPicker';
import FontControls from './FontControls';

/** One line's font and everything that can be set on it. */
export default function FontSection({ font, setFont, fontList = FONTS, ...controls }) {
    useEffect(() => { loadFont(font); }, [font]);

    return (
        <div className="flex flex-col gap-1.5">
            <DialFontPicker font={font} onChange={setFont} fontList={fontList} />
            <FontControls font={font} {...controls} />
        </div>
    );
}
