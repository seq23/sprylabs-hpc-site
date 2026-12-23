// From 1 February 2027 (the reader's own clock) the page says "ended": swap each data-after
// sentence in, hide the data-until advice, and fix the tab title. No script: the dated wording stays.
(function (now) {
  if (now < new Date(2027, 1, 1)) return;
  document.querySelectorAll('[data-after]').forEach(function (el) { el.textContent = el.getAttribute('data-after'); });
  document.querySelectorAll('[data-until]').forEach(function (el) { el.hidden = true; });
  document.title = 'BetterUp for Individuals ended Jan 31, 2027: what next';
})(new Date());
