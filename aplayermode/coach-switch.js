/*
 * The Virtual AI Coach switch: APM_LINKS.coach.live in config.js.
 *
 * Every coach surface ships with "coming to the app" copy in elements marked
 * data-coach-soon="<key>", and the "live now" copy for the same spot in a
 * <template data-coach-live="<key>">. While the switch is false (today) this
 * script changes nothing. Set it to true and every page that loads this file
 * (aplayermode.com home, /ai-coach/, /talk-to-an-ai-coach/ and the BHPC home)
 * swaps each soon element for its live copy. tests/aplayermode/coach_switch.test.mjs
 * checks every soon element has a live twin and runs this file both ways.
 */
(function () {
  'use strict';
  var coach = window.APM_LINKS && window.APM_LINKS.coach;
  if (!coach || coach.live !== true) return;
  document.querySelectorAll('template[data-coach-live]').forEach(function (t) {
    var key = t.getAttribute('data-coach-live');
    var soon = document.querySelector('[data-coach-soon="' + key + '"]');
    if (!soon) return;
    soon.replaceWith(t.content.cloneNode(true));
    t.remove();
  });
})();
