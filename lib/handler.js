const { loadData, saveData, getRedisConfig } = require('./store');

function shuffle(a) {
  const arr = a.slice();
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

function solveDraw(list, forcedPairs, exclPairs, loop) {
  const n = list.length, set = new Set(list);
  if (n < 3) return { ok: false, reason: 'Cần ít nhất 3 người tham gia để bốc thăm Secret Santa.' };
  const ex = new Set((exclPairs || []).filter(([a, b]) => set.has(a) && set.has(b)).map(([a, b]) => a + '\0' + b));

  const forced = new Map(), targets = new Map();
  for (const [g, r] of (forcedPairs || [])) {
    if (!set.has(g) || !set.has(r)) continue;
    if (g === r) return { ok: false, reason: `${g} không thể tự tặng quà cho chính mình.` };
    if (forced.has(g) && forced.get(g) !== r) {
      return { ok: false, reason: `${g} không thể bị bắt buộc tặng cho nhiều người cùng lúc.` };
    }
    if (targets.has(r) && targets.get(r) !== g) {
      return { ok: false, reason: `${r} không thể nhận quà bắt buộc từ nhiều người cùng lúc.` };
    }
    if (ex.has(g + '\0' + r)) {
      return { ok: false, reason: `Cặp bắt buộc ${g} → ${r} đang mâu thuẫn với cặp loại trừ.` };
    }
    forced.set(g, r);
    targets.set(r, g);
  }

  // Extract closed cycles formed purely by forced pairs (e.g. A -> B and B -> A)
  const fixedMap = {};
  const fixedNodes = new Set();
  const checked = new Set();
  for (const startNode of forced.keys()) {
    if (checked.has(startNode)) continue;
    const trail = [];
    const indexInTrail = new Map();
    let cur = startNode;
    while (cur && forced.has(cur) && !checked.has(cur)) {
      if (indexInTrail.has(cur)) {
        const cycleNodes = trail.slice(indexInTrail.get(cur));
        for (const node of cycleNodes) {
          fixedMap[node] = forced.get(node);
          fixedNodes.add(node);
        }
        break;
      }
      indexInTrail.set(cur, trail.length);
      trail.push(cur);
      cur = forced.get(cur);
    }
    for (const node of trail) checked.add(node);
  }

  const rest = list.filter(x => !fixedNodes.has(x));
  if (rest.length === 0) {
    return { ok: true, map: fixedMap };
  }
  if (rest.length === 1) {
    return { ok: false, reason: 'Không thể tìm thấy cách ghép cặp hợp lệ với các quy tắc hiện tại.' };
  }

  const allowed = (g, r) =>
    g !== r &&
    !ex.has(g + '\0' + r) &&
    (forced.has(g) ? forced.get(g) === r : !targets.has(r));
  const BUDGET = 250000;

  if (loop) {
    const startCandidates = rest.filter(x => !targets.has(x));
    const startPool = startCandidates.length ? startCandidates : rest;
    const start = startPool[Math.floor(Math.random() * startPool.length)];
    const path = [start], used = new Set([start]);
    let steps = 0;
    const dfs = cur => {
      if (++steps > BUDGET) return false;
      if (path.length === rest.length) return allowed(cur, start);
      const nexts = forced.has(cur)
        ? [forced.get(cur)].filter(x => !used.has(x) && allowed(cur, x))
        : shuffle(rest.filter(x => !used.has(x) && allowed(cur, x)));
      for (const r of nexts) {
        used.add(r); path.push(r);
        if (dfs(r)) return true;
        path.pop(); used.delete(r);
      }
      return false;
    };
    if (dfs(start)) {
      const map = Object.assign({}, fixedMap);
      path.forEach((g, i) => { map[g] = path[(i + 1) % rest.length]; });
      return { ok: true, map, fallback: fixedNodes.size > 0 };
    }
  }

  // Fallback to regular draw on remaining participants (fresh step budget)
  const runBacktrack = avoidTwoCycles => {
    const givers = shuffle(rest).sort(
      (a, b) => rest.filter(r => allowed(a, r)).length - rest.filter(r => allowed(b, r)).length
    );
    const map = {}, used = new Set();
    let steps = 0;
    const bt = i => {
      if (++steps > BUDGET) return false;
      if (i === givers.length) return true;
      const g = givers[i];
      const candidates = shuffle(
        rest.filter(r => !used.has(r) && allowed(g, r) && (!avoidTwoCycles || map[r] !== g))
      );
      for (const r of candidates) {
        map[g] = r; used.add(r);
        if (bt(i + 1)) return true;
        used.delete(r); delete map[g];
      }
      return false;
    };
    return bt(0) ? map : null;
  };

  const fallbackMap = (rest.length >= 3 && runBacktrack(true)) || runBacktrack(false);
  if (fallbackMap) {
    return { ok: true, map: Object.assign({}, fixedMap, fallbackMap), fallback: true };
  }
  return { ok: false, reason: 'Không thể tìm thấy cách ghép cặp hợp lệ với các quy tắc hiện tại.' };
}

function readJsonBody(req) {
  if (req.body !== undefined) {
    if (typeof req.body === 'string') {
      return Promise.resolve(req.body ? JSON.parse(req.body) : {});
    }
    if (Buffer.isBuffer(req.body)) {
      const str = req.body.toString('utf8');
      return Promise.resolve(str ? JSON.parse(str) : {});
    }
    return Promise.resolve(req.body || {});
  }

  return new Promise((resolve, reject) => {
    let body = '';
    req.on('data', chunk => {
      body += chunk;
      if (body.length > 1e6) {
        req.destroy();
        reject(new Error('Request body too large.'));
      }
    });
    req.on('end', () => {
      try {
        resolve(body ? JSON.parse(body) : {});
      } catch (err) {
        reject(err);
      }
    });
    req.on('error', reject);
  });
}

function sendJson(res, statusCode, payload) {
  res.writeHead(statusCode, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store, max-age=0',
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Headers': 'Content-Type, X-Organizer-Passcode',
    'Access-Control-Allow-Methods': 'GET, POST, OPTIONS'
  });
  res.end(JSON.stringify(payload));
}

function getRequestPath(req) {
  const parsedUrl = new URL(req.url || '/', 'http://localhost');
  let reqPath = decodeURI(parsedUrl.pathname);

  if (reqPath === '/api/index' || reqPath === '/api/index.js') {
    const forwarded = parsedUrl.searchParams.get('__path') || '';
    reqPath = forwarded ? '/api/' + forwarded.replace(/^\/+/, '') : '/api/index';
  }

  if (reqPath.length > 1 && reqPath.endsWith('/')) {
    reqPath = reqPath.slice(0, -1);
  }

  return { reqPath, searchParams: parsedUrl.searchParams };
}

const ORGANIZER_NAME = 'ad';

function getOrganizerPasscode(dataState) {
  const envPass = String(process.env.ORGANIZER_PASSCODE || '').trim();
  if (envPass) return envPass;
  const organizer = (dataState.participants || []).find(
    p => String(p.name || '').trim().toLowerCase() === ORGANIZER_NAME
  );
  if (organizer && String(organizer.passcode || '').trim()) {
    return String(organizer.passcode).trim();
  }
  return String(dataState.organizerPasscode || '').trim();
}

async function handleApiRequest(req, res) {
  if (req.method === 'OPTIONS') {
    res.writeHead(204, {
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Headers': 'Content-Type, X-Organizer-Passcode',
      'Access-Control-Allow-Methods': 'GET, POST, OPTIONS'
    });
    return res.end();
  }

  const { reqPath, searchParams } = getRequestPath(req);

  try {
    const dataState = await loadData();
    const organizerPasscode = getOrganizerPasscode(dataState);

    if (reqPath === '/api/data' && req.method === 'GET') {
      return sendJson(res, 200, {
        ok: true,
        event: dataState.event,
        drawn: !!dataState.drawn,
        participants: (dataState.participants || []).map(p => ({
          name: p.name,
          hasWish: !!(p.wishlist && p.wishlist.trim())
        })),
        names: (dataState.participants || []).map(p => p.name),
        storage: getRedisConfig().enabled ? 'redis' : (process.env.VERCEL ? 'readonly-seed' : 'local-file')
      });
    }

    if (reqPath === '/api/login' && req.method === 'POST') {
      const body = await readJsonBody(req);
      const name = String(body.name || '').trim();
      const passcode = String(body.passcode || '').trim();

      if (!name || !passcode) {
        return sendJson(res, 400, { ok: false, error: 'Vui lòng chọn tên và nhập mã xác nhận.' });
      }

      const person = (dataState.participants || []).find(p => p.name.toLowerCase() === name.toLowerCase());
      if (!person) {
        return sendJson(res, 404, { ok: false, error: 'Không tìm thấy tên trong danh sách người tham gia.' });
      }

      if (String(person.passcode || '').trim() !== passcode) {
        return sendJson(res, 401, { ok: false, error: 'Mã xác nhận không đúng. Vui lòng kiểm tra lại mã từ biểu mẫu.' });
      }

      const isOrganizer = String(person.name || '').trim().toLowerCase() === ORGANIZER_NAME;

      if (!dataState.drawn || !dataState.matches || !dataState.matches[person.name]) {
        return sendJson(res, 200, {
          ok: true,
          drawn: false,
          isOrganizer,
          user: {
            name: person.name,
            wishlist: person.wishlist,
            fb: person.fb
          }
        });
      }

      const targetName = dataState.matches[person.name];
      const target = (dataState.participants || []).find(p => p.name === targetName) || { name: targetName, wishlist: '' };

      return sendJson(res, 200, {
        ok: true,
        drawn: true,
        isOrganizer,
        user: {
          name: person.name,
          wishlist: person.wishlist,
          fb: person.fb
        },
        match: {
          name: target.name,
          wishlist: target.wishlist,
          fb: target.fb
        }
      });
    }

    if (reqPath === '/api/draw' && req.method === 'POST') {
      const body = await readJsonBody(req);
      const passcode = String(body.passcode || '').trim();
      if (!organizerPasscode || passcode !== organizerPasscode) {
        return sendJson(res, 403, { ok: false, error: 'Cần mã xác nhận của ban tổ chức để bốc thăm.' });
      }

      const names = (dataState.participants || []).map(p => p.name);
      const resDraw = solveDraw(names, dataState.forced, dataState.excl, dataState.loop);
      if (!resDraw.ok) {
        return sendJson(res, 400, { ok: false, error: resDraw.reason });
      }

      dataState.drawn = true;
      dataState.matches = resDraw.map;
      dataState.fallback = !!resDraw.fallback;
      dataState.drawnAt = Date.now();
      await saveData(dataState);

      return sendJson(res, 200, { ok: true, count: names.length, fallback: dataState.fallback });
    }

    if (reqPath === '/api/update-wishlist' && req.method === 'POST') {
      const body = await readJsonBody(req);
      const name = String(body.name || '').trim();
      const passcode = String(body.passcode || '').trim();
      const wishlist = String(body.wishlist || '').trim();

      const person = (dataState.participants || []).find(p => p.name.toLowerCase() === name.toLowerCase());
      if (!person || String(person.passcode || '').trim() !== passcode) {
        return sendJson(res, 401, { ok: false, error: 'Không có quyền truy cập.' });
      }

      person.wishlist = wishlist;
      await saveData(dataState);
      return sendJson(res, 200, { ok: true, wishlist: person.wishlist });
    }

    if (reqPath === '/api/admin' && (req.method === 'POST' || req.method === 'GET')) {
      let passcode = '';
      if (req.method === 'POST') {
        const body = await readJsonBody(req);
        passcode = String(body.passcode || req.headers['x-organizer-passcode'] || '').trim();
      } else {
        passcode = String(req.headers['x-organizer-passcode'] || searchParams.get('passcode') || '').trim();
      }

      if (!organizerPasscode || passcode !== organizerPasscode) {
        return sendJson(res, 403, { ok: false, error: 'Không có quyền truy cập.' });
      }

      return sendJson(res, 200, {
        ok: true,
        data: dataState
      });
    }

    if (reqPath === '/api/admin/rules' && req.method === 'POST') {
      const body = await readJsonBody(req);
      const passcode = String(body.passcode || '').trim();
      if (!organizerPasscode || passcode !== organizerPasscode) {
        return sendJson(res, 403, { ok: false, error: 'Không có quyền truy cập.' });
      }

      if (body.forced !== undefined) dataState.forced = body.forced;
      if (body.excl !== undefined) dataState.excl = body.excl;
      if (body.loop !== undefined) dataState.loop = !!body.loop;
      await saveData(dataState);
      return sendJson(res, 200, { ok: true });
    }

    if (reqPath === '/api/admin/event' && req.method === 'POST') {
      const body = await readJsonBody(req);
      const passcode = String(body.passcode || '').trim();
      if (!organizerPasscode || passcode !== organizerPasscode) {
        return sendJson(res, 403, { ok: false, error: 'Không có quyền truy cập.' });
      }

      if (body.event) dataState.event = Object.assign({}, dataState.event, body.event);
      await saveData(dataState);
      return sendJson(res, 200, { ok: true, event: dataState.event });
    }

    return sendJson(res, 404, { ok: false, error: 'Không tìm thấy đường dẫn API.' });
  } catch (err) {
    return sendJson(res, 500, {
      ok: false,
      error: err && err.message ? err.message : 'Lỗi máy chủ nội bộ.'
    });
  }
}

module.exports = {
  handleApiRequest,
  solveDraw
};
