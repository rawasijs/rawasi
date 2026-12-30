/**
 * Stroke icons on a 24px grid, drawn by both apps (the web's <svg>, the phone's react-native-svg).
 * Direction-bearing ones point the RTL way: `forward` points left, `back` points right.
 */
export const ICON_PATHS = {
  logo: 'M12 3 3 7.5l9 4.5 9-4.5zM3 12l9 4.5 9-4.5M3 16.5 12 21l9-4.5',
  dashboard: 'M4 4h7v7H4zM13 4h7v4h-7zM13 10h7v10h-7zM4 13h7v7H4z',
  users:
    'M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM2 21c0-3.9 3.1-7 7-7s7 3.1 7 7M16 3.5a4 4 0 0 1 0 7.5M18.5 14.5c2 1 3.5 3.3 3.5 6.5',
  roles: 'M12 3l7 3v5c0 4.5-3 8.4-7 10-4-1.6-7-5.5-7-10V6zM9 12l2 2 4-4',
  user: 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4 21c0-4.4 3.6-8 8-8s8 3.6 8 8',
  logout: 'M14 4h4a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-4M9 8l-4 4 4 4M5 12h10',
  plus: 'M12 5v14M5 12h14',
  search: 'M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14zM20 20l-4-4',
  close: 'M6 6l12 12M18 6 6 18',
  check: 'M5 12.5l4.5 4.5L19 7.5',
  alert: 'M12 4 2.8 19.5h18.4zM12 10v4.5M12 17h.01',
  edit: 'M4 20h4L19 9l-4-4L4 16zM13.5 6.5l4 4',
  trash: 'M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3',
  forward: 'M15 6l-6 6 6 6',
  back: 'M9 6l6 6-6 6',
  down: 'M6 9l6 6 6-6',
  eye: 'M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12zM12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6z',
  info: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 11v5M12 7.5h.01',
  more: 'M5 12h.01M12 12h.01M19 12h.01',
  list: 'M9 6h11M9 12h11M9 18h11M4.5 6h.01M4.5 12h.01M4.5 18h.01',
  mail: 'M4 6h16v12H4zM4 7l8 6 8-6',
  lock: 'M7 11V8a5 5 0 0 1 10 0v3M5 11h14v10H5zM12 15v2',
  device: 'M3 5h18v11H3zM8 20h8M12 16v4',
  card: 'M3 6h18v12H3zM3 10h18M7 15h4',
  calendar:
    'M7 3v3M17 3v3M4 9h16M5 5h14a1 1 0 0 1 1 1v13a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1z',
  // Organizations: one, its teams, and moving between them.
  building:
    'M4 21V5l8-2v18M12 21V9l8 2v10M2.5 21h19M7.5 8h1.5M7.5 12h1.5M7.5 16h1.5M15.5 14h1.5M15.5 18h1.5',
  team: 'M12 11a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM5 12a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5zM19 12a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5zM6.5 20c0-3 2.5-5.5 5.5-5.5s5.5 2.5 5.5 5.5M1.5 18.5c0-2.2 1.6-4 3.5-4.4M22.5 18.5c0-2.2-1.6-4-3.5-4.4',
  swap: 'M7 4 3 8l4 4M3 8h14M17 20l4-4-4-4M21 16H7',
  // The site's content (the CMS).
  page: 'M6 3h8l4 4v14H6zM14 3v4h4M9 12h6M9 16h6',
  post: 'M4 5h13v14H6a2 2 0 0 1-2-2zM17 9h3v8a2 2 0 0 1-2 2M8 9h5M8 13h5M8 16h3',
  tag: 'M3 12V4h8l9 9-8 8zM7.5 7.5h.01',
  image: 'M4 5h16v14H4zM4 16l5-5 4 4 3-3 4 4M15 9.5h.01',
  menu: 'M4 7h16M4 12h16M4 17h10',
  settings: 'M4 6h9M17 6h3M4 12h3M11 12h9M4 18h11M19 18h1M15 4v4M9 10v4M17 16v4',
  chart: 'M3 12h4v8H3zM10 8h4v12h-4zM17 4h4v16h-4z',
  message: 'M4 13h4l2 3h4l2-3h4M4 13l2-8h12l2 8v6H4z',
  redirect: 'M4 8h13M13 4l4 4-4 4M20 16H7M11 12l-4 4 4 4',
  globe:
    'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM3 12h18M12 3c2.5 2.5 3.8 5.5 3.8 9s-1.3 6.5-3.8 9c-2.5-2.5-3.8-5.5-3.8-9S9.5 5.5 12 3z',
  history: 'M3 12a9 9 0 1 0 3-6.7M3 4v4h4M12 7v5l3 2',
  upload: 'M12 16V4M7 9l5-5 5 5M4 16v4h16v-4',
  download: 'M12 4v12M7 11l5 5 5-5M4 16v4h16v-4',
  up: 'M6 15l6-6 6 6',
  home: 'M3 11.5 12 4l9 7.5M5.5 9.5V20h13V9.5M10 20v-5.5h4V20',
  link: 'M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1',
  external: 'M14 4h6v6M20 4l-9 9M18 14v6H4V6h6',
  star: 'M12 3l2.8 5.7 6.2.9-4.5 4.4 1.1 6.2-5.6-3-5.6 3 1.1-6.2L3 9.6l6.2-.9z',
  spark:
    'M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8zM19 16l.8 2.2L22 19l-2.2.8L19 22l-.8-2.2L16 19l2.2-.8z',
  bell: 'M6 16V11a6 6 0 0 1 12 0v5l1.5 2h-15zM10 20.5a2 2 0 0 0 4 0',
  // The shell: moving rows, folding the menu, the look.
  grip: 'M9 6h.01M15 6h.01M9 12h.01M15 12h.01M9 18h.01M15 18h.01',
  rail: 'M4 5h16v14H4zM15 5v14',
  palette:
    'M12 21a9 9 0 1 1 9-9c0 3-2.5 3.5-4.5 3.5S14 17 14.5 18.5 13.8 21 12 21zM7.5 11h.01M11 7h.01M15.5 8.5h.01',
  wallet: 'M4 7h14v12H4zM4 7l11-3v3M18 11h2v4h-2a2 2 0 0 1 0-4z',
  // A site's accounts, and what its sections and menus are marked with.
  x: 'M4 4l16 16M20 4 4 20',
  instagram:
    'M7 3h10a4 4 0 0 1 4 4v10a4 4 0 0 1-4 4H7a4 4 0 0 1-4-4V7a4 4 0 0 1 4-4zM12 16a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM17.2 6.8h.01',
  snapchat:
    'M12 3c3 0 4.6 2 4.6 5v2l2 .4-1.8 1.8c.8 2 2 3 3.7 3.6-.6 1-1.8 1.2-3 1.3l-.6 1.6c-2-.4-3 .9-4.9 1.8-1.9-.9-2.9-2.2-4.9-1.8l-.6-1.6c-1.2-.1-2.4-.3-3-1.3 1.7-.6 2.9-1.6 3.7-3.6L5.4 10.4l2-.4V8c0-3 1.6-5 4.6-5z',
  tiktok: 'M13 3v12.5a3.5 3.5 0 1 1-3.5-3.5M13 3c.4 3 2.5 5 5.5 5.2',
  linkedin: 'M4 4h16v16H4zM8 10.5V17M8 7.2h.01M12 17v-6.5M12 13.5c0-2 4.5-2.5 4.5.3V17',
  youtube:
    'M3 8a3 3 0 0 1 3-3h12a3 3 0 0 1 3 3v8a3 3 0 0 1-3 3H6a3 3 0 0 1-3-3zM10.5 9.2v5.6l4.5-2.8z',
  facebook: 'M14.5 21v-8h3l.5-3h-3.5V8c0-1 .5-1.5 1.5-1.5h2V3.5h-2.5c-2.7 0-4 1.6-4 4V10H9v3h2.5v8',
  heart: 'M12 20s-8-4.8-8-10.5A4.5 4.5 0 0 1 12 7a4.5 4.5 0 0 1 8 2.5C20 15.2 12 20 12 20z',
  clock: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 7v5l3 2',
  pin: 'M12 21s7-6 7-11.5a7 7 0 0 0-14 0C5 15 12 21 12 21zM12 12a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5z',
  truck:
    'M3 6h11v10H3zM14 10h4l3 3v3h-7zM7 19a2 2 0 1 0 0-4 2 2 0 0 0 0 4zM17 19a2 2 0 1 0 0-4 2 2 0 0 0 0 4z',
  bolt: 'M13 3 5 14h6l-1 7 8-11h-6z',
  gift: 'M4 9h16v4H4zM6 13h12v8H6zM12 9v12M12 9S8 9 8 6.5 12 5 12 9zM12 9s4 0 4-2.5S12 5 12 9z',
  film: 'M4 5h16v14H4zM8 5v14M16 5v14M4 9.6h4M4 14.3h4M16 9.6h4M16 14.3h4',
  play: 'M8 5v14l11-7z',
  hash: 'M9 4 7 20M17 4l-2 16M4 9h16M4 15h16',
  steps: 'M5 4v16M5 6h.01M10 6h9M10 12h9M10 18h9',
  columns: 'M4 5h7v14H4zM13 5h7v14h-7z',
  help: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM9.5 9.5a2.5 2.5 0 1 1 3.5 2.3c-.7.3-1 .8-1 1.7M12 16.5h.01',
  megaphone: 'M4 10v4h3l8 4V6l-8 4zM18 9a4 4 0 0 1 0 6',
  copy: 'M9 9h11v11H9zM5 15H4V4h11v1',
  undo: 'M15 7l5 5-5 5M20 12H10a6 6 0 0 0-6 6',
  redo: 'M9 7 4 12l5 5M4 12h10a6 6 0 0 1 6 6',
  hidden:
    'M4 4l16 16M10 5.7a9 9 0 0 1 2-.2c6 0 9.5 6.5 9.5 6.5a17 17 0 0 1-3 3.8M6.5 8A16 16 0 0 0 2.5 12S6 18.5 12 18.5a9 9 0 0 0 3.6-.8',
  desktop: 'M3 5h18v11H3zM8 20h8M12 16v4',
  expand: 'M8 3H3v5M16 3h5v5M21 16v5h-5M3 16v5h5',
  shrink: 'M3 8h5V3M21 8h-5V3M16 21v-5h5M8 21v-5H3',
  phone:
    'M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2z',
  whatsapp:
    'M3 21l1.65-3.8a9 9 0 1 1 3.4 2.9zM9 10a.5.5 0 0 0 1 0V9a.5.5 0 0 0-1 0v1a5 5 0 0 0 5 5h1a.5.5 0 0 0 0-1h-1a.5.5 0 0 0 0 1',
  key: 'M8 15.5a4 4 0 1 1 3.9-5H21v3h-2v2.5h-3V13.5h-4.1a4 4 0 0 1-3.9 2zM7.5 11.5h.01',
  plug: 'M9 3v5M15 3v5M6 8h12v3a6 6 0 0 1-12 0zM12 17v4',
  mobile: 'M8 3h8a1 1 0 0 1 1 1v16a1 1 0 0 1-1 1H8a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1zM11 18h2',
} as const;

export type IconName = keyof typeof ICON_PATHS;
