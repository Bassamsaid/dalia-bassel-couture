'use strict';
/* Dalia Bassel Couture — single-page app (vanilla JS). Website + installable PWA. */

/* ---------- tiny helpers ---------- */
const $ = (s, r = document) => r.querySelector(s);
const root = () => $('#root');
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
// A value going into code inside an onclick="…": a quoted JS string, then made
// safe for the attribute. esc() alone is not enough there — the browser turns
// &#39; back into a quote before the code runs, so a name like O'Neil (or worse)
// could break out of the string.
const jsq = (s) => esc(JSON.stringify(String(s ?? '')));
/* ---------- the one icon set ----------
   Thin line icons on a 24 grid, stroke 1.5, drawn in currentColor so they take
   the colour of the text around them, in light and dark alike. They replace the
   coloured emoji the screens used to carry. ic(name, size, cls) gives the inline
   <svg>; glyph(v, size) is for the icon slots that may also hold initials or a
   ready piece of HTML (an icon name draws the icon, anything else is shown as
   it was). Emoji stay only inside what people write themselves (chat, feed). */
const ICONS = {
  dress: '<path d="M9 2v3.2c0 1.2-.4 2.4-1 3.8L4 21h16L16 9c-.6-1.4-1-2.6-1-3.8V2"/><path d="M8 9h8"/><path d="M9 2c1 1.2 2 1.8 3 1.8S14 3.2 15 2"/>',
  'graduation-cap': '<path d="M21.42 10.922a1 1 0 0 0-.019-1.838L12.83 5.18a2 2 0 0 0-1.66 0L2.6 9.08a1 1 0 0 0 0 1.832l8.57 3.908a2 2 0 0 0 1.66 0z"/><path d="M22 10v6"/><path d="M6 12.5V16a6 3 0 0 0 12 0v-3.5"/>',
  book: '<path d="M12 7v14"/><path d="M3 18a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1h5a4 4 0 0 1 4 4 4 4 0 0 1 4-4h5a1 1 0 0 1 1 1v13a1 1 0 0 1-1 1h-6a3 3 0 0 0-3 3 3 3 0 0 0-3-3z"/>',
  users: '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/>',
  user: '<path d="M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/>',
  briefcase: '<path d="M16 20V4a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v16"/><rect width="20" height="14" x="2" y="6" rx="2"/>',
  'line-chart': '<path d="M3 3v16a2 2 0 0 0 2 2h16"/><path d="m19 9-5 5-4-4-3 3"/>',
  'bar-chart': '<path d="M3 3v16a2 2 0 0 0 2 2h16"/><path d="M18 17V9"/><path d="M13 17V5"/><path d="M8 17v-3"/>',
  receipt: '<path d="M4 2v20l2-1 2 1 2-1 2 1 2-1 2 1 2-1 2 1V2l-2 1-2-1-2 1-2-1-2 1-2-1-2 1Z"/><path d="M8 8h8"/><path d="M8 12h8"/><path d="M8 16h5"/>',
  bag: '<path d="M6 2 3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4Z"/><path d="M3 6h18"/><path d="M16 10a4 4 0 0 1-8 0"/>',
  sparkles: '<path d="M9.937 15.5A2 2 0 0 0 8.5 14.063l-6.135-1.582a.5.5 0 0 1 0-.962L8.5 9.936A2 2 0 0 0 9.937 8.5l1.582-6.135a.5.5 0 0 1 .963 0L14.063 8.5A2 2 0 0 0 15.5 9.937l6.135 1.581a.5.5 0 0 1 0 .964L15.5 14.063a2 2 0 0 0-1.437 1.437l-1.582 6.135a.5.5 0 0 1-.963 0z"/><path d="M20 3v4"/><path d="M22 5h-4"/>',
  'message-circle': '<path d="M7.9 20A9 9 0 1 0 4 16.1L2 22Z"/>',
  settings: '<path d="M12.22 2h-.44a2 2 0 0 0-2 2v.18a2 2 0 0 1-1 1.73l-.43.25a2 2 0 0 1-2 0l-.15-.08a2 2 0 0 0-2.73.73l-.22.38a2 2 0 0 0 .73 2.73l.15.1a2 2 0 0 1 1 1.72v.51a2 2 0 0 1-1 1.74l-.15.09a2 2 0 0 0-.73 2.73l.22.38a2 2 0 0 0 2.73.73l.15-.08a2 2 0 0 1 2 0l.43.25a2 2 0 0 1 1 1.73V20a2 2 0 0 0 2 2h.44a2 2 0 0 0 2-2v-.18a2 2 0 0 1 1-1.73l.43-.25a2 2 0 0 1 2 0l.15.08a2 2 0 0 0 2.73-.73l.22-.39a2 2 0 0 0-.73-2.73l-.15-.08a2 2 0 0 1-1-1.74v-.5a2 2 0 0 1 1-1.74l.15-.09a2 2 0 0 0 .73-2.73l-.22-.38a2 2 0 0 0-2.73-.73l-.15.08a2 2 0 0 1-2 0l-.43-.25a2 2 0 0 1-1-1.73V4a2 2 0 0 0-2-2z"/><circle cx="12" cy="12" r="3"/>',
  clock: '<circle cx="12" cy="12" r="10"/><path d="M12 6v6l4 2"/>',
  hourglass: '<path d="M5 22h14"/><path d="M5 2h14"/><path d="M17 22v-4.172a2 2 0 0 0-.586-1.414L12 12l-4.414 4.414A2 2 0 0 0 7 17.828V22"/><path d="M7 2v4.172a2 2 0 0 0 .586 1.414L12 12l4.414-4.414A2 2 0 0 0 17 6.172V2"/>',
  'grid-2x2': '<rect width="18" height="18" x="3" y="3" rx="2"/><path d="M3 12h18"/><path d="M12 3v18"/>',
  bell: '<path d="M10.268 21a2 2 0 0 0 3.464 0"/><path d="M3.262 15.326A1 1 0 0 0 4 17h16a1 1 0 0 0 .74-1.673C19.41 13.956 18 12.499 18 8A6 6 0 0 0 6 8c0 4.499-1.411 5.956-2.738 7.326"/>',
  'credit-card': '<rect width="20" height="14" x="2" y="5" rx="2"/><path d="M2 10h20"/>',
  ruler: '<path d="M21.3 15.3a2.4 2.4 0 0 1 0 3.4l-2.6 2.6a2.4 2.4 0 0 1-3.4 0L2.7 8.7a2.41 2.41 0 0 1 0-3.4l2.6-2.6a2.41 2.41 0 0 1 3.4 0Z"/><path d="m14.5 12.5 2-2"/><path d="m11.5 9.5 2-2"/><path d="m8.5 6.5 2-2"/><path d="m17.5 15.5 2-2"/>',
  image: '<rect width="18" height="18" x="3" y="3" rx="2"/><circle cx="9" cy="9" r="2"/><path d="m21 15-3.086-3.086a2 2 0 0 0-2.828 0L6 21"/>',
  camera: '<path d="M14.5 4h-5L7 7H4a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-3l-2.5-3z"/><circle cx="12" cy="13" r="3"/>',
  spool: '<rect width="14" height="3" x="5" y="2" rx="1"/><rect width="14" height="3" x="5" y="19" rx="1"/><path d="M7 5v14"/><path d="M17 5v14"/><path d="m7 9 10-2"/><path d="m7 13 10-2"/><path d="m7 17 10-2"/>',
  scissors: '<circle cx="6" cy="6" r="3"/><path d="M8.12 8.12 12 12"/><path d="M20 4 8.12 15.88"/><circle cx="6" cy="18" r="3"/><path d="M14.8 14.8 20 20"/>',
  wallet: '<path d="M19 7V4a1 1 0 0 0-1-1H5a2 2 0 0 0 0 4h15a1 1 0 0 1 1 1v4h-3a2 2 0 0 0 0 4h3a1 1 0 0 0 1-1v-2a1 1 0 0 0-1-1"/><path d="M3 5v14a2 2 0 0 0 2 2h15a1 1 0 0 0 1-1v-4"/>',
  coins: '<circle cx="8" cy="8" r="6"/><path d="M18.09 10.37A6 6 0 1 1 10.34 18"/><path d="M7 6h1v4"/><path d="m16.71 13.88.7.71-2.82 2.82"/>',
  banknote: '<rect width="20" height="12" x="2" y="6" rx="2"/><circle cx="12" cy="12" r="2"/><path d="M6 12h.01M18 12h.01"/>',
  calendar: '<path d="M8 2v4"/><path d="M16 2v4"/><rect width="18" height="18" x="3" y="4" rx="2"/><path d="M3 10h18"/>',
  play: '<circle cx="12" cy="12" r="10"/><path d="m10 8 6 4-6 4z"/>',
  'play-tri': '<path d="M7 4.5v15l12-7.5z"/>',
  'file-text': '<path d="M15 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7Z"/><path d="M14 2v4a2 2 0 0 0 2 2h4"/><path d="M10 9H8"/><path d="M16 13H8"/><path d="M16 17H8"/>',
  package: '<path d="M11 21.73a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73z"/><path d="M12 22V12"/><path d="m3.3 7 7.703 4.734a2 2 0 0 0 1.994 0L20.7 7"/>',
  info: '<circle cx="12" cy="12" r="10"/><path d="M12 16v-4"/><path d="M12 8h.01"/>',
  check: '<path d="M20 6 9 17l-5-5"/>',
  x: '<path d="M18 6 6 18"/><path d="m6 6 12 12"/>',
  plus: '<path d="M5 12h14"/><path d="M12 5v14"/>',
  minus: '<path d="M5 12h14"/>',
  home: '<path d="M15 21v-8a1 1 0 0 0-1-1h-4a1 1 0 0 0-1 1v8"/><path d="M3 10a2 2 0 0 1 .709-1.528l7-5.999a2 2 0 0 1 2.582 0l7 5.999A2 2 0 0 1 21 10v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>',
  store: '<path d="M3 9h18l-1.6-5H4.6z"/><path d="M5 9v11h14V9"/><path d="M10 20v-6h4v6"/>',
  landmark: '<path d="M3 22h18"/><path d="M6 18v-7"/><path d="M10 18v-7"/><path d="M14 18v-7"/><path d="M18 18v-7"/><path d="m12 2 8 5H4z"/>',
  lock: '<rect width="18" height="11" x="3" y="11" rx="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/>',
  key: '<circle cx="7.5" cy="15.5" r="5.5"/><path d="m21 2-9.6 9.6"/><path d="m15.5 7.5 3 3L22 7l-3-3"/>',
  clipboard: '<rect width="8" height="4" x="8" y="2" rx="1"/><path d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2"/>',
  pen: '<path d="M12 20h9"/><path d="M16.376 3.622a1 1 0 0 1 3.002 3.002L7.368 18.635a2 2 0 0 1-.855.506l-2.872.838a.5.5 0 0 1-.62-.62l.838-2.872a2 2 0 0 1 .506-.854z"/>',
  pin: '<path d="M12 17v5"/><path d="M9 10.76a2 2 0 0 1-1.11 1.79l-1.78.9A2 2 0 0 0 5 15.24V16a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-.76a2 2 0 0 0-1.11-1.79l-1.78-.9A2 2 0 0 1 15 10.76V7a1 1 0 0 1 1-1 2 2 0 0 0 0-4H8a2 2 0 0 0 0 4 1 1 0 0 1 1 1z"/>',
  'map-pin': '<path d="M20 10c0 4.993-5.539 10.193-7.399 11.799a1 1 0 0 1-1.202 0C9.539 20.193 4 14.993 4 10a8 8 0 0 1 16 0"/><circle cx="12" cy="10" r="3"/>',
  alert: '<path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3"/><path d="M12 9v4"/><path d="M12 17h.01"/>',
  folder: '<path d="M20 20a2 2 0 0 0 2-2V8a2 2 0 0 0-2-2h-7.9a2 2 0 0 1-1.69-.9L9.6 3.9A2 2 0 0 0 7.93 3H4a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2Z"/>',
  send: '<path d="M14.536 21.686a.5.5 0 0 0 .937-.024l6.5-19a.497.497 0 0 0-.635-.635l-19 6.5a.5.5 0 0 0-.024.937l7.93 3.18a2 2 0 0 1 1.112 1.11z"/><path d="m21.854 2.147-10.94 10.939"/>',
  link: '<path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"/><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"/>',
  paperclip: '<path d="m21.44 11.05-9.19 9.19a6 6 0 0 1-8.49-8.49l8.57-8.57A4 4 0 1 1 18 8.84l-8.59 8.57a2 2 0 0 1-2.83-2.83l8.49-8.48"/>',
  trash: '<path d="M3 6h18"/><path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6"/><path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2"/>',
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41"/>',
  moon: '<path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z"/>',
  printer: '<path d="M6 9V2h12v7"/><path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2"/><rect width="12" height="8" x="6" y="14"/>',
  smartphone: '<rect width="14" height="20" x="5" y="2" rx="2"/><path d="M12 18h.01"/>',
  laptop: '<path d="M20 16V7a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v9m16 0H4m16 0 1.28 2.55a1 1 0 0 1-.9 1.45H3.62a1 1 0 0 1-.9-1.45L4 16"/>',
  globe: '<circle cx="12" cy="12" r="10"/><path d="M12 2a14.5 14.5 0 0 0 0 20 14.5 14.5 0 0 0 0-20"/><path d="M2 12h20"/>',
  umbrella: '<path d="M22 12a10.06 10.06 1 0 0-20 0Z"/><path d="M12 12v8a2 2 0 0 0 4 0"/><path d="M12 2v1"/>',
  ban: '<circle cx="12" cy="12" r="10"/><path d="m4.9 4.9 14.2 14.2"/>',
  inbox: '<path d="M22 12h-6l-2 3h-4l-2-3H2"/><path d="M5.45 5.11 2 12v6a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-6l-3.45-6.89A2 2 0 0 0 16.76 4H7.24a2 2 0 0 0-1.79 1.11z"/>',
  search: '<circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/>',
  'volume-x': '<path d="M11 5 6 9H2v6h4l5 4V5Z"/><path d="m22 9-6 6"/><path d="m16 9 6 6"/>',
  volume: '<path d="M11 5 6 9H2v6h4l5 4V5Z"/><path d="M15.54 8.46a5 5 0 0 1 0 7.07"/><path d="M19.07 4.93a10 10 0 0 1 0 14.14"/>',
  'scan-face': '<path d="M3 7V5a2 2 0 0 1 2-2h2"/><path d="M17 3h2a2 2 0 0 1 2 2v2"/><path d="M21 17v2a2 2 0 0 1-2 2h-2"/><path d="M7 21H5a2 2 0 0 1-2-2v-2"/><path d="M8 14s1.5 2 4 2 4-2 4-2"/><path d="M9 9h.01"/><path d="M15 9h.01"/>',
  wrench: '<path d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-6.91 6.91a2.12 2.12 0 0 1-3-3l6.91-6.91a6 6 0 0 1 7.94-7.94l-3.76 3.76z"/>',
  megaphone: '<path d="m3 11 18-5v12L3 14v-3z"/><path d="M11.6 16.8a3 3 0 1 1-5.8-1.6"/>',
  newspaper: '<path d="M4 22h16a2 2 0 0 0 2-2V4a2 2 0 0 0-2-2H8a2 2 0 0 0-2 2v16a2 2 0 0 1-2 2Zm0 0a2 2 0 0 1-2-2v-9c0-1.1.9-2 2-2h2"/><path d="M18 14h-8"/><path d="M15 18h-5"/><path d="M10 6h8v4h-8V6Z"/>',
  bookmark: '<path d="m19 21-7-4-7 4V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v16z"/>',
  tag: '<path d="M12.586 2.586A2 2 0 0 0 11.172 2H4a2 2 0 0 0-2 2v7.172a2 2 0 0 0 .586 1.414l8.704 8.704a2.426 2.426 0 0 0 3.42 0l6.58-6.58a2.426 2.426 0 0 0 0-3.42z"/><circle cx="7.5" cy="7.5" r=".5"/>',
  'log-out': '<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><path d="m16 17 5-5-5-5"/><path d="M21 12H9"/>',
  repeat: '<path d="m17 2 4 4-4 4"/><path d="M3 11v-1a4 4 0 0 1 4-4h14"/><path d="m7 22-4-4 4-4"/><path d="M21 13v1a4 4 0 0 1-4 4H3"/>',
  'help-circle': '<circle cx="12" cy="12" r="10"/><path d="M9.09 9a3 3 0 0 1 5.83 1c0 2-3 3-3 3"/><path d="M12 17h.01"/>',
  thermometer: '<path d="M14 4v10.54a4 4 0 1 1-4 0V4a2 2 0 0 1 4 0Z"/>',
  save: '<path d="M15.2 3a2 2 0 0 1 1.4.6l3.8 3.8a2 2 0 0 1 .6 1.4V19a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2z"/><path d="M17 21v-7a1 1 0 0 0-1-1H8a1 1 0 0 0-1 1v7"/><path d="M7 3v4a1 1 0 0 0 1 1h7"/>',
  maximize: '<path d="M8 3H5a2 2 0 0 0-2 2v3"/><path d="M21 8V5a2 2 0 0 0-2-2h-3"/><path d="M3 16v3a2 2 0 0 0 2 2h3"/><path d="M16 21h3a2 2 0 0 0 2-2v-3"/>',
  star: '<path d="M11.525 2.295a.53.53 0 0 1 .95 0l2.31 4.679a2.123 2.123 0 0 0 1.595 1.16l5.166.756a.53.53 0 0 1 .294.904l-3.736 3.638a2.123 2.123 0 0 0-.611 1.878l.882 5.14a.53.53 0 0 1-.771.56l-4.618-2.428a2.122 2.122 0 0 0-1.973 0L6.396 21.01a.53.53 0 0 1-.77-.56l.881-5.139a2.122 2.122 0 0 0-.611-1.879L2.16 9.795a.53.53 0 0 1 .294-.906l5.165-.755a2.122 2.122 0 0 0 1.597-1.16z"/>',
  hand: '<path d="M18 11V6a2 2 0 0 0-4 0"/><path d="M14 10V4a2 2 0 0 0-4 0v2"/><path d="M10 10.5V6a2 2 0 0 0-4 0v8"/><path d="M18 8a2 2 0 1 1 4 0v6a8 8 0 0 1-8 8h-2c-2.8 0-4.5-.86-5.99-2.34l-3.6-3.6a2 2 0 0 1 2.83-2.82L7 15"/>',
  download: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><path d="m7 10 5 5 5-5"/><path d="M12 15V3"/>',
  upload: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><path d="m17 8-5-5-5 5"/><path d="M12 3v12"/>',
  undo: '<path d="M9 14 4 9l5-5"/><path d="M4 9h10.5a5.5 5.5 0 0 1 0 11H11"/>',
  'arrow-up-right': '<path d="M7 7h10v10"/><path d="M7 17 17 7"/>',
  'move-h': '<path d="m18 8 4 4-4 4"/><path d="M2 12h20"/><path d="m6 8-4 4 4 4"/>',
  hanger: '<path d="M12 9.6v-.9a1.9 1.9 0 1 0-1.9-1.9"/><path d="M12 9.6 2.2 17a1 1 0 0 0 .6 1.8h18.4a1 1 0 0 0 .6-1.8z"/>',
};
function ic(name, size, cls) {
  const s = Number(size) || 22;
  return `<svg class="ic-svg${cls ? ' ' + cls : ''}" width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">${ICONS[name] || ICONS.info}</svg>`;
}
/* an icon slot: an icon name draws the icon; initials or ready HTML pass through */
const glyph = (v, size) => (Object.prototype.hasOwnProperty.call(ICONS, v) ? ic(v, size) : v == null ? '' : String(v));
window.ICONS = ICONS; window.ic = ic; window.glyph = glyph;
/* An amount sits next to Arabic names all over this app, and the browser's
   bidirectional algorithm reorders a bare "10,000 EGP" against them — the
   currency ends up across the line from its number. <bdi> isolates the amount so
   it is laid out on its own terms whichever script surrounds it. Every caller
   renders into HTML, never textContent or a toast, so this is safe everywhere. */
/* A stored photo is either a filename from when files lived on this server, or a
   full URL from blob storage. Both appear in the same column, so every place that
   shows one asks here instead of gluing "/uploads/" on the front. */
const mediaUrl = (v) => (/^https?:\/\//i.test(String(v || '')) ? String(v) : '/uploads/' + String(v || ''));
window.mediaUrl = mediaUrl;

// An amount as plain characters, and the same wrapped for dropping into HTML.
// The wrapper keeps "10,000 EGP" together when it sits beside a name in Arabic,
// which otherwise ends up reading "10,000 · المصرى للاقمشه EGP". Anywhere the
// result is set as text or escaped, the tags would be shown rather than obeyed —
// so those places take moneyText.
// Whole pounds, or two decimals when there really are piastres — never the
// 203,562.4 that a plain toLocaleString leaves behind.
// A minus amount is written with a true minus sign (−), not the hyphen
// toLocaleString gives: a hyphen is thin, sits low, and next to a dash in the
// line ("Advance - -666") it reads as punctuation rather than as money owed.
// The sign is only added when the figure as shown is not zero, so a -0.003
// rounding rest never appears as "−0 EGP".
const _cur = () => (window._cfg && window._cfg.currency) || 'EGP';
const _signed = (v, digits) => {
  const s = Math.abs(v).toLocaleString('en-US', { minimumFractionDigits: digits, maximumFractionDigits: digits });
  return (v < 0 && /[1-9]/.test(s) ? '−' : '') + s;
};
const moneyText = (n) => {
  const v = Number(n || 0);
  const d = Math.abs(v % 1) > 0.0001 ? 2 : 0;
  return `${_signed(v, d)} ${_cur()}`;
};
// a minus amount also carries the class "neg", so it shows in red wherever it
// sits (a hero on the brand gradient keeps its own white — see styles.css).
// The class "m" marks it as money, which never breaks between figure and
// currency; a name or note in a <bdi> of its own still wraps like any text.
const _bdi = (text) => `<bdi class="m${text.charAt(0) === '−' ? ' neg' : ''}">${text}</bdi>`;
const money = (n) => _bdi(moneyText(n));
/* The totals on Home are read at a glance, so they are shown in whole pounds.
   Nothing you act on loses its piastres — a salary, an invoice, a payment all
   keep them. Only these totals are rounded, where ".97" on 274,721 is noise,
   and every line of the card is rounded the same way so the three still add
   up on the screen. The rule everywhere: totals, tiles and heroes use money0;
   one single payment or cost uses money. */
const money0Text = (n) => `${_signed(Math.round(Number(n || 0)), 0)} ${_cur()}`;
const money0 = (n) => _bdi(money0Text(n));
const dt = (s) => s ? String(s).slice(0, 10) : '—';
/* A date to be read on a list: "8 Oct", and "8 Oct 2025" when it is not this
   year. Forms, exports, receipts and payslips keep the full date (dt above) —
   this is only for what is shown in rows and headings. Takes "2026-10-08" or a
   stored date-time; anything it cannot read comes back as it was. */
const _MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const _MONTH = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
function fmtDay(s) {
  if (!s) return '—';
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(s));
  if (!m) return String(s);
  const y = m[1], mo = Number(m[2]), d = Number(m[3]);
  if (!mo || mo > 12 || !d) return String(s);
  const thisYear = String(today()).slice(0, 4);
  return `${d} ${_MON[mo - 1]}${y === thisYear ? '' : ' ' + y}`;
}
/* "2026-12" → "December 2026" (the month boxes and month headings) */
function fmtMonth(ym, short) {
  const m = /^(\d{4})-(\d{2})/.exec(String(ym || ''));
  if (!m || !Number(m[2]) || Number(m[2]) > 12) return String(ym || '');
  return `${(short ? _MON : _MONTH)[Number(m[2]) - 1]} ${m[1]}`;
}
/* One way to write a length of time everywhere: "7h 30m", "2h", "45m".
   Set on window rather than declared, because portal.js still has a fmtDur of
   its own until it is moved over, and two declarations of one name would stop
   the whole script from loading. */
window.fmtDur = (min) => {
  const t = Math.max(0, Math.round(Number(min) || 0));
  const h = Math.floor(t / 60), r = t % 60;
  if (!h) return `${r}m`;
  return r ? `${h}h ${String(r).padStart(2, '0')}m` : `${h}h`;
};
window.fmtDay = fmtDay;
window.fmtMonth = fmtMonth;
const initials = (n) => (n || '?').trim().slice(0, 2).toUpperCase();
/* The studio's day, not UTC's. Egypt is three hours ahead, so from nine in the
   evening until midnight UTC is still on yesterday's date — a form filled in at
   one in the morning was dating the cash to the day before. The zone is the
   server's own; Cairo until it says otherwise. */
let STUDIO_TZ = 'Africa/Cairo';
function dayIn(d, tz) {
  // en-CA writes a date as YYYY-MM-DD, which is the form everything here stores
  try { return new Intl.DateTimeFormat('en-CA', { timeZone: tz }).format(d); }
  catch (e) { return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; }
}
const today = () => dayIn(new Date(), STUDIO_TZ);
window.today = today;

async function api(method, path, body) {
  if (window.__localApi) return window.__localApi(method, path, body); // demo mode (no server)
  const opt = { method, headers: {} };
  if (body !== undefined) { opt.headers['Content-Type'] = 'application/json'; opt.body = JSON.stringify(body); }
  const r = await fetch(path, opt);
  let data = null; try { data = await r.json(); } catch (e) {}
  // The studio app moved to another address and this old copy takes no more
  // changes: say so on the whole screen, with the way there, rather than as a
  // save that quietly failed.
  if (r.status === 410 && data && data.moved_to) showMoved(data.moved_to);
  if (!r.ok) throw new Error((data && data.error) || 'Connection error');
  return data;
}
function showMoved(to) {
  if (document.getElementById('moved-note')) return;
  const safe = /^https:\/\//i.test(to) ? to : '';
  const d = document.createElement('div');
  d.id = 'moved-note';
  d.setAttribute('role', 'alertdialog');
  d.style.cssText = 'position:fixed;inset:0;z-index:99999;display:grid;place-items:center;padding:24px;background:rgba(20,8,40,.72)';
  d.innerHTML = '<div style="max-width:420px;background:#fff;color:#2a1155;border-radius:16px;padding:24px;font:16px/1.55 system-ui,sans-serif">' +
    '<h2 style="margin:0 0 8px;font-size:20px">The app has moved</h2>' +
    '<p style="margin:0 0 14px">Nothing can be saved here any more. Your account and everything in it are at the new address.</p>' +
    '<a id="moved-go" style="display:block;text-align:center;background:#7c3aed;color:#fff;text-decoration:none;padding:13px;border-radius:12px;font-weight:600">Open the new app</a></div>';
  document.body.appendChild(d);
  const a = document.getElementById('moved-go');
  if (safe) a.href = safe; else a.remove();
}
const GET = (p) => api('GET', p);
const POST = (p, b) => api('POST', p, b);
const PUT = (p, b) => api('PUT', p, b);
const DEL = (p) => api('DELETE', p);

/* ensure a container exists even after body is re-rendered */
function ensureEl(id, cls) {
  let el = document.getElementById(id);
  if (!el) { el = document.createElement('div'); el.id = id; if (cls) el.className = cls; document.body.appendChild(el); }
  return el;
}
/* toast(msg) for the ordinary note; toast(msg, 'error') when something was refused —
   big, red, shaking, and it buzzes the phone where the browser allows it. */
function toast(msg, kind) {
  const bad = kind === 'error';
  const t = ensureEl('toast', 'toast');
  t.textContent = msg;
  t.classList.toggle('toast-error', bad);
  t.classList.remove('show'); void t.offsetWidth;      // restart the animation
  t.classList.add('show');
  if (bad) buzz();
  clearTimeout(toast._t);
  toast._t = setTimeout(() => t.classList.remove('show'), bad ? 4200 : 2400);
}
// The safety net: a button whose save or delete fails without catching it used
// to fail in silence. Whatever the server said now shows up as a red note.
window.addEventListener('unhandledrejection', (ev) => {
  const err = ev.reason;
  if (!err || !err.message || err.name === 'AbortError') return;
  toast(plainError(err), 'error');
});
/* What the server or the browser said, as a sentence somebody can read. The
   server answers a refusal with the bare word "forbidden" and a lost sign-in
   with "unauthorized"; a dropped connection comes back as "Failed to fetch".
   None of those should ever be what a person sees. */
function plainError(e) {
  const m = String((e && e.message) || e || '').trim();
  if (/^forbidden$/i.test(m)) return 'You do not have access to this. If you need it for your work, ask the studio to add it.';
  if (/^unauthori[sz]ed$/i.test(m)) return 'You are signed out. Please sign in again.';
  if (!m || /failed to fetch|networkerror|load failed|connection error|network request failed/i.test(m)) return 'Could not load this. Check the internet and try again.';
  return m;
}
window.plainError = plainError;
/* iOS Safari has no Vibration API at all, so the shake carries it there */
function buzz(pattern) {
  try { if (navigator.vibrate) navigator.vibrate(pattern || [70, 60, 70, 60, 140]); } catch (e) {}
}
window.buzz = buzz;
function lazyImgs(sel) {
  document.querySelectorAll(sel + ' img').forEach((im) => { im.loading = 'lazy'; im.decoding = 'async'; });
}
/* A bottom sheet. Its title and the ✕ share one header row that stays at the
   top while the body scrolls, so closing never needs a scroll back up. Nearly
   every sheet starts with its <h3>; that heading is lifted into the header
   row here, so none of the callers has to change. A sheet without one still
   gets the row, with only the ✕. Put the main buttons in sheetFoot(…) as the
   last thing in the sheet and they stay visible at the bottom. */
function modal(html) {
  const mr = ensureEl('modal-root');
  let body = String(html);
  let head = '';
  const m = /^\s*<h3(\s[^>]*)?>([\s\S]*?)<\/h3>/.exec(body);
  if (m) { head = `<h3${m[1] || ''}>${m[2]}</h3>`; body = body.slice(m[0].length); }
  // A sheet with a sticky footer loses its own bottom padding (the footer
  // already leaves room for the home bar). Marked by a class rather than left
  // to :has(), which older iPhones and Firefox do not know.
  const foot = /class="[^"]*\b(sheet-foot|wnav)\b/.test(body) ? ' has-foot' : '';
  mr.innerHTML = `<div class="modal-back" onclick="if(event.target===this)closeModal()"><div class="modal${foot}" role="dialog" aria-modal="true">
    <div class="sheet-head">${head || '<span class="sheet-head-sp"></span>'}<button type="button" class="icon-btn close" onclick="closeModal()" aria-label="Close" title="Close">✕</button></div>${body}</div></div>`;
  lazyImgs('#modal-root');
}
/* the sticky footer of a sheet: its main buttons, always in reach */
const sheetFoot = (inner) => `<div class="sheet-foot">${inner}</div>`;
window.sheetFoot = sheetFoot;
function closeModal() { const m = document.getElementById('modal-root'); if (m) m.innerHTML = ''; }
window.closeModal = closeModal;

/* A question in the app's own sheet, in place of the browser's confirm(),
   prompt() and alert() — which on a phone are a grey box with the site's
   address on top and buttons that do not say what they do. It sits on its own
   layer above any open sheet, so a form that asks before it saves is still
   there behind it. o = { title, text (blank line = new paragraph), yes, no,
   danger, input: { label, placeholder, value } }. Resolves true / false, or
   with an input, the text typed / null. no: false gives only the one button.
   Only one question is open at a time: a new one, the back gesture and moving
   to another screen first answer the open one "no" (closeAsk), so a yes can
   never land on a record from a screen she has already left. */
let askClose = null; // the open question's done(false), or null
function closeAsk() { const c = askClose; askClose = null; if (c) { c(false); return true; } return false; }
window.closeAsk = closeAsk;
function askSheet(o = {}) {
  closeAsk();
  return new Promise((resolve) => {
    const root = ensureEl('ask-root');
    const paras = String(o.text || '').split(/\n\s*\n/).map((p) => p.trim()).filter(Boolean)
      .map((p) => `<p class="ask-txt">${esc(p).replace(/\n/g, '<br>')}</p>`).join('');
    const inp = o.input ? `<label for="askIn">${esc(o.input.label || '')}</label>
      <input id="askIn" type="text" autocomplete="off" value="${esc(o.input.value || '')}" placeholder="${esc(o.input.placeholder || '')}" />` : '';
    root.innerHTML = `<div class="modal-back ask-back"><div class="modal has-foot ask" role="alertdialog" aria-modal="true" aria-labelledby="askT">
      <div class="sheet-head"><h3 id="askT">${esc(o.title || 'Are you sure?')}</h3><button type="button" class="icon-btn close" data-a="no" aria-label="Close" title="Close">✕</button></div>
      ${paras}${inp}
      <div class="sheet-foot">${o.no === false ? '' : `<button type="button" class="btn sec" data-a="no">${esc(o.no || 'Cancel')}</button>`}
        <button type="button" class="btn${o.danger ? ' danger' : ''}" data-a="yes">${esc(o.yes || 'OK')}</button></div>
    </div></div>`;
    const back = root.firstElementChild;
    const field = root.querySelector('#askIn');
    let open = true;
    const done = (yes) => {
      if (!open) return;
      open = false;
      if (askClose === close) askClose = null;
      document.removeEventListener('keydown', onKey, true);
      root.innerHTML = '';
      resolve(field ? (yes ? field.value : null) : !!yes);
    };
    const close = () => done(false);
    askClose = close;
    const onKey = (e) => {
      if (e.key === 'Escape') { e.stopPropagation(); done(false); }
      else if (e.key === 'Enter' && field && document.activeElement === field) { e.preventDefault(); done(true); }
    };
    document.addEventListener('keydown', onKey, true);
    back.addEventListener('click', (e) => {
      if (e.target === back) return done(false);
      const b = e.target.closest && e.target.closest('[data-a]');
      if (b) done(b.dataset.a === 'yes');
    });
    const first = field || root.querySelector('[data-a="yes"]');
    if (first) try { first.focus({ preventScroll: true }); } catch (e) { /* not focusable */ }
  });
}
window.askSheet = askSheet;

function lightbox(src, cap) {
  const mr = ensureEl('modal-root');
  mr.innerHTML = `<div class="lightbox" onclick="if(event.target===this)closeModal()">
    <button class="x icon-btn" onclick="closeModal()" aria-label="Close" title="Close">✕</button>
    <img src="${esc(src)}" alt=""/>${cap ? `<div class="cap">${esc(cap)}</div>` : ''}</div>`;
}
window.lightbox = lightbox;

/* pick a file -> base64 data URL. Images are compressed unless raw=true (HD/full quality). */
function pickImage(cb, accept = 'image/*', raw = false) {
  const inp = document.createElement('input');
  inp.type = 'file'; inp.accept = accept;
  inp.onchange = () => {
    const f = inp.files[0]; if (!f) return;
    if (accept.startsWith('image') && !raw) compressImage(f, cb);
    else { const fr = new FileReader(); fr.onload = () => cb(fr.result); fr.readAsDataURL(f); }
  };
  inp.click();
}
function compressImage(file, cb, maxSide, quality) {
  const fr = new FileReader();
  fr.onload = () => {
    const img = new Image();
    img.onload = () => {
      const max = maxSide || 1500; let { width: w, height: h } = img; // lighter cap for faster loading
      if (w > max || h > max) { const r = Math.min(max / w, max / h); w = Math.round(w * r); h = Math.round(h * r); }
      const c = document.createElement('canvas'); c.width = w; c.height = h;
      const ctx = c.getContext('2d'); ctx.imageSmoothingQuality = 'high'; ctx.drawImage(img, 0, 0, w, h);
      cb(c.toDataURL('image/jpeg', quality || 0.82));
    };
    img.onerror = () => cb(fr.result);
    img.src = fr.result;
  };
  fr.readAsDataURL(file);
}
window.pickImage = pickImage;

/* pick MULTIPLE images -> calls cb(dataUrl) for each */
function pickImages(cb) {
  const inp = document.createElement('input');
  inp.type = 'file'; inp.accept = 'image/*'; inp.multiple = true;
  inp.onchange = () => { Array.from(inp.files || []).forEach((f) => compressImage(f, cb)); };
  inp.click();
}
window.pickImages = pickImages;


/* Pattern pages: pick or shoot several at once, kept large and never cropped.
   `capture` opens the camera straight away; leaving it off lets iOS offer
   Photo Library / Take Photo / Scan Documents. */
function pickScans(cb, camera) {
  const inp = document.createElement('input');
  inp.type = 'file'; inp.accept = 'image/*'; inp.multiple = true;
  if (camera) inp.capture = 'environment';
  inp.onchange = () => { Array.from(inp.files || []).forEach((f) => compressImage(f, cb, 2400, 0.9)); };
  inp.click();
}
window.pickScans = pickScans;

/* Send a file straight to the server as raw bytes — no base64, so an HD video
   keeps its size and we can show real progress. Resolves to the stored name. */
function uploadFile(file, onProgress) {
  return new Promise((resolve, reject) => {
    const ext = (file.name.split('.').pop() || '').toLowerCase()
      || (file.type.startsWith('video') ? 'mp4' : 'jpg');
    const xhr = new XMLHttpRequest();
    xhr.open('POST', '/api/upload?ext=' + encodeURIComponent(ext));
    xhr.setRequestHeader('Content-Type', file.type || 'application/octet-stream');
    xhr.upload.onprogress = (e) => { if (e.lengthComputable && onProgress) onProgress(e.loaded / e.total); };
    xhr.onload = () => {
      let r = {}; try { r = JSON.parse(xhr.responseText); } catch (e) {}
      if (xhr.status === 200 && r.file) resolve({ file: r.file, kind: (file.type || '').startsWith('video') ? 'video' : 'image' });
      else reject(new Error(r.error || 'Upload failed'));
    };
    xhr.onerror = () => reject(new Error('Upload failed — check your connection'));
    xhr.send(file);
  });
}
/* Pick photos and/or videos. Photos are still compressed; videos go up untouched. */
function pickMedia(cb, onProgress) {
  const inp = document.createElement('input');
  inp.type = 'file'; inp.accept = 'image/*,video/*'; inp.multiple = true;
  inp.onchange = async () => {
    for (const f of Array.from(inp.files || [])) {
      try {
        if (f.type.startsWith('video')) {
          const up = await uploadFile(f, onProgress);
          const still = await videoPoster(f);
          if (still) { try { up.poster = (await uploadDataUrl(still, 'still.jpg')).file; } catch (e) {} }
          cb(up);
        }
        else await new Promise((done) => compressImage(f, async (b64) => {
          const blob = await (await fetch(b64)).blob();
          blob.name = 'photo.jpg';
          cb(await uploadFile(new File([blob], 'photo.jpg', { type: 'image/jpeg' }), onProgress));
          done();
        }, 2200, 0.88));
      } catch (e) { toast(e.message); }
    }
  };
  inp.click();
}
/* A still from the video itself, so it never shows as a black rectangle */
function videoPoster(file) {
  return new Promise((resolve) => {
    let done = false;
    const url = URL.createObjectURL(file);
    const finish = (v) => { if (done) return; done = true; URL.revokeObjectURL(url); resolve(v); };
    const v = document.createElement('video');
    v.preload = 'metadata'; v.muted = true; v.playsInline = true; v.src = url;
    v.onloadeddata = () => { try { v.currentTime = Math.min(1, (v.duration || 3) / 3); } catch (e) { finish(null); } };
    v.onseeked = () => {
      try {
        let w = v.videoWidth, h = v.videoHeight;
        if (!w || !h) return finish(null);
        const max = 1280;
        if (w > max || h > max) { const r = Math.min(max / w, max / h); w = Math.round(w * r); h = Math.round(h * r); }
        const c = document.createElement('canvas'); c.width = w; c.height = h;
        c.getContext('2d').drawImage(v, 0, 0, w, h);
        finish(c.toDataURL('image/jpeg', 0.85));
      } catch (e) { finish(null); }   // a codec the browser cannot decode
    };
    v.onerror = () => finish(null);
    setTimeout(() => finish(null), 8000);
  });
}
async function uploadDataUrl(dataUrl, name, onProgress) {
  const blob = await (await fetch(dataUrl)).blob();
  return uploadFile(new File([blob], name || 'still.jpg', { type: 'image/jpeg' }), onProgress);
}
window.videoPoster = videoPoster;
window.uploadDataUrl = uploadDataUrl;
window.uploadFile = uploadFile;
window.pickMedia = pickMedia;

/* A swipeable gallery: photos and inline video, snap-scrolled, with dots. */
function gallery(media, opts = {}) {
  const list = (media || []).filter((m) => m && m.file);
  if (!list.length) return '';
  const id = 'g' + Math.round(performance.now() * 1000) + '_' + list.length;
  const slides = list.map((m) => m.kind === 'video'
    ? `<div class="gl-slide"><video class="gl-video" src="${esc(mediaUrl(m.file))}" controls playsinline muted
         preload="metadata" ${m.poster ? `poster="${esc(mediaUrl(m.poster))}"` : ''}></video>
         <button class="gl-sound" onclick="glSound(this)" aria-label="Sound on">${ic('volume-x', 18)}</button></div>`
    // a picture that cannot load leaves a soft placeholder with the studio's
    // sign (styles.css .gl-miss), not an empty pale-pink block that looks broken
    : `<div class="gl-slide"><img class="gl-img" src="${esc(mediaUrl(m.file))}" alt=""
         onclick="lightbox(this.src)" onerror="glMiss(this)"/></div>`).join(''); // the image's own address: no file name is pasted into code
  return `<div class="gl" data-n="${list.length}">
    <div class="gl-track" id="${id}" onscroll="glScroll('${id}')">${slides}</div>
    ${list.length > 1 ? `<div class="gl-dots" id="${id}_d">${list.map((m, i) =>
      `<span class="gl-dot${i === 0 ? ' on' : ''}">${m.kind === 'video' ? ic('play-tri', 8) : ''}</span>`).join('')}</div>` : ''}
  </div>`;
}
window.gallery = gallery;
/* A picture that will not load. In the feed it goes, frame and all — a post
   keeps its words rather than showing an empty box, and a gallery with nothing
   left in it goes too. Anywhere else (a dress, a chat) the soft placeholder
   stays, because there the gap itself says something is missing. */
window.glMiss = (img) => {
  const slide = img.parentNode; if (!slide) return;
  if (!img.closest('.feed-post')) { slide.classList.add('gl-miss'); return; }
  const gl = slide.closest('.gl');
  const i = slide.parentNode ? [...slide.parentNode.children].indexOf(slide) : -1;
  slide.remove();
  if (!gl) return;
  const n = gl.querySelectorAll('.gl-slide').length;
  if (!n) { gl.remove(); return; }
  gl.dataset.n = String(n);
  const dots = gl.querySelector('.gl-dots');
  if (dots && n < 2) dots.remove();
  else if (dots && dots.children[i]) dots.children[i].remove();
};
/* Videos start on their own when they are the thing you are looking at,
   muted — which is the only way a browser will allow it — and stop when they leave. */
let _vidWatcher = null;
function watchVideos(root) {
  const vids = (root || document).querySelectorAll('video.gl-video');
  if (!vids.length) return;
  if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  if (!_vidWatcher) {
    _vidWatcher = new IntersectionObserver((entries) => {
      entries.forEach((e) => {
        const v = e.target;
        if (e.isIntersecting && e.intersectionRatio > 0.6) { v.play().catch(() => {}); }
        else if (!v.paused) { v.pause(); }
      });
    }, { threshold: [0, 0.6, 1] });
  }
  vids.forEach((v) => { if (!v.dataset.watched) { v.dataset.watched = '1'; _vidWatcher.observe(v); } });
}
window.watchVideos = watchVideos;
window.glSound = (btn) => {
  const v = btn.parentElement.querySelector('video');
  if (!v) return;
  v.muted = !v.muted;
  btn.innerHTML = v.muted ? ic('volume-x', 18) : ic('volume', 18);
  if (!v.muted) v.play().catch(() => {});
};
window.glScroll = (id) => {
  const t = document.getElementById(id), d = document.getElementById(id + '_d');
  if (!t || !d) return;
  const i = Math.round(t.scrollLeft / t.clientWidth);
  [...d.children].forEach((x, n) => x.classList.toggle('on', n === i));
};

/* lightweight image cropper (drag to pan + zoom) -> cb(croppedDataUrl) */
function cropImage(dataUrl, aspect, cb) {
  const FW = 300, FH = Math.round(FW / aspect); // frame (preview) size
  modal(`<h3>Adjust photo</h3>
    <div style="text-align:center">
      <div id="cropFrame" style="position:relative;width:${FW}px;height:${FH}px;max-width:100%;margin:0 auto;overflow:hidden;border-radius:12px;background:var(--well);touch-action:none;cursor:grab">
        <canvas id="cropCv" width="${FW}" height="${FH}" style="width:100%;height:100%"></canvas>
      </div>
      <label style="text-align:center">Zoom</label>
      <input id="cropZoom" type="range" min="1" max="4" step="0.01" value="1" />
    </div>
    ${sheetFoot('<button class="btn" id="cropSave">Save photo</button>')}`);
  const cv = $('#cropCv'), ctx = cv.getContext('2d'), img = new Image();
  const st = { scale: 1, base: 1, x: 0, y: 0, dragging: false, lx: 0, ly: 0 };
  img.onload = () => {
    st.base = Math.max(FW / img.width, FH / img.height);
    st.scale = 1; st.x = (FW - img.width * st.base) / 2; st.y = (FH - img.height * st.base) / 2;
    draw();
  };
  img.src = dataUrl;
  function draw() {
    const s = st.base * st.scale;
    // clamp so image covers frame
    st.x = Math.min(0, Math.max(FW - img.width * s, st.x));
    st.y = Math.min(0, Math.max(FH - img.height * s, st.y));
    ctx.clearRect(0, 0, FW, FH);
    ctx.drawImage(img, st.x, st.y, img.width * s, img.height * s);
  }
  const fr = $('#cropFrame');
  const start = (e) => { st.dragging = true; const p = pt(e); st.lx = p.x; st.ly = p.y; };
  const move = (e) => { if (!st.dragging) return; const p = pt(e); st.x += p.x - st.lx; st.y += p.y - st.ly; st.lx = p.x; st.ly = p.y; draw(); e.preventDefault(); };
  const end = () => { st.dragging = false; };
  const pt = (e) => { const r = fr.getBoundingClientRect(); const t = e.touches ? e.touches[0] : e; return { x: (t.clientX - r.left) * (FW / r.width), y: (t.clientY - r.top) * (FH / r.height) }; };
  fr.addEventListener('pointerdown', start); fr.addEventListener('pointermove', move);
  window.addEventListener('pointerup', end);
  $('#cropZoom').oninput = (e) => { const cx = FW / 2, cy = FH / 2; const old = st.base * st.scale; st.scale = Number(e.target.value); const ns = st.base * st.scale; st.x = cx - (cx - st.x) * (ns / old); st.y = cy - (cy - st.y) * (ns / old); draw(); };
  $('#cropSave').onclick = () => {
    const OUT = 1600, out = document.createElement('canvas'); out.width = OUT; out.height = Math.round(OUT / aspect);
    const k = OUT / FW, s = st.base * st.scale;
    out.getContext('2d').drawImage(img, st.x * k, st.y * k, img.width * s * k, img.height * s * k);
    cb(out.toDataURL('image/jpeg', 0.9)); closeModal();
  };
}
window.cropImage = cropImage;

/* ripple effect on buttons (attached to document so it survives re-renders) */
document.addEventListener('pointerdown', (e) => {
  const btn = e.target.closest && e.target.closest('.btn');
  if (!btn) return;
  const rect = btn.getBoundingClientRect();
  const size = Math.max(rect.width, rect.height);
  const rip = document.createElement('span');
  rip.className = 'ripple';
  rip.style.width = rip.style.height = size + 'px';
  rip.style.left = (e.clientX - rect.left - size / 2) + 'px';
  rip.style.top = (e.clientY - rect.top - size / 2) + 'px';
  if (/\b(sec|ghost|danger)\b/.test(btn.className)) rip.style.background = 'rgba(var(--ripple-rgb),.20)';
  btn.appendChild(rip);
  setTimeout(() => rip.remove(), 600);
});

const state = { user: null, page: null, nav: [], stack: [], groupTab: {}, rightsMeta: null };

/* ---------- access rights ----------
   Every person has one level per app (none < own < view < edit < approve < full)
   plus two switches: client names & phones, and money figures. The server sends
   them with /api/me and checks the very same levels on every request, so the menu
   only ever offers what the server will actually answer. The role still decides
   which home screen and which menu layout somebody gets; the rights decide what
   is in it. */
const LEVELS = ['none', 'own', 'view', 'edit', 'approve', 'full'];
const lvRank = (lv) => LEVELS.indexOf(lv);
function myRights() {
  const u = state.user;
  if (!u) return null;
  if (u.rights && u.rights.apps) return u.rights;
  // an older server that does not send rights yet: fall back to the role's preset
  const p = state.rightsMeta && state.rightsMeta.presets && state.rightsMeta.presets[u.role];
  if (p) return p;
  return u.role === 'admin' ? { apps: {}, clients: true, money: true, _all: true } : { apps: { me: 'own' }, clients: false, money: false };
}
function myLevel(app) {
  const r = myRights();
  if (!r) return 'none';
  if (r._all) return 'full';
  return r.apps[app] || 'none';
}
/* at least this level in this app? */
function canApp(app, lv) { return lvRank(myLevel(app)) >= lvRank(lv || 'own'); }
function seesClientsUI() { const r = myRights(); return !!(r && r.clients); }
function seesMoneyUI() { const r = myRights(); return !!(r && r.money); }
/* the level this person's role would give them in an app — what they were given
   on top of it decides which extra menu items appear */
function presetLevel(app) {
  const m = state.rightsMeta, u = state.user;
  const p = m && m.presets && u && m.presets[u.role];
  return (p && p.apps && p.apps[app]) || 'none';
}
function grantedBeyondRole(app) {
  if (!state.rightsMeta) return false; // without the presets there is nothing to compare with
  return lvRank(myLevel(app)) > lvRank(presetLevel(app));
}
window.canApp = canApp; window.seesClientsUI = seesClientsUI; window.seesMoneyUI = seesMoneyUI;

/* What each page needs. Any one of the alternatives is enough; a third item
   'money' or 'clients' also asks for that switch. A page not listed here is
   open to everyone signed in (it checks its own rows, and the server does too). */
const PAGE_RIGHTS = {
  // Settings
  members: [['settings', 'view']],
  config: [['settings', 'edit']],
  permissions: [['settings', 'edit']],
  // Academy
  students: [['academy', 'view']],
  // The whole fee sheet as a page: the studio hid it from managers, so it takes
  // Approve. A manager still sees one student's fees on her record (the server
  // lets academy Edit read the sheet for that and for adding a payment).
  finance: [['academy', 'approve']],
  rounds: [['academy', 'edit']],
  round: [['academy', 'view']],
  courses: [['academy', 'view'], ['classroom', 'own']],
  courses_staff: [['classroom', 'view']],
  courses_trainee: [['classroom', 'own']],
  // Classroom
  homework: [['classroom', 'own']],
  homework_trainee: [['classroom', 'own']],
  task: [['classroom', 'view']],
  quizzes: [['classroom', 'own']],
  quizzes_trainee: [['classroom', 'own']],
  notes: [['classroom', 'own']],
  notes_trainee: [['classroom', 'own']],
  // Feed
  dalia: [['feed', 'view']],
  about: [['feed', 'view']],
  about_view: [['feed', 'view']],
  // Messages
  help: [['messages', 'own']],
  chat: [['messages', 'own']],
  chats: [['messages', 'view']],
  // Dresses
  dresses: [['dresses', 'own']],
  mydresses: [['dresses', 'own']],
  dress: [['dresses', 'view']],
  newdress: [['dresses', 'edit']],
  openwork: [['dresses', 'approve']],
  collections: [['dresses', 'approve', 'money']],
  owed: [['dresses', 'approve', 'money']],
  sales: [['dresses', 'approve', 'money']],
  dressprofit: [['dresses', 'approve', 'money']],
  // her own hours on the dresses: logging them needs the dress book (the server
  // also asks that she works here)
  myhours: [['dresses', 'view']],
  // the Overview tab of each app (the figures that used to be the admin's home);
  // each one leaves out the money it may not show
  dresses_overview: [['dresses', 'view']],
  academy_overview: [['academy', 'view']],
  finance_overview: [['finance', 'view']],
  // Finance and purchases
  expsum: [['finance', 'view']],
  expenses: [['finance', 'view']],
  bulkcosts: [['finance', 'view']],
  floats: [['finance', 'view']],
  float: [['finance', 'view']],
  floatsheet: [['finance', 'view']],
  dupsalaries: [['payroll', 'full']],
  purchases: [['purchases', 'view']],
  vendors: [['purchases', 'approve']], // today the admin's alone; managers keep Purchases only
  // Stock (stock.js): the shelf of materials. Whoever sees the dress book or
  // Purchases may look and take from it (staff see quantities only — the
  // server drops every price for them); buying into it follows Purchases.
  stock: [['purchases', 'view'], ['dresses', 'view']],
  stockitem: [['purchases', 'view'], ['dresses', 'view']],
  // HR and payroll
  staff: [['hr', 'view'], ['payroll', 'view']],
  staffmember: [['hr', 'view'], ['payroll', 'view']],
  attlog: [['hr', 'view']],
  attreqs: [['hr', 'approve']],
};
/* Pages about somebody's own work here — her salary, absences, advances, the
   cash she holds, her hours, her check-in and the papers printed from them.
   They have no meaning for a client, a visitor or a student, and the server
   refuses their data to anyone who is not on the team; a typed address or an
   old saved route used to open them half-drawn and failing. */
const TEAM_ONLY_PAGES = ['myoverview', 'mysalary', 'myrequests', 'myadvances', 'myfloat', 'myhours', 'mycheck', 'payslip', 'attsheet'];
function pageAllowed(page) {
  if (!state.user) return false;
  if (GROUPS[page]) return groupTabs(page).length > 0; // a merged screen: open if any tab is
  const role = state.user.role;
  const team = TEAM_ROLES.includes(role);
  if (TEAM_ONLY_PAGES.includes(page) && !team) return false;
  // A student checks in on her own attendance screen; the team on My day.
  if (page === 'myattendance') return team || role === 'trainee';
  // her course account: only a student has one
  if (page === 'mypay') return role === 'trainee';
  // the studio's full dress list is a team screen; a student or client who only
  // has her own dress ('own') reaches it through My dresses instead. Somebody
  // given the dress book on purpose (View or more) still gets the list.
  if (page === 'dresses' && !team && !canApp('dresses', 'view')) return false;
  // My dresses is a client's screen. A student who was a client keeps her own
  // dress there (rights.js keeps 'own' for her on purpose), and the team is sent
  // there by a dress notification when it lacks the dress book — so it is only
  // closed to a visitor.
  if (page === 'mydresses' && role === 'visitor') return false;
  // the shelf is the studio's: a client, a student or a visitor never sees it,
  // whatever else she was given
  if ((page === 'stock' || page === 'stockitem') && !team) return false;
  const need = PAGE_RIGHTS[page];
  if (!need) return true;
  return need.some(([app, lv, flag]) => canApp(app, lv)
    && (flag !== 'money' || seesMoneyUI()) && (flag !== 'clients' || seesClientsUI()));
}
window.pageAllowed = pageAllowed;
/* kept for the screens that still ask it this way */
function isHidden(page) { return !pageAllowed(page); }

/* the presets, so the menu can tell what somebody was given beyond their role */
async function loadPerms() {
  try { state.rightsMeta = await GET('/api/rights/meta'); }
  catch (e) { state.rightsMeta = null; }
}
async function loadConfig() {
  try { window._cfg = await GET('/api/settings'); } catch (e) { window._cfg = window._cfg || {}; }
  // the clock the server keeps the attendance by, so a date typed here and a
  // date recorded there are the same day
  try { const c = await GET('/api/clock'); if (c && c.zone) STUDIO_TZ = c.zone; } catch (e) {}
  // is she carrying any of the studio's cash? the Petty cash tab only exists if so
  state.hasFloat = false; state.hasAdvance = false;
  if (state.user && ['staff', 'manager'].includes(state.user.role)) {
    try { const f = await GET('/api/floats/' + state.user.id); state.hasFloat = !!(f && f.entries && f.entries.length); } catch (e) {}
    // and an advance she is paying off, which is a screen of its own
    try { const a = await GET('/api/advances'); state.hasAdvance = Array.isArray(a) && a.length > 0; } catch (e) {}
  }
}
/* ---------- boot ---------- */
async function boot() {
  const invite = new URLSearchParams(location.search).get('invite');
  if (invite) return renderInvite(invite);   // she arrived on her invitation link
  try {
    const { user } = await GET('/api/me');
    // Somebody already signed in never passes through the sign-in screen again,
    // so without this the offer would never reach the people who have been using
    // the app all along — exactly the ones typing a password least often and
    // noticing it most.
    if (user) { state.user = user; await loadPerms(); await loadConfig(); renderApp(); offerPasskey(); }
    else renderAuth();
  } catch (e) { renderAuth(); }
  if ('serviceWorker' in navigator) {
    // when a new version takes over, reload once so the page runs fresh code (no more "stuck on old version")
    const hadController = !!navigator.serviceWorker.controller;
    let reloaded = false;
    navigator.serviceWorker.addEventListener('controllerchange', () => {
      if (!hadController || reloaded) return; reloaded = true; location.reload();
    });
    navigator.serviceWorker.register('/sw.js').then((reg) => { try { reg.update(); } catch (e) {} }).catch(() => {});
  }
}
const APP_VERSION = 'v245';
// manual escape hatch: clear caches + unregister SW + hard reload
window.forceUpdate = async () => {
  try { if ('caches' in window) { const ks = await caches.keys(); await Promise.all(ks.map((k) => caches.delete(k))); } } catch (e) {}
  try { if ('serviceWorker' in navigator) { const rs = await navigator.serviceWorker.getRegistrations(); await Promise.all(rs.map((r) => r.unregister())); } } catch (e) {}
  location.reload(true);
};

/* The invitation screen: she chooses a password, and nothing else. */
async function renderInvite(token) {
  const brand = `<div class="brand-mark">DB</div>
    <h1 class="brand-title">Dalia Bassel</h1>
    <p class="brand-sub">Haute Couture · Est 2019</p>`;
  const shell = (inner) => { document.body.innerHTML = `<div class="auth-wrap"><div class="auth-card">${brand}${inner}</div></div>`; };
  shell('<div class="spinner"></div>');
  let who;
  try { who = await GET('/api/invite/' + encodeURIComponent(token)); }
  catch (e) {
    return shell(`<p class="err">${esc(e.message)}</p>
      <button class="btn" style="margin-top:14px" onclick="location.href='/'">Go to sign in</button>`);
  }
  shell(`<div style="text-align:start">
      <p class="hint" style="text-align:center;margin:0 0 18px">Welcome, <b>${esc(who.name)}</b> — ${{ customer: 'choose a password and your dress is waiting for you.', trainee: 'choose a password to open your classroom.' }[who.role] || 'choose a password to sign in.'}</p>
      <label>Your email</label>
      <input value="${esc(who.email || '')}" readonly />
      <label>Choose a password</label>
      <input id="ivPass" type="password" placeholder="at least 8 characters" autocomplete="new-password" />
      <label>Type it again</label>
      <input id="ivPass2" type="password" autocomplete="new-password" />
      <div class="err hidden" id="ivErr"></div>
      <button class="btn" style="margin-top:18px" id="ivBtn">Set my password</button>
    </div>`);
  $('#ivBtn').onclick = async () => {
    const a = $('#ivPass').value, b = $('#ivPass2').value, err = $('#ivErr');
    const fail = (m) => { err.textContent = m; err.classList.remove('hidden'); };
    if (a.length < 8) return fail('Choose a password of at least 8 characters');
    if (a !== b) return fail('The two passwords are not the same');
    const btn = $('#ivBtn'); btn.disabled = true; btn.textContent = 'Just a moment…';
    try {
      await POST('/api/invite/accept', { token, password: a });
      history.replaceState({}, '', '/');            // drop the token from the address bar
      state.user = (await GET('/api/me')).user;
      window._forceStart = state.user.role === 'customer' ? 'mydresses' : null; // she came for her dress
      await loadPerms(); await loadConfig();
      renderApp();
    } catch (e) { btn.disabled = false; btn.textContent = 'Set my password'; fail(e.message); }
  };
}
window.renderInvite = renderInvite;

/* ---------- auth ---------- */
function renderAuth(mode) {
  const isReg = mode === 'register';
  const isOtp = mode === 'otp';
  const brand = `<div class="brand-mark">DB</div>
    <h1 class="brand-title">Dalia Bassel</h1>
    <p class="brand-sub">Haute Couture · Est 2019</p>`;
  let inner;
  if (isOtp) {
    inner = `<div style="text-align:start">
      <label>Email</label>
      <input id="otpEmail" type="email" placeholder="you@email.com" />
      <div id="otpStep2" class="hidden"><label>6-digit code (check your email)</label>
        <input id="otpCode" inputmode="numeric" maxlength="6" placeholder="– – – – – –" style="letter-spacing:4px;text-align:center" /></div>
      <div class="err hidden" id="authErr"></div>
      <button class="btn" style="margin-top:18px" id="otpBtn" onclick="otpSend()">Email me a code</button>
    </div>
    <p class="hint" style="margin-top:16px"><a href="#" onclick="renderAuth('');return false" style="font-weight:600">← Sign in with password</a></p>`;
  } else {
    inner = `${isReg ? '' : `<div id="pkTop" class="hidden">
      <button class="btn" onclick="passkeyLogin()">${ic('scan-face', 18, 'ic-lead')}${faceLabel()}</button>
      <div class="pk-or" style="margin-top:16px"><span>or use your password</span></div>
    </div>`}
    <form id="authForm" style="text-align:start">
      ${isReg ? `<div class="sign-photo">
        <div class="sp-ring" id="spRing" onclick="pickSignupPhoto()">
          <span class="sp-plus">＋</span><span class="sp-hint">Your photo</span>
        </div>
        <div class="hint" style="text-align:center;margin-top:6px">A photo helps the studio know you</div>
      </div>` : ''}
      ${isReg ? '<label>Full name</label><input name="name" placeholder="Your name" required />' : ''}
      <label>Email</label>
      <input name="email" type="email" placeholder="you@email.com" required />
      <label>Password</label>
      <input name="password" type="password" placeholder="••••••" required ${isReg ? 'minlength="8" autocomplete="new-password"' : 'autocomplete="current-password"'} />
      ${isReg ? '<p class="hint" style="margin-top:12px">At least 8 characters. If the studio added you, open the invite link they sent you instead. Any other email joins as a visitor.</p>' : ''}
      <div class="err hidden" id="authErr"></div>
      <button class="btn" style="margin-top:18px" type="submit">${isReg ? 'Create account' : 'Sign in'}</button>
    </form>
    ${isReg ? '' : `<div id="pkWrap" class="hidden" style="margin-top:14px">
      <div class="pk-or"><span>or</span></div>
      <button class="btn sec" style="margin-top:12px" onclick="passkeyLogin()">${ic('scan-face', 18, 'ic-lead')}${faceLabel()}</button>
    </div>`}
    <p class="hint" style="margin-top:16px">${isReg ? 'Already have an account? ' : "Don't have an account? "}
      <a href="#" onclick="renderAuth('${isReg ? '' : 'register'}');return false" style="font-weight:600">${isReg ? 'Sign in' : 'Create one'}</a></p>`;
  }
  document.body.innerHTML = `<div class="auth-wrap"><div class="auth-card">${brand}${inner}</div></div>`;
  const form = $('#authForm');
  if (form) form.onsubmit = async (e) => {
    e.preventDefault();
    const fd = new FormData(e.target);
    try {
      if (isReg) {
        if (!window._signupPhoto) { const el = $('#authErr'); el.textContent = 'Add a photo of yourself first'; el.classList.remove('hidden'); document.getElementById('spRing').classList.add('sp-shake'); setTimeout(() => document.getElementById('spRing') && document.getElementById('spRing').classList.remove('sp-shake'), 600); return; }
        await POST('/api/register', { name: fd.get('name'), email: fd.get('email'), password: fd.get('password'), avatar: window._signupPhoto });
      }
      else await POST('/api/login', { email: fd.get('email'), password: fd.get('password') });
      state.user = (await GET('/api/me')).user;
      await loadPerms(); await loadConfig();
      renderApp();
      offerPasskey();
    } catch (err) { const el = $('#authErr'); el.textContent = err.message; el.classList.remove('hidden'); }
  };
  // Shown only where the device can actually do it, so the button is never a
  // promise the phone cannot keep.
  // A phone that has been set up leads with the button; one that has not still
  // shows it, below the password, because a sign-in screen with no sign of the
  // thing somebody was told to look for is its own kind of broken. Tapping it
  // there does not reach the operating system — passkeyLogin says in words that
  // this phone is not set up yet, instead of letting iOS answer an empty list
  // with a QR code for some other device.
  if (!isReg) hasPlatformAuthenticator().then((yes) => {
    if (!yes) return;
    const el = document.getElementById(pkSetUpHere() ? 'pkTop' : 'pkWrap');
    if (el) el.classList.remove('hidden');
    autoPasskey();
  });
}
window.renderAuth = renderAuth;
window.pickSignupPhoto = () => pickImage((b64) => {
  window._signupPhoto = b64;
  const r = document.getElementById('spRing');
  if (r) { r.style.backgroundImage = `url('${b64}')`; r.classList.add('has'); }
  const err = document.getElementById('authErr'); if (err) err.classList.add('hidden');
});
window.otpSend = async () => {
  const email = ($('#otpEmail').value || '').trim();
  const err = $('#authErr'); err.classList.add('hidden');
  if (!email) { err.textContent = 'Enter your email'; err.classList.remove('hidden'); return; }
  try {
    await POST('/api/otp/request', { email });
    $('#otpStep2').classList.remove('hidden');
    $('#otpEmail').setAttribute('readonly', 'true');
    const b = $('#otpBtn'); b.textContent = 'Sign in'; b.setAttribute('onclick', 'otpVerify()');
    toast('Code sent to your email');
  } catch (e) { err.textContent = e.message; err.classList.remove('hidden'); }
};
window.otpVerify = async () => {
  const email = ($('#otpEmail').value || '').trim();
  const code = ($('#otpCode').value || '').trim();
  const err = $('#authErr'); err.classList.add('hidden');
  try {
    await POST('/api/otp/verify', { email, code });
    state.user = (await GET('/api/me')).user;
    await loadPerms(); await loadConfig();
    renderApp();
    offerPasskey();
  } catch (e) { err.textContent = e.message; err.classList.remove('hidden'); }
};

/* ---------- app shell ---------- */

/* ---------- the apps ----------
   The first screen is a grid of apps, like Odoo: each app is one of the screens
   below, with its own menu as a row of tabs along the top. The pages themselves
   are untouched — they are simply drawn inside the app named here, which carries
   the heading for them. A tab shows for whoever has the right its page needs
   (PAGE_RIGHTS); an app shows when at least one of its tabs does.
   Some group keys carry an app_ prefix because the plain word is already the
   name of a page (`dresses` is the list, `finance` the academy's fee sheet,
   `purchases` the invoices) and every old page key has to keep working. */
const TEAM_ROLES = ['admin', 'manager', 'staff'];
const GROUPS = {
  app_dresses: {
    title: 'Dresses', icon: 'dress', color: 'var(--tile-dresses)',
    need: [['dresses', 'view']],
    tabs: [
      ['dresses_overview', 'Overview', 'line-chart'],
      ['dresses', 'All dresses', 'dress'],
      ['openwork', 'Open work', 'spool'],
      ['owed', 'Owed', 'hourglass'],
      // the price against every cost, dress by dress (the old 'dressprofit'
      // page name still opens it, so links already sent keep working)
      ['sales', 'Profit', 'line-chart'],
      ['collections', 'Collections', 'banknote'],
    ],
  },
  academy: {
    title: 'Academy', icon: 'graduation-cap', color: 'var(--tile-academy)',
    // Courses alone is also a student's screen; inside Academy it needs the academy
    need: [['academy', 'view']],
    tabs: [
      ['academy_overview', 'Overview', 'line-chart'],
      ['students', 'Students', 'graduation-cap'],
      ['finance', 'Payments', 'credit-card'],
      ['rounds', 'Rounds', 'calendar'],
      ['courses', 'Courses', 'play'],
    ],
  },
  classroom: {
    title: 'Classroom', icon: 'book', color: 'var(--tile-classroom)',
    tabs: [
      ['homework', 'Tasks', 'pen'],
      ['quizzes', 'Quizzes', 'file-text'],
      ['notes', 'Notes', 'pin'],
    ],
  },
  hr: {
    title: 'HR', icon: 'briefcase', color: 'var(--tile-hr)',
    // Staff also opens on Payroll alone; HR itself is for whoever has HR
    need: [['hr', 'view']],
    tabs: [
      ['staff', 'Staff', 'briefcase'],
      ['attlog', 'Attendance log', 'clock'],
      ['attreqs', 'Attendance requests', 'hand'],
      // here too (it needs payroll Full), so Payroll, whose only other tab is
      // this same Staff list, folds away for whoever also has HR
      ['dupsalaries', 'Duplicate salaries', 'alert'],
    ],
  },
  payroll: {
    title: 'Payroll', icon: 'banknote', color: 'var(--tile-payroll)',
    // the salaries are read on each staff member's record, so for somebody who
    // also has HR this would be a second icon opening the same list — it only
    // shows when it holds something HR does not
    dedupe: true,
    need: [['payroll', 'view']],
    tabs: [
      ['staff', 'Salaries', 'banknote'],
      ['dupsalaries', 'Duplicate salaries', 'alert'],
    ],
  },
  app_finance: {
    title: 'Finance', icon: 'line-chart', color: 'var(--tile-finance)',
    tabs: [
      ['finance_overview', 'Overview', 'line-chart'],
      ['expsum', 'Expenses', 'coins'],
      ['expenses', 'Studio costs', 'home'],
      ['floats', 'Cash with staff', 'wallet'],
      ['bulkcosts', 'Bulk costs', 'package'],
    ],
  },
  app_purchases: {
    title: 'Purchases', icon: 'receipt', color: 'var(--tile-purchases)',
    tabs: [
      ['purchases', 'Purchases', 'receipt'],
      ['vendors', 'Vendors', 'store'],
      // the shelf, for whoever buys; somebody without Purchases (staff) gets
      // Stock as an icon of its own instead (APP_TILES.stock)
      ['stock', 'Stock', 'package', () => canApp('purchases', 'view')],
    ],
  },
  feed: {
    title: 'Feed', icon: 'sparkles', color: 'var(--tile-feed)',
    tabs: [
      ['dalia', 'Dalia Bassel', 'sparkles'],
      ['about', 'About', 'info'],
    ],
  },
  me: {
    title: 'Me', icon: 'user', color: 'var(--tile-me)',
    roles: TEAM_ROLES,
    tabs: [
      ['myoverview', 'Overview', 'user'],
      ['mysalary', 'Salary', 'banknote'],
      ['myrequests', 'Absences', 'folder'],
      ['myadvances', 'Advances', 'banknote', () => !!state.hasAdvance],
      ['myfloat', 'Cash I hold', 'wallet', () => !!state.hasFloat],
      ['myattendance', 'Attendance', 'clock'],
      // the hours she spent on each dress (Log my hours); only for whoever can see the dress book
      ['myhours', 'My hours', 'spool'],
    ],
  },
  // The old Spending screen. It is no longer an app of its own: go('spending')
  // opens Finance or Purchases, whichever the person has (see goAlias). Kept
  // here so groupTab('spending', …) and anything reading it still find it.
  spending: {
    title: 'Spending', icon: 'wallet', color: 'var(--tile-finance)', alias: true,
    tabs: [
      ['expsum', 'Expenses', 'coins'],
      ['purchases', 'Purchases', 'receipt'],
      ['expenses', 'Studio costs', 'home'],
      ['floats', 'Cash with staff', 'wallet'],
      ['vendors', 'Vendors', 'store'],
    ],
  },
};
/* Icons on the home screen that are a single page rather than an app */
const APP_TILES = {
  mydresses: { title: 'My dresses', icon: 'dress', color: 'var(--tile-dresses)' },
  courses: { title: 'Courses', icon: 'play', color: 'var(--tile-academy)' },
  mypay: { title: 'My account', icon: 'credit-card', color: 'var(--tile-payroll)' },
  myattendance: { title: 'Attendance', icon: 'clock', color: 'var(--tile-hr)' },
  messages: { title: 'Messages', icon: 'message-circle', color: 'var(--tile-messages)' }, // chats, or Help for the rest
  members: { title: 'Members', icon: 'users', color: 'var(--tile-members)' },
  config: { title: 'Settings', icon: 'settings', color: 'var(--tile-settings)' },
  about: { title: 'About', icon: 'info', color: 'var(--tile-settings)' },
  // the stock list on its own, for the team without Purchases (staff): see appVisible
  stock: { title: 'Stock', icon: 'package', color: 'var(--tile-purchases)' },
};
/* The order of the icons: the person's working apps first, then the rest */
const TEAM_APPS = ['app_dresses', 'academy', 'classroom', 'hr', 'payroll', 'app_finance', 'app_purchases', 'stock'];
const APP_ORDER = {
  team: [...TEAM_APPS, 'feed', 'messages', 'members', 'config', 'me'],
  trainee: ['classroom', 'courses', 'mypay', 'myattendance', 'feed', 'messages', 'about'],
  customer: ['mydresses', 'messages', 'feed', 'about'],
  visitor: ['feed', 'messages', 'about'],
};

/* the tabs of one app that this person may actually open */
function groupTabs(key) {
  const g = GROUPS[key];
  if (!g || !state.user) return [];
  if (g.roles && !g.roles.includes(state.user.role)) return [];
  if (g.need && !g.need.some(([app, lv]) => canApp(app, lv))) return [];
  // a tab may also carry a condition: petty cash is not a screen somebody who
  // has never been handed any should have to look at.
  return g.tabs.filter(([k, l, icn, when]) => pageAllowed(k) && (typeof when !== 'function' || when()));
}

/* the app a page lives in, for this person — or nothing, if it stands alone
   (a student's Courses is not inside an Academy she does not have). A page that
   is a tab of the app already open stays in that app (Salaries in Payroll is
   the same page as Staff in HR). */
function groupOf(page, prefer) {
  if (!state.user || GROUPS[page]) return null;
  if (prefer && GROUPS[prefer] && groupTabs(prefer).some(([k]) => k === page)) return prefer;
  // a page with its own icon on her home stands alone when opened from outside
  // its app: the About icon is About, not the Feed app left stuck on its About tab
  if (state.nav.some(([k]) => k === page)) return null;
  for (const key of Object.keys(GROUPS)) {
    if (!state.nav.some(([k]) => k === key)) continue;
    if (groupTabs(key).some(([k]) => k === page)) return key;
  }
  return null;
}

/* the heading of an app's own screen: its name, large, under the top bar.
   groupPage (admin.js) puts it above the tabs. */
function appHead(key) {
  const g = GROUPS[key] || APP_TILES[key] || {};
  return headRow(g.title || '', g.icon || '', g.color);
}
window.appHead = appHead;
/* One heading for every screen, whether it is an app with tabs or a page that
   stands alone (My account, Profile, Notifications…): the screen's name in the
   serif, large, under the top bar. The way back is the one arrow in the top bar
   and the Apps button along the bottom, so there is no ⊞ button and no emoji
   tile here any more (the icon and colour arguments are still accepted, and
   ignored, so older callers need no change). A long name wraps rather than
   being cut; dir="auto" keeps an Arabic name in its own order. */
function headRow(t, icon, color, sub) {
  return `<div class="app-head page-head">
    <h2 class="app-head-t t-page" dir="auto">${esc(t)}</h2>${sub ? `<div class="app-head-sub">${esc(sub)}</div>` : ''}
  </div>`;
}
window.headRow = headRow;

const isTeam = () => !!(state.user && TEAM_ROLES.includes(state.user.role));
/* the name an icon goes by for this person */
function appLabel(key) {
  if (key === 'messages') return pageAllowed('chats') ? 'Messages' : 'Help';
  return (GROUPS[key] || APP_TILES[key] || {}).title || key;
}
/* the name of the line icon an app goes by (see ICONS) */
function appIcon(key) { return (GROUPS[key] || APP_TILES[key] || {}).icon || 'grid-2x2'; }
/* can this person open this icon? */
/* Messages is the client's door to the studio, and the studio does not answer
   through it any more: the team's screens no longer carry it, in the grid or
   along the bottom. A client, a student or a visitor still has hers — she can
   write in, and nobody on the team is shown it. One line puts it back. */
const TEAM_HAS_MESSAGES = false;

function appVisible(key) {
  if (key === 'messages') return (TEAM_HAS_MESSAGES || !isTeam()) && (pageAllowed('chats') || pageAllowed('help'));
  // Stock is a tab of Purchases for whoever has Purchases; the icon of its own
  // is for the team without it (staff), never for a client or a student
  if (key === 'stock') return isTeam() && !canApp('purchases', 'view') && pageAllowed('stock');
  const g = GROUPS[key];
  if (g) return !g.alias && groupTabs(key).length > 0;
  return !!PAGES[key] && pageAllowed(key);
}
/* every icon this person gets, in order */
function homeApps() {
  const r = state.user.role;
  let order;
  if (TEAM_ROLES.includes(r)) order = APP_ORDER.team.slice();
  else {
    order = (APP_ORDER[r] || APP_ORDER.visitor).slice();
    // somebody given more than her role has (a student handed Dresses) gets
    // those apps too, before the feed
    const extra = TEAM_APPS.filter((k) => !order.includes(k));
    let at = order.indexOf('feed');
    if (at < 0) at = order.length;
    order.splice(at, 0, ...extra);
  }
  const out = [];
  for (const k of order) {
    if (!appVisible(k)) continue;
    // Payroll beside HR: shown only if it holds a tab no earlier app already has
    if (GROUPS[k] && GROUPS[k].dedupe) {
      const seen = new Set();
      out.forEach((o) => { if (GROUPS[o]) groupTabs(o).forEach(([t]) => seen.add(t)); });
      if (groupTabs(k).every(([t]) => seen.has(t))) continue;
    }
    out.push(k);
  }
  return out;
}

/* The four buttons along the bottom: Apps · Check in (or her dresses, or the
   feed) · Messages · Me */
function bottomItems() {
  const r = state.user.role;
  const team = isTeam();
  const second = team ? ['mycheck', 'Check in', 'clock']
    : r === 'trainee' ? ['myattendance', 'Check in', 'clock']
      : r === 'customer' ? ['mydresses', 'My dresses', 'dress']
        : ['feed', 'Feed', 'sparkles'];
  const items = [
    ['apps', 'Apps', 'grid-2x2'],
    second,
    ['messages', appLabel('messages'), 'message-circle'],
    team ? ['me', 'Me', 'user'] : ['profile', 'Me', 'user'],
  ];
  return items.filter(([k]) => k === 'apps' || k === 'profile' || (k === 'messages' ? appVisible(k) : (pageAllowed(k) && (PAGES[k] || GROUPS[k]))));
}
/* light up the bottom button for the screen that is open; inside any other app
   that is Apps */
function markBottom() {
  const btns = [...document.querySelectorAll('#nav button')];
  if (!btns.length) return;
  const keys = btns.map((b) => b.dataset.p);
  let on = state.page;
  if (on === 'chats' || on === 'help' || on === 'chat') on = 'messages';
  if (on === 'profile' && keys.includes('me')) on = 'me';
  if (on === 'dalia' && keys.includes('feed')) on = 'feed';
  if (!keys.includes(on)) on = 'apps';
  btns.forEach((b) => b.classList.toggle('active', b.dataset.p === on));
}

/* Old names that are not a screen of their own any more */
function goAlias(page) {
  if (page === 'home') return 'apps';
  // the Profit tab used to be its own page next to Sales; they are one now
  if (page === 'dressprofit') return 'sales';
  if (page === 'messages') return pageAllowed('chats') ? 'chats' : 'help';
  if (page === 'spending') {
    // already in Finance or Purchases (a month picked on the Expenses tab): stay
    if ((state.page === 'app_finance' || state.page === 'app_purchases') && groupTabs(state.page).length) return state.page;
    const t = state.groupTab.spending;
    if (t && groupOf(t)) return t;
    if (groupTabs('app_finance').length) return 'app_finance';
    if (groupTabs('app_purchases').length) return 'app_purchases';
  }
  return page;
}

function renderApp() {
  const u = state.user;
  // The menu is the list of apps; every app key is in it so groupOf finds the
  // app a page lives in. Apps itself is first: it is the start.
  state.nav = [['apps', 'Apps', 'grid-2x2'], ...homeApps().map((k) => [k, appLabel(k), appIcon(k)])];
  const bottom = bottomItems();
  state.stack = []; state.page = null;
  try { history.replaceState({ root: true }, ''); } catch (e) {}
  document.body.innerHTML = `
    <div class="app">
      <div class="topbar" id="topbar">
        <button class="icon-btn back-btn" id="backBtn" onclick="goBack()" aria-label="Back" title="Back" style="display:none">${backIcon()}</button>
        <h1 class="tb-mid"><span class="wordmark" aria-label="Dalia Bassel Couture"><span class="wm-1" aria-hidden="true">Dalia Bassel</span><span class="wm-2" aria-hidden="true">Couture</span></span><span class="tb-t" id="tbTitle" dir="auto" aria-hidden="true"></span></h1>
        <button class="icon-btn bell-btn" onclick="go('notifications')" aria-label="Notifications" title="Notifications">${bellIcon()}<span class="bell-badge" id="bellBadge" style="display:none">0</span></button>
      </div>
      <div class="content" id="content"><div class="spinner"></div></div>
    </div>
    <div class="bottomnav bn4 bn-apps" id="nav">
      ${bottom.map(([k, l, icn]) => `<button data-p="${esc(k)}"><span class="ic">${ic(icn, 24)}</span>${esc(l)}</button>`).join('')}
    </div>`;
  $('#nav').addEventListener('click', (e) => { const b = e.target.closest('button'); if (b) go(b.dataset.p); });
  watchBarTitle();
  // the start for everybody is the apps
  let start = 'apps';
  const canOpen = (p) => p && (PAGES[p] || GROUPS[p]) && (state.nav.some(([k]) => k === p) || groupOf(p));
  if (window._forceStart && (canOpen(window._forceStart) || (PAGES[window._forceStart] && pageAllowed(window._forceStart)))) start = window._forceStart;
  window._forceStart = null;
  // ?page=… so a screen already rewritten can hand somebody back to one that is
  // not yet, and land her on it rather than wherever she happened to be last.
  // /next still links with the old names (home, spending, messages) and with
  // screens that are no app's tab (mycheck, notifications), so resolve the name
  // first and accept any screen she may open. A detail page needs its id, which
  // a link cannot carry, so those are left out.
  let asked = null;
  try {
    const raw = new URLSearchParams(location.search).get('page');
    const a = raw ? goAlias(raw) : null;
    if (a && (canOpen(a) || (PAGES[a] && !['round', 'staffmember', 'dress', 'float', 'chat'].includes(a) && pageAllowed(a)))) {
      start = a; asked = a;
    }
    // the query goes either way: a refused page must not be asked again on reload
    if (raw) history.replaceState({ root: true }, '', location.pathname);
  } catch (e) { /* a browser that will not give up its query is no reason to fail */ }
  // restore the last screen after a refresh (so reload keeps you where you were)
  if (!asked && start === 'apps') try {
    const route = JSON.parse(localStorage.getItem('dalia_route') || 'null');
    if (route && route.page && (PAGES[route.page] || GROUPS[route.page])) {
      const detailOK = ((route.page === 'round' && route.roundId) || (route.page === 'staffmember' && route.staffId)) && pageAllowed(route.page);
      // help and chats are what the Messages icon opens, so they are never in nav
      // themselves; a reload there must keep her in the conversation list
      const ownOK = ['profile', 'mycheck', 'myattendance', 'help', 'chats', 'notifications'].includes(route.page) && pageAllowed(route.page);
      if (canOpen(route.page) || detailOK || ownOK) {
        window._roundId = route.roundId; window._roundTab = route.roundTab;
        window._staffId = route.staffId; window._staffTab2 = route.staffTab2;
        if (route.grpTab && GROUPS[route.page]) state.groupTab[route.page] = route.grpTab;
        start = route.page;
      }
    }
  } catch (e) {}
  go(start);
  startNotifPoll();
}
/* a drawn bell rather than an emoji — it sits properly and follows the type colour */
function bellIcon() {
  return `<svg class="bell-ic" viewBox="0 0 24 24" fill="none" aria-hidden="true">
    <path d="M12 3a5.6 5.6 0 0 0-5.6 5.6v3.03c0 .5-.18.98-.5 1.36l-.94 1.1A1.2 1.2 0 0 0 5.88 16h12.24a1.2 1.2 0 0 0 .92-1.97l-.94-1.1a2.1 2.1 0 0 1-.5-1.36V8.6A5.6 5.6 0 0 0 12 3Z"
      stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"/>
    <path d="M9.9 19a2.2 2.2 0 0 0 4.2 0" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/>
  </svg>`;
}
window.bellIcon = bellIcon;
/* the back arrow: drawn the same size and line weight as the bell, so the two
   sit on one line (a text "‹" sat lower than the bell) */
function backIcon() {
  return `<svg class="back-ic" viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M14.5 5.5 8 12l6.5 6.5" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
}
window.backIcon = backIcon;
/* The top bar: the wordmark on the apps screen only; on every other screen the
   middle stays empty under the large title, and once that title has scrolled
   up behind the bar its name shows small in the middle of the bar instead.
   It only reads the title the page drew (the large head, or the client's
   name on a dress record); it changes nothing on the page. */
let _barRaf = 0;
function syncBarTitle() {
  _barRaf = 0;
  const tb = document.getElementById('topbar');
  const t = document.getElementById('tbTitle');
  if (!tb || !t) return;
  const h = document.documentElement.classList.contains('is-home') ? null : document.querySelector('#content .app-head-t, #content .dress-rec.on-hero .dr-hero .dr-name, #content .dress-rec:not(.on-hero) .dr-head .dr-name');
  const on = !!h && h.getBoundingClientRect().bottom < tb.getBoundingClientRect().bottom;
  if (on && t.textContent !== h.textContent) t.textContent = h.textContent;
  tb.classList.toggle('tb-titled', on);
}
function watchBarTitle() {
  if (window._barWatch) return;
  window._barWatch = true;
  window.addEventListener('scroll', () => { if (!_barRaf) _barRaf = requestAnimationFrame(syncBarTitle); }, { passive: true });
}
window.syncBarTitle = syncBarTitle;
function roleLabel(r) { return { admin: 'Admin', manager: 'Manager', trainee: 'Student', staff: 'Staff', customer: 'Client', visitor: 'Visitor' }[r] || r; }
/* avatar: uploaded photo if present, else initials — same shape (pav / av) */
function avatarHtml(u, cls) {
  const c = cls || 'pav';
  return (u && u.avatar)
    ? `<span class="${c}" style="padding:0;overflow:hidden"><img src="${esc(mediaUrl(u.avatar))}" style="width:100%;height:100%;object-fit:cover" alt=""/></span>`
    : `<span class="${c}">${esc(initials(u && u.name))}</span>`;
}
window.avatarHtml = avatarHtml;
/* The side drawer is gone: what it held is the apps grid, and My Profile
   carries the rest (install, sign out, version). Kept as a name so an old
   onclick still lands somewhere sensible. */
function openDrawer() { go('profile'); }
/* ---- PWA install ---- */
let _deferredPrompt = null;
function appInstalled() { return window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone === true; }
window.addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); _deferredPrompt = e; });
window.installApp = async () => {
  if (appInstalled()) { toast('App already installed ✓'); return; }
  if (_deferredPrompt) {
    _deferredPrompt.prompt();
    try { await _deferredPrompt.userChoice; } catch (e) {}
    _deferredPrompt = null;
    return;
  }
  const isIOS = /iphone|ipad|ipod/i.test(navigator.userAgent);
  modal(isIOS
    ? `<h3>Install on iPhone</h3>
       <ol style="line-height:2;padding-inline-start:20px;font-size:14px">
         <li>Open this page in <b>Safari</b>.</li>
         <li>Tap the <b>Share</b> button (bottom bar).</li>
         <li>Scroll down and tap <b>“Add to Home Screen”</b>.</li>
         <li>Tap <b>Add</b> — the icon appears on your home screen.</li>
       </ol>`
    : `<h3>Install app</h3>
       <ol style="line-height:2;padding-inline-start:20px;font-size:14px">
         <li>Open the browser menu <b>⋮</b> (top-right).</li>
         <li>Tap <b>“Add to Home screen”</b> / <b>“Install app”</b>.</li>
         <li>Confirm — the icon appears on your home screen.</li>
       </ol>`);
};
function closeDrawer() { const d = document.getElementById('drawer-root'); if (d) d.innerHTML = ''; }
window.openDrawer = openDrawer; window.closeDrawer = closeDrawer;
async function logout() { try { await POST('/api/logout'); } catch (e) {}
  // photos seen while signed in must not stay on a shared phone
  try { if (window.caches) await caches.delete('dalia-img'); } catch (e) {} try { localStorage.removeItem('dalia_route'); } catch (e) {} state.user = null; renderAuth(); }
window.logout = logout;

/* A row of tabs or chips wider than the phone should never open with the one you
   are on hidden off the edge. Only the row is moved, never the page under it. */
function showActiveChip(root) {
  // .at-wrap is the attendance sheet's scroller: a wide sheet like the others
  (root || document).querySelectorAll('.filters, .dtabs, .tbl-wrap, .at-wrap').forEach((row) => {
    const on = row.classList.contains('tbl-wrap') || row.classList.contains('at-wrap') ? null : row.querySelector('.chip.active, .chip.on, .dtab.on');
    if (on && row.scrollWidth > row.clientWidth + 4) {
      // measured against the row itself: offsetLeft counts from whichever
      // ancestor is positioned, which left the chosen tab under the fade
      const x = on.getBoundingClientRect().left - row.getBoundingClientRect().left + row.scrollLeft;
      row.scrollLeft = Math.max(0, x - (row.clientWidth - on.offsetWidth) / 2);
    }
    edgeFade(row);
  });
}
/* A strip that runs off the edge fades out there, so it is plain there is more
   to slide to; the fade goes once the end is reached (or if it all fits). The
   start fades the same way once tabs have slid off the left, so "rk" or
   "dio costs" read as "slide back", not as a broken strip. */
function edgeFade(row) {
  const set = () => {
    const wide = row.scrollWidth > row.clientWidth + 4;
    row.classList.toggle('fade-end', wide && row.scrollLeft + row.clientWidth < row.scrollWidth - 4);
    row.classList.toggle('fade-start', wide && row.scrollLeft > 4);
  };
  set();
  // once more after the layout has settled (fonts, pictures), so the fades
  // match where the row really ended up
  requestAnimationFrame(set);
  if (!row._fadeOn) { row._fadeOn = true; row.addEventListener('scroll', set, { passive: true }); }
}
window.showActiveChip = showActiveChip;

function persistRoute() {
  try { localStorage.setItem('dalia_route', JSON.stringify({ page: state.page, grpTab: GROUPS[state.page] ? state.groupTab[state.page] : undefined, roundId: window._roundId, roundTab: window._roundTab, staffId: window._staffId, staffTab2: window._staffTab2 })); } catch (e) {}
}
let navSeq = 0; // which visit is the current one
function go(page, opts = {}) {
  closeAsk(); // a question never outlives the screen that asked it
  // old names (home, spending, messages) open what replaced them
  page = goAlias(page);
  // a page that now lives inside an app opens that app on its tab, so every
  // link and every "back to the list" still lands where it meant to. A tab of
  // the app already open stays in it.
  // From a detail screen (a staff record opened from Payroll) the app she came
  // from is the last one on the back-stack, so "back to the list" returns there
  // rather than to whichever app happens to come first (HR).
  // The apps grid is a fresh start, so it borrows no app from the stack.
  const from = GROUPS[state.page] ? state.page
    : (state.page && state.page !== 'apps' ? [...state.stack].reverse().find((k) => GROUPS[k]) : undefined);
  const grp = groupOf(page, from);
  if (grp) { state.groupTab[grp] = page; page = grp; }
  // opening an app is having looked at what its red number counted
  if (state.nav.some(([k]) => k === page)) markAppSeen(page);
  else if (page === 'chats' || page === 'help') markAppSeen('messages');
  // push the current screen onto the back-stack (skip refreshes of the same page and back navigations)
  if (!opts._back && state.page && state.page !== page) {
    state.stack.push(state.page);
    try { history.pushState({ page }, ''); } catch (e) {}
  }
  state.page = page;
  persistRoute();
  // the wordmark belongs to the apps screen; every other screen names itself
  document.documentElement.classList.toggle('is-home', page === 'apps');
  { const tb = document.getElementById('topbar'); if (tb) tb.classList.remove('tb-titled'); }
  updateBackBtn();
  markBottom();
  const host = $('#content'); if (!host) return; window.scrollTo(0, 0);
  // Every visit draws into its own box. Tapping on before a slow page has loaded
  // used to let that page arrive late and paint itself over the new one; now it
  // lands in a box that is no longer on screen.
  const seq = ++navSeq;
  _rowActs.length = 0; // the "•••" menus of the screen being left go with it
  const c = document.createElement('div');
  c.className = 'page-view';
  c.innerHTML = '<div class="spinner"></div>';
  host.replaceChildren(c);
  // a page this person has no right to says so, instead of half-drawing and failing
  const fn = pageAllowed(page) ? PAGES[page] : noAccessPage;
  if (fn) fn(c).then(() => {
    if (seq !== navSeq) return;
    // what the drawer used to hold sits at the foot of My Profile; portal.js
    // puts it there, and if it has not, it is added here
    if (page === 'profile' && !c.querySelector('.pf-extras')) c.insertAdjacentHTML('beforeend', profileExtrasHtml());
    lazyImgs('#content'); watchVideos(c); showActiveChip(c);
    // the screen has drawn: let it arrive, a piece at a time, and count up
    // whatever figures it carries
    c.classList.add('in'); stagger(c); runCounters(c);
  }).catch((e) => {
    if (seq !== navSeq) return;
    // a page that could not load says so in red, with a way to try again — it
    // must never look like an empty list, and never show the server's own word
    c.innerHTML = errorBlock(e);
    c.classList.add('in');
  });
  else c.innerHTML = empty('Coming soon', 'wrench');
}
window.go = go;

/* what somebody sees on a page their rights do not cover: an old link, a saved
   route, a notification about something they no longer handle */
async function noAccessPage(c) {
  const home = state.nav && state.nav[0] ? state.nav[0][0] : 'profile';
  c.innerHTML = `<div class="card no-access empty"><div class="em" aria-hidden="true">${ic('lock', 28)}</div>
    <b class="empty-h na-t">You do not have access to this page</b>
    <div class="empty-s">Your rights do not include it. If you need it for your work, ask the studio to add it.</div>
    <div class="empty-act"><button class="btn sec sm" onclick="go(${jsq(home)})">Back to the start</button></div></div>`;
}

function updateBackBtn() {
  // On the first screen with nothing behind it there is nowhere to go back to,
  // so it steps aside — keeping its place, so the header does not jump.
  const b = document.getElementById('backBtn');
  if (!b) return;
  b.style.display = 'flex';
  const atStart = !state.stack.length && state.nav && state.nav[0] && state.page === state.nav[0][0];
  b.style.visibility = atStart ? 'hidden' : '';
}
function goBack() {
  if (state.stack.length) history.back();
  else if (state.page !== state.nav[0][0]) go(state.nav[0][0]); // no history: go Home
}
window.goBack = goBack;

/* hardware / gesture back (Android back, swipe): close an open overlay first,
   otherwise step back to the previous screen instead of leaving the app */
window.addEventListener('popstate', () => {
  // a question on top is answered "no" first; the screen behind it stays
  if (closeAsk()) { try { history.pushState({}, ''); } catch (e) {} return; }
  const mr = document.getElementById('modal-root');
  if (mr && mr.innerHTML.trim()) { mr.innerHTML = ''; try { history.pushState({}, ''); } catch (e) {} return; }
  const dr = document.getElementById('drawer-root');
  if (dr && dr.innerHTML.trim()) { dr.innerHTML = ''; try { history.pushState({}, ''); } catch (e) {} return; }
  if (state.stack.length) { const prev = state.stack.pop(); go(prev, { _back: true }); }
});

/* live name search: hides rows whose [data-name] doesn't contain the query (no re-render, keeps focus) */
window.liveSearch = (q, sel) => {
  const box = document.querySelector(sel); if (!box) return;
  const t = (q || '').trim().toLowerCase();
  box.querySelectorAll('[data-name]').forEach((el) => { el.style.display = el.dataset.name.includes(t) ? '' : 'none'; });
};

/* A page's heading. On its own the page gets the same heading as an app (its
   name at the one page-title size), so a page opened straight from the apps
   looks like one opened inside an app. Inside an app the app's own head is
   already above it, so only a plain section title is drawn. The icon argument
   is still accepted from older callers and is no longer drawn. */
function title(t) {
  if (window._inGroup) return `<div class="page-title" dir="auto">${esc(t)}</div>`;
  return headRow(t);
}
/* The empty-list block: a line icon on a soft rounded square, a bold line,
   and an optional hint under it. It spans the full width even inside a grid.
   The icon is a name from ICONS.
     empty('No tasks yet', 'pen')                         — full page
     empty('No tasks yet', 'pen', 'Homework shows here')  — with a hint
     empty('No payments yet', 'credit-card', { sm: true }) — compact, in a card or sheet
     empty(msg, icon, { hint, sm, action })              — action = button HTML
   The server's bare "forbidden" is never shown as the line (see plainError). */
function empty(msg, em, opts) {
  const o = typeof opts === 'string' ? (opts === 'sm' ? { sm: true } : { hint: opts }) : (opts || {});
  const icon = glyph(em == null || em === '' || em === '—' ? 'inbox' : em, o.sm ? 22 : 28);
  const line = /^(forbidden|unauthori[sz]ed)$/i.test(String(msg || '').trim()) ? plainError(msg) : msg;
  return `<div class="empty${o.sm ? ' sm' : ''}"><div class="em" aria-hidden="true">${icon}</div><b class="empty-h">${esc(line)}</b>`
    + `${o.hint ? `<div class="empty-s">${esc(o.hint)}</div>` : ''}${o.action ? `<div class="empty-act">${o.action}</div>` : ''}</div>`;
}
const emptyBlock = (msg, opts = {}) => empty(msg, opts.icon, opts);
/* "Could not load" — a red box with what went wrong in plain words and a Try
   again button that runs the page again. Never the same look as "empty".
   `retry` is the onclick code; by default it reloads the page that is open. */
function errorBlock(e, retry) {
  return `<div class="load-error" role="alert"><span class="le-ic" aria-hidden="true">${ic('alert', 20)}</span>`
    + `<span class="le-t">${esc(plainError(e))}</span>`
    + `<button type="button" class="btn sec sm" onclick="${retry || 'go(state.page)'}">Try again</button></div>`;
}
window.empty = empty; window.emptyBlock = emptyBlock; window.errorBlock = errorBlock; window.title = title;

/* ---------- shared pieces every screen draws the same way (step 6) ----------
   Wherever one of these takes code to run (onclick, onchange, more, retry…),
   the code goes into the attribute just as it is — the same as writing
   onclick="…" by hand — so a text value inside it goes through jsq(), and a
   number through Number(). Labels and titles are escaped here. */
/* A round 40 px button holding only an icon (a name from ICONS, or ready
   HTML). `label` is what a screen reader says and what shows on a long press,
   so every icon gets one. */
function iconBtn(icon, label, onclick, cls) {
  return `<button type="button" class="icon-btn${cls ? ' ' + esc(cls) : ''}" onclick="${onclick}" aria-label="${esc(label)}" title="${esc(label)}">${glyph(icon, 18)}</button>`;
}
/* A status word as a small coloured pill: kind is ok, warn, bad or muted.
   The pill is written in sentence case, not capitals: a pill often carries a
   length of time ("Late 1h 35m"), and capitals turned that into "1H 35M",
   unlike every other duration on the screen. A word sent in lower case
   ("overdue") gets its first letter raised here instead. */
function pillHtml(text, kind) {
  const k = ['ok', 'warn', 'bad', 'muted'].includes(kind) ? kind : 'muted';
  const t = String(text == null ? '' : text);
  return `<span class="pill ${k}">${esc(t.charAt(0).toUpperCase() + t.slice(1))}</span>`;
}
/* Section tabs inside a screen: one sliding row of plain words, 40 px tall,
   the open one underlined. tabs = [[key, label, icon], …] — the icon is still
   accepted from callers and not drawn: words alone keep the strip short and
   quiet. fn is the name of the global function that is called with the key,
   e.g. tabsBar(tabs, tab, 'finTab'). */
function tabsBar(tabs, current, fn, cls) {
  return `<div class="dtabs${cls ? ' ' + esc(cls) : ''}" role="tablist">${tabs.map(([k, l]) => `<button type="button" role="tab" aria-selected="${k === current}" class="dtab${k === current ? ' on' : ''}" onclick="${fn}(${jsq(k)})">`
    + `${esc(l)}</button>`).join('')}</div>`;
}
/* Filter chips: small, outlined, the chosen one filled dark. Same call shape
   as tabsBar; items = [[key, label], …]. */
function chipsBar(items, current, fn, cls) {
  return `<div class="filters${cls ? ' ' + esc(cls) : ''}">${items.map(([k, l]) => `<button type="button" class="chip${k === current ? ' active' : ''}" aria-pressed="${k === current}" onclick="${fn}(${jsq(k)})">${esc(l)}</button>`).join('')}</div>`;
}
/* Several questions along one line, with a hairline between them. Two rows of
   chips cost a phone more height than the answers are worth, and the row
   scrolls sideways if the answers do not fit. */
function chipsRow(groups) {
  const one = ([items, current, fn]) => items.map(([k, l]) =>
    `<button type="button" class="chip${k === current ? ' active' : ''}" aria-pressed="${k === current}" onclick="${fn}(${jsq(k)})">${esc(l)}</button>`).join('');
  return `<div class="filters">${groups.filter(Boolean).map(one).join('<span class="chip-sep" aria-hidden="true"></span>')}</div>`;
}
/* The one "⚙ Filter" chip that opens a sheet of the less used choices; it
   shows how many are switched on, and looks chosen while any is. */
function filterChip(label, count, onclick) {
  const n = Number(count) || 0;
  return `<button type="button" class="chip chip-f${n ? ' has' : ''}" onclick="${onclick}">${esc(label || 'Filter')}${n ? ` <span class="ct">${n}</span>` : ''}</button>`;
}
/* A month picker that never shows "--------- ----" when nothing is picked:
   the empty box says "Any month" instead. o = { value, onchange, placeholder,
   id, name, min, max, chip }. onchange is the code to run, as in any onchange
   attribute (this.value is the "YYYY-MM"). chip: true draws it as a filter
   chip for a chip row; otherwise it is a 44 px field. */
function monthBox(o = {}) {
  const v = o.value || '';
  const ph = o.placeholder || 'Any month';
  const shown = v ? fmtMonth(v) : ph;
  const attrs = `type="month" value="${esc(v)}"${o.id ? ` id="${esc(o.id)}"` : ''}${o.name ? ` name="${esc(o.name)}"` : ''}`
    + `${o.min ? ` min="${esc(o.min)}"` : ''}${o.max ? ` max="${esc(o.max)}"` : ''}`
    + ` aria-label="${esc(o.label || 'Month')}" oninput="monthBoxSync(this)" onchange="monthBoxSync(this);${o.onchange || ''}"`;
  if (o.chip) {
    return `<span class="chip chip-f month-chip${v ? ' has' : ''}" data-ph="${esc(ph)}"><span class="mc-ic" aria-hidden="true">${ic('calendar', 15)}</span> <span class="mb-v">${esc(shown)}</span>`
      + `<input ${attrs} onclick="try{this.showPicker()}catch(e){}" /></span>`;
  }
  return `<div class="month-box${v ? '' : ' is-empty'}" data-ph="${esc(ph)}"><span class="mb-ic" aria-hidden="true">${ic('calendar', 18)}</span>`
    + `<input ${attrs} /><span class="mb-ph" aria-hidden="true">${esc(ph)}</span></div>`;
}
window.monthBoxSync = (el) => {
  const box = el && el.closest('.month-box, .month-chip');
  if (!box) return;
  box.classList.toggle('is-empty', !el.value);
  box.classList.toggle('has', !!el.value);
  const v = box.querySelector('.mb-v');
  if (v) v.textContent = el.value ? fmtMonth(el.value) : (box.dataset.ph || 'Any month');
};
/* The search box: one look everywhere, 44 px, 16 px text. oninput is the code
   to run (this.value is what was typed). */
function searchBox(o = {}) {
  return `<div class="search-box"><span class="sb-ic" aria-hidden="true">${ic('search', 18)}</span><input type="search" enterkeyhint="search" autocomplete="off"`
    + `${o.id ? ` id="${esc(o.id)}"` : ''} value="${esc(o.value || '')}" placeholder="${esc(o.placeholder || 'Search…')}" aria-label="${esc(o.placeholder || 'Search')}"`
    + `${o.oninput ? ` oninput="${o.oninput}"` : ''} /></div>`;
}
/* One list row. o = {
     pic: image URL (36 px, rounded, lazy) — or icon: a name from ICONS, or initials — or avatar: ready HTML
     title (text), sub (HTML — escape what goes in it), titleHtml (HTML instead of title)
     amount (HTML, e.g. money(x)), amountSub (HTML), amountCls ('ok' | 'bad' | …)
     onclick (code: the whole row opens it, and gets a ›)
     more (code for a "•••" button that opens the row's actions; or actions: [...]
       to have it open actionSheet(actions) — see below)
     end (extra HTML at the end, e.g. one small button), cls, attrs (raw attributes) }
   Long names shorten with "…" on one line; the amount never wraps. */
const _rowActs = [];
function listRow(o = {}) {
  const pic = o.avatar ? o.avatar
    : o.pic ? `<span class="lr-pic"><img src="${esc(mediaUrl(o.pic))}" alt="" loading="lazy" decoding="async"/></span>`
      : o.icon != null && o.icon !== '' ? `<span class="lr-pic">${ICONS[o.icon] ? ic(o.icon, 20) : esc(o.icon)}</span>` : '';
  const t = o.titleHtml != null ? o.titleHtml : esc(o.title || '');
  const amt = o.amount != null && o.amount !== ''
    ? `<div class="lr-amt${o.amountCls ? ' ' + esc(o.amountCls) : ''}${isZeroMoney(o.amount) ? ' zero' : ''}">${o.amount}${o.amountSub ? `<small>${o.amountSub}</small>` : ''}</div>` : '';
  let more = '';
  if (o.actions && o.actions.length) {
    const i = _rowActs.push(o.actions) - 1;
    more = `<button type="button" class="icon-btn plain lr-more" onclick="event.stopPropagation();rowActions(${i})" aria-label="More actions" title="More actions">•••</button>`;
  } else if (o.more) {
    more = `<button type="button" class="icon-btn plain lr-more" onclick="event.stopPropagation();${o.more}" aria-label="More actions" title="More actions">•••</button>`;
  }
  // bar: {done, total} — how much of the row's money is in, drawn under it.
  // "39,000 left" is a figure to read; the bar is read without reading. Only
  // where the total is real, so a dress with no price yet keeps its one line.
  let bar = '';
  if (o.bar) {
    const total = Number(o.bar.total || 0);
    const done = Math.max(0, Number(o.bar.done || 0));
    if (total > 0) {
      const pct = Math.max(0, Math.min(100, (done / total) * 100));
      bar = `<div class="lr-bar${pct >= 99.5 ? ' full' : ''}" role="img" aria-label="${esc(o.bar.label || `${Math.round(pct)}% paid`)}">`
        + `<span style="width:${pct.toFixed(2)}%"></span></div>`;
    }
  }
  const open = o.onclick ? ` onclick="${o.onclick}" role="button" tabindex="0"` : '';
  const line = `${pic}<div class="lr-main"><div class="lr-t">${t}</div>${o.sub ? `<div class="lr-d">${o.sub}</div>` : ''}</div>`
    + `${amt}${o.end || ''}${more}${o.onclick && !more ? '<span class="lr-chev" aria-hidden="true">›</span>' : ''}`;
  const cls = `list-row${o.onclick ? ' tap' : ''}${bar ? ' has-bar' : ''}${o.cls ? ' ' + esc(o.cls) : ''}`;
  return `<div class="${cls}"${open}${o.attrs ? ' ' + o.attrs : ''}>`
    + (bar ? `<div class="lr-line">${line}</div>${bar}` : line) + '</div>';
}
window.rowActions = (i) => { const a = _rowActs[i]; if (a) actionSheet(a); };
/* The small sheet behind a row's "•••": the same actions the row's icons used
   to offer, with the same handlers. items = [{ label, icon, onclick (code) or
   run (function), danger, hint }]. A danger item (Delete) always comes last
   and is the only red one; its own handler still asks before deleting. The
   sheet closes first, so a confirm or a form the action opens is not wiped. */
let _asItems = [];
function actionSheet(items, opts = {}) {
  const list = (items || []).filter(Boolean);
  _asItems = list.filter((x) => !x.danger).concat(list.filter((x) => x.danger));
  // an action given as code runs straight from its button, exactly as it did
  // from the row's own icon; one given as a function goes through asRun
  const act = (x, i) => (x.onclick && typeof x.run !== 'function'
    ? `${x.keepOpen ? '' : 'closeModal();'}${x.onclick}` : `asRun(${i})`);
  modal(`${opts.title ? `<h3>${esc(opts.title)}</h3>` : ''}<div class="act-sheet">${_asItems.map((x, i) => `<button type="button" class="as-item${x.danger ? ' danger' : ''}${x.on ? ' on' : ''}" onclick="${act(x, i)}">`
    + `${x.icon ? `<span class="as-ic" aria-hidden="true">${glyph(x.icon, 20)}</span>` : ''}<span class="as-l">${esc(x.label)}${x.hint ? `<small>${esc(x.hint)}</small>` : ''}</span>${x.on ? '<span class="as-on" aria-hidden="true">✓</span>' : ''}</button>`).join('')}</div>`);
}
window.asRun = (i) => {
  const x = _asItems[i];
  if (!x) return;
  if (!x.keepOpen) closeModal();
  if (typeof x.run === 'function') x.run();
};
/* Three figures side by side (Value / Collected / To collect).
   cells = [[label, valueHtml, cls], …]; cls 'ok' or 'bad' colours the figure. */
function kpis(cells) {
  const c = (cells || []).filter(Boolean);
  // a short figure (a count, "7h 30m") has room to be big like the overview
  // tiles; a long amount keeps the size that still fits three to a row
  const short = (v) => String(v == null ? '' : v).replace(/<[^>]*>/g, '').trim().length <= 8;
  return `<div class="kpis${c.length === 2 ? ' two' : ''}">${c.map(([l, v, cls]) => `<div class="kpi"><div class="t-label">${esc(l)}</div><div class="kpi-v${cls ? ' ' + esc(cls) : ''}${isZeroMoney(v) ? ' zero' : ''}${short(v) ? ' big' : ''}">${v}</div></div>`).join('')}</div>`;
}
/* The one headline figure on a screen, on the brand gradient: a small label,
   the figure (26 px, plain bold, never serif) and a line under it. */
function figHero(label, valueHtml, sub) {
  return `<div class="fig-hero"><div class="t-label">${esc(label)}</div><div class="t-fig">${valueHtml}</div>${sub ? `<div class="fh-s">${sub}</div>` : ''}</div>`;
}
/* An amount of nothing ("0 EGP", "−0.00 EGP") — it is drawn grey, whatever
   colour its kind would have had: a green "0 EGP remaining" read as good news. */
function isZeroMoney(html) {
  const t = String(html == null ? '' : html).replace(/<[^>]*>/g, '').trim();
  return /^[−-]?\s?0(?:\.0+)?\s+\S+$/.test(t);
}

/* ---------- lists that scan ----------
   One word for each status, everywhere, and the pill colour that goes with it:
   muted for the ordinary state, warn for money still owed but not late, bad
   only for a real problem. statusPill('money', 'overpaid', '+17,500'). */
const STATUS = {
  dress: { open: { t: 'New', k: 'muted' }, in_progress: { t: 'In progress', k: 'warn' }, delivered: { t: 'Delivered', k: 'ok' } },
  money: {
    paid: { t: 'Paid', k: 'muted' }, partial: { t: 'Partial', k: 'warn' }, owed: { t: 'Owed', k: 'warn' },
    overdue: { t: 'Overdue', k: 'bad' }, overpaid: { t: 'Overpaid', k: 'bad' },
  },
};
function statusPill(group, key, extra) {
  const s = (STATUS[group] || {})[key];
  return s ? pillHtml(s.t + (extra ? ' ' + extra : ''), s.k) : '';
}
/* Inside a month section the month is in the heading, so a row says only the
   day: "Sat 28". Anything it cannot read goes to fmtDay as before. */
const _WD = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
function fmtWeekday(s) {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(s || ''));
  if (!m) return fmtDay(s);
  const d = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
  return isNaN(d) ? fmtDay(s) : `${_WD[d.getDay()]}\u00a0${Number(m[3])}`;
}
/* A section heading in a list: the label, and on the other side what is in it
   (a count and a total; HTML — money0() goes straight in). */
function lsec(label, right) {
  return `<div class="lsec" role="heading" aria-level="3"><span class="ls-l">${esc(label)}</span>${right ? `<span class="ls-r">${right}</span>` : ''}</div>`;
}
/* The rows put in groups that share a key. The groups come in the order their
   first row comes (the lists are sorted newest first), and a row out of place
   still joins its own group rather than starting a second "November".
   keyOf(x) gives { key, label }. */
function groupRuns(items, keyOf) {
  const out = [], at = new Map();
  (items || []).forEach((x) => {
    const k = keyOf(x) || { key: '', label: 'No date' };
    let g = at.get(k.key);
    if (!g) { g = { key: k.key, label: k.label, items: [] }; at.set(k.key, g); out.push(g); }
    g.items.push(x);
  });
  return out;
}
/* The month a stored date or date-time belongs to, for groupRuns. */
function monthOfDay(s) {
  const ym = String(s || '').slice(0, 7);
  return /^\d{4}-\d{2}$/.test(ym) ? { key: ym, label: fmtMonth(ym) } : { key: '', label: 'No date' };
}
/* A long list as sections, each its own card under a sticky heading.
   o = { key: x => { key, label } (by default the month of o.date(x)),
         date: x => stored date, row: x => list row HTML,
         amount: x => number (the heading then says "13 · 3,423 EGP"),
         cls: the card's classes (default 'card list') } */
function listSections(items, o = {}) {
  const keyOf = o.key || ((x) => monthOfDay(o.date ? o.date(x) : ''));
  return groupRuns(items, keyOf).map((g) => {
    const right = o.amount ? `${g.items.length} · ${money0(g.items.reduce((a, x) => a + (Number(o.amount(x)) || 0), 0))}` : '';
    return lsec(g.label, right) + `<div class="${o.cls || 'card list'} lsec-card">${g.items.map(o.row).join('')}</div>`;
  }).join('');
}
Object.assign(window, { iconBtn, pillHtml, tabsBar, chipsBar, filterChip, monthBox, searchBox, listRow, actionSheet, kpis, figHero,
  isZeroMoney, STATUS, statusPill, fmtWeekday, lsec, groupRuns, monthOfDay, listSections });

/* ---------- animated dress watermark (sits behind a screen's content) ---------- */
const DRESS_PATH = 'M68 34 L100 60 L132 34 C140 62 124 100 118 130 C152 172 180 240 184 286 '
  + 'C150 300 50 300 16 286 C20 240 48 172 82 130 C76 100 60 62 68 34 Z';
function dressWatermark() {
  return `<div class="dress-wm" aria-hidden="true">
    <svg viewBox="0 0 200 300" fill="none" xmlns="http://www.w3.org/2000/svg">
      <defs><linearGradient id="dwmG" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0" style="stop-color:var(--primary)"/><stop offset=".5" style="stop-color:var(--primary-mid)"/><stop offset="1" style="stop-color:var(--accent)"/>
      </linearGradient></defs>
      <path class="dwm-fill" d="${DRESS_PATH}" fill="url(#dwmG)"/>
      <path class="dwm-stroke" d="${DRESS_PATH}" stroke="url(#dwmG)" stroke-width="1.5" stroke-linejoin="round" stroke-opacity=".5"/>
      <g class="dwm-detail" stroke="url(#dwmG)" stroke-width="1.1" stroke-linecap="round" stroke-opacity=".34">
        <path d="M70 37 Q100 45 130 37"/>
        <path d="M82 130 Q100 137 118 130"/>
        <path d="M100 137 L100 290"/>
        <path d="M92 141 Q76 212 56 288"/>
        <path d="M108 141 Q124 212 144 288"/>
      </g>
    </svg>
  </div>`;
}

/* ---------- Face ID / fingerprint sign-in ----------
   The browser speaks ArrayBuffers and the server speaks base64url, so the two
   helpers below are most of the work. Everything secret stays on the device:
   what crosses the wire is a signature over a challenge the server just made. */
const pkToB64 = (buf) => btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const pkFromB64 = (s) => {
  const t = String(s).replace(/-/g, '+').replace(/_/g, '/');
  const bin = atob(t + '='.repeat((4 - (t.length % 4)) % 4));
  return Uint8Array.from(bin, (c) => c.charCodeAt(0));
};
// Apple calls it Face ID, everyone else calls it something else; say what the
// person in front of the screen will recognise.
function faceLabel() {
  const ua = navigator.userAgent || '';
  if (/iPhone|iPad/i.test(ua)) return 'Face ID /&nbsp;Touch ID';
  if (/Macintosh/i.test(ua)) return 'Touch ID';
  if (/Android/i.test(ua)) return 'Fingerprint /&nbsp;Face';
  return 'Device unlock';
}
async function hasPlatformAuthenticator() {
  try {
    if (!window.PublicKeyCredential || !window.isSecureContext) return false;
    return await PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable();
  } catch (e) { return false; }
}
// A cancelled prompt is the person changing their mind, not a fault to shout at.
const pkCancelled = (e) => e && (e.name === 'NotAllowedError' || e.name === 'AbortError');

window.passkeyRegister = async () => {
  if (!(await hasPlatformAuthenticator())) return toast('This device cannot do that', 'error');
  try {
    const o = await POST('/api/passkey/register/start', {});
    const cred = await navigator.credentials.create({
      publicKey: {
        challenge: pkFromB64(o.challenge),
        rp: o.rp,
        user: { id: pkFromB64(o.user.id), name: o.user.name, displayName: o.user.displayName },
        pubKeyCredParams: o.pubKeyCredParams,
        authenticatorSelection: o.authenticatorSelection,
        excludeCredentials: (o.excludeCredentials || []).map((c) => ({ type: c.type, id: pkFromB64(c.id) })),
        timeout: o.timeout,
        attestation: o.attestation,
      },
    });
    if (!cred) throw new Error('Nothing came back from the device');
    await POST('/api/passkey/register/finish', {
      challenge: o.challenge,
      response: {
        id: cred.id,
        clientDataJSON: pkToB64(cred.response.clientDataJSON),
        attestationObject: pkToB64(cred.response.attestationObject),
      },
    });
    pkRemember(true);
    toast('Done — just look at your phone next time ✓');
    // Refresh the list if the profile screen happens to be open; never navigate,
    // since this is usually answered from a prompt somewhere else entirely.
    if (typeof renderPasskeys === 'function') renderPasskeys();
  } catch (e) {
    if (pkCancelled(e)) return;
    toast(e.message || 'Could not set this up', 'error');
  }
};

window.passkeyLogin = async (opts) => {
  const o_ = opts || {};
  try {
    const typed = document.querySelector('#authForm input[name=email]');
    const email = typed ? (typed.value || '').trim() : '';
    const o = await POST('/api/passkey/login/start', email ? { email } : {});
    // Nothing to offer and no note saying this phone was set up: say so rather
    // than handing the request to the operating system, which answers an empty
    // list by asking to scan a QR code with another device.
    if (!(o.allowCredentials || []).length && !pkSetUpHere()) {
      throw new Error('This phone is not set up yet. Sign in with your password once and it will offer to set it up.');
    }
    const req = {
      publicKey: {
        challenge: pkFromB64(o.challenge),
        rpId: o.rpId,
        allowCredentials: (o.allowCredentials || []).map((c) => ({ type: c.type, id: pkFromB64(c.id) })),
        userVerification: o.userVerification,
        timeout: o.timeout,
      },
    };
    // Conditional means: do not open anything, just wait, and offer the key if
    // the person taps the email box. Safari allows that without a gesture where
    // it refuses to open a prompt on its own.
    if (o_.conditional) req.mediation = 'conditional';
    const cred = await navigator.credentials.get(req);
    if (!cred) throw new Error('Nothing came back from the device');
    await POST('/api/passkey/login/finish', {
      challenge: o.challenge,
      response: {
        id: cred.id,
        clientDataJSON: pkToB64(cred.response.clientDataJSON),
        authenticatorData: pkToB64(cred.response.authenticatorData),
        signature: pkToB64(cred.response.signature),
      },
    });
    state.user = (await GET('/api/me')).user;
    await loadPerms(); await loadConfig();
    renderApp();
    return true;
  } catch (e) {
    if (pkCancelled(e)) return false;
    // Only "this device is not known here" means the note is stale. An expired
    // challenge or a dropped connection is a retry, not a reason to forget.
    if (/not set up/i.test(e.message || '')) pkRemember(false);
    // An attempt nobody asked for stays silent: it was a convenience, and the
    // button is still sitting there to be pressed.
    if (o_.quiet) return false;
    const el = document.getElementById('authErr');
    if (el) { el.textContent = e.message || 'Could not sign in with this device'; el.classList.remove('hidden'); }
    else toast(e.message || 'Could not sign in', 'error');
    return false;
  }
};
/* Opening Face ID without being asked to.

   Browsers disagree about this on purpose. Chrome on Android will open the
   prompt as the page loads; Safari will not, because a page that can raise
   Face ID unprompted can raise it over and over until somebody glances at the
   screen. So: ask straight away, and where that is refused, fall back to the
   conditional request, which opens nothing but offers the key the moment the
   email box is tapped. Either way the button is still there. */
window.autoPasskey = async () => {
  if (window.__pkAutoTried) return;
  window.__pkAutoTried = true;
  if (!pkSetUpHere()) return;
  if (!(await hasPlatformAuthenticator())) return;
  if (await passkeyLogin({ quiet: true })) return;   // signed in, nothing more to do
  try {
    if (!(await PublicKeyCredential.isConditionalMediationAvailable?.())) return;
    const inp = document.querySelector('#authForm input[name=email]');
    if (inp) inp.setAttribute('autocomplete', 'username webauthn');
    passkeyLogin({ quiet: true, conditional: true });  // left pending on purpose
  } catch (e) { /* the button remains */ }
};
window.faceLabel = faceLabel;
window.hasPlatformAuthenticator = hasPlatformAuthenticator;

/* Offering it at the one moment it makes sense: just after someone has typed
   the password they would rather not type again. Buried three taps deep in a
   settings screen, nobody ever finds it. */
// Whether this phone has been set up. Nobody is signed in on the sign-in
// screen, so the server cannot be asked — a note left on the device is the only
// way to know which button to lead with. It decides layout and nothing else, so
// a wrong answer costs a tap, never access.
const PK_HERE = 'pk-here';
const pkSetUpHere = () => { try { return localStorage.getItem(PK_HERE) === '1'; } catch (e) { return false; } };
const pkRemember = (on) => { try { on ? localStorage.setItem(PK_HERE, '1') : localStorage.removeItem(PK_HERE); } catch (e) {} };

const PK_ASKED = 'pk-asked';
const PK_ASKED_AT = 'pk-asked-at';
window.offerPasskey = async () => {
  try {
    if (!(await hasPlatformAuthenticator())) return;
    // Asked once, it goes quiet for a fortnight — not forever, since a "not
    // now" on a busy morning should not be the last the studio ever hears of
    // it. It used to wait for two refusals, and closing it with ✕ counted as
    // none, so it came back on every reload. My Profile has it any time.
    let when = 0;
    try { when = Number(localStorage.getItem(PK_ASKED_AT) || 0); } catch (e) { when = 0; }
    if (Date.now() - when < 14 * 24 * 3600 * 1000) return;
    // Only once per visit, however many times the app is re-rendered.
    if (window.__pkOffered) return;
    window.__pkOffered = true;
    const keys = await GET('/api/passkeys').catch(() => []);
    if (keys.some((k) => k.usable_here)) return; // already set up on this phone
    // Being shown is what counts, however it is closed.
    try { localStorage.setItem(PK_ASKED_AT, String(Date.now())); } catch (e) {}
    modal(`<h3 style="margin:0 0 6px">Skip the password next time?</h3>
      <p class="hint" style="margin:0 0 4px">Unlock with ${faceLabel()} instead. Your face stays on this phone — the studio never sees it.</p>
      <button class="btn" style="margin-top:16px" onclick="closeModal();passkeyRegister()">${ic('scan-face', 18, 'ic-lead')}${faceLabel()}</button>
      <button class="btn ghost" style="margin-top:8px" onclick="dismissPasskeyOffer()">Not now</button>`);
  } catch (e) { /* never let this get in the way of signing in */ }
};
window.dismissPasskeyOffer = () => {
  try {
    localStorage.setItem(PK_ASKED, String(Number(localStorage.getItem(PK_ASKED) || 0) + 1));
    localStorage.setItem(PK_ASKED_AT, String(Date.now()));
  } catch (e) {}
  closeModal();
};

/* The pieces of a screen land a frame apart instead of all together: a list
   that arrives in one block reads as a picture of a list; the same list a frame
   apart reads as the app putting it there. Capped at ten, so a long list is not
   still arriving a second after it was asked for, and skipped outright when the
   phone has asked for less movement — the CSS holds no delay of its own, so
   skipping it leaves everything arriving at once rather than not at all. */
function stagger(root) {
  if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  (root || document).querySelectorAll('.apps-grid,.card.list,.kpis').forEach((g) => {
    let i = 0;
    for (const el of g.children) {
      if (i > 9) break;
      el.style.animationDelay = (i * 34) + 'ms';
      // a row's money bar fills just behind the row itself: let it start on
      // time and it has finished growing before the row it belongs to is there
      const fill = el.querySelector(':scope > .lr-bar > span');
      if (fill) fill.style.animationDelay = (i * 34 + 130) + 'ms';
      i += 1;
    }
  });
}
window.stagger = stagger;

/* ---------- count-up for stat numbers: <div class="n" data-count="70000" data-fmt="money"> ---------- */
function runCounters(root) {
  const reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  (root || document).querySelectorAll('[data-count]').forEach((el) => {
    const to = Number(el.dataset.count || 0);
    // Written with textContent, so the plain form: markup here would be read out
    // character by character instead of rendered.
    const fmt = el.dataset.fmt === 'money' ? moneyText
      : el.dataset.fmt === 'money0' ? money0Text
        : (v) => Number(v).toLocaleString('en-US');
    if (reduce || !to) { el.textContent = fmt(to); return; }
    const dur = 900; let t0 = null;
    const step = (t) => {
      if (t0 === null) t0 = t;
      const p = Math.min(1, (t - t0) / dur);
      // the last frame lands on the figure itself, not a rounded one: a profit
      // that reads 342,278 under a sum that makes 342,278.03 is wrong
      el.textContent = fmt(p >= 1 ? to : Math.round(to * (1 - Math.pow(1 - p, 3))));
      if (p < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  });
}
window.dressWatermark = dressWatermark;
window.runCounters = runCounters;


/* ---------- per-tile colour slice: [start, end, glow] ---------- */
const TILE_TINT = {
  students: ['var(--primary)', 'var(--sec-rounds-2)', 'var(--primary-rgb)'],
  members:  ['var(--sec-members)', 'var(--sec-members-2)', 'var(--sec-members-rgb)'],
  finance:  ['var(--sec-finance)', 'var(--sec-finance-2)', 'var(--sec-finance-rgb)'],
  courses:  ['var(--sec-courses)', 'var(--sec-courses-2)', 'var(--sec-courses-rgb)'],
  homework: ['var(--accent)', 'var(--sec-homework-2)', 'var(--accent-rgb)'],
  quizzes:  ['var(--sec-quizzes)', 'var(--sec-quizzes-2)', 'var(--sec-quizzes-rgb)'],
  dresses:  ['var(--accent-deep)', 'var(--sec-dresses-2)', 'var(--accent-deep-rgb)'],
  dalia:    ['var(--primary-mid)', 'var(--sec-dalia-2)', 'var(--primary-mid-rgb)'],
  myattendance: ['var(--sec-attendance)', 'var(--sec-attendance-2)', 'var(--sec-attendance-rgb)'],
  notes:    ['var(--sec-notes)', 'var(--sec-notes-2)', 'var(--sec-notes-rgb)'],
  mypay:    ['var(--sec-finance)', 'var(--sec-finance-2)', 'var(--sec-finance-rgb)'],
  about:    ['var(--muted)', 'var(--sec-about-2)', 'var(--muted-rgb)'],
  rounds:   ['var(--sec-rounds)', 'var(--sec-rounds-2)', 'var(--sec-rounds-rgb)'],
  clients:  ['var(--accent-ink)', 'var(--sec-clients-2)', 'var(--accent-ink-rgb)'],
  help:     ['var(--teal)', 'var(--teal-soft)', 'var(--teal-rgb)'],
  chats:    ['var(--teal)', 'var(--teal-soft)', 'var(--teal-rgb)'],
  dressmoney: ['var(--sec-finance)', 'var(--sec-finance-2)', 'var(--sec-finance-rgb)'],
  dressmargin: ['var(--sec-margin)', 'var(--sec-margin-2)', 'var(--sec-margin-rgb)'],
  collections: ['var(--sec-finance)', 'var(--sec-finance-2)', 'var(--sec-finance-rgb)'],
  staff:    ['var(--teal)', 'var(--teal-soft)', 'var(--teal-rgb)'],
  purchases: ['var(--teal)', 'var(--teal-soft)', 'var(--teal-rgb)'],
  expenses: ['var(--sec-expenses)', 'var(--sec-expenses-2)', 'var(--sec-expenses-rgb)'],
  vendors:  ['var(--sec-vendors)', 'var(--sec-vendors-2)', 'var(--sec-vendors-rgb)'],
};
function tintVars(key) {
  const [c1, c2, glow] = TILE_TINT[key] || TILE_TINT.students;
  return `--c1:${c1};--c2:${c2};--glow:${glow}`;
}

/* menu tiles: [page, icon name, label] */
function tilesHtml(items) {
  return `<div class="tiles">${items.map(([p, e, t]) => `<div class="tile" style="${tintVars(p)}" onclick="go('${p}')">
    <div class="em"><span>${glyph(e, 24)}</span></div><div class="t">${esc(t)}</div></div>`).join('')}</div>`;
}
/* elegant nav list: rows of [page, icon name, label, meta-html] — replaces the tile grid.
   Each row: a line icon on a quiet square, the name, a line under it, a ›. */
function navList(rows, flush) {
  return `<div class="nav-list${flush ? ' flush' : ''}">${rows.map(([p, e, label, meta, act], i) => `
    <div class="nav-row" style="${tintVars(p)};--d:${(0.05 + i * 0.055).toFixed(3)}s" onclick="${act || `go('${p}')`}">
      <span class="rail"></span>
      <span class="ic">${glyph(e, 20)}</span>
      <span class="txt"><span class="nm">${esc(label)}</span><span class="meta">${meta || ''}</span></span>
      <span class="chev">›</span>
    </div>`).join('')}</div>`;
}

/* One of the houses: a branded block that holds its own sections and figures.
   o = { name, kind, summary, c1, c2, glow, rows, figures, collapse }
   With `collapse` set, the coloured head is the handle: tapping it drops the
   whole dashboard underneath, so the top of the screen stays a short list of
   the houses rather than everything at once. */
function brandGroup(o) {
  const figs = (o.figures || []).map((f) => `<div class="fig">
      <div class="v"${f.color ? ` style="color:${f.color}"` : ''} data-count="${f.value}"${f.money ? ' data-fmt="money"' : ''}>${f.money ? money(0) : 0}</div>
      <div class="k">${esc(f.label)}</div></div>`).join('');
  const body = `${o.content !== undefined ? `<div class="bg-body">${o.content}</div>` : navList(o.rows, true)}
    ${figs ? `<div class="bg-figs"><div class="fig-row${(o.figures || []).length > 3 ? ' wrap' : ''}"${o.figuresGo ? ` onclick="${o.figuresGo}"` : ''}>${figs}</div></div>` : ''}`;
  const head = `<div class="bg-name">${esc(o.name)}</div>
      <div class="bg-kind">${esc(o.kind)}</div>
      ${o.summary ? `<div class="bg-sum">${o.summary}</div>` : ''}`;
  const vars = `--c1:${o.c1};--c2:${o.c2};--glow:${o.glow}`;
  if (!o.collapse) {
    return `<div class="brand-group" style="${vars}"><div class="bg-head">${head}</div>${body}</div>`;
  }
  const open = (window._bgOpen || {})[o.collapse];
  return `<div class="brand-group bg-acc${open ? ' open' : ''}" data-k="${o.collapse}" style="${vars}">
    <div class="bg-head" onclick="toggleBrand('${o.collapse}')">${head}<span class="bg-chev">›</span></div>
    <div class="bg-panel">${body}</div>
  </div>`;
}
window.toggleBrand = (k) => {
  const el = document.querySelector(`.bg-acc[data-k="${k}"]`);
  if (!el) return;
  window._bgOpen = window._bgOpen || {};
  window._bgOpen[k] = el.classList.toggle('open');
  if (window._bgOpen[k]) runCounters(el); // the figures count up the first time they are seen
};
const big = (v) => `<b>${typeof v === 'number' ? v.toLocaleString('en-US') : esc(String(v))}</b>`;
window.tilesHtml = tilesHtml;
window.tintVars = tintVars;
window.navList = navList;
window.brandGroup = brandGroup;
window.big = big;
window.moneyText = moneyText;
window.money0 = money0;
window.money0Text = money0Text;

const PAGES = {};

/* ---------- the home screen: greeting, one card, the apps ---------- */
/* which app a notification belongs to, for the red number on its icon. It
   follows the notification's own link (the place tapping it in the bell opens),
   so the number sits on the icon that actually holds the item: an admin's
   "salary received" opens HR > Staff, not Finance. Only a notification without
   a link falls back to its type. Nothing, if that app is not on her home. */
function notifApp(x, apps) {
  const on = (k) => (k && apps.includes(k) ? k : null);
  let p = x.link_page || '';
  if (p) {
    if (p === 'chats' || p === 'help' || p === 'chat') return on('messages');
    if (p === 'dress') p = canApp('dresses', 'view') ? 'dresses' : 'mydresses';
    else if (p === 'floatcost') p = pageAllowed('floats') ? 'floats' : 'myfloat';
    else if (p === 'home') p = homeLinkPage(); // same place openNotif sends it
    p = goAlias(p);
    return on(p) || on(groupOf(p));
  }
  const r = state.user.role;
  switch (x.type) {
    case 'dress': case 'assign':
      return on((r === 'customer' || !canApp('dresses', 'view')) ? 'mydresses' : 'app_dresses');
    case 'task': case 'submission':
      return on('classroom');
    case 'course':
      return on(canApp('academy', 'view') ? 'academy' : 'classroom');
    case 'leave': case 'advance': case 'absence': case 'attendance':
      if (canApp('hr', 'approve')) return on('hr');
      return on(r === 'trainee' ? 'myattendance' : 'me');
    case 'salary':
      return on(canApp('hr', 'view') ? 'hr' : canApp('payroll', 'view') ? 'payroll' : 'me');
    case 'float':
      return on(canApp('finance', 'view') ? 'app_finance' : 'me');
    case 'payment':
      return on(r === 'trainee' ? 'mypay' : 'academy');
    case 'user':
      return on(pageAllowed('members') ? 'members' : 'academy');
    case 'chat':
      return on('messages');
    case 'feed':
      return on('feed');
    default:
      return null;
  }
}
/* An app's number counts only what arrived since she last opened that app:
   opening it is having looked, even if she never opens the bell list. */
function appSeen() { try { return JSON.parse(localStorage.getItem('dalia_appseen') || '{}') || {}; } catch (e) { return {}; } }
function markAppSeen(k) {
  try { const s = appSeen(); s[k] = Date.now(); localStorage.setItem('dalia_appseen', JSON.stringify(s)); } catch (e) {}
}
async function loadHomeBadges(c) {
  let items = [];
  try { items = ((await GET('/api/notifications')) || {}).items || []; } catch (e) { return; }
  const apps = homeApps();
  const seen = appSeen();
  const n = {};
  items.forEach((x) => {
    if (x.is_read) return;
    const k = notifApp(x, apps);
    if (!k) return;
    const t = new Date(String(x.created_at || '').replace(' ', 'T') + 'Z').getTime();
    if (seen[k] && !isNaN(t) && t <= seen[k]) return;
    n[k] = (n[k] || 0) + 1;
  });
  c.querySelectorAll('.app-badge[data-app]').forEach((b) => {
    const v = n[b.dataset.app] || 0;
    if (v > 0) { b.textContent = v > 99 ? '99+' : String(v); b.hidden = false; }
  });
}
/* Materials running low (stock.js) add to the number on the Purchases icon —
   or on Stock, for staff — so somebody who buys sees it without opening the
   app. Only for whoever may open the stock list; never breaks the home. */
async function lowStockBadge(c) {
  if (!pageAllowed('stock') || typeof window.lowStockCount !== 'function') return;
  let n = 0;
  try { n = await window.lowStockCount(); } catch (e) { return; }
  if (!(n > 0)) return;
  const b = c.querySelector('.app-badge[data-app="app_purchases"]') || c.querySelector('.app-badge[data-app="stock"]');
  if (!b) return;
  const had = b.hidden ? 0 : (parseInt(b.textContent, 10) || 0);
  const v = had + n;
  b.textContent = v > 99 ? '99+' : String(v); b.hidden = false;
  // the number is new items + low materials: the label says both, and the
  // badge turns amber while something is low (the mock's amber badge)
  const low = `${n} material${n === 1 ? '' : 's'} running low`;
  b.title = had ? `${had} new · ${low}` : low;
  b.setAttribute('aria-label', b.title);
  b.classList.add('has-low');
}
function homeGreeting() {
  const u = state.user;
  const first = String(u.name || '').trim().split(/\s+/)[0] || '';
  if (!isTeam() && u.role !== 'trainee') return `Hello${first ? ', ' + first : ''}`;
  let h = new Date().getHours();
  try { h = Number(new Intl.DateTimeFormat('en-GB', { hour: 'numeric', hourCycle: 'h23', timeZone: STUDIO_TZ }).format(new Date())); } catch (e) {}
  const part = h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening';
  return `${part}${first ? ', ' + first : ''}`;
}
/* A home section's head: an overline on the left, a quiet note on the right
   ("TODAY   Sun 6 Dec", "APPS"). */
function homeHead(label, right) {
  return `<div class="home-h"><span class="t-label">${esc(label)}</span>${right ? `<span class="home-h-r">${esc(right)}</span>` : ''}</div>`;
}
window.homeHead = homeHead;
/* "Sun 6 Dec", in the studio's day */
function homeDateShort() {
  try { return new Date().toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', timeZone: STUDIO_TZ }); }
  catch (e) { return fmtDay(today()); }
}
window.homeDateShort = homeDateShort;
function homeDate() {
  try { return new Date().toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long', timeZone: STUDIO_TZ }); }
  catch (e) { return new Date().toDateString(); }
}
PAGES.apps = async (c) => {
  const u = state.user;
  const apps = homeApps();
  const tiles = apps.map((k) => {
    const t = GROUPS[k] || APP_TILES[k] || {};
    return `<button class="app-tile" onclick="go(${jsq(k)})">
      <span class="app-sq">${ic(appIcon(k), 24)}</span>
      <span class="app-lb">${esc(appLabel(k))}</span>
      <span class="app-badge" data-app="${esc(k)}" hidden></span>
    </button>`;
  }).join('');
  // The team's home opens on its worklist: "Today" (portal.js homeToday) goes
  // between the card on top and the icons, and carries the date in its head,
  // so the date line under the greeting is left out for the team.
  const team = isTeam();
  c.innerHTML = `<div class="home-lux apps-home${team ? ' is-team' : ''}">
      <div class="apps-hi">${esc(homeGreeting())}</div>
      ${team ? '' : `<div class="apps-date" id="appsDate">${esc(homeDate())}</div>`}
      <div id="appsTop" class="apps-top"></div>
      ${team ? '<section id="appsToday" class="apps-today" aria-label="Today"></section>' : ''}
      ${apps.length ? `${homeHead('Apps')}<div class="apps-grid">${tiles}</div>` : empty('Nothing here for you yet', 'grid-2x2')}
      <div id="appsAfter" class="apps-after"></div>
    </div>`;
  const jobs = [loadHomeBadges(c).then(() => lowStockBadge(c))];
  // Today: built only from the lists this person's own screens already read
  // (portal.js checks each page right before asking). Never breaks the home.
  if (team && typeof window.homeToday === 'function') {
    jobs.push((async () => {
      const el = c.querySelector('#appsToday');
      try { const html = await window.homeToday(); if (el) el.innerHTML = html || ''; } catch (e) { /* the icons are still there */ }
    })());
  }
  // a student's round goes on the date line
  if (u.role === 'trainee' && u.round_id) {
    jobs.push(GET('/api/rounds').then((rounds) => {
      const r = (rounds || []).find((x) => x.id === u.round_id);
      const el = c.querySelector('#appsDate');
      if (r && el) el.textContent = `${r.name}${r.number && !String(r.name).includes(String(r.number)) ? ' · Round ' + r.number : ''} · ${homeDate()}`;
    }).catch(() => {}));
  }
  // the one card on top (portal.js): check in/out, her dress… Never allowed to
  // break the home screen.
  if (typeof window.homeTopCard === 'function') {
    jobs.push((async () => {
      const top = c.querySelector('#appsTop');
      const after = c.querySelector('#appsAfter');
      try {
        const res = await window.homeTopCard(top);
        if (typeof res === 'string') { if (res) top.innerHTML = res; }
        else if (res && typeof res === 'object') {
          if (res.top) top.innerHTML = res.top;
          if (res.after) after.innerHTML = res.after;
        }
        runCounters(c);
      } catch (e) { /* no card is better than no home */ }
    })());
  }
  await Promise.all(jobs);
};

/* ---------- Theme: Light / Dark / Automatic ----------
   Automatic (the default) follows the phone's own light or dark setting. The
   choice is kept on this device. A tiny script in index.html applies it before
   the first paint, so nothing flashes; this keeps it in step afterwards. The
   colours themselves are the tokens at the top of styles.css. */
const THEME_KEY = 'dalia_theme';
const THEME_CHOICES = [['light', 'Light'], ['dark', 'Dark'], ['auto', 'Automatic']];
const darkQuery = window.matchMedia ? window.matchMedia('(prefers-color-scheme: dark)') : null;
function themePref() {
  try { const p = localStorage.getItem(THEME_KEY); return p === 'light' || p === 'dark' ? p : 'auto'; } catch (e) { return 'auto'; }
}
function applyTheme() {
  const p = themePref();
  const mode = p === 'auto' ? (darkQuery && darkQuery.matches ? 'dark' : 'light') : p;
  document.documentElement.setAttribute('data-theme', mode);
  syncThemeBar();
}
/* the status bar takes --theme-bar from styles.css (one place for the colour) */
function syncThemeBar() {
  const bar = document.querySelector('meta[name="theme-color"]');
  const v = getComputedStyle(document.documentElement).getPropertyValue('--theme-bar').trim();
  if (bar && v) bar.setAttribute('content', v);
}
function setTheme(p) {
  if (!THEME_CHOICES.some(([v]) => v === p)) return;
  try { localStorage.setItem(THEME_KEY, p); } catch (e) {}
  applyTheme();
  document.querySelectorAll('.seg3[data-theme-seg] button').forEach((b) => b.setAttribute('aria-checked', String(b.dataset.v === p)));
}
window.setTheme = setTheme;
if (darkQuery) {
  const follow = () => { if (themePref() === 'auto') applyTheme(); };
  if (darkQuery.addEventListener) darkQuery.addEventListener('change', follow); else if (darkQuery.addListener) darkQuery.addListener(follow);
}
// a choice changed in another tab (or in the /next app) is picked up here too
window.addEventListener('storage', (e) => {
  if (e.key === THEME_KEY || e.key === null) {
    applyTheme();
    document.querySelectorAll('.seg3[data-theme-seg] button').forEach((b) => b.setAttribute('aria-checked', String(b.dataset.v === themePref())));
  }
});
applyTheme();
function themeSwitchHtml() {
  const cur = themePref();
  return `<div class="theme-row">
    <div class="tr-l" id="themeLbl">Appearance</div>
    <div class="seg3" data-theme-seg role="radiogroup" aria-labelledby="themeLbl">${THEME_CHOICES.map(([v, label]) =>
      `<button type="button" role="radio" data-v="${v}" aria-checked="${v === cur}" onclick="setTheme('${v}')">${label}</button>`).join('')}</div>
  </div>`;
}

/* The bits the side drawer used to carry, for the bottom of My Profile:
   portal.js puts this at the end of PAGES.profile. */
function profileExtrasHtml() {
  return `<div class="card pf-extras">
    ${themeSwitchHtml()}
    ${appInstalled() ? '' : ('<button class="btn sec" onclick="installApp()">' + ic('smartphone', 16, 'ic-lead') + 'Install app</button>')}
    <button class="btn sec" style="margin-top:8px" onclick="logout()">Sign out</button>
    <div class="pf-ver">Version ${esc(APP_VERSION)} · <a href="#" onclick="forceUpdate();return false">Update now</a></div>
  </div>`;
}
window.profileExtrasHtml = profileExtrasHtml;

/* ---------- payment receipt: a screen you can leave, and print ---------- */
function printReceipt(o) { window._receipt = o; go('receipt'); }
window.printReceipt = printReceipt;

PAGES.receipt = async (c) => {
  const o = window._receipt;
  if (!o) return go(state.user.role === 'customer' ? 'mydresses' : 'home');
  const rows = [
    ['Name', o.name || '—'],
    ['For', o.forWhat || '—'],
    ['Method', (typeof methodEn === 'function' ? methodEn(o.method).short : (o.method === 'cash' ? 'Cash' : 'Bank transfer'))],
    ['Type', o.kind === 'deposit' ? 'Deposit' : 'Installment'],
    ['Date', o.date ? dt(o.date) : dt(today())],
  ];
  // What she actually sent, where that was not pounds: the figure on her own
  // bank statement, beside the one the studio's books carry.
  if (o.sent) rows.splice(2, 0, ['Sent', o.sent]);
  if (o.note) rows.push(['Note', o.note]);
  if (o.remaining != null) rows.push(['Remaining balance', money(o.remaining)]);
  c.innerHTML = `<div class="rc-actions no-print">
      <button class="btn sec" onclick="goBack()">‹ Back</button>
      <button class="btn" onclick="window.print()">${ic('printer', 16, 'ic-lead')}Print / Save as PDF</button>
    </div>
    <div class="receipt-sheet" id="receiptSheet">
      <div class="rc-head">
        <div class="rc-brand">DALIA BASSEL</div>
        <div class="rc-sub">Haute Couture · Payment Receipt</div>
      </div>
      <div class="rc-amt">${money(o.amount)}</div>
      <table class="rc-table"><tbody>${rows.map(([k, v]) =>
        `<tr><td>${esc(k)}</td><td>${esc(String(v))}</td></tr>`).join('')}</tbody></table>
      <div class="rc-foot">Thank you · Dalia Bassel Couture</div>
    </div>`;
};

/* ---------- the payslip ----------
   The salary screen is a working view, full of buttons. This is the piece of
   paper that comes out of it: what the month was, what was added and taken off
   and why, and a line for each of them to sign. */
/* ---------- the language the paper is written in ----------
   The app is in English and stays in English: it is his. But these two sheets
   are the only things that leave it and go into somebody's hand, and the hands
   they go into read Arabic. So the paper has a language of its own, remembered
   between prints, and the screen around it does not change.
   The figures stay in Latin digits in both: they are read against the app, the
   bank transfer and the payslip beside them. */
const docLang = () => {
  if (window._docLang) return window._docLang;
  try { return localStorage.getItem('docLang') || 'en'; } catch (e) { return 'en'; }
};
const docT = (en, ar) => (docLang() === 'ar' ? ar : en);
const AR_MONTHS = ['يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو', 'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'];
const docMonth = (ym) => (docLang() === 'ar'
  ? `${AR_MONTHS[Number(String(ym).slice(5, 7)) - 1]} ${String(ym).slice(0, 4)}`
  : new Date(ym + '-01T12:00:00Z').toLocaleDateString('en-GB', { month: 'long', year: 'numeric', timeZone: 'UTC' }));
window.setDocLang = (l) => {
  window._docLang = l;
  try { localStorage.setItem('docLang', l); } catch (e) { /* a private window still prints */ }
  go(state.page);
};
const docBar = () => `<div class="rc-actions no-print">
    <button class="btn sec" onclick="goBack()">‹ ${docT('Back', 'رجوع')}</button>
    <button class="btn sec" onclick="setDocLang('${docLang() === 'ar' ? 'en' : 'ar'}')">${docLang() === 'ar' ? 'English' : 'عربي'}</button>
    <button class="btn" onclick="window.print()">${ic('printer', 16, 'ic-lead')}${docT('Print / Save as PDF', 'طباعة / حفظ PDF')}</button>
  </div>`;
const docDir = () => (docLang() === 'ar' ? ' dir="rtl" lang="ar"' : '');

PAGES.payslip = async (c) => {
  const o = window._payslip;
  if (!o) return goBack();
  const s = o.sheet;
  /* On a payslip the figures are read down the column, so each one carries two
     places whether it needs them or not — 1,500.00 sits under 711.83 rather than
     beside it — and the currency is set smaller after the number, out of the way
     of the digits lining up. */
  const psm = (n) => {
    const v = Number(n || 0);
    const cur = (window._cfg && window._cfg.currency) || 'EGP';
    return `<bdi class="m">${v.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}<span class="ps-cur">${esc(cur)}</span></bdi>`;
  };
  const line = (label, detail, amount, kind) => `<tr class="${kind || ''}">
    <td>${esc(label)}${detail ? `<span class="ps-detail">${esc(detail)}</span>` : ''}</td>
    <td class="ps-amt">${amount}</td></tr>`;
  const plus = [];
  const minus = [];
  if (s.overtime_minutes) plus.push(line(docT('Overtime', 'ساعات إضافية'), docT(`${s.overtime_minutes} min × ${s.overtime_mult} at ${moneyText(s.hourly)}/h${s.overtime_off_day_minutes ? ` — of it ${s.overtime_off_day_minutes} min on ${s.off_days_worked} day(s) off` : ''}`, `${s.overtime_minutes} دقيقة × ${s.overtime_mult} بسعر ${moneyText(s.hourly)} للساعة${s.overtime_off_day_minutes ? ` — منها ${s.overtime_off_day_minutes} دقيقة في ${s.off_days_worked} يوم راحة` : ''}`), psm(s.overtime_pay), 'ps-plus'));
  if (s.extra_hours) plus.push(line(docT('Work from home', 'عمل من المنزل'), docT(`${s.extra_hours} h at ${moneyText(s.hourly)}/h`, `${s.extra_hours} ساعة بسعر ${moneyText(s.hourly)} للساعة`), psm(s.extra_task_pay), 'ps-plus'));
  if (s.bonus) plus.push(line(docT('Bonus', 'مكافأة'), '', psm(s.bonus), 'ps-plus'));
  // Not in a part month: the first line is already only the days that were
  // hers, and a day she missed is not among them. It has been left out once
  // already — taking it off again would not be arithmetic.
  if (s.absent_days && !s.part_month) minus.push(line(docT('Absence', 'غياب'), docT(`${s.absent_days} day(s) × ${moneyText(s.daily)}`, `${s.absent_days} يوم × ${moneyText(s.daily)}`), '− ' + psm(s.absence_deduction), 'ps-minus'));
  // Her own weekly day off that the month does not pay for. On its own line and
  // under its own name: it is not an absence and should never read as one.
  // Not in a part month: the line above it is already only the days that were
  // hers, and these are not among them. Taking them off twice is not arithmetic.
  if (s.unpaid_off_days && !s.part_month) minus.push(line(docT('Unpaid weekly day off', 'راحة أسبوعية غير مدفوعة'), docT(`${s.unpaid_off_days} day(s) × ${moneyText(s.daily)}`, `${s.unpaid_off_days} يوم × ${moneyText(s.daily)}`), '− ' + psm(s.unpaid_off_deduction), 'ps-minus'));
  if (s.late_minutes) minus.push(line(docT('Lateness', 'تأخير'), docT(`${s.late_minutes} min beyond the grace × ${s.late_mult || 1} at ${moneyText(s.hourly)}/h`, `${s.late_minutes} دقيقة بعد السماح × ${s.late_mult || 1} بسعر ${moneyText(s.hourly)} للساعة`), '− ' + psm(s.late_deduction), 'ps-minus'));
  if (s.deductions) minus.push(line(docT('Deductions', 'خصومات'), '', '− ' + psm(s.deductions), 'ps-minus'));
  if (s.advances) minus.push(line(docT('Advances taken this month', 'سلف مخصومة هذا الشهر'), '', '− ' + psm(s.advances), 'ps-minus'));

  const monthName = docMonth(s.month);
  c.innerHTML = docBar() +
    `<div class="receipt-sheet ps-sheet"${docDir()}>
      <div class="rc-head">
        <div class="rc-brand">DALIA BASSEL</div>
        <div class="rc-sub">${docT('Haute Couture · Payslip', 'HAUTE COUTURE · إشعار راتب')}</div>
      </div>

      <div class="ps-who">
        <div><div class="ps-k">${docT('Employee', 'الموظفة')}</div><div class="ps-v">${esc(s.user)}</div></div>
        <div><div class="ps-k">${docT('Month', 'الشهر')}</div><div class="ps-v">${esc(monthName)}</div></div>
      </div>

      <div class="ps-days">
        <span><b>${s.present_days}</b> ${docT('present', 'حضور')}</span>
        ${s.paid_leave_days ? `<span><b>${s.paid_leave_days}</b> ${docT('paid leave', 'أجازة مدفوعة')}</span>` : ''}
        <span><b>${s.off_days}</b> ${docT('day(s) off', 'يوم راحة')}</span>
        ${s.absent_days ? `<span class="ps-bad"><b>${s.absent_days}</b> ${docT('absent', 'غياب')}</span>` : ''}
      </div>

      <table class="rc-table ps-table"><tbody>
        ${s.part_month
    // She left inside this month. The slip starts from the days that were
    // hers, not from a whole salary it then has to explain away.
    ? line(docT('Salary for the days worked', 'أجر الأيام التي عملتها'),
      docT(`${s.paid_days} day(s) at ${moneyText(s.daily)} · last day ${esc(s.left_on || '')}`
          + (s.absent_days ? ` · ${s.absent_days} day(s) not worked, not counted` : '')
          + (s.unpaid_off_days ? ` · ${s.unpaid_off_days} unpaid day(s) off, not counted` : ''),
        `${s.paid_days} يوم × ${moneyText(s.daily)} · آخر يوم عمل ${esc(s.left_on || '')}`
          + (s.absent_days ? ` · ${s.absent_days} يوم دون حضور، غير محتسبة` : '')
          + (s.unpaid_off_days ? ` · ${s.unpaid_off_days} يوم راحة غير مدفوعة، غير محتسبة` : '')), psm(s.earned_for_days))
    : line(docT('Basic salary', 'الراتب الأساسي'),
      docT(`${s.work_days} day(s) at ${moneyText(s.daily)}`, `${s.work_days} يوم × ${moneyText(s.daily)}`), psm(s.base))}
        ${plus.join('')}
        ${minus.join('')}
      </tbody></table>

      <div class="ps-net">
        <div class="ps-net-k">${docT('Net salary', 'صافي المستحق')}</div>
        <div class="ps-net-v">${psm(s.net)}</div>
      </div>

      <div class="ps-sign">
        <div><div class="ps-line"></div>${docT('Received by', 'استلمت المبلغ')}</div>
        <div><div class="ps-line"></div>${docT('Dalia Bassel Couture', 'داليا باسل كوتور')}</div>
      </div>
      <div class="rc-foot">${esc(monthName)} · ${docT('issued', 'حُرِّر في')} ${esc(dt(today()))}</div>
    </div>`;
};
window.openPayslip = (sheet) => { window._payslip = { sheet }; go('payslip'); };

/* ---------- the month's attendance, as a sheet to print ----------
   The payslip says what the month came to. This says what the month was: every
   day of it, the time she came in and went home, and the minutes that were late
   or over. A figure on the payslip is only worth as much as the days behind it,
   and this is where somebody who disagrees with one goes to look. */
const ATT_WORD = {
  present: ['Present', 'حضور', 'ok'],
  off: ['Day off · paid', 'راحة · مدفوعة', 'off'],
  unpaid_off: ['Day off · unpaid', 'راحة · غير مدفوعة', 'warn'],
  paid_leave: ['Leave · paid', 'أجازة · مدفوعة', 'off'],
  unpaid_leave: ['Leave · unpaid', 'أجازة · غير مدفوعة', 'bad'],
  absent: ['Absent', 'غياب', 'bad'],
  today: ['Today', 'اليوم', 'off'],
};
const AR_WEEK = { sunday: 'أحد', monday: 'إثنين', tuesday: 'ثلاثاء', wednesday: 'أربعاء', thursday: 'خميس', friday: 'جمعة', saturday: 'سبت' };
PAGES.attsheet = async (c) => {
  const s = window._attsheet;
  if (!s) return goBack();
  const hm = (m) => (m ? `${Math.floor(m / 60)}${docT('h', 'س')} ${String(m % 60).padStart(2, '0')}${docT('m', 'د')}` : '—');
  const cap = (x) => (x ? x[0].toUpperCase() + x.slice(1) : '');
  // A day that has not happened, and a day after she left, are both left off.
  // Eighteen identical empty lines saying she had gone are not a record of
  // anything — one sentence under the table says it once.
  const rows = (s.days || []).filter((d) => d.status !== 'future' && d.status !== 'gone');
  const gone = (s.days || []).filter((d) => d.status === 'gone');
  const monthName = docMonth(s.month);
  const chip = (n, label, cls) => (n ? `<span class="${cls || ''}"><b>${n}</b> ${label}</span>` : '');
  c.innerHTML = docBar() +
    `<div class="receipt-sheet ps-sheet at-sheet"${docDir()}>
      <div class="rc-head">
        <div class="rc-brand">DALIA BASSEL</div>
        <div class="rc-sub">${docT('Haute Couture · Attendance', 'HAUTE COUTURE · كشف حضور')}</div>
      </div>

      <div class="ps-who">
        <div><div class="ps-k">${docT('Employee', 'الموظفة')}</div><div class="ps-v">${esc(s.user)}</div></div>
        <div><div class="ps-k">${docT('Month', 'الشهر')}</div><div class="ps-v">${esc(monthName)}</div></div>
      </div>
      <div class="ps-days">
        <span>${esc(s.shift_start)}–${esc(s.shift_end)}</span>
        ${chip(s.present_days, docT('present', 'حضور'))}
        ${chip(s.off_days, docT('day(s) off', 'يوم راحة'))}
        ${chip(s.paid_leave_days, docT('paid leave', 'أجازة مدفوعة'))}
        ${chip(s.unpaid_off_days, docT('unpaid day(s) off', 'راحة غير مدفوعة'), 'ps-bad')}
        ${chip(s.absent_days, docT('absent', 'غياب'), 'ps-bad')}
        ${chip(s.gone_days, docT('after she left', 'بعد انتهاء العمل'))}
      </div>

      <div class="at-wrap"><table class="rc-table at-table">
      <colgroup><col class="c-d"><col class="c-t"><col class="c-t"><col class="c-m"><col class="c-m"><col></colgroup>
      <thead><tr>
        <th>${docT('Day', 'اليوم')}</th><th>${docT('In', 'حضور')}</th><th>${docT('Out', 'انصراف')}</th><th>${docT('Late', 'تأخير')}</th><th>${docT('Over', 'إضافي')}</th><th>${docT('How it counted', 'كيف احتُسب')}</th>
      </tr></thead><tbody>
        ${rows.map((d) => {
    // She came in on a day that was hers. Saying "present" hides the one thing
    // that matters about it — it is why the whole day is in the overtime column.
    const w = d.off_day_worked
      ? ['Day off · worked', 'راحة · عملتها', 'ok']
      : (ATT_WORD[d.status] || [cap(d.status), cap(d.status), '']);
    const word = docT(w[0], w[1]); const cls = w[2];
    return `<tr class="at-${cls}">
          <td class="at-d"><b>${Number(d.date.slice(8))}</b> <span>${docT(cap(d.weekday).slice(0, 3), AR_WEEK[d.weekday] || '')}</span></td>
          <td>${d.check_in ? esc(d.check_in) : '—'}</td>
          <td>${d.check_out ? esc(d.check_out) : '—'}</td>
          <td class="${d.late_min ? 'at-bad' : ''}">${d.late_min ? d.late_min + docT('m', 'د') : '—'}</td>
          <td class="${d.ot_min ? 'at-ok' : ''}">${d.ot_min ? d.ot_min + docT('m', 'د') : '—'}</td>
          <td class="at-w">${esc(word)}${d.extra_hours ? docT(` · ${d.extra_hours}h from home`, ` · ${d.extra_hours} ساعة من المنزل`) : ''}</td>
        </tr>`;
  }).join('')}
      </tbody><tfoot><tr>
        <td colspan="3">${docT('Totals', 'الإجمالي')}</td>
        <td class="${s.late_minutes ? 'at-bad' : ''}">${hm(s.late_minutes)}</td>
        <td class="${s.overtime_minutes ? 'at-ok' : ''}">${hm(s.overtime_minutes)}</td>
        <td class="at-w">${docT(`${s.paid_days} day(s) paid`, `${s.paid_days} يوم مدفوع`)}${s.overtime_off_day_minutes ? docT(` · ${hm(s.overtime_off_day_minutes)} of the overtime on day(s) off`, ` · منها ${hm(s.overtime_off_day_minutes)} في أيام راحة`) : ''}</td>
      </tr></tfoot></table></div>
      ${gone.length ? `<p class="at-note">${docT(
    `Her last day here was ${esc(dt(s.left_on) || s.left_on)}. The ${gone.length} day(s) after it are not part of this month — they are neither absence nor pay.`,
    `آخر يوم عمل كان ${esc(dt(s.left_on) || s.left_on)}. الـ ${gone.length} يوم التالية له ليست جزءًا من هذا الشهر — لا تُحتسب غيابًا ولا تُحتسب أجرًا.`)}</p>` : ''}

      <div class="ps-sign">
        <div><div class="ps-line"></div>${docT('Seen by', 'اطّلعت عليه')}</div>
        <div><div class="ps-line"></div>${docT('Dalia Bassel Couture', 'داليا باسل كوتور')}</div>
      </div>
      <div class="rc-foot">${esc(monthName)} · ${docT('issued', 'حُرِّر في')} ${esc(dt(today()))}</div>
    </div>`;
};
window.openAttSheet = (sheet) => { window._attsheet = sheet; go('attsheet'); };

/* ---------- notifications ---------- */
function timeago(s) {
  if (!s) return '';
  const t = new Date(String(s).replace(' ', 'T') + 'Z').getTime();
  if (isNaN(t)) return fmtDay(s);
  const m = Math.floor((Date.now() - t) / 60000);
  if (m < 1) return 'now';
  if (m < 60) return `${m}m ago`;
  const h = Math.floor(m / 60); if (h < 24) return `${h}h ago`;
  const d = Math.floor(h / 24); if (d < 30) return `${d}d ago`;
  return fmtDay(s);
}
const NOTIF_ICON = { dress: 'dress', assign: 'spool', feed: 'sparkles', payment: 'credit-card', salary: 'banknote', leave: 'umbrella', advance: 'coins', absence: 'ban', user: 'user', course: 'play', chat: 'message-circle', task: 'pen', submission: 'inbox', attendance: 'clock', float: 'wallet' };
async function refreshNotifBadge() {
  try {
    const { unread } = await GET('/api/notifications/count');
    const b = document.getElementById('bellBadge');
    if (b) { if (unread > 0) { b.textContent = unread > 99 ? '99+' : unread; b.style.display = ''; } else { b.style.display = 'none'; } }
  } catch (e) {}
}
window.refreshNotifBadge = refreshNotifBadge;
let _notifTimer = null;
function startNotifPoll() {
  refreshNotifBadge();
  clearInterval(_notifTimer);
  _notifTimer = setInterval(() => { if (document.visibilityState !== 'hidden') refreshNotifBadge(); }, 30000);
}
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') refreshNotifBadge(); });

PAGES.notifications = async (c) => {
  const { items, unread } = await GET('/api/notifications');
  if (unread > 0) { try { await POST('/api/notifications/read-all'); } catch (e) {} refreshNotifBadge(); }
  // One list row a notice, with a › when it opens something. The words come
  // from the server as they are stored; only how they read is changed here:
  // a stored date "2026-10-08" reads "8 Oct" and a month "2026-11" reads
  // "November 2026", like every other list, and a closing emoji the server
  // put on the title (a card after "A payment … was recorded") is dropped:
  // the row has its own line icon, and the emoji would wrap onto a line of
  // its own. The body sits in a
  // <bdi> so an Arabic subject cannot split "22 Aug" around itself.
  const readable = (s) => String(s || '')
    .replace(/\b(\d{4}-\d{2}-\d{2})(?:T[\d:.]+Z?)?/g, (m, d) => fmtDay(d))
    .replace(/\b(\d{4}-\d{2})\b(?!-)/g, (m) => fmtMonth(m));
  const noRepeat = (t) => String(t || '').trim().replace(/\s*[\p{Extended_Pictographic}\u200D\uFE0F]+$/u, '').trim();
  // Sections, newest first: Today, Yesterday, This week, then one a month.
  // Under Yesterday the row's "1d ago" would only repeat the heading, so it is
  // left off there; everywhere else the row keeps how long ago it came, since a
  // month heading alone does not say which day.
  const tday = today();
  const dayOf = (n) => {
    const t = new Date(String(n.created_at || '').replace(' ', 'T') + 'Z');
    return isNaN(t) ? String(n.created_at || '').slice(0, 10) : dayIn(t, STUDIO_TZ);
  };
  const daysAgo = (d) => Math.round((Date.parse(tday + 'T00:00:00Z') - Date.parse(d + 'T00:00:00Z')) / 864e5);
  const whenKey = (n) => {
    const d = dayOf(n), k = daysAgo(d);
    if (k <= 0) return { key: 'today', label: 'Today' };
    if (k === 1) return { key: 'yday', label: 'Yesterday' };
    if (k < 7) return { key: 'week', label: 'This week' };
    return monthOfDay(d);
  };
  const notifRow = (n) => {
    const yday = whenKey(n).key === 'yday';
    // the " · " stays at the end of the body's line (a no-break space before
    // it), and "15d ago" never splits, so a long body never leaves a lone dot
    // or a lone "ago" at the start of a line
    const body = n.body ? `<bdi>${esc(readable(n.body))}</bdi>` : '';
    const ago = yday ? '' : `<span class="ago">${esc(timeago(n.created_at))}</span>`;
    return listRow({
      icon: NOTIF_ICON[n.type] || 'bell',
      title: noRepeat(n.title),
      sub: body && ago ? `${body}\u00a0· ${ago}` : body + ago,
      onclick: n.link_page ? `openNotif(${jsq(n.link_page)},${Number(n.link_id) || 'null'})` : '',
      end: n.image ? `<img class="thumb lr-thumb" src="${esc(mediaUrl(n.image))}" alt="" loading="lazy"/>` : '',
      cls: `notif-row${n.is_read ? '' : ' notif-unread'}`,
    });
  };
  c.innerHTML = title('Notifications', 'bell') +
    (items.length
      ? listSections(items, { key: whenKey, row: notifRow, cls: 'card list notif-list' })
      : empty('No notifications yet', 'bell'));
};
/* 'home' in a notification (a manual attendance log decided) meant her own
   attendance screen when Home was that screen; Home is the apps now, so send
   her to the attendance itself. */
function homeLinkPage() {
  if (isTeam() && pageAllowed('mycheck')) return 'mycheck';
  if (pageAllowed('myattendance')) return 'myattendance';
  return 'apps';
}
window.openNotif = (page, id) => {
  if (!page) return;
  if (page === 'home') page = homeLinkPage();
  if (page === 'dress') {
    if (canApp('dresses', 'view')) { window._dressId = id; return go('dress'); }
    window._openDressAfter = id;
    go('mydresses');
    return;
  }
  // a float spend: straight to the movement itself, on the holder's own float
  if (page === 'floatcost' && id) {
    (async () => {
      try {
        const all = await GET('/api/expenses');
        const e = all.find((x) => x.id === id);
        if (e && e.paid_by) { window._floatId = e.paid_by; window._floatEntry = { kind: 'cost', id }; return go('float'); }
      } catch (err) {}
      go(PAGES.floats ? 'floats' : 'notifications');
    })();
    return;
  }
  if (page === 'homework' && id) window._openTaskAfter = id; // land on that task's hand-in list
  if ((page === 'chats' || page === 'help') && id) window._openChatAfter = id; // open that conversation
  if (page === 'mysalary' && id) window._openPayAfter = id; // land on that payment's month, not today's
  // a conversation for somebody without the studio inbox opens in her own help screen
  if (page === 'chats' && !pageAllowed('chats')) page = 'help';
  const target = PAGES[page] ? page : 'notifications';
  go(target);
};

/* ============ A DRESS IS A PROJECT: "for which dress?" and logged hours ============
   One list of the dresses still being made, behind every "For which dress?"
   field and the Log hours screen. The server names them (Dress #16 · due …, or
   the client's name for whoever may see clients), so a seamstress never sees a
   name she is not meant to. It is asked for once and kept for half a minute: a
   form with two pickers on it should not ask twice. */
let _dpCache = null, _dpAt = 0;
// withDelivered: the delivered dresses too, after the open ones (Use from
// stock may go on a delivered dress — a late alteration); kept apart
let _dpCacheD = null, _dpAtD = 0;
function dressPickList(fresh, withDelivered) {
  if (withDelivered) {
    if (fresh || !_dpCacheD || Date.now() - _dpAtD > 30000) {
      _dpAtD = Date.now();
      _dpCacheD = GET('/api/my-dresses-to-log?delivered=1').catch((e) => { _dpCacheD = null; throw e; });
    }
    return _dpCacheD;
  }
  if (fresh || !_dpCache || Date.now() - _dpAt > 30000) {
    _dpAt = Date.now();
    _dpCache = GET('/api/my-dresses-to-log').catch((e) => { _dpCache = null; throw e; });
  }
  return _dpCache;
}
window.dressPickList = dressPickList;
// what a dress is called where the server did not name it (a finished dress the
// owner is logging hours on is not in the open list)
function dressFallbackLabel(id) { return 'Dress #' + id; }
const _dp = {};
let _dpSeq = 0;

/* dressPicker({ name, value, allowSplit, total }) → the HTML of a select named
   `name`: empty is "No dress" (it stays a studio cost), then the open dresses,
   and with allowSplit a last "＋ split over several", which opens a small editor
   under it. The editor writes [{dress_id, amount}] as JSON into a hidden input
   named name + '_shares'; readDressPicker() reads either back. `value` may be a
   dress id, or a list of shares (an expense already split). `total` is the
   amount being split; when the form has an amount field, that is read instead,
   so the figure follows what she types. */
async function dressPicker({ name = 'dress_id', value = null, allowSplit = false, total = 0, emptyLabel = 'No dress', includeDelivered = false } = {}) {
  let list = { dresses: [] };
  try { list = await dressPickList(false, includeDelivered); } catch (e) { /* no dresses to offer: the field still draws, empty */ }
  const dresses = (list && list.dresses) || [];
  const uid = 'dp' + (++_dpSeq);
  const shares = Array.isArray(value) ? value.filter((s) => s && s.dress_id) : null;
  const split = !!(allowSplit && shares && shares.length > 1);
  const one = split ? '' : String(shares && shares.length === 1 ? shares[0].dress_id : (value ?? ''));
  const opts = dresses.map((d) => ({ id: String(d.id), label: d.label || dressFallbackLabel(d.id) }));
  // a dress already chosen that is no longer open still shows as chosen
  const known = new Set(opts.map((o) => o.id));
  if (one && !known.has(one)) { known.add(one); opts.unshift({ id: one, label: dressFallbackLabel(one) }); }
  (shares || []).forEach((s) => { const k = String(s.dress_id); if (!known.has(k)) { known.add(k); opts.push({ id: k, label: dressFallbackLabel(k) }); } });
  _dp[uid] = { name, total: Number(total) || 0, opts,
    rows: split ? shares.map((s) => ({ dress_id: String(s.dress_id), amount: Number(s.amount) || 0 })) : [] };
  return `<div class="dpick" id="${uid}" data-name="${esc(name)}" data-prev="${esc(one)}">
    <select name="${esc(name)}" onchange="dpChange('${uid}', this.value)">
      <option value="">${esc(emptyLabel)}</option>
      ${opts.map((o) => `<option value="${esc(o.id)}" ${!split && o.id === one ? 'selected' : ''}>${esc(o.label)}</option>`).join('')}
      ${allowSplit ? `<option value="__split" ${split ? 'selected' : ''}>＋ split over several</option>` : ''}
    </select>
    <input type="hidden" name="${esc(name)}_shares" id="${uid}_sh" value="${esc(split ? JSON.stringify(_dp[uid].rows.map((r) => ({ dress_id: Number(r.dress_id), amount: r.amount }))) : '')}" />
    <div class="dpk-split" id="${uid}_split" ${split ? '' : 'style="display:none"'}>${split ? dpSplitHtml(uid) : ''}</div>
  </div>`;
}
window.dressPicker = dressPicker;

// the amount being split: the form's own amount field when it has one
function dpTotal(uid) {
  const box = document.getElementById(uid);
  const form = box && box.closest('form, .modal, .card');
  const amt = form && form.querySelector('[name="amount"]');
  const v = amt ? Number(amt.value) : NaN;
  return v > 0 ? v : (_dp[uid] ? _dp[uid].total : 0);
}
const _c2 = (n) => Math.round(Number(n || 0) * 100) / 100;
function dpSplitHtml(uid) {
  const s = _dp[uid];
  const total = dpTotal(uid);
  const sum = _c2(s.rows.reduce((t, r) => t + (Number(r.amount) || 0), 0));
  const row = (r, i) => `<div class="dpk-row">
    <select onchange="dpRow('${uid}',${i},'dress_id',this.value)">
      <option value="">Which dress?</option>
      ${s.opts.map((o) => `<option value="${esc(o.id)}" ${o.id === String(r.dress_id) ? 'selected' : ''}>${esc(o.label)}</option>`).join('')}
    </select>
    <input type="number" inputmode="decimal" step="0.01" min="0" placeholder="Amount" value="${r.amount ? esc(r.amount) : ''}"
      oninput="dpRow('${uid}',${i},'amount',this.value)" />
    <button type="button" class="icon-btn btn-icon" title="Remove this dress" aria-label="Remove this dress" onclick="dpDel('${uid}',${i})">✕</button>
  </div>`;
  return `${s.rows.map(row).join('')}
    <div class="dpk-foot">
      <button type="button" class="btn ghost sm" onclick="dpAdd('${uid}')">＋ Another dress</button>
      ${total > 0 ? `<button type="button" class="btn ghost sm" onclick="dpEven('${uid}')">Split evenly</button>` : ''}
      <span class="hint" id="${uid}_left">${esc(dpLeftText(total, sum))}</span>
    </div>
    <a href="#" class="hint" onclick="dpOne('${uid}');return false">‹ back to one dress</a>`;
}
function dpLeftText(total, sum) {
  if (!(total > 0)) return `${moneyText(sum)} on dresses`;
  const left = _c2(total - sum);
  if (Math.abs(left) < 0.005) return 'All of it is on dresses ✓';
  return left > 0 ? `${moneyText(left)} stays a studio cost` : `${moneyText(-left)} more than the cost`;
}
// writes the rows into the hidden input the form sends
function dpWrite(uid) {
  const s = _dp[uid]; const h = document.getElementById(uid + '_sh');
  if (!s || !h) return;
  const rows = s.rows.filter((r) => r.dress_id).map((r) => ({ dress_id: Number(r.dress_id), amount: _c2(r.amount) }));
  h.value = rows.length ? JSON.stringify(rows) : '';
  const l = document.getElementById(uid + '_left');
  if (l) l.textContent = dpLeftText(dpTotal(uid), _c2(s.rows.reduce((a, r) => a + (Number(r.amount) || 0), 0)));
}
function dpPaint(uid) {
  const box = document.getElementById(uid + '_split');
  if (box) box.innerHTML = dpSplitHtml(uid);
  dpWrite(uid);
}
window.dpChange = (uid, v) => {
  const s = _dp[uid]; const box = document.getElementById(uid);
  if (!s || !box) return;
  const sel = box.querySelector('select[name]'); const sp = document.getElementById(uid + '_split');
  if (v === '__split') {
    // the dress already picked becomes the first line, so nothing is lost
    if (!s.rows.length) s.rows = [{ dress_id: box.dataset.prev || '', amount: 0 }, { dress_id: '', amount: 0 }];
    if (sp) sp.style.display = '';
    dpPaint(uid);
    return;
  }
  if (sel && sel.value !== v) sel.value = v;
  box.dataset.prev = v;
  s.rows = [];
  if (sp) { sp.style.display = 'none'; sp.innerHTML = ''; }
  dpWrite(uid);
};
// back from the split editor to one dress: the first dress in the split (or
// the one picked before it), not "No dress" — the cost stays on a dress
window.dpOne = (uid) => {
  const s = _dp[uid]; const box = document.getElementById(uid);
  if (!s || !box) return;
  const first = (s.rows.find((r) => r.dress_id) || {}).dress_id;
  window.dpChange(uid, String(first || box.dataset.prev || ''));
};
window.dpRow = (uid, i, k, v) => { const s = _dp[uid]; if (!s || !s.rows[i]) return; s.rows[i][k] = k === 'amount' ? Number(v) || 0 : v; dpWrite(uid); };
window.dpAdd = (uid) => { const s = _dp[uid]; if (!s || s.rows.length >= 20) return; s.rows.push({ dress_id: '', amount: 0 }); dpPaint(uid); };
window.dpDel = (uid, i) => { const s = _dp[uid]; if (!s) return; s.rows.splice(i, 1); if (!s.rows.length) return window.dpChange(uid, ''); dpPaint(uid); };
// even parts to the piastre; whatever rounding is left lands on the last one
window.dpEven = (uid) => {
  const s = _dp[uid]; const t = dpTotal(uid);
  if (!s || !(t > 0) || !s.rows.length) return;
  const n = s.rows.length, part = Math.floor((t / n) * 100) / 100;
  s.rows.forEach((r, i) => { r.amount = i === n - 1 ? _c2(t - part * (n - 1)) : part; });
  dpPaint(uid);
};
/* What a picker holds: { dress_id } for one dress, { shares } when split, {}
   for none. `root` is the form (or anything around the picker). */
function readDressPicker(root, name = 'dress_id') {
  const r = root || document;
  const sel = r.querySelector(`select[name="${name}"]`);
  if (!sel || !sel.value) return {};
  if (sel.value === '__split') {
    let shares = [];
    try { shares = JSON.parse((r.querySelector(`[name="${name}_shares"]`) || {}).value || '[]'); } catch (e) { shares = []; }
    shares = shares.filter((x) => x && x.dress_id && Number(x.amount) > 0);
    return shares.length ? { shares } : {};
  }
  return { dress_id: Number(sel.value) };
}
window.readDressPicker = readDressPicker;

/* ---- Log hours ----
   Small on purpose: which dress, how long, what she did. She sees hours and
   never what they cost. Logging for somebody else (user_id) is the owner's or
   HR's; the server checks it either way. From check-out it arrives with the day
   already filled in (what she worked minus what she has logged) and a Skip. */
const LH_CHIPS = [[60, '1h'], [120, '2h'], [210, '3h 30m']];
// the one duration style of the app ("7h 30m"); kept under this name for the
// screens that already call it
function lhFmt(min) { return window.fmtDur(min); }
window.lhFmt = lhFmt;
// her shift's length (the studio's if she has none of her own): the "Full day" chip
function lhFullDay() {
  const cfg = window._cfg || {}, me = state.user || {};
  const hm = (s, d) => { const [h, m] = String(s || d).split(':').map(Number); return (h || 0) * 60 + (m || 0); };
  const len = hm(me.shift_end || cfg.check_out_time, '17:00') - hm(me.shift_start || cfg.check_in_time, '09:00');
  return len > 0 && len <= 960 ? len : 480;
}
// the server takes her own hours back seven days; the list shows the same week
const _weekAgo = () => new Date(Date.parse(today() + 'T00:00:00Z') - 7 * 864e5).toISOString().slice(0, 10);
async function openLogHours({ dress_id = null, user_id = null, user_name = '', prefillMinutes = null, afterSave = null, fromCheckout = false } = {}) {
  const other = user_id != null && user_id !== '' && Number(user_id) !== (state.user && state.user.id);
  let list = { dresses: [] };
  try { list = await dressPickList(true); } catch (e) {}
  const dresses = (list && list.dresses) || [];
  // nothing chosen for her: the dress handed to her, or the only one there is
  const pre = dress_id || ((dresses.find((d) => d.mine) || (dresses.length === 1 ? dresses[0] : null) || {}).id) || null;
  const picker = await dressPicker({ name: 'lh_dress', value: pre, emptyLabel: '— Which dress? —' });
  const start = Math.min(960, Math.max(0, Math.round(Number(prefillMinutes) || 0)));
  window._lh = { minutes: start || 60, user_id: other ? Number(user_id) : null, afterSave, fromCheckout };
  const full = lhFullDay();
  modal(`<h3>${other ? 'Log hours' + (user_name ? ' · ' + esc(user_name) : '') : 'Log my hours'}</h3>
    ${fromCheckout ? '<p class="hint" style="margin:-6px 0 10px">Which dress did you work on today, and for how long? You can skip this.</p>' : ''}
    <div class="lh">
      <label>Which dress?</label>${picker}
      <label>Day</label><input type="date" id="lh_date" value="${esc(today())}" max="${esc(today())}" ${other ? '' : `min="${esc(_weekAgo())}"`} />
      <label>How long?</label>
      <div class="lh-step">
        <button type="button" class="icon-btn lg" onclick="lhAdd(-15)" aria-label="15 minutes less" title="15 minutes less">−</button>
        <div class="lh-big" id="lh_show" aria-live="polite">${esc(lhFmt(window._lh.minutes))}</div>
        <button type="button" class="icon-btn lg" onclick="lhAdd(15)" aria-label="15 minutes more" title="15 minutes more">＋</button>
      </div>
      <div class="filters lh-chips">
        ${LH_CHIPS.map(([m, l]) => `<button type="button" class="chip" data-m="${m}" onclick="lhSet(${m})">${esc(l)}</button>`).join('')}
        <button type="button" class="chip" data-m="${full}" onclick="lhSet(${full})">Full day</button>
        ${start && ![60, 120, 210, full].includes(start) ? `<button type="button" class="chip" data-m="${start}" onclick="lhSet(${start})">Today ${esc(lhFmt(start))}</button>` : ''}
      </div>
      <label>What did you do? <span class="hint">(optional)</span></label>
      <input id="lh_note" maxlength="300" placeholder="e.g. sewed the bodice lining" />
      <div class="err hidden" id="lhErr"></div>
      <div class="t-label lh-wk-t">This week</div>
      <div id="lh_week"><div class="spinner"></div></div>
      ${sheetFoot(`${fromCheckout ? '<button type="button" class="btn sec" onclick="closeModal()">Skip</button>' : ''}
        <button type="button" class="btn" id="lhSave" onclick="lhSave()">Save</button>`)}
    </div>`);
  lhMarkChip();
  lhLoadWeek();
}
window.openLogHours = openLogHours;
function lhMarkChip() {
  const m = window._lh ? window._lh.minutes : 0;
  document.querySelectorAll('.lh-chips .chip').forEach((b) => b.classList.toggle('active', Number(b.dataset.m) === m));
  const s = document.getElementById('lh_show'); if (s) s.textContent = lhFmt(m);
}
window.lhSet = (m) => { if (!window._lh) return; window._lh.minutes = Math.min(960, Math.max(0, Number(m) || 0)); lhMarkChip(); };
window.lhAdd = (d) => { if (!window._lh) return; window.lhSet(Math.round((window._lh.minutes + d) / 15) * 15 || (d > 0 ? 15 : 0)); };
async function lhLoadWeek() {
  const box = document.getElementById('lh_week');
  if (!box || !window._lh) return;
  const who = window._lh.user_id;
  try {
    const rows = await GET(`/api/dress-hours?${who ? 'user_id=' + who : 'mine=1'}&from=${_weekAgo()}`);
    if (!document.getElementById('lh_week')) return;
    box.innerHTML = lhRowsHtml(rows, 'lhDel');
  } catch (e) { box.innerHTML = errorBlock(e, 'lhLoadWeek()'); }
}
window.lhLoadWeek = lhLoadWeek;
/* A list of logged hours with their total; `del` names the function a bin calls. */
function lhRowsHtml(rows, del) {
  if (!rows || !rows.length) return empty('Nothing logged this week yet', 'spool', { sm: true });
  const tot = rows.reduce((t, r) => t + (Number(r.minutes) || 0), 0);
  // one row each, the same row as every other list: dress, the day as "8 Oct"
  // and the note, the time on the right, and a bin only where it may be taken off
  return `<div class="card lh-week">${rows.map((r) => listRow({
    icon: 'spool',
    // the server writes "· due 2026-12-08" into the label; it reads "· due 8 Dec"
    // here, which also leaves room for it before the "…" cuts the line
    title: String(r.dress_label || dressFallbackLabel(r.dress_id)).replace(/\b(\d{4}-\d{2}-\d{2})\b/g, (m) => fmtDay(m)),
    sub: `${esc(fmtDay(r.date))}${r.note ? ' · ' + esc(r.note) : ''}`,
    amount: esc(lhFmt(r.minutes)),
    end: r.can_delete && del ? iconBtn('trash', 'Take these hours off', `${del}(${Number(r.id)})`, 'plain danger') : '',
  })).join('')}</div><div class="hint lh-tot">${esc(lhFmt(tot))} in all</div>`;
}
window.lhRowsHtml = lhRowsHtml;
window.lhDel = async (id) => {
  if (!confirm('Take these hours off?')) return;
  try { await DEL('/api/dress-hours/' + id); dressPickList(true).catch(() => {}); toast('Taken off'); lhLoadWeek(); }
  catch (e) { toast(e.message, 'error'); }
};
window.lhSave = async () => {
  const lh = window._lh; const root = document.getElementById('modal-root');
  if (!lh || !root) return;
  const err = document.getElementById('lhErr');
  const fail = (m) => { if (err) { err.textContent = m; err.classList.remove('hidden'); } };
  const pick = readDressPicker(root, 'lh_dress');
  if (!pick.dress_id) return fail('Which dress was it?');
  if (!(lh.minutes >= 1)) return fail('How long did you work on it?');
  const btn = document.getElementById('lhSave');
  if (btn) { btn.disabled = true; btn.textContent = 'Saving…'; }
  try {
    const body = { dress_id: pick.dress_id, date: (document.getElementById('lh_date') || {}).value || today(),
      minutes: lh.minutes, note: ((document.getElementById('lh_note') || {}).value || '').trim() || null };
    if (lh.user_id) body.user_id = lh.user_id;
    const r = await POST('/api/dress-hours', body);
    dressPickList(true).catch(() => {});
    toast(`${lhFmt(lh.minutes)} logged ✓`);
    closeModal();
    if (typeof lh.afterSave === 'function') { try { lh.afterSave(r); } catch (e) {} }
  } catch (e) {
    fail(e.message);
    if (btn) { btn.disabled = false; btn.textContent = 'Save'; }
  }
};
/* After a check-out: for somebody who works here and can see the dress book,
   offer to put the day on a dress. Never in the way — any failure, no open
   dress, or nothing left to log, and nothing happens at all. */
async function offerLogHoursAfterCheckout() {
  try {
    const u = state.user;
    if (!u || !TEAM_ROLES.includes(u.role) || !canApp('dresses', 'view')) return;
    const p = await dressPickList(true);
    if (!p || !p.dresses || !p.dresses.length) return;
    const left = p.today ? Number(p.today.left_minutes) || 0 : 0;
    if (left < 5) return;
    await openLogHours({ prefillMinutes: Math.min(960, Math.round(left / 5) * 5), fromCheckout: true });
  } catch (e) { /* the check-out itself already went through */ }
}
window.offerLogHoursAfterCheckout = offerLogHoursAfterCheckout;

// admin.js and portal.js add the screens; the menu is built from them, so start
// only once all three files have run.
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
else boot();
