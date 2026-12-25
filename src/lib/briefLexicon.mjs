/**
 * What the words in a brief ask of a typeface.
 *
 *   say    how it's reported back: "Reads as elegant, architecture"
 *   words  a pattern for the words that mean it
 *   feel   feelings wanted (+) or not (−), as rated in font-character.json
 *   like   styles that suit it, by name or group ("Serif/")
 *   avoid  styles that don't
 *   cat    broad categories, for fonts nobody has rated
 *   mood   the app's nearest mood, if there is one
 *   bold   it wants presence: heavy weights welcome
 *   strong a look so particular that nothing else will do
 *
 * TONES are how it should feel; SUBJECTS are what it's for. A tone outranks
 * a subject: "a playful law firm" is playful first.
 */
export const TONES = [
  { say: 'elegant', mood: 'luxury', words: 'elegan\\w*|refined|graceful|sophisticated|classy|chic|timeless|tasteful|understated|delicate|poised',
    feel: { Sophisticated: 1.2, Fancy: .5, Calm: .6, Sincere: .4, Rugged: -1, Childlike: -.8, Loud: -.6, Awkward: -.7 }, like: { 'Serif/Didone': 1, 'Serif/Modern': 1, 'Serif/Old Style Garalde': .7, 'Serif/Scotch': .8, 'Serif/Humanist Venetian': .6 }, avoid: ['Slab/', 'Theme/', 'Script/Informal', 'Sans/Rounded'], cat: { Serif: 1 } },
  { say: 'luxurious', mood: 'luxury', words: 'luxur\\w*|premium|high[- ]end|opulent|lavish|exclusive|bespoke|couture|upscale|prestig\\w*|haute',
    feel: { Sophisticated: 1.2, Fancy: 1, Calm: .3, Rugged: -1, Childlike: -1, Cute: -.8, Happy: -.4 }, like: { 'Serif/Didone': 1.2, 'Serif/Modern': 1, 'Serif/Scotch': .5, 'Serif/Old Style Garalde': .4 }, avoid: ['Slab/', 'Theme/', 'Script/Informal', 'Sans/Rounded'], cat: { Serif: 1 } },
  { say: 'minimal', words: 'minimal\\w*|clean|simple|simplicity|sparse|uncluttered|pared[- ]back|stripped[- ]back|crisp|swiss|modernist',
    feel: { Calm: 1, Business: .6, Competent: .6, Fancy: -1, Vintage: -.8, Rugged: -.6, Playful: -.4, Awkward: -.8 }, like: { 'Sans/Neo Grotesque': 1, 'Sans/Geometric': .8, 'Sans/Grotesque': .7 }, avoid: ['Theme/', 'Script/', 'Slab/'], cat: { 'Sans Serif': 1 } },
  { say: 'modern', words: 'modern|contemporary|current|fresh|sleek|new[- ]age',
    feel: { Competent: .5, Futuristic: .5, Innovative: .7, Vintage: -1, Rugged: -.4 }, like: { 'Sans/Geometric': .9, 'Sans/Neo Grotesque': .8, 'Sans/Grotesque': .6 }, avoid: ['Script/', 'Theme/Medieval', 'Theme/Blackletter'], cat: { 'Sans Serif': .8 } },
  { say: 'warm', words: 'warm\\w*|cosy|cozy|homely|homey|inviting|welcoming|comfort\\w*|gentle|kind(?! of)|human|soulful|heartfelt|intimate',
    feel: { Sincere: 1, Happy: .7, Calm: .5, Stiff: -1.1, Futuristic: -.9, Awkward: -.4, Business: -.2 }, like: { 'Serif/Old Style Garalde': .9, 'Serif/Humanist Venetian': 1, 'Sans/Humanist': .7, 'Slab/Humanist': .6 }, avoid: ['Theme/Techno', 'Theme/Pixel', 'Theme/Stencil'], cat: { Serif: .4 } },
  { say: 'friendly', words: 'friendl\\w*|approachable|cheer\\w*|happy|upbeat|optimis\\w*|easy[- ]going|casual|relaxed|laid[- ]back|neighbou?rly',
    feel: { Happy: 1.2, Playful: .5, Calm: .4, Cute: .3, Stiff: -1, Awkward: -.6 }, like: { 'Sans/Rounded': 1, 'Sans/Humanist': .6, 'Sans/Geometric': .3 }, avoid: ['Theme/Blackletter', 'Theme/Distressed', 'Serif/Didone'], cat: { 'Sans Serif': .4 } },
  { say: 'playful', mood: 'playful', bold: true, words: 'playful\\w*|fun|funny|joy\\w*|quirk\\w*|whimsical|silly|cheeky|bubbly|zany|wacky|goofy|humou?r\\w*|witty|lively',
    feel: { Playful: 1.3, Happy: 1, Active: .4, Cute: .3, Stiff: -1, Business: -.6, Calm: -.3 }, like: { 'Theme/Blobby': .8, 'Sans/Rounded': .7, 'Script/Informal': .3, 'Theme/Wacky': .3 }, avoid: ['Theme/Blackletter', 'Theme/Distressed', 'Theme/Medieval', 'Script/Formal'], cat: { Display: .8, Handwriting: .5 } },
  { say: 'cute', mood: 'playful', bold: true, words: 'cute|adorable|kawaii|sweet|cuddly|squishy',
    feel: { Cute: 1.5, Childlike: .5, Happy: .8, Stiff: -1, Rugged: -.8 }, like: { 'Theme/Blobby': 1, 'Sans/Rounded': .9 }, cat: { Display: .6, Handwriting: .5 } },
  { say: 'bold', bold: true, words: 'bold|loud|strik\\w*|impact\\w*|powerful|strong|punchy|brash|confident|fearless|dramatic|statement|in[- ]your[- ]face|heavy',
    feel: { Loud: 1.5, Active: .4, Calm: -.6, Cute: -.4, Childlike: -.4 }, like: { 'Serif/Fat Face': .8, 'Sans/Grotesque': .7, 'Theme/Woodtype': .4, 'Sans/Neo Grotesque': .3 }, avoid: ['Script/'], cat: { Display: .6, 'Sans Serif': .4 } },
  { say: 'calm', words: 'calm\\w*|quiet|soft\\w*|serene|peaceful|tranquil|sooth\\w*|mindful|slow|zen|restful',
    feel: { Calm: 1.4, Sincere: .5, Loud: -1.3, Excited: -.8, Active: -.6, Awkward: -.8, Rugged: -.6 }, like: { 'Sans/Humanist': .7, 'Serif/Old Style Garalde': .7, 'Sans/Geometric': .3, 'Serif/Transitional': .4 }, avoid: ['Theme/', 'Serif/Fat Face'], cat: { Serif: .3 } },
  { say: 'serious', words: 'serious|professional|corporate|formal|trust\\w*|reliable|dependable|authoritative|credible|respectable|established|sober|conservative|traditional',
    feel: { Business: 1.1, Competent: 1.2, Calm: .3, Playful: -1.2, Childlike: -1.1, Cute: -1, Awkward: -1 }, like: { 'Serif/Transitional': 1, 'Serif/Scotch': .7, 'Sans/Neo Grotesque': .7, 'Sans/Humanist': .4 }, avoid: ['Theme/', 'Script/'], cat: { Serif: .5, 'Sans Serif': .4 } },
  { say: 'vintage', mood: 'retro', words: 'vintage|heritage|old[- ]world|antique|classic\\w*|nostalgi\\w*|victorian|edwardian|period|bygone|old[- ]fashioned|since 1[89]\\d\\d|18\\d\\ds?|1900s?',
    feel: { Vintage: 1.6, Sincere: .4, Futuristic: -1.2 }, like: { 'Slab/Clarendon': .9, 'Serif/Scotch': .7, 'Serif/Old Style Garalde': .6, 'Theme/Woodtype': .6, 'Theme/Tuscan': .4, 'Serif/Fat Face': .6 }, avoid: ['Theme/Techno', 'Theme/Pixel'], cat: { Serif: .6 } },
  { say: 'retro', mood: 'retro', bold: true, words: 'retro|seventies|sixties|eighties|fifties|70s|60s|50s|80s|groovy|disco|mid[- ]century|throwback|diner|funky|psychedelic',
    feel: { Vintage: 1, Happy: .6, Playful: .6, Loud: .4, Business: -.7, Calm: -.3 }, like: { 'Serif/Fat Face': .8, 'Slab/Clarendon': .5, 'Script/Upright Script': .5, 'Theme/Inline': .4, 'Theme/Art Deco': .3 }, avoid: ['Theme/Techno', 'Theme/Blackletter', 'Theme/Distressed'], cat: { Display: .9 } },
  { say: 'art deco', strong: true, mood: 'retro', words: 'art[- ]deco|deco|gatsby|roaring twenties|1920s|jazz age|speakeasy',
    feel: { Vintage: .8, Fancy: .7, Sophisticated: .6, Rugged: -.6 }, like: { 'Theme/Art Deco': 2.2, 'Theme/Inline': .8, 'Sans/Geometric': .4 }, cat: { Display: .8 } },
  { say: 'art nouveau', strong: true, mood: 'retro', words: 'art[- ]nouveau|nouveau|belle [ée]poque', feel: { Vintage: .8, Fancy: .8, Artistic: .6 }, like: { 'Theme/Art Nouveau': 2.5, 'Serif/Humanist Venetian': .5 }, cat: { Display: .6 } },
  { say: 'futuristic', mood: 'tech', words: 'futur\\w*|sci[- ]?fi|cyber\\w*|space[- ]age|robot\\w*|cutting[- ]edge|next[- ]gen\\w*|high[- ]tech|neon|galactic|cosmic',
    feel: { Futuristic: 1.7, Innovative: .6, Vintage: -1, Sincere: -.6, Childlike: -.6 }, like: { 'Theme/Techno': 1, 'Sans/Superellipse': .9, 'Sans/Geometric': .4 }, avoid: ['Serif/', 'Script/', 'Slab/'], cat: { 'Sans Serif': .5, Display: .4 } },
  { say: 'rugged', bold: true, words: 'rugged|rough|tough|gritty|raw|industrial|masculine|hard[- ]wearing|weathered|grunge|distressed|brutal\\w*',
    feel: { Rugged: 1.6, Stiff: .4, Loud: .4, Cute: -1, Fancy: -.8, Calm: -.4 }, like: { 'Theme/Woodtype': .6, 'Theme/Stencil': .5, 'Slab/': .7, 'Sans/Grotesque': .6 }, avoid: ['Script/Formal', 'Sans/Rounded', 'Serif/Didone'], cat: { Display: .5, 'Sans Serif': .4 } },
  { say: 'handmade', words: 'hand[- ]?(?:made|crafted|drawn|written|lettered)|artisan\\w*|craft\\w*|small[- ]batch|homemade|homespun|diy|maker',
    feel: { Sincere: .9, Artistic: .5, Vintage: .5, Happy: .3, Stiff: -1, Futuristic: -1, Business: -.4 }, like: { 'Serif/Humanist Venetian': .8, 'Slab/Humanist': .7, 'Script/Informal': .5, 'Script/Handwritten': .4, 'Theme/Brush': .4, 'Serif/Old Style Garalde': .4 }, avoid: ['Theme/Techno', 'Theme/Pixel'], cat: { Handwriting: .3, Serif: .4 } },
  { say: 'artistic', words: 'artistic|arty|creative|expressive|experimental|avant[- ]garde|unconventional|unusual|edgy|eccentric|offbeat|daring|original|unexpected|distinctive',
    feel: { Artistic: 1, Innovative: 1.2, Awkward: .5, Business: -.6 }, like: { 'Sans/Grotesque': .4, 'Sans/Glyphic': .5, 'Serif/Modern': .4 }, avoid: ['Theme/Distressed'], cat: { Display: .5 } },
  { say: 'romantic', mood: 'luxury', words: 'romantic|romance|dreamy|love|poetic|whispery|ethereal|feminine',
    feel: { Fancy: 1, Sophisticated: .7, Sincere: .7, Calm: .4, Rugged: -1.2, Stiff: -.9, Futuristic: -1 }, like: { 'Script/Formal': 1, 'Serif/Old Style Garalde': .7, 'Serif/Didone': .5, 'Serif/Humanist Venetian': .5 }, avoid: ['Slab/', 'Theme/Techno', 'Theme/Stencil'], cat: { Handwriting: .5, Serif: .5 } },
  { say: 'energetic', bold: true, words: 'energ\\w*|dynamic|fast|speed\\w*|vibrant|exciting|adrenaline|high[- ]octane|active|bustling',
    feel: { Active: 1.4, Excited: .8, Loud: .6, Calm: -1 }, like: { 'Sans/Grotesque': .4, 'Sans/Superellipse': .4 }, avoid: ['Serif/', 'Script/Formal'], cat: { 'Sans Serif': .4, Display: .4 } },
  { say: 'literary', mood: 'editorial', words: 'literary|bookish|thoughtful|intellectual|considered|long[- ]?reads?|essays?|scholarly|erudite',
    feel: { Sincere: .8, Competent: .6, Vintage: .6, Calm: .4, Loud: -.6, Futuristic: -1 }, like: { 'Serif/Old Style Garalde': 1.1, 'Serif/Transitional': 1, 'Serif/Scotch': .9, 'Serif/Humanist Venetian': .7 }, avoid: ['Theme/', 'Sans/Rounded', 'Script/Informal'], cat: { Serif: 1.2 } },
  { say: 'natural', words: 'natur\\w*|organic|earthy|botanical|eco\\w*|sustainab\\w*|green|plant\\w*|herbal|wild|rustic|farm\\w*',
    feel: { Sincere: 1, Calm: .7, Vintage: .3, Futuristic: -1.2, Stiff: -.8, Business: -.2 }, like: { 'Serif/Humanist Venetian': 1, 'Serif/Old Style Garalde': .7, 'Sans/Humanist': .7, 'Slab/Humanist': .4 }, avoid: ['Theme/Techno', 'Theme/Pixel', 'Theme/Stencil', 'Sans/Superellipse'], cat: { Serif: .4 } },
  { say: 'spooky', strong: true, bold: true, words: 'spooky|horror|haunt\\w*|creepy|eerie|sinister|halloween|macabre|ghost\\w*',
    feel: { Awkward: 1, Artistic: .5, Rugged: .7, Business: -1, Calm: -.8, Happy: -.3 }, like: { 'Theme/Distressed': .8, 'Theme/Blackletter': .5, 'Theme/Wacky': .7 }, cat: { Display: 1 } },
  { say: 'gothic', strong: true, words: 'goth\\w*|medieval|mediaeval|fantasy|knight\\w*|dungeon\\w*|dragons?|mythic\\w*|occult|metal band|heavy metal',
    feel: { Vintage: .8, Rugged: .4, Artistic: .5, Business: -.7, Futuristic: -.8 }, like: { 'Theme/Blackletter': 1.8, 'Theme/Medieval': 1.8 }, cat: { Display: .8 } },
];

export const SUBJECTS = [
  { say: 'architecture', words: 'architect\\w*|interiors?|furniture|industrial design|design studio|gallery|galleries|museum|exhibition|ceramics?',
    feel: { Calm: .7, Business: .4, Sophisticated: .6, Innovative: .4, Childlike: -1, Cute: -1, Happy: -.3 }, like: { 'Sans/Neo Grotesque': .9, 'Sans/Grotesque': .9, 'Sans/Geometric': .7, 'Serif/Modern': .5, 'Serif/Scotch': .5 }, avoid: ['Theme/', 'Script/', 'Sans/Rounded', 'Slab/'], cat: { 'Sans Serif': .5, Serif: .2 } },
  { say: 'fashion', mood: 'luxury', words: 'fashion|clothing|apparel|jewel\\w*|perfume|fragrance|beauty|cosmetics?|skincare|boutique|salon|makeup',
    feel: { Sophisticated: 1, Fancy: .6, Calm: .3, Rugged: -1, Childlike: -1 }, like: { 'Serif/Didone': 1.1, 'Serif/Modern': 1, 'Sans/Geometric': .4, 'Serif/Scotch': .4 }, avoid: ['Slab/', 'Theme/', 'Sans/Rounded'], cat: { Serif: .7 } },
  { say: 'law and finance', words: 'law|lawyers?|legal|attorneys?|solicitors?|bank\\w*|financ\\w*|invest\\w*|insur\\w*|account\\w*|wealth|consult\\w*|advis\\w*|government|council|notary',
    feel: { Business: 1, Competent: 1.2, Calm: .4, Playful: -1.2, Childlike: -1.2, Awkward: -1 }, like: { 'Serif/Transitional': 1, 'Serif/Scotch': .8, 'Serif/Old Style Garalde': .5, 'Sans/Neo Grotesque': .5 }, avoid: ['Theme/', 'Script/', 'Sans/Rounded'], cat: { Serif: .8, 'Sans Serif': .3 } },
  { say: 'software', mood: 'tech', words: 'software|saas|apps?|dashboard|platform|startup|start-up|fintech|tech\\w*|digital|web3|crypto|blockchain|data|analytics|cloud|ai|machine learning|devices?|gadgets?',
    feel: { Business: .7, Competent: .8, Calm: .4, Innovative: .4, Vintage: -1.1, Fancy: -1 }, like: { 'Sans/Neo Grotesque': 1, 'Sans/Geometric': .9, 'Sans/Grotesque': .7, 'Theme/Techno': .3 }, avoid: ['Script/', 'Serif/Didone', 'Theme/Blackletter', 'Theme/Medieval'], cat: { 'Sans Serif': 1 } },
  { say: 'code', mood: 'tech', words: 'cod(?:e|ing|ers?)|developers?|programm\\w*|engineers?|terminal|hackers?|open[- ]source|api|devtools?|cli',
    feel: { Competent: .6, Futuristic: .4, Stiff: .3, Fancy: -1, Vintage: -.5 }, like: { 'Sans/Neo Grotesque': .7, 'Sans/Grotesque': .7, 'Theme/Techno': .7 }, avoid: ['Script/', 'Serif/'], cat: { Monospace: 1, 'Sans Serif': .6 } },
  { say: 'reading', mood: 'editorial', words: 'editorial|magazine|journal\\w*|newspaper|news|blog|books?|publish\\w*|novels?|writers?|authors?|poetry|stories|newsletter|library',
    feel: { Sincere: .6, Competent: .7, Vintage: .3, Calm: .3, Futuristic: -.8 }, like: { 'Serif/Scotch': 1, 'Serif/Transitional': .9, 'Serif/Old Style Garalde': .9, 'Serif/Didone': .7, 'Serif/Modern': .6, 'Serif/Fat Face': .3 }, avoid: ['Theme/', 'Sans/Rounded', 'Script/Informal'], cat: { Serif: 1.1 } },
  { say: 'food', words: 'food|restaurant|bakery|baker\\w*|bread|cafe|café|coffee|tea|kitchen|chef|recipes?|deli|bistro|pizza|gelato|ice[- ]cream|chocolate|patisserie|dining|cook\\w*',
    feel: { Sincere: .8, Happy: .6, Vintage: .5, Futuristic: -1.2, Stiff: -.8 }, like: { 'Serif/Humanist Venetian': .7, 'Slab/Clarendon': .6, 'Serif/Old Style Garalde': .5, 'Script/Upright Script': .4, 'Serif/Fat Face': .5, 'Slab/Humanist': .4 }, avoid: ['Theme/Techno', 'Theme/Pixel', 'Theme/Stencil', 'Theme/Distressed'], cat: { Serif: .4, Display: .3 } },
  { say: 'drinks', words: 'wine\\w*|vineyard|winery|whisk(?:e)?y|gin|distiller\\w*|cocktails?|brewer\\w*|beer|pub|bar|spirits',
    feel: { Vintage: 1, Sincere: .4, Rugged: .3, Childlike: -1.2, Cute: -.8, Futuristic: -.8 }, like: { 'Slab/Clarendon': .8, 'Serif/Old Style Garalde': .7, 'Theme/Woodtype': .6, 'Serif/Scotch': .5, 'Serif/Fat Face': .4 }, avoid: ['Sans/Rounded', 'Theme/Blobby', 'Theme/Pixel'], cat: { Serif: .6 } },
  { say: 'children', mood: 'playful', bold: true, words: 'kids?|child\\w*|toys?|nursery|preschool|kindergarten|bab(?:y|ies)|toddlers?|playground|school',
    feel: { Childlike: 1.1, Happy: 1.1, Playful: 1, Cute: .8, Stiff: -1.1, Sophisticated: -.3 }, like: { 'Sans/Rounded': 1, 'Theme/Blobby': .9, 'Script/Informal': .2 }, avoid: ['Theme/Blackletter', 'Theme/Distressed', 'Serif/Didone', 'Script/Formal'], cat: { Display: .5, Handwriting: .5 } },
  { say: 'health', words: 'health\\w*|medical|clinic|hospital|doctors?|dentist\\w*|pharma\\w*|therap\\w*|care|nurs(?:e|ing)|mental',
    feel: { Calm: 1.1, Competent: .9, Sincere: .5, Awkward: -1.1, Rugged: -.8, Loud: -.7 }, like: { 'Sans/Humanist': 1, 'Sans/Rounded': .4, 'Sans/Neo Grotesque': .5 }, avoid: ['Theme/', 'Script/', 'Slab/'], cat: { 'Sans Serif': .9 } },
  { say: 'wellness', words: 'wellness|wellbeing|yoga|meditat\\w*|spa|retreat|holistic|breath\\w*|sleep',
    feel: { Calm: 1.3, Sincere: .8, Sophisticated: .4, Stiff: -.8, Loud: -1.1, Rugged: -.8 }, like: { 'Serif/Old Style Garalde': .7, 'Serif/Humanist Venetian': .7, 'Sans/Humanist': .7, 'Sans/Geometric': .4, 'Serif/Modern': .4 }, avoid: ['Theme/', 'Slab/', 'Serif/Fat Face'], cat: { Serif: .4, 'Sans Serif': .3 } },
  { say: 'sport', bold: true, words: 'sports?|football|soccer|basketball|running|runners?|gym|fitness|athlet\\w*|racing|cycling|boxing|training|marathon|workout',
    feel: { Active: 1.1, Loud: 1, Rugged: .5, Excited: .5, Fancy: -1, Cute: -.8 }, like: { 'Sans/Grotesque': .9, 'Sans/Superellipse': .8, 'Slab/': .3 }, avoid: ['Script/', 'Serif/'], cat: { 'Sans Serif': .6, Display: .5 } },
  { say: 'outdoors', bold: true, words: 'outdoors?|camp\\w*|hik\\w*|mountain\\w*|adventure|expedition|trail|climb\\w*|surf\\w*|ocean|national park|workwear|hardware store|power tools|garage|motor\\w*|barber\\w*',
    feel: { Rugged: 1.2, Vintage: .6, Sincere: .3, Cute: -.8, Fancy: -.7 }, like: { 'Slab/': .8, 'Theme/Woodtype': .5, 'Sans/Grotesque': .5, 'Theme/Stencil': .2 }, avoid: ['Script/Formal', 'Theme/Blobby', 'Serif/Didone'], cat: { Display: .5, 'Sans Serif': .3 } },
  { say: 'games', mood: 'tech', bold: true, words: '(?:video ?|board ?|mobile )?gam(?:e|es|ing|ers?)|arcade|esports|console|pixel\\w*|8[- ]bit',
    feel: { Futuristic: .8, Active: .7, Playful: .5, Excited: .5, Business: -.6 }, like: { 'Theme/Pixel': .7, 'Theme/Techno': .9, 'Sans/Superellipse': .6 }, avoid: ['Script/Formal', 'Serif/'], cat: { Display: .7 } },
  { say: 'music', bold: true, words: 'music\\w*|band|album|festival|concert|record label|records|dj|club|nightlife|vinyl|gig|radio|podcast',
    feel: { Loud: .9, Artistic: .7, Active: .5, Innovative: .6, Business: -.6 }, like: { 'Sans/Grotesque': .7, 'Serif/Fat Face': .5, 'Theme/Inline': .2 }, avoid: ['Script/Formal'], cat: { Display: .8, 'Sans Serif': .3 } },
  { say: 'film', words: 'film\\w*|movies?|cinema\\w*|theat(?:re|er)|documentary|photograph\\w*',
    feel: { Sophisticated: .5, Loud: .4, Vintage: .4, Artistic: .4, Childlike: -.8 }, like: { 'Sans/Grotesque': .7, 'Sans/Geometric': .5, 'Serif/Didone': .5, 'Serif/Modern': .5 }, avoid: ['Sans/Rounded', 'Theme/Blobby', 'Script/Informal'], cat: { 'Sans Serif': .4, Serif: .3 } },
  { say: 'weddings', mood: 'luxury', words: 'wedding\\w*|bridal|brides?|engagement|anniversary|florists?|flowers?|invitations?',
    feel: { Fancy: 1.2, Sophisticated: .9, Sincere: .7, Rugged: -1.3, Stiff: -.9 }, like: { 'Script/Formal': 1.2, 'Serif/Old Style Garalde': .6, 'Serif/Didone': .6, 'Serif/Humanist Venetian': .4 }, avoid: ['Slab/', 'Theme/', 'Sans/Superellipse'], cat: { Handwriting: .7, Serif: .5 } },
  { say: 'learning', words: 'universit\\w*|academ\\w*|education\\w*|research|science|scientific|college|course|learning|students?|lab|laboratory',
    feel: { Competent: 1.1, Business: .6, Calm: .5, Sincere: .3, Awkward: -1, Childlike: -.4 }, like: { 'Serif/Transitional': .9, 'Sans/Humanist': .7, 'Serif/Old Style Garalde': .5, 'Slab/Geometric': .3 }, avoid: ['Theme/', 'Script/'], cat: { Serif: .5, 'Sans Serif': .4 } },
  { say: 'charity', words: 'charit\\w*|non[- ]?profit|ngo|foundation|community|volunteer\\w*|campaign|activis\\w*',
    feel: { Sincere: 1, Competent: .5, Happy: .4, Fancy: -.7, Stiff: -.7 }, like: { 'Sans/Humanist': .9, 'Slab/Humanist': .5, 'Sans/Grotesque': .4 }, avoid: ['Theme/', 'Script/Formal'], cat: { 'Sans Serif': .6 } },
  { say: 'travel', words: 'travel\\w*|hotel\\w*|resort|tourism|airline|holidays?|vacation|journey|hostel|real estate|property|estate agents?',
    feel: { Calm: .6, Sophisticated: .5, Sincere: .4, Rugged: -.4, Awkward: -.7 }, like: { 'Sans/Geometric': .7, 'Serif/Old Style Garalde': .5, 'Serif/Modern': .5, 'Sans/Humanist': .5 }, avoid: ['Theme/Techno', 'Theme/Distressed', 'Theme/Blackletter'], cat: { Serif: .3, 'Sans Serif': .4 } },
];

/** What each of the app's moods asks for, when one is chosen outright. */
export const MOOD_CONCEPTS = {
  editorial: { ...SUBJECTS.find((c) => c.say === 'reading'), say: 'editorial' },
  tech: { ...SUBJECTS.find((c) => c.say === 'software'), say: 'tech' },
  playful: TONES.find((c) => c.say === 'playful'),
  luxury: TONES.find((c) => c.say === 'luxurious'),
  retro: TONES.find((c) => c.say === 'retro'),
};

/** What the surface asks for, whatever the brief says. */
export const PROJECT_CONCEPTS = {
  website: null,
  product: { say: 'product', feel: { Competent: 1, Business: .8, Calm: .7, Awkward: -1, Fancy: -.8 }, like: { 'Sans/Neo Grotesque': 1, 'Sans/Humanist': .6, 'Sans/Geometric': .7, 'Sans/Grotesque': .6 }, avoid: ['Script/', 'Theme/'], cat: { 'Sans Serif': 1.6 } },
  editorial: { say: 'editorial', feel: { Sincere: .6, Competent: .6 }, like: { 'Serif/Scotch': 1, 'Serif/Transitional': .9, 'Serif/Old Style Garalde': .9, 'Serif/Didone': .7, 'Serif/Modern': .6 }, avoid: ['Theme/Pixel', 'Theme/Blobby'], cat: { Serif: 1.4 } },
  brand: { say: 'brand', feel: { Innovative: .6, Sophisticated: .4, Loud: .3, Awkward: -.6 }, like: { 'Sans/Glyphic': .5, 'Sans/Grotesque': .5, 'Serif/Fat Face': .6, 'Serif/Modern': .6, 'Serif/Didone': .5 }, cat: { Display: .2 } },
};
