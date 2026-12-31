'use strict';
// LIVE FEATURES: every switch is off. While they are off, nothing leaves the person's own browser.
// The steps to turn each one on are in LAUNCH.md. Use a NEW Firebase project, never the one behind the 2026 hubs.
const LIVE = {
  sharedBoard: false,   // everyone sees the same squares, a lock-in is final, commissioner signs in with a password
  notion: false,        // each sign-up is also sent to Zapier, which files it in Notion
  texts: false,         // receipt has a button that texts the commissioner
  inviteLink: false,    // button that copies the sheet's link to send to players
  databaseURL: '',
  apiKey: '',
  signupWebhook: '',
  signInURL: 'https://identitytoolkit.googleapis.com'
};
