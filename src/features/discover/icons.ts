// Line icons in the style of the design reference (24 × 24, 1.8 stroke). `currentColor` is replaced with the
// colour at render time: icon(calendarSvg, colors.muted).
export const icon = (svg: string, color: string) => svg.replaceAll('currentColor', color);

const wrap = (body: string) =>
  `<svg width="24" height="24" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">${body}</svg>`;
const st =
  'stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"';

export const calendarSvg = wrap(
  `<rect x="4" y="5.5" width="16" height="14.5" rx="2.5" ${st}/><path d="M4 10h16M8.5 3.5v4M15.5 3.5v4" ${st}/>`,
);
export const pinSvg = wrap(
  `<path d="M12 21s-6.5-5.6-6.5-11a6.5 6.5 0 0 1 13 0c0 5.4-6.5 11-6.5 11Z" ${st}/><circle cx="12" cy="10" r="2.4" ${st}/>`,
);
export const usersSvg = wrap(
  `<circle cx="9" cy="8.5" r="3.2" ${st}/><path d="M3.5 19c.6-3.1 2.8-4.8 5.5-4.8s4.9 1.7 5.5 4.8" ${st}/><path d="M15.5 5.6a3.2 3.2 0 0 1 0 5.8M17.3 14.4c1.7.6 2.9 2.1 3.2 4.6" ${st}/>`,
);
export const clockSvg = wrap(
  `<circle cx="12" cy="12" r="8.5" ${st}/><path d="M12 7.5V12l3 2" ${st}/>`,
);
export const searchSvg = wrap(
  `<circle cx="11" cy="11" r="6.5" ${st}/><path d="m20 20-4.2-4.2" ${st}/>`,
);
export const closeSvg = wrap(`<path d="M6 6l12 12M18 6 6 18" ${st}/>`);
export const bulbSvg = wrap(
  `<path d="M9 18h6M10 21h4M12 3a6 6 0 0 0-3.6 10.8c.7.5 1.1 1.3 1.1 2.2h5c0-.9.4-1.7 1.1-2.2A6 6 0 0 0 12 3Z" ${st}/>`,
);
export const chevronSvg = wrap(`<path d="m9 6 6 6-6 6" ${st}/>`);
export const checkSvg = wrap(`<path d="m6 12.5 4 4 8-9" ${st}/>`);
export const hourglassSvg = wrap(
  `<path d="M7 3.5h10M7 20.5h10M8 3.5c0 4 8 5 8 8.5s-8 4.5-8 8.5M16 3.5c0 4-8 5-8 8.5s8 4.5 8 8.5" ${st}/>`,
);
