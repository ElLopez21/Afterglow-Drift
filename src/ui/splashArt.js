/**
 * The riders' splash art, drawn as layered SVG so every part can move on its own.
 *
 * Groups with a `data-part` are animated by splash.js:
 *   back, body, head, strand, extra   sway and lag behind each other
 *   lids                              slide down to blink
 *   shut, open                        the two mouths
 * One entry per rider, in the same order as RIDERS in config.js.
 */

const shape = (d, fill, line, width = 7, more = '') =>
  `<path d="${d}" fill="${fill}" stroke="${line}" stroke-width="${width}" ${more}/>`;
const flat = (d, fill, more = '') => `<path d="${d}" fill="${fill}" ${more}/>`;
const stroke = (d, line, width = 5, more = '') =>
  `<path d="${d}" fill="none" stroke="${line}" stroke-width="${width}" ${more}/>`;
const part = (name, x, y, content) => `<g data-part="${name}" data-pivot="${x} ${y}">${content}</g>`;
const mirror = (content) => `<g transform="translate(600 0) scale(-1 1)">${content}</g>`;

const FACE = 'M172 300C170 392 226 452 300 458C374 452 430 392 428 300C426 196 174 196 172 300Z';

/** One big eye, drawn on the left of the face. The right one is mirrored, but its shine is not. */
function eyes({ id, iris, deep, glow, line, skin, pupil, lash, lid = 0 }) {
  const white =
    'M190 338C192 300 216 284 240 286C264 288 276 312 274 342C270 372 252 384 230 382C208 380 192 364 190 338Z';
  const one = (shineX) => `
    <clipPath id="${id}${shineX}"><path d="${white}"/></clipPath>
    ${flat(white, '#fff')}
    <g clip-path="url(#${id}${shineX})">
      <path d="M180 280H284V312C250 300 214 302 180 326Z" fill="${deep}" opacity=".22"/>
      <ellipse cx="236" cy="338" rx="31" ry="41" fill="${deep}"/>
      <ellipse cx="236" cy="346" rx="25" ry="32" fill="${iris}"/>
      <ellipse cx="236" cy="362" rx="17" ry="14" fill="${glow}"/>
      ${pupil}
      <ellipse cx="${shineX}" cy="318" rx="10" ry="12" fill="#fff"/>
      <circle cx="${472 - shineX}" cy="364" r="5" fill="#fff"/>
      <g data-part="lids" data-rest="${lid}"><rect x="176" y="176" width="112" height="106" fill="${skin}" stroke="${line}" stroke-width="8"/></g>
    </g>
    ${lash}`;
  return one(226) + mirror(one(246));
}

const softLash = (line) =>
  flat(
    'M180 334C184 296 214 274 242 277C266 280 280 300 281 326C272 304 258 294 240 293C216 292 200 306 194 330L172 322Z',
    line,
  ) + stroke('M210 386C222 392 240 392 252 387', line, 4);
const sharpLash = (line) =>
  flat(
    'M166 300L188 306C204 282 226 274 246 278C268 284 280 302 282 330C272 308 258 296 240 294C216 292 200 308 194 336L172 330L184 320Z',
    line,
  ) + stroke('M206 384C220 392 240 393 254 386', line, 4);

const mouths = (shut, open) => `<g data-part="shut">${shut}</g><g data-part="open" style="display:none">${open}</g>`;

/* ---------- Marea: manta hood, sea-green hair, very sure of herself ---------- */
function marea() {
  const line = '#0c1a3a';
  const hair = '#35d6c1';
  const dark = '#1a93a6';
  const pale = '#a9fff0';
  const hood = '#27407f';
  const hoodDark = '#182858';
  const coral = '#ff7a6b';
  const skin = '#ffe9dc';
  const tail =
    shape(
      'M168 380C96 392 44 452 58 528C68 580 118 600 146 572C166 550 150 520 128 528C142 552 104 556 100 516C98 470 142 452 186 456Z',
      hair,
      line,
    ) +
    flat(
      'M80 520C82 566 116 580 136 566C116 566 98 552 96 516C94 474 130 452 176 450L178 432C124 434 80 462 80 520Z',
      dark,
    ) +
    stroke('M154 404C110 416 78 452 74 496', pale, 6);
  const sleeve =
    shape('M232 520C186 528 150 566 128 628C112 660 118 690 140 700H232Z', hood, line) +
    shape('M150 572C112 566 78 584 60 616C92 612 116 622 128 640Z', coral, line, 6);
  return {
    line,
    body: `
      ${sleeve}${mirror(sleeve)}
      ${shape('M222 700C220 600 232 526 268 496H332C368 526 380 600 378 700Z', hoodDark, line)}
      ${flat('M250 700C250 640 262 600 300 588C338 600 350 640 350 700Z', '#f3f8ff')}
      ${stroke('M262 640H338M256 672H344', '#9db7e8', 5)}
      ${shape('M268 494L214 536C234 566 268 578 300 584C332 578 366 566 386 536L332 494L300 530Z', '#f3f8ff', line)}
      ${stroke('M232 540C254 556 276 564 300 568C324 564 346 556 368 540', hood, 5)}
      ${shape('M300 572C272 548 244 552 240 574C240 598 272 600 300 584C328 600 360 598 360 574C356 552 328 548 300 572Z', coral, line, 6)}
      ${shape('M286 590L268 640L300 622L332 640L314 590Z', coral, line, 6)}
      <circle cx="300" cy="578" r="12" fill="#ffd84d" stroke="${line}" stroke-width="5"/>`,
    back: tail + mirror(tail),
    head: `
      ${shape('M126 372C96 250 130 128 214 96C268 76 332 76 386 96C470 128 504 250 474 372C440 440 160 440 126 372Z', hoodDark, line)}
      ${flat('M170 330C160 200 220 130 300 130C380 130 440 200 430 330Z', dark)}
      ${shape(FACE, skin, line)}
      ${flat('M178 270C200 330 240 296 262 300C300 320 350 296 372 300C400 330 420 300 424 268C400 190 200 190 178 270Z', '#f2bfae')}
      <ellipse cx="204" cy="396" rx="20" ry="9" fill="#ff9d92" opacity=".75"/><ellipse cx="396" cy="396" rx="20" ry="9" fill="#ff9d92" opacity=".75"/>
      ${eyes({
        id: 'marea',
        iris: '#ffb62e',
        deep: '#a8470f',
        glow: '#ffe98a',
        line,
        skin,
        lash: sharpLash(line),
        pupil: `<path d="M236 326C246 340 252 346 252 354C252 364 245 370 236 370C227 370 220 364 220 354C220 346 226 340 236 326Z" fill="${line}"/>`,
      })}
      ${stroke('M204 262C220 250 244 250 260 260', line, 7)}${stroke('M344 252C360 240 384 242 398 256', line, 7)}
      ${stroke('M297 392L303 392', '#c98472', 5)}
      ${mouths(
        stroke('M272 416C288 430 314 430 334 410', line, 6) +
          flat('M316 423L322 434L329 418Z', '#fff', `stroke="${line}" stroke-width="3"`),
        shape('M268 408C288 416 316 416 336 404C338 432 320 446 302 446C284 446 270 432 268 408Z', '#8e2440', line, 6) +
          flat('M284 436C294 426 312 426 322 434C314 442 292 444 284 436Z', coral) +
          flat('M314 414L321 427L329 409Z', '#fff'),
      )}
      ${shape('M166 330C156 230 206 158 292 152C272 186 266 214 272 250C250 236 238 222 234 204C222 232 210 256 214 288C200 276 196 264 196 254C184 276 180 300 182 344C186 372 180 392 164 408C158 384 158 356 166 330Z', hair, line)}
      ${shape('M434 330C444 226 388 154 288 152C300 196 324 228 366 254C362 238 360 226 362 214C378 246 398 262 404 292C408 280 408 270 406 260C420 286 422 310 418 344C414 372 420 392 436 408C442 384 442 356 434 330Z', hair, line)}
      ${flat('M182 318C176 250 206 190 262 168C232 196 214 226 206 262C196 262 186 280 182 318Z', dark, 'opacity=".55"')}
      ${stroke('M322 176C356 190 388 214 402 244', pale, 9)}${stroke('M222 196C234 184 246 176 258 172', pale, 9)}
      ${shape('M118 330C104 214 150 118 236 92C278 80 322 80 364 92C450 118 496 214 482 330C478 342 462 342 458 330C450 212 392 152 300 150C208 152 150 212 142 330C138 342 122 342 118 330Z', hood, line)}
      ${stroke('M142 250C152 178 196 128 252 112', '#5f86dd', 9)}
      <circle cx="196" cy="154" r="8" fill="${pale}"/><circle cx="222" cy="136" r="5" fill="${pale}"/>
      <circle cx="404" cy="154" r="8" fill="${pale}"/><circle cx="378" cy="136" r="5" fill="${pale}"/>`,
    extra: part(
      'extra',
      300,
      120,
      shape('M206 108C170 92 150 58 158 14C190 22 236 52 250 96Z', hood, line) +
        flat('M208 92C186 78 174 58 174 36C196 48 218 66 226 90Z', coral) +
        shape('M394 108C430 92 450 58 442 14C410 22 364 52 350 96Z', hood, line) +
        flat('M392 92C414 78 426 58 426 36C404 48 382 66 374 90Z', coral),
    ),
    strandInFront: true,
    strand: shape(
      'M280 112C262 60 292 8 352 14C324 26 312 42 316 60C328 52 340 52 348 56C326 66 314 84 314 112C304 118 290 118 280 112Z',
      hair,
      line,
      6,
    ),
  };
}

/* ---------- Miri: moth wings, feather antennae, never quite awake ---------- */
function miri() {
  const line = '#3b1d2b';
  const hair = '#ffdca8';
  const dark = '#e7a273';
  const pale = '#fff6e0';
  const wingColor = '#d9774f';
  const cream = '#fff3e2';
  const skin = '#fff0e6';
  const wing =
    shape(
      'M250 520C170 470 60 420 10 330C-6 420 10 510 70 560C46 590 60 650 110 670C170 680 230 620 262 560Z',
      wingColor,
      line,
    ) +
    flat('M236 520C170 486 90 446 38 384C40 440 60 500 104 540C160 550 210 540 236 520Z', '#f6b26b') +
    `<circle cx="104" cy="488" r="30" fill="${cream}" stroke="${line}" stroke-width="6"/><circle cx="108" cy="488" r="15" fill="#5fd0c5"/><circle cx="112" cy="486" r="7" fill="${line}"/>` +
    stroke('M86 588C130 606 180 588 226 560', cream, 7);
  const feather = (() => {
    let barbs = '';
    for (let i = 0; i < 8; i++) {
      const k = i / 7;
      const x = 222 - 118 * k ** 1.1;
      const y = 142 - 128 * k ** 0.75;
      const size = 34 * Math.sin((0.2 + k * 0.72) * Math.PI) + 8;
      barbs += `M${x.toFixed(0)} ${y.toFixed(0)}l${(-size).toFixed(0)} ${(size * 0.35).toFixed(0)}M${x.toFixed(0)} ${y.toFixed(0)}l${(size * 0.35).toFixed(0)} ${(-size).toFixed(0)}`;
    }
    const stem = 'M224 150C206 96 170 42 104 14';
    return stroke(barbs, line, 17) + stroke(stem, line, 18) + stroke(barbs, dark, 7) + stroke(stem, cream, 7);
  })();
  const sleeve =
    shape('M236 540C196 548 170 590 176 640C182 676 240 690 284 672C300 660 296 620 280 606Z', cream, line) +
    flat('M192 640C200 662 240 672 276 658C282 650 280 640 276 632C250 648 214 652 192 640Z', '#e9c3ae') +
    stroke('M196 610C222 624 252 622 276 610', wingColor, 6);
  let fluff = 'M176 520';
  for (const [x, y] of [
    [168, 560],
    [204, 584],
    [246, 598],
    [300, 604],
    [354, 598],
    [396, 584],
    [432, 560],
    [424, 520],
    [396, 486],
    [340, 470],
    [260, 470],
    [204, 486],
    [176, 520],
  ]) {
    fluff += `S${x + (x < 300 ? -14 : 14)} ${y + (y > 530 ? 16 : -12)} ${x} ${y}`;
  }
  return {
    line,
    back: wing + mirror(wing),
    body: `
      ${shape('M216 700C214 610 236 540 268 510H332C364 540 386 610 384 700Z', '#a9474f', line)}
      ${stroke('M300 590V700', '#ffd98a', 6)}
      <circle cx="318" cy="636" r="7" fill="#ffd98a"/><circle cx="318" cy="668" r="7" fill="#ffd98a"/>
      ${sleeve}${mirror(sleeve)}
      ${shape(fluff + 'Z', cream, line)}
      ${stroke('M206 548L222 562M246 566L256 582M300 570V588M354 566L344 582M394 548L378 562', '#e0b49c', 6)}`,
    head: `
      ${shape('M118 356C96 214 172 120 300 120C428 120 504 214 482 356C500 410 474 462 424 470C440 450 440 436 434 424H166C160 436 160 450 176 470C126 462 100 410 118 356Z', dark, line)}
      ${shape(FACE, skin, line)}
      ${flat('M178 268C210 316 250 300 300 312C350 300 390 316 424 268C400 190 200 190 178 268Z', '#f6c3b2')}
      <ellipse cx="206" cy="398" rx="25" ry="11" fill="#ff9c9c" opacity=".7"/><ellipse cx="394" cy="398" rx="25" ry="11" fill="#ff9c9c" opacity=".7"/>
      ${eyes({
        id: 'miri',
        iris: '#4cbfb8',
        deep: '#1d5a70',
        glow: '#b9fff0',
        line,
        skin,
        lash: softLash(line),
        lid: 34,
        pupil: `<path d="M242 326C224 328 216 342 218 354C220 368 236 374 250 366C238 364 232 356 232 346C232 338 236 330 242 326Z" fill="#fff3b8"/>`,
      })}
      ${stroke('M206 266C222 256 240 256 252 262', dark, 6)}${stroke('M348 262C360 256 378 256 394 266', dark, 6)}
      ${mouths(
        stroke('M280 414C286 424 296 424 300 414C304 424 314 424 320 414', line, 6),
        shape(
          'M300 398C320 398 326 412 324 426C322 440 312 446 300 446C288 446 278 440 276 426C274 412 280 398 300 398Z',
          '#8f3346',
          line,
          6,
        ) + flat('M284 432C292 424 308 424 316 432C312 440 288 440 284 432Z', '#ff9b94'),
      )}
      ${shape('M156 352C136 226 196 134 300 132C404 134 464 226 444 352C446 392 436 416 414 428C424 392 420 356 410 318C398 316 388 306 382 288C376 306 366 314 350 316C338 312 330 302 326 286C320 304 312 312 298 314C284 312 276 302 272 286C266 304 256 314 242 316C228 312 220 304 216 288C210 306 202 316 190 318C180 356 176 392 186 428C164 416 154 392 156 352Z', hair, line)}
      ${flat('M170 344C160 250 200 172 270 152C222 188 198 236 192 300C180 304 172 322 170 344Z', dark, 'opacity=".5"')}
      ${flat('M430 344C440 250 400 172 330 152C378 188 402 236 408 300C420 304 428 322 430 344Z', dark, 'opacity=".5"')}
      ${stroke('M218 216C262 188 338 188 382 216', pale, 13, 'stroke-dasharray="58 14 90 14"')}
      ${stroke('M272 286C270 262 274 240 282 224M326 286C328 262 324 240 316 224', dark, 5)}`,
    extra: part('extra', 300, 150, feather + mirror(feather)),
    strand: shape(
      'M286 142C262 118 266 84 296 76C322 72 338 92 326 108C318 116 304 110 308 100C292 104 292 124 314 142Z',
      hair,
      line,
      6,
    ),
  };
}

/* ---------- Pinn: hair like a pincushion, and a grin that means trouble ---------- */
function pinn() {
  const line = '#2a0716';
  const hair = '#ff3f5e';
  const dark = '#b3123f';
  const pale = '#ffb3b0';
  const steel = '#e9f2ff';
  const skin = '#ffe6d8';
  const jacket = '#2b2238';
  const gold = '#ffd23d';
  const needle = (x1, y1, x2, y2, w) => {
    const a = Math.atan2(y2 - y1, x2 - x1);
    const px = -Math.sin(a) * w;
    const py = Math.cos(a) * w;
    const f = (n) => n.toFixed(1);
    const ex = x1 + Math.cos(a) * w * 2.6;
    const ey = y1 + Math.sin(a) * w * 2.6;
    return (
      shape(
        `M${f(x1 + px)} ${f(y1 + py)}Q${f(x1 - Math.cos(a) * w * 1.6)} ${f(y1 - Math.sin(a) * w * 1.6)} ${f(x1 - px)} ${f(y1 - py)}L${x2} ${y2}Z`,
        steel,
        line,
        6,
      ) +
      `<ellipse cx="${f(ex)}" cy="${f(ey)}" rx="${f(w * 1.5)}" ry="${f(w * 0.42)}" transform="rotate(${f((a * 180) / Math.PI)} ${f(ex)} ${f(ey)})" fill="${line}"/>`
    );
  };
  return {
    line,
    back: `
      ${shape('M390 190C450 120 530 110 590 150C556 156 536 168 526 184C560 190 584 214 592 250C564 234 540 232 522 238C546 266 552 300 540 338C520 306 494 288 464 284C440 262 408 226 390 190Z', hair, line)}
      ${flat('M412 200C450 172 492 172 520 200C540 226 536 268 536 310C516 290 490 276 468 272C444 252 424 226 412 200Z', dark)}`,
    body: `
      ${shape('M210 700C206 610 226 536 266 502H334C374 536 394 610 390 700Z', jacket, line)}
      ${flat('M256 700C258 620 270 560 300 540C330 560 342 620 344 700Z', '#fff')}
      ${stroke('M280 596L320 616M320 596L280 616M278 640L322 662M322 640L278 662', hair, 6)}
      ${shape('M266 500L206 520L240 604L292 560Z', dark, line)}${shape('M334 500L394 520L360 604L308 560Z', dark, line)}
      ${shape('M212 540C166 548 134 590 130 650L128 700H214L232 620Z', jacket, line)}${stroke('M138 640L214 654M134 668L210 680', hair, 8)}
      ${needle(486, 690, 536, 336, 14)}
      ${stroke('M487 662C440 700 560 610 566 560C572 520 610 540 600 590', gold, 6)}
      ${shape('M386 536C440 548 476 560 502 540C530 530 548 556 538 582C520 622 450 640 386 624Z', jacket, line)}
      ${shape('M478 536C482 512 520 506 536 526C552 548 544 584 518 590C492 592 474 564 478 536Z', skin, line, 6)}
      ${stroke('M494 528L532 538M492 546L536 556M496 566L530 574', line, 4)}
      ${stroke('M456 552L466 610', hair, 8)}`,
    head: `
      ${shape('M150 420C124 330 122 200 190 146C250 100 350 100 410 146C478 200 476 330 450 420L424 380H176Z', dark, line)}
      ${shape(FACE, skin, line)}
      ${flat('M178 268C200 320 240 280 268 310C300 270 340 300 372 296C400 320 420 300 424 262C400 190 200 190 178 268Z', '#f4b7a4')}
      ${eyes({
        id: 'pinn',
        iris: '#7be04a',
        deep: '#1c6a45',
        glow: '#e9ff8a',
        line,
        skin,
        lash: sharpLash(line),
        pupil: `<path d="M236 318L242 340L260 346L242 352L236 374L230 352L212 346L230 340Z" fill="${line}"/>`,
      })}
      ${stroke('M202 258L262 274', line, 9)}${stroke('M338 274L398 252', line, 9)}
      <g transform="rotate(-14 396 402)"><rect x="372" y="394" width="48" height="17" rx="8" fill="${gold}" stroke="${line}" stroke-width="4"/><path d="M389 396V409M403 396V409" stroke="${line}" stroke-width="3"/></g>
      ${stroke('M192 396L200 408M206 394L214 406', '#ff8d84', 5)}
      ${stroke('M299 390L304 392', '#c4745f', 5)}
      ${mouths(
        shape('M258 408C284 418 318 418 346 402C340 428 322 436 302 436C280 436 264 426 258 408Z', '#fff', line, 6) +
          stroke('M280 416L282 432M302 418V435M324 413L322 431', line, 3),
        shape('M252 404C284 416 320 416 352 398C352 436 328 454 304 454C276 454 254 434 252 404Z', '#7d0f2d', line, 6) +
          flat('M260 409C288 418 318 417 345 404L340 418C318 428 286 428 264 420Z', '#fff') +
          flat('M326 412L334 432L343 406Z', '#fff') +
          flat('M280 444C292 432 314 432 326 444C314 452 292 452 280 444Z', '#ff7480'),
      )}
      ${shape('M160 372C130 300 128 214 176 160L150 158C176 134 206 126 226 130L214 104C246 108 266 118 276 130C346 112 410 140 440 196C462 246 464 310 446 372C436 350 428 330 422 300L410 324C404 290 392 262 374 240L372 284C348 262 332 240 326 214C316 254 296 284 264 312C268 290 268 274 264 258C250 284 230 302 204 312C208 300 208 290 206 280C184 306 168 334 160 372Z', hair, line)}
      ${flat('M166 330C152 250 172 184 226 156C196 196 186 244 194 282C182 294 172 310 166 330Z', dark, 'opacity=".55"')}
      ${flat('M326 214C322 190 326 166 336 142L356 146C346 172 346 204 372 284C348 262 332 240 326 214Z', '#fff4ee')}
      ${stroke('M326 214C322 190 326 166 336 142M372 284C346 204 346 172 356 146', line, 5)}
      ${stroke('M392 176C414 194 426 216 432 242', pale, 9)}${stroke('M238 176C252 164 268 156 286 154', pale, 9)}`,
    extra: part(
      'extra',
      400,
      180,
      needle(494, 88, 344, 258, 12) +
        `<circle cx="410" cy="184" r="24" fill="${gold}" stroke="${line}" stroke-width="7"/><path d="M392 178C404 170 418 170 430 178M390 190C404 182 418 182 432 190" stroke="${line}" stroke-width="4" fill="none"/>`,
    ),
    strand: shape('M262 132C240 96 252 52 214 22C262 26 296 60 292 96L316 74C318 100 308 122 294 136Z', hair, line, 6),
  };
}

const wrap = ({ back, body, head, extra, strand, strandInFront }) => {
  const loose = part('strand', 300, 130, strand);
  const neck = flat('M266 430H334V560H266Z', '#f0b9a6', 'stroke="#2a1020" stroke-width="7"');
  return `
  <svg viewBox="-30 -20 660 668" aria-hidden="true" stroke-linejoin="round" stroke-linecap="round">
    ${part('back', 300, 540, back)}
    ${part('body', 300, 660, `<g transform="translate(0 -44)">${neck}${body}</g>`)}
    ${part('head', 300, 470, extra + (strandInFront ? '' : loose) + head + (strandInFront ? loose : ''))}
  </svg>`;
};

export const SPLASH_ART = [marea, miri, pinn].map((draw) => wrap(draw()));
