const PAGE = 'https://www.usgs.gov/volcanoes/kilauea/volcano-updates';

function textOf(html) {
  return html
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'")
    .replace(/&#(\d+);/g, (_, n) => String.fromCharCode(+n))
    .replace(/\s+/g, ' ')
    .trim();
}

function parsePage(raw) {
  const text = textOf(raw);
  const out = { source: 'USGS HVO daily update' };
  let m;

  if ((m = text.match(/Alert Level:\s*([A-Z]+),\s*Color Code:\s*([A-Z]+)/i))) {
    out.alertLevel = m[1].toUpperCase();
    out.colorCode = m[2].toUpperCase();
  }
  if ((m = text.match(/(\w+day,\s+\w+\s+\d{1,2},\s+\d{4},\s+\d{1,2}:\d{2}\s*[AP]M\s*HST)/i))) {
    out.updatedLabel = m[1].replace(/, (\d{4}), /, ', $1 · ');
  }
  if ((m = text.match(/UWD\)\s*tiltmeter has recorded ([\d.]+) microradians of (inflationary|deflationary) tilt in the past 24 hours for a total of ([\d.]+) microradian/i))) {
    out.tilt24h = (m[2].toLowerCase() === 'inflationary' ? '+' : '−') + m[1];
    out.tilt24Dir = m[2][0].toUpperCase() + m[2].slice(1).toLowerCase();
    out.tiltTotal = '+' + m[3];
  } else if ((m = text.match(/(U[ēe]kahuna|UWD)[^.]{0,120}?(?:recorded|measured)\s*(?:about\s*)?([\d.]+)\s*microradians?\s*of\s*(inflationary|deflationary)/i))) {
    out.tilt24h = (m[3].toLowerCase() === 'inflationary' ? '+' : '−') + m[2];
    out.tilt24Dir = m[3][0].toUpperCase() + m[3].slice(1).toLowerCase();
  }
  if (!out.tiltTotal && (m = text.match(/total of ([\d.]+)\s*microradians?/i))) out.tiltTotal = '+' + m[1];
  if ((m = text.match(/([\d.]+)\s*microradians? of deflationary tilt during episode\s*(\d+)/i))) {
    out.deflation = m[1];
    out.episode = m[2];
  }
  if ((m = text.match(/(?:SO2|SO₂|sulfur dioxide)[^.]{0,140}?([\d,]+(?:\.\d+)?)\s*(?:t\/d|tonnes?\s*(?:per|a)\s*day|tons?\s*(?:per|a)\s*day)/i))) out.so2 = m[1];
  const tr = text.match(/[^.]*\btremor\b[^.]*\./i);
  if (tr) {
    const s = tr[0].toLowerCase();
    out.tremor = /low[- ]frequency/.test(s) ? 'Low-frequency' : /elevated/.test(s) ? 'Elevated' : /(low|weak|minimal|background)/.test(s) ? 'Low' : /(strong|high)/.test(s) ? 'High' : 'Reported';
    out.tremorSentence = tr[0].trim();
  }
  if ((m = text.match(/Summary:\s*(.{20,700}?)(?=\s(?:Current Volcano Alert Level|Recent Observations|Hazard Analysis|Overview)|$)/i))) out.summary = m[1].trim();
  if (!out.episode && (m = text.match(/episode\s*(\d+)/i))) out.episode = m[1];

  const fc = text.match(/[^.]*(?:another|next|new)\s+(?:episode|eruption)[^.]*\./i);
  if (fc) out.forecastText = fc[0].trim();

  const w = text.match(/between\s+([A-Za-z]+)\.?\s+(\d{1,2})(?:\s*(?:and|to|-|–)\s*(?:([A-Za-z]+)\.?\s+)?(\d{1,2}))/i);
  if (w) {
    out.windowLabel = `${w[1]} ${w[2]}–${w[3] ? w[3] + ' ' : ''}${w[4]}`;
    out.windowPhrase = w[0];
  }
  const rel = text.match(/(?:within|in)\s+(?:the\s+)?(?:coming|next)\s+(\d+|several|a few|two|three|four)?\s*(days?|weeks?|months?)/i);
  if (rel && !out.windowPhrase) out.windowPhrase = rel[0];

  return out;
}

async function getJSON(url) {
  const r = await fetch(url, { headers: { 'User-Agent': 'kilauea-watch/1.0' } });
  if (!r.ok) throw new Error(`${url} ${r.status}`);
  return r.json();
}

exports.handler = async () => {
  const end = new Date();
  const start = new Date(end.getTime() - 24 * 3600 * 1000);
  const eqUrl = `https://earthquake.usgs.gov/fdsnws/event/1/query?format=geojson&starttime=${start.toISOString()}&endtime=${end.toISOString()}&minlatitude=19.15&maxlatitude=19.55&minlongitude=-155.45&maxlongitude=-155.05&minmagnitude=1&orderby=magnitude`;
  const errors = [];
  let data = { source: 'unavailable' };

  try {
    const r = await fetch(PAGE, { headers: { 'User-Agent': 'kilauea-watch/1.0' } });
    if (!r.ok) throw new Error('USGS page ' + r.status);
    data = parsePage(await r.text());
  } catch (e) {
    errors.push(String(e.message || e));
    try {
      const j = await getJSON('https://volcanoes.usgs.gov/hans-public/api/volcano/newestForVolcano/332010');
      const items = Array.isArray(j) ? j : [j];
      const n = items.sort((a, b) => String(b.noticeId || '').localeCompare(String(a.noticeId || '')))[0] || {};
      const sec = (n.noticeSections || [{}])[0] || {};
      data = parsePage(n.noticeHtml || sec.sectionHtml || n.noticeSynopsis || '');
      data.alertLevel = sec.alertLevel || data.alertLevel;
      data.colorCode = sec.colorCode || data.colorCode;
      data.source = 'USGS HANS notice';
    } catch (e2) { errors.push(String(e2.message || e2)); }
  }

  try {
    const q = await getJSON(eqUrl);
    data.quakes = (q.features || []).map(f => ({
      mag: f.properties.mag,
      place: f.properties.place,
      time: f.properties.time
    }));
    data.quakeTime = end.toISOString();
  } catch (e) {
    data.quakes = null;
    errors.push(String(e.message || e));
  }

  data.fetchedAt = new Date().toISOString();
  if (errors.length) data.warnings = errors;

  return {
    statusCode: 200,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store, max-age=0',
      'Access-Control-Allow-Origin': '*'
    },
    body: JSON.stringify(data)
  };
};
