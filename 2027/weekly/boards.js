'use strict';
// 2027 rollout: every sheet, price and payout lives here. Change a number once and every page follows.
// Each sheet has its own id, so squares never mix between sheets or with the live 2026 hubs.
// art = the picture in the art folder. A sheet without its own picture uses its section's picture.
const POOL = {
  homeArt: 'home',
  // The home page screen: the logo picture shows first, then these clips play in order and start over.
  // Add a line to add a clip. A video needs file and phone (a smaller copy). A still picture needs picture and seconds.
  screen: {
    logoSeconds: 5,
    clips: [
      { title: '2027 season commercial', file: 'screen/commercial-1.mp4', phone: 'screen/commercial-1-phone.mp4' }
    ]
  },
  // The two stand-alone hubs. Each one is its own page with its own link, banner and commercial. build-hubs.sh makes them.
  hubs: {
    weekly: { title: 'Weekly hub', line: 'The $10 and $20 sheets. A fresh 100 squares every week.', art: 'weekly-hub', groups: ['weekly'],
      screen: { logoSeconds: 5, clips: [{ title: 'Weekly sheets commercial', file: 'screen/weekly-1.mp4', phone: 'screen/weekly-1-phone.mp4' }] } },
    postseason: { title: 'Playoffs and Super Bowl', line: 'Three playoff rounds, then three boards for the big game.', art: 'postseason', groups: ['playoffs', 'super-bowl'],
      screen: { logoSeconds: 5, clips: [{ title: 'Playoffs and Super Bowl commercial', file: 'screen/postseason-1.mp4', phone: 'screen/postseason-1-phone.mp4' }] } }
  },
  methods: ['Cash App', 'Zelle', 'Cash'],
  weeks: 18,
  boards: [
    { id: 'weekly-10', art: 'weekly-10', group: 'weekly', title: '$10 Weekly Sheet', price: 10, perQuarter: 225, weekly: true, tone: 'ice',
      blurb: 'A fresh 100 squares every week. Pick yours, pay before kickoff.' },
    { id: 'weekly-20', art: 'weekly-20', group: 'weekly', title: '$20 Weekly Sheet', price: 20, perQuarter: 400, weekly: true, tone: 'red',
      blurb: 'The bigger board. Same rules, bigger quarters.' },
    { id: 'wild-card', group: 'playoffs', title: 'Wild Card', price: 20, perQuarter: 400, tone: 'red', blurb: 'Round one. Its own 100 squares.' },
    { id: 'divisional', group: 'playoffs', title: 'Divisional', price: 20, perQuarter: 400, tone: 'teal', blurb: 'Round two. Its own 100 squares.' },
    { id: 'conference', group: 'playoffs', title: 'Conference', price: 20, perQuarter: 400, tone: 'ice', blurb: 'Round three. Its own 100 squares.' },
    { id: 'sb-standard', group: 'super-bowl', title: '$1,000 Per Quarter', price: 50, perQuarter: 1000, tone: 'red', blurb: 'The standard sheet. Four chances to win.' },
    { id: 'sb-winner', group: 'super-bowl', title: 'Winner Takes It All', price: 50, grand: 4000, tone: 'teal', blurb: 'One final regulation score wins it.' },
    { id: 'sb-weekly', group: 'super-bowl', title: 'Weekly Players Main Board', price: 50, perQuarter: 1000, tone: 'ice', reserved: true,
      blurb: 'Reserved for the weekly players. The commissioner places every name.' },
    { id: 'thanksgiving', art: 'thanksgiving', group: 'special', title: 'Thanksgiving Game', price: 25, perQuarter: 425, tone: 'amber', blurb: 'One holiday game. Its own 100 squares.' },
    { id: 'christmas', art: 'christmas', group: 'special', title: 'Christmas Game', price: 25, perQuarter: 425, tone: 'pine', blurb: 'One holiday game. Its own 100 squares.' }
  ],
  // Where each part of the season starts out. The commissioner changes it from the home page.
  // soon = folded and locked, live = open for play, done = folded, results kept, nothing can change.
  season: { weekly: 'live', playoffs: 'soon', 'super-bowl': 'soon', thanksgiving: 'soon', christmas: 'soon' },
  groups: {
    weekly: { title: 'Regular season', line: 'The $10 and $20 weekly sheets' },
    playoffs: { title: 'Playoff hub', line: 'Three rounds, three separate boards', art: 'playoffs' },
    'super-bowl': { title: 'Super Bowl hub', line: 'Three boards for the big game', art: 'super-bowl' },
    // each: every sheet in here has its own switch, because the games are weeks apart.
    special: { title: 'Special games', line: 'Thanksgiving and Christmas, one sheet each', each: true }
  }
};
