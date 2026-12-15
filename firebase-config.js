// Firebase settings shared by both Super Bowl boards.
// The Web API key is not a secret: Firebase web keys are meant to be in page code.
// Security comes from the Realtime Database rules and the commissioner sign-in.
window.LGTM_FIREBASE = {
  databaseURL: 'https://super-bowl-xli-default-rtdb.firebaseio.com',
  apiKey: 'PASTE_WEB_API_KEY_HERE'
};
