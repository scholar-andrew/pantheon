// Writes the results into the page and its title.
'use strict';
(function () {
  const r = window.PantheonTestResults;
  const failed = r.filter(x => !x.ok);
  document.getElementById('out').textContent = r.map(x => (x.ok ? 'ok   ' : 'FAIL ') + x.name + (x.error ? '  (' + x.error + ')' : '')).join('\n');
  document.title = failed.length ? 'FAIL ' + failed.length + ' of ' + r.length : 'PASS ' + r.length;
})();
