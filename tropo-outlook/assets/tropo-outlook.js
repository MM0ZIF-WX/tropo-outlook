(function () {
  'use strict';
  var LEVELS = [1000, 975, 950, 925, 900, 850, 800];

  function locToLatLon(loc) {
    loc = (loc || '').trim().toUpperCase();
    if (!/^[A-R]{2}[0-9]{2}([A-X]{2})?$/.test(loc)) { return null; }
    var lon = (loc.charCodeAt(0) - 65) * 20 - 180 + (loc.charCodeAt(2) - 48) * 2;
    var lat = (loc.charCodeAt(1) - 65) * 10 - 90 + (loc.charCodeAt(3) - 48);
    if (loc.length === 6) {
      lon += (loc.charCodeAt(4) - 65) * (5 / 60) + 2.5 / 60;
      lat += (loc.charCodeAt(5) - 65) * (2.5 / 60) + 1.25 / 60;
    } else { lon += 1; lat += 0.5; }
    return { lat: lat, lon: lon };
  }
  function rad(d) { return d * Math.PI / 180; }
  function deg(r) { return r * 180 / Math.PI; }
  function distKm(a, b) {
    var h = Math.pow(Math.sin(rad(b.lat - a.lat) / 2), 2) +
      Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.pow(Math.sin(rad(b.lon - a.lon) / 2), 2);
    return 6371 * 2 * Math.asin(Math.sqrt(h));
  }
  function bearing(a, b) {
    var y = Math.sin(rad(b.lon - a.lon)) * Math.cos(rad(b.lat));
    var x = Math.cos(rad(a.lat)) * Math.sin(rad(b.lat)) -
      Math.sin(a.lat) * Math.cos(b.lat) * Math.cos(b.lon - a.lon);
    return (deg(Math.atan2(y, x)) + 360) % 360;
  }
  function midPoint(a, b, f) {
    var d = distKm(a, b) / 6371;
    if (d === 0) { return a; }
    var A = Math.sin((1 - f) * d) / Math.sin(d);
    var B = Math.sin(f * d) / Math.sin(d);
    var x = A * Math.cos(rad(a.lat)) * Math.cos(rad(a.lon)) + B * Math.cos(rad(b.lat)) * Math.cos(rad(b.lon));
    var y = A * Math.cos(rad(a.lat)) * Math.sin(rad(a.lon)) + B * Math.cos(rad(b.lat)) * Math.sin(rad(b.lon));
    var z = A * Math.sin(rad(a.lat)) + B * Math.sin(rad(b.lat));
    return { lat: deg(Math.atan2(z, Math.sqrt(x * x + y * y))), lon: deg(Math.atan2(y, x)) };
  }
  function refractivity(tC, rh, pHpa) {
    var tK = tC + 273.15;
    var es = 6.1121 * Math.exp((18.678 - tC / 234.5) * (tC / (257.14 + tC)));
    var e = rh / 100 * es;
    return 77.6 * pHpa / tK + 3.73e5 * e / (tK * tK);
  }
  function scoreFromGradient(g) {
    if (g <= -157) { return 10; }
    if (g <= -120) { return 8; }
    if (g <= -100) { return 7; }
    if (g <= -79) { return 6; }
    if (g <= -60) { return 4; }
    if (g <= -45) { return 2; }
    return 0;
  }
  function label(s) {
    if (s >= 8) { return 'Excellent'; }
    if (s >= 6) { return 'Good'; }
    if (s >= 4) { return 'Fair'; }
    return 'Poor';
  }
  function fetchProfile(p, days) {
    var vars = [];
    LEVELS.forEach(function (L) {
      vars.push('temperature_' + L + 'hPa', 'relative_humidity_' + L + 'hPa', 'geopotential_height_' + L + 'hPa');
    });
    var url = 'https://api.open-meteo.com/v1/forecast?latitude=' + p.lat.toFixed(3) +
      '&longitude=' + p.lon.toFixed(3) + '&hourly=' + vars.join(',') +
      '&forecast_days=' + days + '&timezone=UTC';
    return fetch(url).then(function (r) { return r.json(); });
  }
  function gradientAt(j, idx) {
    var pts = [];
    LEVELS.forEach(function (L) {
      var t = j.hourly['temperature_' + L + 'hPa'][idx];
      var rh = j.hourly['relative_humidity_' + L + 'hPa'][idx];
      var h = j.hourly['geopotential_height_' + L + 'hPa'][idx];
      if (t === null || rh === null || h === null) { return; }
      pts.push({ h: h, n: refractivity(t, rh, L) });
    });
    pts.sort(function (a, b) { return a.h - b.h; });
    var steepest = 0;
    for (var i = 1; i < pts.length; i++) {
      var dh = (pts[i].h - pts[i - 1].h) / 1000;
      if (dh <= 0 || pts[i].h > 1800) { continue; }
      var g = (pts[i].n - pts[i - 1].n) / dh;
      if (g < steepest) { steepest = g; }
    }
    return steepest;
  }

  document.querySelectorAll('.tropo-outlook').forEach(function (root) {
    var homeInput = root.querySelector('.tropo-home-loc');
    var homeOut = root.querySelector('.tropo-home-out');
    var pathOut = root.querySelector('.tropo-path-out');
    var targetSel = root.querySelector('.tropo-target');
    var targetWrap = root.querySelector('.tropo-target-loc-wrap');
    var targetInput = root.querySelector('.tropo-target-loc');

    var saved = '';
    try { saved = localStorage.getItem('tropo-outlook-locator') || ''; } catch (e) { saved = ''; }
    homeInput.value = saved || root.getAttribute('data-default-locator') || '';

    targetSel.addEventListener('change', function () {
      targetWrap.hidden = targetSel.value !== 'custom';
    });

    homeInput.addEventListener('keydown', function (e) {
      if (e.key === 'Enter') { e.preventDefault(); root.querySelector('.tropo-home-go').click(); }
    });
    targetInput.addEventListener('keydown', function (e) {
      if (e.key === 'Enter') { e.preventDefault(); root.querySelector('.tropo-path-go').click(); }
    });

    function home() { return locToLatLon(homeInput.value); }

    root.querySelector('.tropo-home-go').addEventListener('click', function () {
      var h = home();
      if (!h) { homeOut.textContent = 'That gridsquare does not look right — try IO68tf.'; return; }
      try { localStorage.setItem('tropo-outlook-locator', homeInput.value.trim()); } catch (e) {}
      homeOut.textContent = 'Reading the model for ' + homeInput.value.trim().toUpperCase() + '…';
      fetchProfile(h, 3).then(function (j) {
        var nowIdx = new Date().getUTCHours();
        var gNow = gradientAt(j, nowIdx);
        var sNow = scoreFromGradient(gNow);
        var html = '<p><strong>Now: ' + label(sNow) + ' (' + sNow + '/10)</strong> — steepest gradient ' +
          Math.round(gNow) + ' N/km (standard about −45, trapping beyond −157).</p>';
        html += '<p>Next 48 hours, best score per 3-hour block:<br>';
        var best = { score: -1, when: '' };
        for (var b = 0; b < 16; b++) {
          var blockBest = 0;
          for (var k = 0; k < 3; k++) {
            var idx = nowIdx + b * 3 + k;
            if (idx >= j.hourly.time.length) { break; }
            var s = scoreFromGradient(gradientAt(j, idx));
            if (s > blockBest) { blockBest = s; }
          }
          var when = j.hourly.time[nowIdx + b * 3] || '';
          if (blockBest > best.score) { best = { score: blockBest, when: when }; }
          var hh = when.slice(11, 13);
          html += '<span class="tropo-block" title="' + when + ' UTC"><span class="tropo-time">' +
            hh + ':00</span><span class="tropo-bar">' + blockBest + '</span></span> ';
        }
        html += '</p><p>Best period: <strong>' + label(best.score) + ' (' + best.score + ')</strong> around ' +
          best.when.replace('T', ' ') + ' UTC.</p>';
        homeOut.innerHTML = html;
      }).catch(function () {
        homeOut.textContent = 'Could not reach the model just now — try again in a minute.';
      });
    });

    root.querySelector('.tropo-path-go').addEventListener('click', function () {
      var h = home();
      if (!h) { pathOut.textContent = 'Enter your gridsquare first — try IO68tf.'; return; }
      var target = null;
      if (targetSel.value === 'custom') {
        target = locToLatLon(targetInput.value);
        if (!target) { pathOut.textContent = 'That target locator does not look right — try IO91wm.'; return; }
      } else if (targetSel.value) {
        var parts = targetSel.value.split(',');
        target = { lat: parseFloat(parts[0]), lon: parseFloat(parts[1]) };
      } else {
        pathOut.textContent = 'Choose a target first.';
        return;
      }
      var d = distKm(h, target);
      var n = Math.max(3, Math.min(9, Math.round(d / 150) + 1));
      pathOut.textContent = 'Sampling ' + n + ' points along ' + Math.round(d) + ' km of path…';
      var jobs = [];
      for (var i = 0; i < n; i++) {
        jobs.push(fetchProfile(midPoint(h, target, i / (n - 1)), 3));
      }
      Promise.all(jobs).then(function (profiles) {
        var idx = new Date().getUTCHours();
        function pathScoreAt(at) {
          var worst = 10, sum = 0;
          profiles.forEach(function (j) {
            var s = scoreFromGradient(gradientAt(j, at));
            if (s < worst) { worst = s; }
            sum += s;
          });
          return { worst: worst, mean: sum / profiles.length };
        }
        var now = pathScoreAt(idx);
        var html = '<p><strong>Path now: ' + label(now.worst) + ' (' + now.worst + '/10)</strong> — weakest stretch sets it. ' +
          'Path mean ' + now.mean.toFixed(1) + '. ' + Math.round(d) + ' km at ' +
          Math.round(bearing(h, target)) + '° from your gridsquare.</p>';
        html += '<p>Along the path now, percentage of the way above each score:<br>';
        profiles.forEach(function (j, i) {
          var s = scoreFromGradient(gradientAt(j, idx));
          html += '<span class="tropo-block"><span class="tropo-time">' +
            Math.round(i / (profiles.length - 1) * 100) + '%</span>' +
            '<span class="tropo-bar">' + s + '</span></span> ';
        });
        html += '</p><p>Path over the next 48 hours, weakest stretch per 3-hour block:<br>';
        var best = { score: -1, when: '' };
        for (var b = 0; b < 16; b++) {
          var blockBest = 0;
          for (var k = 0; k < 3; k++) {
            var at = idx + b * 3 + k;
            if (at >= profiles[0].hourly.time.length) { break; }
            var ps = pathScoreAt(at).worst;
            if (ps > blockBest) { blockBest = ps; }
          }
          var when = profiles[0].hourly.time[idx + b * 3] || '';
          if (blockBest > best.score) { best = { score: blockBest, when: when }; }
          html += '<span class="tropo-block" title="' + when + ' UTC"><span class="tropo-time">' +
            when.slice(11, 13) + ':00</span><span class="tropo-bar">' + blockBest + '</span></span> ';
        }
        html += '</p><p>Best path period: <strong>' + label(best.score) + ' (' + best.score + ')</strong> around ' +
          best.when.replace('T', ' ') + ' UTC.</p>';
        pathOut.innerHTML = html;
      }).catch(function () {
        pathOut.textContent = 'Could not reach the model just now — try again in a minute.';
      });
    });
  });
})();
