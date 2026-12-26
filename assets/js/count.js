// Counts visits for all three versions of the site: Google Analytics, PostHog, and
// track.js for what visitors do. Only on the real address, so previews on a local
// server don't count. Own visits: open the site once with ?notrack=1 (?notrack=0 undoes it).
(function () {
  'use strict';
  var ID = 'G-MTRKMPFGBT';
  if (location.hostname !== 'prathamsaraf.dev') return;
  try {
    var nt = new URLSearchParams(location.search).get('notrack');
    if (nt !== null) localStorage.setItem('notrack', nt === '0' ? '' : '1');
    if (localStorage.getItem('notrack')) window['ga-disable-' + ID] = true;
  } catch (e) {}

  window.dataLayer = window.dataLayer || [];
  window.gtag = function () { window.dataLayer.push(arguments); };
  window.gtag('js', new Date());
  window.gtag('config', ID);

  var here = document.currentScript.src.replace(/[^/]*$/, '');
  function add(src, inOrder) {
    var s = document.createElement('script');
    s.src = src;
    s.async = !inOrder;
    document.head.appendChild(s);
  }
  add('https://www.googletagmanager.com/gtag/js?id=' + ID, false);
  add(here + 'posthog.js', true); // before track.js, which sends to it
  add(here + 'track.js', true);
})();
