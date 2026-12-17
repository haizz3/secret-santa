const fs = require('fs');
const path = require('path');

const DATA_FILE = path.join(__dirname, '..', 'data.json');

const DEFAULT_EVENT = {
  title: 'Secret Santa 2026: Once bitten, twice shy ~',
  date: 'Thứ Tư, ngày 30/12/2026',
  time: '10H00’ - 13H00’',
  place: 'Viva To Go Coffee, X12E Hương Giang, cư xá Bắc Hải, Phường Hoà Hưng',
  budget: '200.000 VNĐ',
  note: 'Gói quà, ghi tên người nhận và giữ bí mật cho đến buổi tiệc nhé!'
};

function getRedisConfig() {
  const url = (process.env.UPSTASH_REDIS_REST_URL || process.env.KV_REST_API_URL || '').trim().replace(/\/+$/, '');
  const token = (process.env.UPSTASH_REDIS_REST_TOKEN || process.env.KV_REST_API_TOKEN || '').trim();
  const key = (process.env.SECRET_SANTA_REDIS_KEY || 'secret-santa:state').trim();
  return {
    url,
    token,
    key,
    enabled: Boolean(url && token)
  };
}

function clone(value) {
  return JSON.parse(JSON.stringify(value));
}

function loadSeedData() {
  if (process.env.SEED_DATA_JSON) {
    return JSON.parse(process.env.SEED_DATA_JSON);
  }

  try {
    return clone(require('../data.json'));
  } catch (err) {
    if (err && err.code !== 'MODULE_NOT_FOUND') {
      console.error('Error loading bundled data.json:', err);
    }
  }

  let participants = [];
  try {
    participants = clone(require('../participants.json'));
  } catch (err) {
    if (err && err.code !== 'MODULE_NOT_FOUND') {
      console.error('Error loading bundled participants.json:', err);
    }
  }

  const organizer = participants.find(
    p => String(p.name || '').trim().toLowerCase() === 'ad'
  );

  return {
    event: clone(DEFAULT_EVENT),
    participants,
    organizerPasscode: (organizer && String(organizer.passcode || '').trim()) || '1638',
    forced: [],
    excl: [],
    loop: true,
    drawn: false,
    matches: {}
  };
}

async function redisCommand(config, commandArray) {
  const res = await fetch(config.url, {
    method: 'POST',
    headers: {
      Authorization: 'Bearer ' + config.token,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify(commandArray),
    cache: 'no-store'
  });

  let payload;
  const text = await res.text();
  try {
    payload = text ? JSON.parse(text) : {};
  } catch (err) {
    throw new Error(`Invalid Upstash Redis response (${res.status}): ${text.slice(0, 200)}`);
  }

  if (!res.ok || payload.error) {
    throw new Error(payload.error || `Upstash Redis error (${res.status})`);
  }

  return payload.result;
}

async function loadData() {
  const redis = getRedisConfig();
  if (redis.enabled) {
    const raw = await redisCommand(redis, ['GET', redis.key]);
    if (raw !== null && raw !== undefined) {
      return typeof raw === 'string' ? JSON.parse(raw) : raw;
    }

    const seed = loadSeedData();
    const setResult = await redisCommand(redis, ['SET', redis.key, JSON.stringify(seed), 'NX']);
    if (setResult === 'OK') {
      return seed;
    }

    const existing = await redisCommand(redis, ['GET', redis.key]);
    if (existing !== null && existing !== undefined) {
      return typeof existing === 'string' ? JSON.parse(existing) : existing;
    }
    return seed;
  }

  if (process.env.VERCEL) {
    return loadSeedData();
  }

  if (fs.existsSync(DATA_FILE)) {
    try {
      return JSON.parse(fs.readFileSync(DATA_FILE, 'utf8'));
    } catch (err) {
      console.error('Error reading data.json:', err);
    }
  }

  return loadSeedData();
}

async function saveData(data) {
  const redis = getRedisConfig();
  if (redis.enabled) {
    await redisCommand(redis, ['SET', redis.key, JSON.stringify(data)]);
    return;
  }

  if (process.env.VERCEL) {
    throw new Error(
      'Upstash Redis is not configured. Connect Upstash Redis in Vercel Storage (UPSTASH_REDIS_REST_URL / UPSTASH_REDIS_REST_TOKEN or KV_REST_API_URL / KV_REST_API_TOKEN).'
    );
  }

  fs.writeFileSync(DATA_FILE, JSON.stringify(data, null, 2), 'utf8');
}

module.exports = {
  loadData,
  saveData,
  getRedisConfig
};
