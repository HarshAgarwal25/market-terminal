// Runs before the first paint so the page never flashes the wrong theme.
(function () { var t; try { t = localStorage.getItem('mt-theme'); } catch (e) {} if (!t) t = 'dark'; document.documentElement.setAttribute('data-theme', t); })();
