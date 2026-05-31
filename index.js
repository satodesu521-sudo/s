require('dotenv').config();
const {
  Client,
  GatewayIntentBits,
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  AttachmentBuilder
} = require('discord.js');
const { createCanvas, loadImage, GlobalFonts } = require('@napi-rs/canvas');
const path = require('path');
GlobalFonts.registerFromPath(path.join(__dirname, 'fonts/NotoSans-Regular.ttf'), 'NotoSans');
GlobalFonts.registerFromPath(path.join(__dirname, 'fonts/NotoSans-Bold.ttf'), 'NotoSans');
GlobalFonts.registerFromPath(path.join(__dirname, 'fonts/NotoSansKhmer-Regular.ttf'), 'NotoSans');
const https = require('https');
const sqlite3 = require('sqlite3').verbose();

const STATIC_GIFS = {
  dance: [
    'https://media.tenor.com/CLEH7MVr6q4AAAAC/anime-dance.gif',
    'https://media.tenor.com/pBnYDcGkaKIAAAAC/anime-dancing.gif',
    'https://media.tenor.com/OJqWLLvJFooAAAAC/anime-girl-dancing.gif',
    'https://media.tenor.com/eLiOGq6YWVAAAAAC/anime-dance.gif',
    'https://media.tenor.com/YGwJkInWGFwAAAAC/happy-dance-anime.gif',
  ],
  cry: [
    'https://media.tenor.com/CzPCaD02IAYAAAAC/anime-cry.gif',
    'https://media.tenor.com/6fKnAkR4ZFYAAAAC/anime-crying.gif',
    'https://media.tenor.com/HnjJjSaM35MAAAAC/anime-sad.gif',
    'https://media.tenor.com/lBzFlMG8CLYAAAAC/cry-anime.gif',
    'https://media.tenor.com/0pLdAkVPKxQAAAAC/sad-anime.gif',
  ],
  pat: [
    'https://media.tenor.com/2YGSJbQsEGUAAAAC/anime-pat.gif',
    'https://media.tenor.com/00-5GWqZ5U0AAAAC/head-pat-anime.gif',
    'https://media.tenor.com/9IWLo8hKcJQAAAAC/anime-headpat.gif',
    'https://media.tenor.com/dxvSPHWUnHsAAAAC/anime-pat.gif',
  ],
  happy: [
    'https://media.tenor.com/52H-xXMlB_cAAAAC/anime-happy.gif',
    'https://media.tenor.com/7VUyGZ7bEhQAAAAC/anime-happy-smile.gif',
    'https://media.tenor.com/9R6VHZE9iGAAAAAC/happy-anime.gif',
    'https://media.tenor.com/zOxJNxUvdBwAAAAC/anime-smile.gif',
  ],
  smug: [
    'https://media.tenor.com/p7k-NW9VH1UAAAAC/anime-smug.gif',
    'https://media.tenor.com/Oa4NI7IxqCQAAAAC/smug-anime.gif',
    'https://media.tenor.com/V4Z1XITVY7UAAAAC/smug.gif',
    'https://media.tenor.com/j3HNGLgbmKkAAAAC/anime-smug-face.gif',
  ],
  wink: [
    'https://media.tenor.com/2c4hN_jb24UAAAAC/anime-wink.gif',
    'https://media.tenor.com/oHhbYa8yWGsAAAAC/wink-anime.gif',
    'https://media.tenor.com/U1OLkXP8kfQAAAAC/anime-girl-wink.gif',
    'https://media.tenor.com/I3sO8yDo3FAAAAAC/anime-wink.gif',
  ],
  wave: [
    'https://media.tenor.com/W0esmed57y0AAAAC/anime-wave.gif',
    'https://media.tenor.com/b_yx1wfbEHwAAAAC/wave-anime.gif',
    'https://media.tenor.com/Z0CfhE8sT6MAAAAC/anime-wave-hi.gif',
    'https://media.tenor.com/OeyFBrRfRrQAAAAC/bye-wave.gif',
  ],
  celebrate: [
    'https://media.tenor.com/vs4PScaKqWsAAAAC/anime-fireworks.gif',
    'https://media.tenor.com/5Wj2rMmDCYgAAAAC/anime-celebration.gif',
    'https://media.tenor.com/qMiDQNxJO4oAAAAC/anime-celebrate.gif',
    'https://media.tenor.com/7VUyGZ7bEhQAAAAC/anime-happy-smile.gif',
  ],
  fire: [
    'https://media.tenor.com/CLEH7MVr6q4AAAAC/anime-dance.gif',
    'https://media.tenor.com/eLiOGq6YWVAAAAAC/anime-dance.gif',
    'https://media.tenor.com/YGwJkInWGFwAAAAC/happy-dance-anime.gif',
    'https://media.tenor.com/52H-xXMlB_cAAAAC/anime-happy.gif',
  ],
};

function fetchGif(type) {
  const list = STATIC_GIFS[type] || STATIC_GIFS['pat'];
  const url = list[Math.floor(Math.random() * list.length)];
  return Promise.resolve(url);
}

function gifType(payout) {
  if (payout > 0) return 'dance';
  if (payout < 0) return 'cry';
  return 'pat';
}

const client = new Client({
  intents: [
    GatewayIntentBits.Guilds,
    GatewayIntentBits.GuildMessages,
    GatewayIntentBits.MessageContent
  ]
});

const PREFIX = ".";
const OWNER_ID = '602865918586126346';

// ================= DATABASE =================
const db = new sqlite3.Database('./database.sqlite');

db.run(`
CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY,
  wallet INTEGER DEFAULT 0,
  bank INTEGER DEFAULT 0,
  daily TEXT DEFAULT '0',
  xp INTEGER DEFAULT 0,
  level INTEGER DEFAULT 1,
  work TEXT DEFAULT '0'
)
`);

db.run(`
CREATE TABLE IF NOT EXISTS inventory (
  user_id TEXT,
  item_id TEXT,
  quantity INTEGER DEFAULT 0,
  PRIMARY KEY (user_id, item_id)
)
`);

db.serialize(() => {
  db.run(`ALTER TABLE users ADD COLUMN streak INTEGER DEFAULT 0`, (err) => {
    if (err && !err.message.includes('duplicate column')) console.error('Migration:', err.message);
  });
});


// ================= MARKET ITEMS =================
const MARKET_ITEMS = {
  insurance:   { name: '🛡️ Insurance',   price: 5000,  desc: 'Protects your next loss in Lucky 9 or Blackjack — bet is fully refunded.', gif: 'pat' },
  lucky_charm: { name: '🍀 Lucky Charm', price: 12000, desc: 'Your next card game win pays +50% extra coins.', gif: 'happy' },
  xp_potion:   { name: '⚗️ XP Potion',   price: 8000,  desc: 'Instantly grants 500 XP.', gif: 'dance' },
  free_spin:   { name: '🎰 Free Spin',   price: 15000, desc: 'One free .slot spin at 1,000 coin bet (no wallet cost).', gif: 'smug' },
  daily_boost: { name: '📅 Daily Boost', price: 20000, desc: 'Doubles your next .daily reward.', gif: 'wink' },
};

function getInventory(userId, callback) {
  db.all(`SELECT item_id, quantity FROM inventory WHERE user_id = ? AND quantity > 0`, [userId], (err, rows) => {
    callback(err ? [] : rows);
  });
}

function hasItem(userId, itemId, callback) {
  db.get(`SELECT quantity FROM inventory WHERE user_id = ? AND item_id = ?`, [userId, itemId], (err, row) => {
    callback(row && row.quantity > 0);
  });
}

function addItem(userId, itemId) {
  db.run(
    `INSERT INTO inventory (user_id, item_id, quantity) VALUES (?, ?, 1)
     ON CONFLICT(user_id, item_id) DO UPDATE SET quantity = quantity + 1`,
    [userId, itemId]
  );
}

function consumeItem(userId, itemId, callback) {
  db.run(
    `UPDATE inventory SET quantity = quantity - 1 WHERE user_id = ? AND item_id = ? AND quantity > 0`,
    [userId, itemId],
    () => {
      db.run(`DELETE FROM inventory WHERE user_id = ? AND item_id = ? AND quantity <= 0`, [userId, itemId]);
      if (callback) callback();
    }
  );
}

function applyItemEffects(userId, payout, callback) {
  if (payout < 0) {
    hasItem(userId, 'insurance', (has) => {
      if (has) {
        consumeItem(userId, 'insurance', () => {
          callback(0, `🛡️ **Insurance activated!** Your loss was covered.`);
        });
      } else {
        callback(payout, null);
      }
    });
  } else if (payout > 0) {
    hasItem(userId, 'lucky_charm', (has) => {
      if (has) {
        consumeItem(userId, 'lucky_charm', () => {
          const bonus = Math.floor(payout * 0.5);
          callback(payout + bonus, `🍀 **Lucky Charm activated!** +${bonus.toLocaleString()} bonus!`);
        });
      } else {
        callback(payout, null);
      }
    });
  } else {
    callback(payout, null);
  }
}

// ================= ENGINE HELPERS =================
function getRandom(min, max) {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

const DECK = [
  { name: 'A',  value: 1 },
  { name: '2',  value: 2 },
  { name: '3',  value: 3 },
  { name: '4',  value: 4 },
  { name: '5',  value: 5 },
  { name: '6',  value: 6 },
  { name: '7',  value: 7 },
  { name: '8',  value: 8 },
  { name: '9',  value: 9 },
  { name: '10', value: 0 },
  { name: 'J',  value: 0 },
  { name: 'Q',  value: 0 },
  { name: 'K',  value: 0 }
];

function drawCard() {
  return { ...DECK[Math.floor(Math.random() * DECK.length)] };
}

function calcScore(cards) {
  return cards.reduce((sum, c) => sum + c.value, 0) % 10;
}

const CARD_EMOJI_MAP = {
  'A':  '3606playingcardspadesace',
  '2':  '7165playingcarddiamondstwo',
  '3':  '9383playingcardheartsthree',
  '4':  '3948playingcardclubsfour',
  '5':  '5162playingcardspadesfive',
  '6':  '19hdEPSFQ4iUhtWoXHqg2E1kPCpUmaEgP8',
  '7':  '5765playingcardheartsseven',
  '8':  '8965playingcardclubseight',
  '9':  '5071playingcardspadesnine',
  '10': '2715playingcarddiamondsten',
  'J':  '5593playingcardheartsjack',
  'Q':  '7744playingcardclubsqueen',
  'K':  '9846playingcardspadesking',
  '??': '7426playingcardbackside'
};

function cardEmoji(name) {
  return findEmoji(CARD_EMOJI_MAP[name] || name);
}

function cardsDisplay(cards) {
  return cards.map(c => cardEmoji(c.name)).join(' ');
}

function checkSpecial(cards) {
  if (cards.length === 3) {
    if (cards.every(c => c.name === '9')) return '999';
    if (cards[0].name === cards[1].name && cards[1].name === cards[2].name) return 'triple';
  }
  if (calcScore(cards) === 9) return 'nine';
  return 'normal';
}

// ================= USER SYSTEM =================
function getUser(id, callback) {
  db.get(`SELECT * FROM users WHERE id = ?`, [id], (err, row) => {
    if (!row) {
      db.run(
        `INSERT INTO users (id, wallet, bank, daily, xp, level, work, streak)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
        [id, 20800, 0, '0', 0, 1, '0', 0]
      );
      callback({ id, wallet: 20800, bank: 0, daily: '0', xp: 0, level: 1, work: '0', streak: 0 });
    } else {
      callback(row);
    }
  });
}

// ================= LEVEL SYSTEM =================
function getLevelXP(level) {
  return level * 100;
}

function addXP(user, amount, callback) {
  let xp = user.xp + amount;
  let level = user.level;
  const oldLevel = level;
  let needed = getLevelXP(level);
  while (xp >= needed) {
    xp -= needed;
    level++;
    needed = getLevelXP(level);
  }
  db.run(`UPDATE users SET xp = ?, level = ? WHERE id = ?`, [xp, level, user.id]);
  callback(xp, level, oldLevel);
}

function onLevelUp(oldLevel, newLevel, userId, channel, displayName) {
  if (newLevel <= oldLevel) return;
  const bonus = newLevel * 2500;
  db.run(`UPDATE users SET wallet = wallet + ? WHERE id = ?`, [bonus, userId]);
  channel.send({
    embeds: [{
      title: '🎉 LEVEL UP!',
      color: 0xf1c40f,
      fields: [
        { name: '👤 Player', value: `**${displayName}**`, inline: true },
        { name: '🏆 Level', value: `${oldLevel} → **${newLevel}**`, inline: true },
        { name: '💰 Bonus Reward', value: `**+${bonus.toLocaleString()}** coins`, inline: true }
      ],
      footer: { text: `Keep playing to reach Level ${newLevel + 1}!` }
    }]
  }).catch(() => {});
}

// ================= LEVEL CARD GENERATOR =================
async function fetchImageBuffer(url) {
  return new Promise((resolve, reject) => {
    https.get(url, res => {
      const chunks = [];
      res.on('data', d => chunks.push(d));
      res.on('end', () => resolve(Buffer.concat(chunks)));
      res.on('error', reject);
    }).on('error', reject);
  });
}

function drawLotus(ctx, cx, cy, r, color) {
  ctx.save();
  ctx.globalAlpha = 0.55;
  const petals = 8;
  for (let i = 0; i < petals; i++) {
    const angle = (i / petals) * Math.PI * 2;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(angle);
    ctx.beginPath();
    ctx.ellipse(0, -r * 0.7, r * 0.28, r * 0.7, 0, 0, Math.PI * 2);
    ctx.fillStyle = color;
    ctx.fill();
    ctx.restore();
  }
  // Centre circle
  ctx.beginPath();
  ctx.arc(cx, cy, r * 0.22, 0, Math.PI * 2);
  ctx.fillStyle = '#f5e070';
  ctx.fill();
  ctx.restore();
}

async function generateLevelCard(user, member) {
  const W = 960, H = 520;
  const canvas = createCanvas(W, H);
  const ctx = canvas.getContext('2d');

  // === BACKGROUND ===
  const bg = ctx.createLinearGradient(0, 0, W, H);
  bg.addColorStop(0,   '#0a0010');
  bg.addColorStop(0.5, '#050018');
  bg.addColorStop(1,   '#000a1a');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);

  // Scanline texture
  ctx.save();
  ctx.globalAlpha = 0.025;
  ctx.fillStyle = '#00ffff';
  for (let sy = 0; sy < H; sy += 4) {
    ctx.fillRect(0, sy + 2, W, 1);
  }
  ctx.restore();

  // Glow orb — top-left pink
  const glowTL = ctx.createRadialGradient(-40, -40, 0, -40, -40, 220);
  glowTL.addColorStop(0, 'rgba(255,0,128,0.18)');
  glowTL.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = glowTL;
  ctx.fillRect(0, 0, W, H);

  // Glow orb — bottom-right cyan
  const glowBR = ctx.createRadialGradient(W + 20, H + 20, 0, W + 20, H + 20, 240);
  glowBR.addColorStop(0, 'rgba(0,255,255,0.14)');
  glowBR.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = glowBR;
  ctx.fillRect(0, 0, W, H);

  // === CORNER BRACKETS ===
  const bracketLen = 60;
  function drawBracket(x, y, sx, sy, color) {
    ctx.strokeStyle = color;
    ctx.lineWidth = 2;
    ctx.shadowColor = color;
    ctx.shadowBlur = 7;
    ctx.beginPath();
    ctx.moveTo(x, y + sy * bracketLen);
    ctx.lineTo(x, y);
    ctx.lineTo(x + sx * bracketLen, y);
    ctx.stroke();
    ctx.shadowBlur = 0;
  }
  drawBracket(0,     0,      1,  1,  '#ff0080'); // top-left  — pink
  drawBracket(W,     0,     -1,  1,  '#00ffff'); // top-right — cyan
  drawBracket(0,     H,      1, -1,  '#00ffff'); // bot-left  — cyan
  drawBracket(W,     H,     -1, -1,  '#ff0080'); // bot-right — pink

  // Horizontal accent lines at y=100
  ctx.strokeStyle = 'rgba(255,0,128,0.35)';
  ctx.lineWidth = 0.8;
  ctx.shadowBlur = 0;
  ctx.beginPath(); ctx.moveTo(0, 100); ctx.lineTo(280, 100); ctx.stroke();
  ctx.strokeStyle = 'rgba(0,255,255,0.35)';
  ctx.beginPath(); ctx.moveTo(680, 100); ctx.lineTo(W, 100); ctx.stroke();

  // === AVATAR (left column) ===
  const avatarX = 140, avatarY = 260, avatarR = 80;

  // Outer dashed ring
  ctx.save();
  ctx.strokeStyle = 'rgba(255,0,128,0.35)';
  ctx.lineWidth = 1.5;
  ctx.setLineDash([4, 8]);
  ctx.beginPath();
  ctx.arc(avatarX, avatarY, avatarR + 18, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.restore();

  // Neon pink ring
  ctx.beginPath();
  ctx.arc(avatarX, avatarY, avatarR + 8, 0, Math.PI * 2);
  ctx.strokeStyle = '#ff0080';
  ctx.lineWidth = 2.5;
  ctx.shadowColor = '#ff0080';
  ctx.shadowBlur = 18;
  ctx.stroke();
  ctx.shadowBlur = 0;

  // Avatar image (or dark fallback)
  try {
    const avatarURL = member.displayAvatarURL({ extension: 'png', size: 256 });
    const buf = await fetchImageBuffer(avatarURL);
    const img = await loadImage(buf);
    ctx.save();
    ctx.beginPath();
    ctx.arc(avatarX, avatarY, avatarR, 0, Math.PI * 2);
    ctx.clip();
    ctx.drawImage(img, avatarX - avatarR, avatarY - avatarR, avatarR * 2, avatarR * 2);
    ctx.restore();
  } catch {
    const avFill = ctx.createRadialGradient(avatarX - 20, avatarY - 20, 5, avatarX, avatarY, avatarR);
    avFill.addColorStop(0, '#2d0050');
    avFill.addColorStop(1, '#001850');
    ctx.save();
    ctx.beginPath();
    ctx.arc(avatarX, avatarY, avatarR, 0, Math.PI * 2);
    ctx.fillStyle = avFill;
    ctx.fill();
    ctx.restore();
  }

  // RANK tag above avatar (parallelogram shape)
  const tagW = 90, tagH = 24, tagCX = avatarX, tagY = avatarY - avatarR - 48;
  const skew = 10;
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(tagCX - tagW / 2 + skew, tagY);
  ctx.lineTo(tagCX + tagW / 2, tagY);
  ctx.lineTo(tagCX + tagW / 2 - skew, tagY + tagH);
  ctx.lineTo(tagCX - tagW / 2, tagY + tagH);
  ctx.closePath();
  const rankGrad = ctx.createLinearGradient(tagCX - tagW / 2, 0, tagCX + tagW / 2, 0);
  rankGrad.addColorStop(0, '#ff0080');
  rankGrad.addColorStop(1, '#cc0066');
  ctx.fillStyle = rankGrad;
  ctx.shadowColor = '#ff0080';
  ctx.shadowBlur = 8;
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 11px NotoSans';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(`RANK ${user.level}`, tagCX, tagY + tagH / 2);
  ctx.restore();

  // LVL badge (bottom-right of avatar)
  const bdX = avatarX + avatarR * 0.62, bdY = avatarY + avatarR * 0.72;
  const bdR = 22;
  ctx.beginPath();
  ctx.arc(bdX, bdY, bdR, 0, Math.PI * 2);
  const bdGrad = ctx.createLinearGradient(bdX - bdR, bdY - bdR, bdX + bdR, bdY + bdR);
  bdGrad.addColorStop(0, '#ff0080');
  bdGrad.addColorStop(1, '#cc0066');
  ctx.fillStyle = bdGrad;
  ctx.shadowColor = '#ff0080';
  ctx.shadowBlur = 10;
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.strokeStyle = '#000000';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = 'rgba(255,200,220,0.85)';
  ctx.font = 'bold 8px NotoSans';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('LVL', bdX, bdY - 6);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 14px NotoSans';
  ctx.fillText(String(user.level), bdX, bdY + 7);

  // Username under avatar in cyan glow
  const rawName = member.displayName || member.user?.username || 'PLAYER';
  const displayName = rawName.slice(0, 16).toUpperCase();
  ctx.fillStyle = '#00ffff';
  ctx.font = 'bold 13px NotoSans';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';
  ctx.shadowColor = '#00ffff';
  ctx.shadowBlur = 14;
  ctx.fillText(displayName, avatarX, avatarY + avatarR + 18);
  ctx.shadowBlur = 0;

  // === VERTICAL DIVIDER (pink→cyan gradient) ===
  const vDivGrad = ctx.createLinearGradient(0, 40, 0, H - 40);
  vDivGrad.addColorStop(0,    'rgba(0,0,0,0)');
  vDivGrad.addColorStop(0.15, '#ff0080');
  vDivGrad.addColorStop(0.5,  '#ff0080');
  vDivGrad.addColorStop(0.85, '#00ffff');
  vDivGrad.addColorStop(1,    'rgba(0,0,0,0)');
  ctx.strokeStyle = vDivGrad;
  ctx.lineWidth = 1;
  ctx.shadowColor = '#ff0080';
  ctx.shadowBlur = 5;
  ctx.beginPath(); ctx.moveTo(280, 40); ctx.lineTo(280, H - 40); ctx.stroke();
  ctx.shadowBlur = 0;

  // === RIGHT PANEL ===
  const rx = 310, rw = W - rx - 28;
  let ry = 36;

  // "// LEVEL" label
  ctx.fillStyle = 'rgba(255,0,128,0.9)';
  ctx.font = 'bold 11px NotoSans';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.fillText('// LEVEL', rx, ry);

  // Giant level number
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 64px NotoSans';
  ctx.shadowColor = 'rgba(255,0,128,0.9)';
  ctx.shadowBlur = 24;
  ctx.fillText(String(user.level), rx, ry + 14);
  const lvlNumW = ctx.measureText(String(user.level)).width;
  ctx.shadowBlur = 0;

  // "// EXPERIENCE" label
  const expX = rx + lvlNumW + 36;
  ctx.fillStyle = 'rgba(0,255,255,0.9)';
  ctx.font = 'bold 11px NotoSans';
  ctx.textBaseline = 'top';
  ctx.fillText('// EXPERIENCE', expX, ry);

  // XP numbers
  const xpNeeded = user.level * 100;
  const xpPct    = Math.min(user.xp / xpNeeded, 1);
  const needed   = xpNeeded - user.xp;

  ctx.fillStyle = '#00ffff';
  ctx.font = 'bold 32px NotoSans';
  ctx.textBaseline = 'top';
  ctx.shadowColor = '#00ffff';
  ctx.shadowBlur = 10;
  ctx.fillText(user.xp.toLocaleString(), expX, ry + 16);
  ctx.shadowBlur = 0;
  const xpNumW = ctx.measureText(user.xp.toLocaleString()).width;
  ctx.fillStyle = 'rgba(255,255,255,0.35)';
  ctx.font = 'bold 20px NotoSans';
  ctx.fillText(` / ${xpNeeded.toLocaleString()}`, expX + xpNumW, ry + 26);

  ry += 90;

  // === XP BAR ===
  const barX = rx, barW = rw, barH = 14;

  // Track
  roundRect(ctx, barX, ry, barW, barH, 2);
  ctx.fillStyle = 'rgba(255,255,255,0.05)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(0,255,255,0.2)';
  ctx.lineWidth = 1;
  ctx.stroke();

  // Fill
  if (xpPct > 0) {
    const fillW = Math.max(barH, barW * xpPct);
    const barFill = ctx.createLinearGradient(barX, 0, barX + fillW, 0);
    barFill.addColorStop(0, '#9900ff');
    barFill.addColorStop(1, '#ff0080');
    ctx.save();
    roundRect(ctx, barX, ry, fillW, barH, 2);
    ctx.clip();
    ctx.fillStyle = barFill;
    ctx.fillRect(barX, ry, fillW, barH);
    // Stripe texture
    ctx.fillStyle = 'rgba(255,255,255,0.08)';
    for (let sx = barX; sx < barX + fillW; sx += 12) {
      ctx.fillRect(sx, ry, 4, barH);
    }
    ctx.restore();
    // Glow at leading edge
    const edgeGlow = ctx.createRadialGradient(barX + fillW, ry + barH / 2, 0, barX + fillW, ry + barH / 2, 20);
    edgeGlow.addColorStop(0, 'rgba(255,0,128,0.7)');
    edgeGlow.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = edgeGlow;
    ctx.fillRect(barX + fillW - 20, ry - 5, 40, barH + 10);
  }

  // Percentage text (right side of bar)
  ctx.fillStyle = 'rgba(255,255,255,0.7)';
  ctx.font = 'bold 10px NotoSans';
  ctx.textAlign = 'right';
  ctx.textBaseline = 'middle';
  ctx.fillText(`${Math.floor(xpPct * 100)}%`, barX + barW - 10, ry + barH / 2);

  ry += barH + 10;

  // XP footnote: ↑ NEED X XP TO LEVEL Y
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  let fx = barX;
  ctx.fillStyle = 'rgba(0,255,255,0.65)';
  ctx.font = '11px NotoSans';
  ctx.fillText('↑ NEED ', fx, ry + 9);
  fx += ctx.measureText('↑ NEED ').width;
  ctx.fillStyle = '#ff0080';
  ctx.font = 'bold 11px NotoSans';
  ctx.fillText(`${needed.toLocaleString()} `, fx, ry + 9);
  fx += ctx.measureText(`${needed.toLocaleString()} `).width;
  ctx.fillStyle = 'rgba(0,255,255,0.65)';
  ctx.font = '11px NotoSans';
  ctx.fillText(`XP TO LEVEL ${user.level + 1}`, fx, ry + 9);

  ry += 28;

  // === STAT BOXES (BALANCE & BANK) ===
  const boxH = 80, boxW = (barW - 16) / 2;

  function drawNeonBox(bx, label, value, accentColor) {
    const isRed = accentColor === '#ff0080';
    const rgb   = isRed ? '255,0,128' : '0,255,255';

    roundRect(ctx, bx, ry, boxW, boxH, 4);
    ctx.fillStyle = `rgba(${rgb},0.05)`;
    ctx.fill();
    ctx.strokeStyle = `rgba(${rgb},0.3)`;
    ctx.lineWidth = 1;
    ctx.stroke();

    // Left accent bar
    ctx.fillStyle = accentColor;
    ctx.shadowColor = accentColor;
    ctx.shadowBlur = 6;
    ctx.fillRect(bx, ry, 3, boxH);
    ctx.shadowBlur = 0;

    // Inner gradient wash from left
    const innerGlow = ctx.createLinearGradient(bx, 0, bx + 90, 0);
    innerGlow.addColorStop(0, `rgba(${rgb},0.06)`);
    innerGlow.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = innerGlow;
    ctx.fillRect(bx, ry, boxW, boxH);

    // Label
    ctx.fillStyle = `rgba(${rgb},0.75)`;
    ctx.font = 'bold 10px NotoSans';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillText(`◆ ${label}`, bx + 16, ry + 12);

    // Value
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 26px NotoSans';
    ctx.textBaseline = 'top';
    ctx.shadowColor = `rgba(${rgb},0.5)`;
    ctx.shadowBlur = 8;
    ctx.fillText(value.toLocaleString(), bx + 16, ry + 34);
    ctx.shadowBlur = 0;
  }

  drawNeonBox(barX,            'BALANCE', user.wallet, '#ff0080');
  drawNeonBox(barX + boxW + 16, 'BANK',    user.bank,   '#00ffff');

  return canvas.toBuffer('image/png');
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

// ================= COOLDOWN =================
function canClaimDaily(lastClaim) {
  const now = Date.now();
  const cooldown = 24 * 60 * 60 * 1000;
  return (now - lastClaim) > cooldown;
}

// ================= EMOJI HELPER =================
function findEmoji(name) {
  const emoji = client.emojis.cache.find(e => e.name === name);
  if (!emoji) return '🎁';
  return emoji.animated ? `<a:${emoji.name}:${emoji.id}>` : `<:${emoji.name}:${emoji.id}>`;
}

// ================= GAME RESOLVE =================
function dealerDraw9(dealerCards, pScore) {
  // Dealer draws a 3rd card if their score is strictly less than player's score
  if (dealerCards.length === 2 && calcScore(dealerCards) < pScore) {
    dealerCards.push(drawCard());
  }
  return dealerCards;
}

function applyHouseFee(payout) {
  if (payout <= 0) return payout;
  return Math.floor(payout * 0.95);
}

function parseBet(raw, user) {
  const maxBet  = 500000;
  const balance = user.wallet;
  const bet     = raw === 'all' ? Math.min(balance, maxBet) : parseInt(raw);
  return { bet, maxBet, balance };
}

function updateBalance(userId, newBalance) {
  db.run(`UPDATE users SET wallet = ? WHERE id = ?`, [newBalance, userId]);
}

function coinIcon() {
  return findEmoji('diamondforanyicone');
}

function resolveGame(game, playerCards) {
  const icon = coinIcon();
  const finalPlayerCards = playerCards || game.playerCards;
  const pScore = calcScore(finalPlayerCards);
  // Dealer draws if behind player
  const finalDealerCards = dealerDraw9([...game.dealerCards], pScore);
  game.dealerCards = finalDealerCards;
  const dScore = calcScore(finalDealerCards);
  const special = checkSpecial(finalPlayerCards);

  let resultText = '';
  let payout = 0;

  if (special === '999') {
    payout = applyHouseFee(game.bet * 5);
    resultText = `🌟 LUCKY 999!! x5 (−5% fee) → +${payout} ${icon}`;
  } else if (special === 'triple') {
    payout = applyHouseFee(game.bet * 4);
    resultText = `${icon} TRIPLE ${finalPlayerCards[0].name}${finalPlayerCards[0].name}${finalPlayerCards[0].name}! x4 (−5% fee) → +${payout} ${icon}`;
  } else if (special === 'nine') {
    if (pScore > dScore) {
      payout = applyHouseFee(Math.floor(game.bet * 1.5));
      resultText = `🔥 SCORE 9 WIN! x1.5 (−5% fee) → +${payout} ${icon}`;
    } else if (pScore === dScore) {
      payout = 0;
      resultText = `🤝 SCORE 9 DRAW`;
    } else {
      payout = -game.bet;
      resultText = `❌ LOSE → -${game.bet} ${icon}`;
    }
  } else {
    if (pScore > dScore) {
      payout = applyHouseFee(game.bet);
      resultText = `🎉 WIN (−5% fee) → +${payout} ${icon}`;
    } else if (pScore < dScore) {
      payout = -game.bet;
      resultText = `❌ LOSE → -${game.bet} ${icon}`;
    } else {
      payout = 0;
      resultText = `🤝 DRAW`;
    }
  }

  return { resultText, payout, pScore, dScore };
}

// ================= SLOT RUNNER =================
async function runSlot(message, user, bet, isFree) {
  const icon = coinIcon();
  const SYMBOLS = [
    { emoji: '💎', weight: 1,  multi: 50  },
    { emoji: '7️⃣',  weight: 2,  multi: 20  },
    { emoji: '🍀', weight: 4,  multi: 10  },
    { emoji: '🔔', weight: 6,  multi: 5   },
    { emoji: '🍋', weight: 10, multi: 3   },
    { emoji: '🍒', weight: 14, multi: 2   },
    { emoji: '🍉', weight: 18, multi: 1.5 },
  ];
  const TOTAL_WEIGHT = SYMBOLS.reduce((s, x) => s + x.weight, 0);
  function spinReel() {
    let r = Math.random() * TOTAL_WEIGHT;
    for (const sym of SYMBOLS) { r -= sym.weight; if (r <= 0) return sym; }
    return SYMBOLS[SYMBOLS.length - 1];
  }

  const reels = [spinReel(), spinReel(), spinReel()];
  const [a, b, c] = reels;
  const display = `${a.emoji}  ${b.emoji}  ${c.emoji}`;

  let payout = 0;
  let resultText = '';
  let color = 0x95a5a6;

  if (a.emoji === b.emoji && b.emoji === c.emoji) {
    const gross = Math.floor(bet * a.multi);
    payout = applyHouseFee(gross);
    if (a.emoji === '💎') {
      resultText = `💎 DIAMOND JACKPOT!! x${a.multi} (−5% fee) → +${payout.toLocaleString()} ${icon}`;
      color = 0x00eeff;
    } else {
      resultText = `🎰 JACKPOT! x${a.multi} (−5% fee) → +${payout.toLocaleString()} ${icon}`;
      color = 0xf1c40f;
    }
  } else if (a.emoji === b.emoji || b.emoji === c.emoji || a.emoji === c.emoji) {
    payout = Math.floor(bet * 0.5);
    resultText = `✨ Two of a kind! → +${payout.toLocaleString()} ${icon}`;
    color = 0x2ecc71;
  } else {
    payout = isFree ? 0 : -bet;
    resultText = isFree
      ? `❌ No match — Free spin, no loss!`
      : `❌ No match → -${bet.toLocaleString()} ${icon}`;
    color = 0xe74c3c;
  }

  const newBalance = user.wallet + payout;
  if (!isFree || payout > 0) {
    updateBalance(message.author.id, newBalance);
  }
  addXP(user, payout > 0 ? 10 : 3, (xp, lv, old) => onLevelUp(old, lv, message.author.id, message.channel, message.author.username));

  const oddsLines = SYMBOLS.map(s => `${s.emoji} × 3 → **x${s.multi}**`).join('\n');
  const slotRow = new ActionRowBuilder().addComponents(
    new ButtonBuilder().setCustomId(`slot_again_${message.author.id}_${bet}`).setLabel('🔄 Spin Again').setStyle(ButtonStyle.Primary),
    new ButtonBuilder().setCustomId(`slot_quit_${message.author.id}`).setLabel('❌ Stop').setStyle(ButtonStyle.Secondary)
  );

  const spinTitle = isFree ? '🎰 NOVA SLOT MACHINE  [ 🎰 FREE SPIN ]' : '🎰 NOVA SLOT MACHINE';

  const spinMsg = await message.reply({
    embeds: [{
      title: spinTitle,
      color: 0x9b59b6,
      description: `┌─────────────────────┐\n│  🎰  🎰  🎰  │\n└─────────────────────┘`,
      fields: [{ name: '🎰 Spinning...', value: 'Reels are spinning!', inline: false }],
      footer: { text: 'Good luck!' }
    }]
  });

  await new Promise(r => setTimeout(r, 1500));
  const gif = await fetchGif(gifType(payout));

  spinMsg.edit({
    embeds: [{
      title: spinTitle,
      color,
      description: `┌─────────────────────┐\n│  ${display}  │\n└─────────────────────┘`,
      fields: [
        { name: '결과', value: resultText, inline: false },
        { name: '💰 Bet', value: isFree ? `FREE ${icon}` : `${bet.toLocaleString()} ${icon}`, inline: true },
        { name: '💵 Wallet', value: `${newBalance.toLocaleString()} ${icon}`, inline: true },
        { name: '📊 Payout Table', value: oddsLines + `\n🍒🍋 × 2 → **x0.5**`, inline: false }
      ],
      footer: { text: '5% house fee applies to jackpot wins • Use .slot <amount|free>' },
      ...(gif ? { image: { url: gif } } : {})
    }],
    components: [slotRow]
  });
}

// ================= ACTIVE BORK GAMES =================
const activeGames = new Map();

function buildGameButtons(userId, disabled = false, canDouble = true) {
  return new ActionRowBuilder().addComponents(
    new ButtonBuilder()
      .setCustomId(`bork_hit_${userId}`)
      .setLabel('🎴 HIT')
      .setStyle(ButtonStyle.Primary)
      .setDisabled(disabled),
    new ButtonBuilder()
      .setCustomId(`bork_stand_${userId}`)
      .setLabel('✋ STAND')
      .setStyle(ButtonStyle.Secondary)
      .setDisabled(disabled),
    new ButtonBuilder()
      .setCustomId(`bork_double_${userId}`)
      .setLabel('💰 DOUBLE')
      .setStyle(ButtonStyle.Danger)
      .setDisabled(disabled || !canDouble)
  );
}

// ================= BLACKJACK HELPERS =================
const activeBJGames = new Map();

function calcBJScore(cards) {
  let total = 0;
  let aces = 0;
  for (const c of cards) {
    if (c.name === 'A') { total += 11; aces++; }
    else if (['10', 'J', 'Q', 'K'].includes(c.name)) total += 10;
    else total += parseInt(c.name);
  }
  while (total > 21 && aces > 0) { total -= 10; aces--; }
  return total;
}

function buildBJButtons(userId, disabled = false, canDouble = true) {
  return new ActionRowBuilder().addComponents(
    new ButtonBuilder()
      .setCustomId(`bj_hit_${userId}`)
      .setLabel('🎴 HIT')
      .setStyle(ButtonStyle.Primary)
      .setDisabled(disabled),
    new ButtonBuilder()
      .setCustomId(`bj_stand_${userId}`)
      .setLabel('✋ STAND')
      .setStyle(ButtonStyle.Secondary)
      .setDisabled(disabled),
    new ButtonBuilder()
      .setCustomId(`bj_double_${userId}`)
      .setLabel('💰 DOUBLE')
      .setStyle(ButtonStyle.Danger)
      .setDisabled(disabled || !canDouble)
  );
}

function dealerPlay(dealerCards) {
  while (calcBJScore(dealerCards) < 17) {
    dealerCards.push(drawCard());
  }
  return dealerCards;
}

function bjResultEmbed(game, playerCards, dealerCards, resultText, payout, newWallet, done = true, gifUrl = null) {
  const icon = coinIcon();
  const pScore = calcBJScore(playerCards);
  const dScore = calcBJScore(dealerCards);
  return {
    title: '🃏 NOVA BLACKJACK',
    color: payout > 0 ? 0x2ecc71 : payout < 0 ? 0xe74c3c : 0x95a5a6,
    fields: [
      ...(resultText ? [{ name: '결과', value: resultText, inline: false }] : []),
      { name: `🤖 Dealer [${done ? dScore : '?'}]`, value: done ? cardsDisplay(dealerCards) : `${cardEmoji(dealerCards[0].name)} ${cardEmoji('??')}`, inline: true },
      { name: `👤 ${game.username} [${pScore}]`, value: cardsDisplay(playerCards), inline: true },
      { name: '\u200b', value: '\u200b', inline: false },
      { name: '💰 Bet', value: `${game.bet} ${icon}`, inline: true },
      { name: '💵 Wallet', value: `${newWallet} ${icon}`, inline: true }
    ],
    ...(!done ? { footer: { text: 'Hit for another card or Stand' } } : {}),
    ...(gifUrl ? { image: { url: gifUrl } } : {})
  };
}

// ================= READY =================
client.once('ready', () => {
  console.log(`♨ NOVA ONLINE: ${client.user.tag}`);
});

// ================= BUTTON INTERACTIONS =================
client.on('interactionCreate', async interaction => {
  if (!interaction.isButton()) return;

  const { customId, user } = interaction;

  // ================= BLACKJACK BUTTONS =================
  if (customId.startsWith('bj_')) {
    const [, bjAction, bjOwnerId] = customId.split('_');

    if (user.id !== bjOwnerId) {
      return interaction.reply({ content: '❌ This is not your game!', ephemeral: true });
    }

    const game = activeBJGames.get(user.id);
    if (!game) {
      return interaction.reply({ content: '❌ No active game found.', ephemeral: true });
    }

    if (bjAction === 'hit') {
      const bjIcon = coinIcon();
      game.playerCards.push(drawCard());
      const pScore = calcBJScore(game.playerCards);

      // Bust
      if (pScore > 21) {
        const newBalance = game.wallet - game.bet;
        updateBalance(user.id, newBalance);
        activeBJGames.delete(user.id);
        getUser(user.id, u => addXP(u, 5, (xp, lv, old) => onLevelUp(old, lv, u.id, interaction.channel, user.username)));
        await interaction.deferUpdate();
        const bustGif = await fetchGif('cry');
        return interaction.editReply({
          embeds: [bjResultEmbed(game, game.playerCards, game.dealerCards, `💥 BUST! [${pScore}] → -${game.bet} ${bjIcon}`, -game.bet, newBalance, true, bustGif)],
          components: [buildBJButtons(user.id, true)]
        });
      }

      // Five Card Charlie
      if (game.playerCards.length >= 5) {
        const payout = game.bet * 2;
        const newBalance = game.wallet + payout;
        updateBalance(user.id, newBalance);
        activeBJGames.delete(user.id);
        getUser(user.id, u => addXP(u, 30, (xp, lv, old) => onLevelUp(old, lv, u.id, interaction.channel, user.username)));
        await interaction.deferUpdate();
        const fccGif = await fetchGif('dance');
        return interaction.editReply({
          embeds: [bjResultEmbed(game, game.playerCards, dealerPlay(game.dealerCards), `🌟 FIVE CARD CHARLIE! x2 → +${payout} ${bjIcon}`, payout, newBalance, true, fccGif)],
          components: [buildBJButtons(user.id, true)]
        });
      }

      // Continue
      return interaction.update({
        embeds: [bjResultEmbed(game, game.playerCards, game.dealerCards, null, 0, game.wallet, false)],
        components: [buildBJButtons(user.id)]
      });
    }

    if (bjAction === 'stand') {
      const bjIcon = coinIcon();
      const finalDealer = dealerPlay([...game.dealerCards]);
      const pScore = calcBJScore(game.playerCards);
      const dScore = calcBJScore(finalDealer);

      let rawResultText, rawPayout;
      if (pScore > dScore || dScore > 21) {
        rawPayout = game.bet;
        rawResultText = `🎉 WIN → +${rawPayout} ${bjIcon}`;
      } else if (pScore < dScore) {
        rawPayout = -game.bet;
        rawResultText = `❌ LOSE → -${game.bet} ${bjIcon}`;
      } else {
        rawPayout = 0;
        rawResultText = `🤝 DRAW`;
      }

      await interaction.deferUpdate();

      const finishBJ = async (payout, itemMsg) => {
        const resultText = itemMsg ? rawResultText + '\n' + itemMsg : rawResultText;
        const newBalance = game.wallet + payout;
        updateBalance(user.id, newBalance);
        activeBJGames.delete(user.id);
        getUser(user.id, u => addXP(u, payout > 0 ? 15 : 5, (xp, lv, old) => onLevelUp(old, lv, u.id, interaction.channel, user.username)));
        const bjStandGif = await fetchGif(gifType(payout));
        await interaction.editReply({
          embeds: [bjResultEmbed(game, game.playerCards, finalDealer, resultText, payout, newBalance, true, bjStandGif)],
          components: [buildBJButtons(user.id, true)]
        });
      };

      applyItemEffects(user.id, rawPayout, finishBJ);
    }

    if (bjAction === 'double') {
      // Only allowed on first 2 cards
      if (game.playerCards.length !== 2) {
        return interaction.reply({ content: '❌ DOUBLE is only allowed on your first two cards!', ephemeral: true });
      }
      const bjIcon = coinIcon();
      await interaction.deferUpdate();
      getUser(user.id, async (u) => {
        if (u.wallet < game.bet) {
          return interaction.followUp({ content: `❌ Not enough coins to double! Need **${game.bet.toLocaleString()}** more ${bjIcon}.`, ephemeral: true });
        }
        game.bet = game.bet * 2;
        game.playerCards.push(drawCard());
        const pScore = calcBJScore(game.playerCards);

        // Bust on double
        if (pScore > 21) {
          const newBalance = u.wallet - game.bet;
          updateBalance(user.id, newBalance);
          activeBJGames.delete(user.id);
          addXP(u, 5, (xp, lv, old) => onLevelUp(old, lv, u.id, interaction.channel, user.username));
          const bjBustGif = await fetchGif('cry');
          return interaction.editReply({
            embeds: [bjResultEmbed(game, game.playerCards, game.dealerCards, `💥 BUST on DOUBLE! [${pScore}] → -${game.bet} ${bjIcon}`, -game.bet, newBalance, true, bjBustGif)],
            components: [buildBJButtons(user.id, true, false)]
          });
        }

        // Auto-stand after double
        const finalDealer = dealerPlay([...game.dealerCards]);
        const dScore = calcBJScore(finalDealer);
        let resultText, payout;
        if (pScore > dScore || dScore > 21) {
          payout = game.bet;
          resultText = `🎉 DOUBLE WIN! → +${payout} ${bjIcon}`;
        } else if (pScore < dScore) {
          payout = -game.bet;
          resultText = `❌ DOUBLE LOSE → -${game.bet} ${bjIcon}`;
        } else {
          payout = 0;
          resultText = `🤝 DOUBLE DRAW`;
        }
        const newWallet = u.wallet + payout;
        updateBalance(user.id, newWallet);
        activeBJGames.delete(user.id);
        addXP(u, payout > 0 ? 20 : 5, (xp, lv, old) => onLevelUp(old, lv, u.id, interaction.channel, user.username));
        const bjDoubleGif = await fetchGif(gifType(payout));
        return interaction.editReply({
          embeds: [bjResultEmbed(game, game.playerCards, finalDealer, resultText, payout, newWallet, true, bjDoubleGif)],
          components: [buildBJButtons(user.id, true, false)]
        });
      });
    }
  }

  // ================= PLAY AGAIN BUTTONS =================
  if (customId.startsWith('dice_again_') || customId.startsWith('slot_again_') || customId.startsWith('race_again_')) {
    const parts = customId.split('_');
    const game = parts[0]; // dice / slot / race
    const userId = parts[2];
    const bet = parseInt(parts[3] || '0');
    const icon = coinIcon();
    const racePick = parts[4] ? parseInt(parts[4]) : null;

    if (user.id !== userId) {
      return interaction.reply({ content: '❌ This is not your game!', ephemeral: true });
    }

    await interaction.deferUpdate();

    getUser(userId, async (u) => {
      if (bet > u.wallet) {
        return interaction.followUp({ content: `❌ Not enough coins! You only have **${u.wallet.toLocaleString()}** ${icon}.`, ephemeral: true });
      }

      if (game === 'dice') {
        const playerRoll = getRandom(1, 6);
        const dealerRoll = getRandom(1, 6);
        const diceMap = ['', '⚀', '⚁', '⚂', '⚃', '⚄', '⚅'];
        let payout = 0, resultText = '', color = 0x95a5a6;
        if (playerRoll > dealerRoll) { payout = applyHouseFee(bet); resultText = `🎉 YOU WIN! (−5% fee) → +${payout.toLocaleString()} ${icon}`; color = 0x2ecc71; }
        else if (playerRoll < dealerRoll) { payout = -bet; resultText = `❌ YOU LOSE → -${bet.toLocaleString()} ${icon}`; color = 0xe74c3c; }
        else { resultText = `🤝 DRAW — bet returned`; }
        const newBalance = u.wallet + payout;
        updateBalance(userId, newBalance);
        addXP(u, payout > 0 ? 10 : 3, (xp, lv, old) => onLevelUp(old, lv, userId, interaction.channel, user.username));
        const row = new ActionRowBuilder().addComponents(
          new ButtonBuilder().setCustomId(`dice_again_${userId}_${bet}`).setLabel('🔄 Roll Again').setStyle(ButtonStyle.Primary),
          new ButtonBuilder().setCustomId(`dice_quit_${userId}`).setLabel('❌ Stop').setStyle(ButtonStyle.Secondary)
        );
        await interaction.editReply({
          embeds: [{ title: '🎲 NOVA DICE', color: 0x9b59b6,
            description: `👤 **You** rolled: 🎲 ...\n🤖 **Dealer** rolled: 🎲 ...`,
            fields: [{ name: '🎲 Rolling...', value: 'Dice are rolling!', inline: false }],
            footer: { text: 'May the odds be in your favour!' } }],
          components: []
        });
        await new Promise(r => setTimeout(r, 1200));
        const diceAgainGif = await fetchGif(gifType(payout));
        return interaction.editReply({
          embeds: [{ title: '🎲 NOVA DICE', color, description: `👤 **You** rolled: ${diceMap[playerRoll]} **${playerRoll}**\n🤖 **Dealer** rolled: ${diceMap[dealerRoll]} **${dealerRoll}**`,
            fields: [{ name: '결과', value: resultText, inline: false }, { name: '💰 Bet', value: `${bet.toLocaleString()} ${icon}`, inline: true }, { name: '💵 Wallet', value: `${newBalance.toLocaleString()} ${icon}`, inline: true }],
            footer: { text: 'Higher number wins • Tie = draw • 5% house fee on wins' },
            ...(diceAgainGif ? { image: { url: diceAgainGif } } : {}) }],
          components: [row]
        });
      }

      if (game === 'slot') {
        const SYMBOLS = [
          { emoji: '💎', weight: 1, multi: 50 }, { emoji: '7️⃣', weight: 2, multi: 20 },
          { emoji: '🍀', weight: 4, multi: 10 }, { emoji: '🔔', weight: 6, multi: 5 },
          { emoji: '🍋', weight: 10, multi: 3 }, { emoji: '🍒', weight: 14, multi: 2 },
          { emoji: '🍉', weight: 18, multi: 1.5 },
        ];
        const TOTAL_WEIGHT = SYMBOLS.reduce((s, x) => s + x.weight, 0);
        function spinReel() { let r = Math.random() * TOTAL_WEIGHT; for (const sym of SYMBOLS) { r -= sym.weight; if (r <= 0) return sym; } return SYMBOLS[SYMBOLS.length - 1]; }
        const [a, b, c] = [spinReel(), spinReel(), spinReel()];
        const display = `${a.emoji}  ${b.emoji}  ${c.emoji}`;
        let payout = 0, resultText = '', color = 0x95a5a6;
        if (a.emoji === b.emoji && b.emoji === c.emoji) {
          const gross = Math.floor(bet * a.multi); payout = applyHouseFee(gross);
          resultText = a.emoji === '💎' ? `💎 DIAMOND JACKPOT!! x${a.multi} (−5% fee) → +${payout.toLocaleString()} ${icon}` : `🎰 JACKPOT! x${a.multi} (−5% fee) → +${payout.toLocaleString()} ${icon}`;
          color = a.emoji === '💎' ? 0x00eeff : 0xf1c40f;
        } else if (a.emoji === b.emoji || b.emoji === c.emoji || a.emoji === c.emoji) {
          payout = Math.floor(bet * 0.5); resultText = `✨ Two of a kind! → +${payout.toLocaleString()} ${icon}`; color = 0x2ecc71;
        } else { payout = -bet; resultText = `❌ No match → -${bet.toLocaleString()} ${icon}`; color = 0xe74c3c; }
        const newBalance = u.wallet + payout;
        updateBalance(userId, newBalance);
        addXP(u, payout > 0 ? 10 : 3, (xp, lv, old) => onLevelUp(old, lv, userId, interaction.channel, user.username));
        const oddsLines = SYMBOLS.map(s => `${s.emoji} × 3 → **x${s.multi}**`).join('\n');
        const row = new ActionRowBuilder().addComponents(
          new ButtonBuilder().setCustomId(`slot_again_${userId}_${bet}`).setLabel('🔄 Spin Again').setStyle(ButtonStyle.Primary),
          new ButtonBuilder().setCustomId(`slot_quit_${userId}`).setLabel('❌ Stop').setStyle(ButtonStyle.Secondary)
        );
        await interaction.editReply({
          embeds: [{ title: '🎰 NOVA SLOT MACHINE', color: 0x9b59b6,
            description: `┌─────────────────────┐\n│  🎰  🎰  🎰  │\n└─────────────────────┘`,
            fields: [{ name: '🎰 Spinning...', value: 'Reels are spinning!', inline: false }],
            footer: { text: 'Good luck!' } }],
          components: []
        });
        await new Promise(r => setTimeout(r, 1500));
        const slotAgainGif = await fetchGif(gifType(payout));
        return interaction.editReply({
          embeds: [{ title: '🎰 NOVA SLOT MACHINE', color, description: `┌─────────────────────┐\n│  ${display}  │\n└─────────────────────┘`,
            fields: [{ name: '결과', value: resultText, inline: false }, { name: '💰 Bet', value: `${bet.toLocaleString()} ${icon}`, inline: true }, { name: '💵 Wallet', value: `${newBalance.toLocaleString()} ${icon}`, inline: true }, { name: '📊 Payout Table', value: oddsLines + `\n🍒🍋 × 2 → **x0.5**`, inline: false }],
            footer: { text: '5% house fee applies to jackpot wins' },
            ...(slotAgainGif ? { image: { url: slotAgainGif } } : {}) }],
          components: [row]
        });
      }

      if (game === 'race' && racePick) {
        const HORSES = [{ name: '🐎 Storm', emoji: '🐎', odds: 2.0 }, { name: '🏇 Blaze', emoji: '🏇', odds: 3.0 }, { name: '🦄 Comet', emoji: '🦄', odds: 5.0 }, { name: '🐴 Thunder', emoji: '🐴', odds: 8.0 }];
        const TRACK = 12;
        const speeds = HORSES.map((h, i) => ({ index: i + 1, horse: h, speed: Math.random() / h.odds + Math.random() * 0.3 }));
        speeds.sort((a, b) => b.speed - a.speed);
        const winner = speeds[0];
        const playerHorse = HORSES[racePick - 1];
        const won = winner.index === racePick;
        let payout = 0, resultText = '', color;
        if (won) { const gross = Math.floor(bet * playerHorse.odds); payout = applyHouseFee(gross); resultText = `🏆 ${playerHorse.emoji} **${playerHorse.name}** WINS! x${playerHorse.odds} (−5% fee) → +${payout.toLocaleString()} ${icon}`; color = 0xf1c40f; }
        else { payout = -bet; resultText = `❌ ${winner.horse.emoji} **${winner.horse.name}** won! You lose → -${bet.toLocaleString()} ${icon}`; color = 0xe74c3c; }
        const newBalance = u.wallet + payout;
        updateBalance(userId, newBalance);
        addXP(u, payout > 0 ? 15 : 3, (xp, lv, old) => onLevelUp(old, lv, userId, interaction.channel, user.username));
        const oddsTable = HORSES.map((h, i) => `${h.emoji} **${h.name.split(' ')[1]}** (#${i + 1}) — x${h.odds}${i + 1 === racePick ? ' ← your pick' : ''}`).join('\n');
        const row = new ActionRowBuilder().addComponents(
          new ButtonBuilder().setCustomId(`race_again_${userId}_${bet}_${racePick}`).setLabel('🔄 Race Again').setStyle(ButtonStyle.Primary),
          new ButtonBuilder().setCustomId(`race_quit_${userId}`).setLabel('❌ Stop').setStyle(ButtonStyle.Secondary)
        );
        const raceAgainGif = await fetchGif(gifType(payout));
        return interaction.editReply({
          embeds: [{ title: '🐎 NOVA HORSE RACE', color, description: `\`\`\`\n${speeds.map((s, rank) => { const pos = Math.max(1, Math.floor((1 - rank / 4.5) * TRACK)); return `${rank === 0 ? '🥇' : rank === 1 ? '🥈' : rank === 2 ? '🥉' : '4️⃣ '} ${' '.repeat(pos) + s.horse.emoji} 🏁`; }).join('\n')}\n\`\`\``,
            fields: [{ name: '결과', value: resultText, inline: false }, { name: '📊 Odds', value: oddsTable, inline: false }, { name: '💰 Bet', value: `${bet.toLocaleString()} ${icon}`, inline: true }, { name: '💵 Wallet', value: `${newBalance.toLocaleString()} ${icon}`, inline: true }],
            footer: { text: 'Higher odds = rarer win but bigger payout • 5% house fee on wins' },
            ...(raceAgainGif ? { image: { url: raceAgainGif } } : {}) }],
          components: [row]
        });
      }
    });
    return;
  }

  // Quit buttons — just disable them
  if (customId.startsWith('dice_quit_') || customId.startsWith('slot_quit_') || customId.startsWith('race_quit_')) {
    if (user.id !== customId.split('_')[2]) return interaction.reply({ content: '❌ Not your game!', ephemeral: true });
    return interaction.update({ components: [] });
  }

  // ================= SHOP BUY BUTTONS =================
  if (customId.startsWith('shop_buy_')) {
    const parts = customId.split('_');
    const userId = parts[parts.length - 1];
    const itemId = parts.slice(2, parts.length - 1).join('_');

    if (user.id !== userId) {
      return interaction.reply({ content: '❌ This shop is not yours!', ephemeral: true });
    }

    const item = MARKET_ITEMS[itemId];
    if (!item) return interaction.reply({ content: '❌ Unknown item.', ephemeral: true });

    await interaction.deferReply({ ephemeral: false });

    getUser(userId, async (u) => {
      if (u.wallet < item.price) {
        return interaction.editReply({
          embeds: [{
            title: '❌ Not Enough Coins',
            color: 0xe74c3c,
            description: `You need **${item.price.toLocaleString()}** ${findEmoji('diamondforanyicone')} but only have **${u.wallet.toLocaleString()}**.`
          }]
        });
      }

      const newWallet = u.wallet - item.price;

      if (itemId === 'xp_potion') {
        db.run(`UPDATE users SET wallet = ? WHERE id = ?`, [newWallet, userId]);
        const gif = await fetchGif(item.gif);
        addXP(u, 500, (xp, lv, old) => {
          onLevelUp(old, lv, userId, interaction.channel, user.username);
          interaction.editReply({
            embeds: [{
              title: `${item.name} Used!`,
              color: 0x9b59b6,
              description: `⚗️ **500 XP** granted instantly!`,
              fields: [
                { name: '💵 Wallet', value: `${newWallet.toLocaleString()} ${findEmoji('diamondforanyicone')}`, inline: true },
                { name: '⚡ XP', value: `+500`, inline: true }
              ],
              ...(gif ? { image: { url: gif } } : {})
            }]
          });
        });
        return;
      }

      db.run(`UPDATE users SET wallet = ? WHERE id = ?`, [newWallet, userId]);
      addItem(userId, itemId);

      const gif = await fetchGif(item.gif);
      return interaction.editReply({
        embeds: [{
          title: `✅ Purchased ${item.name}`,
          color: 0x2ecc71,
          description: item.desc,
          fields: [
            { name: '💸 Cost', value: `-${item.price.toLocaleString()} ${findEmoji('diamondforanyicone')}`, inline: true },
            { name: '💵 Wallet', value: `${newWallet.toLocaleString()} ${findEmoji('diamondforanyicone')}`, inline: true }
          ],
          footer: { text: 'Use .inv to see your inventory' },
          ...(gif ? { image: { url: gif } } : {})
        }]
      });
    });
    return;
  }

  if (!customId.startsWith('bork_')) return;

  const [, action, gameOwnerId] = customId.split('_');

  if (user.id !== gameOwnerId) {
    return interaction.reply({ content: '❌ This is not your game!', ephemeral: true });
  }

  const game = activeGames.get(user.id);
  if (!game) {
    return interaction.reply({ content: '❌ No active game found.', ephemeral: true });
  }

  // ---- HIT ----
  if (action === 'hit') {
    const borkIcon = coinIcon();
    const newCard = drawCard();
    game.playerCards.push(newCard);

    const { resultText, payout, pScore, dScore } = resolveGame(game, game.playerCards);
    const newBalance = game.wallet + payout;

    updateBalance(user.id, newBalance);
    activeGames.delete(user.id);
    getUser(user.id, u => addXP(u, payout > 0 ? 15 : 5, (xp, lv, old) => onLevelUp(old, lv, u.id, interaction.channel, game.username)));

    await interaction.deferUpdate();
    const hitGif = await fetchGif(gifType(payout));
    await interaction.editReply({
      embeds: [{
        title: '♠ NOVA LUCKY 9',
        color: payout > 0 ? 0x2ecc71 : payout < 0 ? 0xe74c3c : 0x95a5a6,
        fields: [
          { name: '결과', value: resultText, inline: false },
          { name: `🤖 Dealer [${dScore}]`, value: cardsDisplay(game.dealerCards), inline: true },
          { name: `👤 ${game.username} [${pScore}]`, value: cardsDisplay(game.playerCards), inline: true },
          { name: '\u200b', value: '\u200b', inline: false },
          { name: '💰 Bet', value: `${game.bet} ${borkIcon}`, inline: true },
          { name: '💵 Wallet', value: `${newBalance} ${borkIcon}`, inline: true }
        ],
        ...(hitGif ? { image: { url: hitGif } } : {})
      }],
      components: [buildGameButtons(user.id, true)]
    });
  }

  // ---- STAND ----
  if (action === 'stand') {
    const borkIcon = coinIcon();
    const { resultText: rawResultText, payout: rawPayout, pScore, dScore } = resolveGame(game);

    await interaction.deferUpdate();

    const finish = async (payout, itemMsg) => {
      const resultText = itemMsg ? rawResultText + '\n' + itemMsg : rawResultText;
      const newBalance = game.wallet + payout;
      updateBalance(user.id, newBalance);
      activeGames.delete(user.id);
      getUser(user.id, u => addXP(u, payout > 0 ? 15 : 5, (xp, lv, old) => onLevelUp(old, lv, u.id, interaction.channel, game.username)));
      const standGif = await fetchGif(gifType(payout));
      await interaction.editReply({
        embeds: [{
          title: '♠ NOVA LUCKY 9',
          color: payout > 0 ? 0x2ecc71 : payout < 0 ? 0xe74c3c : 0x95a5a6,
          fields: [
            { name: '결과', value: resultText, inline: false },
            { name: `🤖 Dealer [${dScore}]`, value: cardsDisplay(game.dealerCards), inline: true },
            { name: `👤 ${game.username} [${pScore}]`, value: cardsDisplay(game.playerCards), inline: true },
            { name: '\u200b', value: '\u200b', inline: false },
            { name: '💰 Bet', value: `${game.bet} ${borkIcon}`, inline: true },
            { name: '💵 Wallet', value: `${newBalance} ${borkIcon}`, inline: true }
          ],
          ...(standGif ? { image: { url: standGif } } : {})
        }],
        components: [buildGameButtons(user.id, true, false)]
      });
    };

    applyItemEffects(user.id, rawPayout, finish);
  }

  // ---- DOUBLE ----
  if (action === 'double') {
    if (game.playerCards.length !== 2) {
      return interaction.reply({ content: '❌ DOUBLE is only allowed on your first two cards!', ephemeral: true });
    }
    const borkIcon = coinIcon();
    await interaction.deferUpdate();
    getUser(user.id, async (u) => {
      if (u.wallet < game.bet) {
        return interaction.followUp({ content: `❌ Not enough coins to double! Need **${game.bet.toLocaleString()}** more ${borkIcon}.`, ephemeral: true });
      }
      game.bet = game.bet * 2;
      game.wallet = u.wallet;
      game.playerCards.push(drawCard());

      const { resultText, payout, pScore, dScore } = resolveGame(game, game.playerCards);
      const newBalance = u.wallet + payout;

      updateBalance(user.id, newBalance);
      activeGames.delete(user.id);
      addXP(u, payout > 0 ? 20 : 5, (xp, lv, old) => onLevelUp(old, lv, u.id, interaction.channel, game.username));

      const doubleResult = payout > 0
        ? `💰 DOUBLE WIN! → +${payout.toLocaleString()} ${borkIcon}`
        : payout < 0
          ? `❌ DOUBLE LOSE → -${Math.abs(payout).toLocaleString()} ${borkIcon}`
          : `🤝 DOUBLE DRAW`;

      const doubleGif = await fetchGif(gifType(payout));
      await interaction.editReply({
        embeds: [{
          title: '♠ NOVA LUCKY 9',
          color: payout > 0 ? 0xf1c40f : payout < 0 ? 0xe74c3c : 0x95a5a6,
          fields: [
            { name: '결과', value: doubleResult, inline: false },
            { name: `🤖 Dealer [${dScore}]`, value: cardsDisplay(game.dealerCards), inline: true },
            { name: `👤 ${game.username} [${pScore}]`, value: cardsDisplay(game.playerCards), inline: true },
            { name: '\u200b', value: '\u200b', inline: false },
            { name: '💰 Bet (doubled)', value: `${game.bet.toLocaleString()} ${borkIcon}`, inline: true },
            { name: '💵 Wallet', value: `${newBalance.toLocaleString()} ${borkIcon}`, inline: true }
          ],
          ...(doubleGif ? { image: { url: doubleGif } } : {})
        }],
        components: [buildGameButtons(user.id, true, false)]
      });
    });
  }
});

// ================= COMMANDS =================
client.on('messageCreate', message => {

  if (message.author.bot) return;
  if (!message.content.startsWith(PREFIX)) return;

  const args = message.content.slice(PREFIX.length).trim().split(/ +/);
  const command = args.shift().toLowerCase();

  console.log("CMD:", command);

  // ================= .cash =================
  if (command === "cash") {
    getUser(message.author.id, (user) => {
      const total = user.wallet + user.bank;
      const xpBar = `${user.xp} / ${getLevelXP(user.level)}`;
      message.reply({
        embeds: [{
          title: `${findEmoji('79526gojo')} ${message.author.username}'s Balance ${findEmoji('79526gojo')}`,
          color: 0xe91e8c,
          thumbnail: { url: message.author.displayAvatarURL({ dynamic: true }) },
          description:
`Balance : **${user.wallet.toLocaleString()}** ${findEmoji('diamondforanyicone')}
Bank : **${user.bank.toLocaleString()}** ${findEmoji('7834cardblack')}
Total : **${total.toLocaleString()}** ${findEmoji('diamondforanyicone')}

**Level & XP**
• Level : ${user.level} ✨
• XP : ${xpBar} ⚡`,
          footer: { text: 'Use .dep to save coins · .with to take out' }
        }]
      });
    });
  }

  // ================= .top =================
  if (command === "top") {
    db.all(
      `SELECT id, wallet, bank, level, xp FROM users ORDER BY (wallet + bank) DESC LIMIT 10`,
      [],
      async (err, rows) => {
        if (err || !rows || rows.length === 0) {
          return message.reply('❌ No data found.');
        }

        const medals = ['🥇', '🥈', '🥉'];
        const rankEmoji = (i) => medals[i] ?? `**#${i + 1}**`;

        const lines = [];
        for (let i = 0; i < rows.length; i++) {
          const row = rows[i];
          const total = row.wallet + row.bank;
          let username = `User`;
          try {
            const member = await message.guild.members.fetch(row.id).catch(() => null);
            username = member ? (member.displayName || member.user.username) : `Unknown`;
          } catch {}

          const isAuthor = row.id === message.author.id;
          const arrow = isAuthor ? ' ◀' : '';

          lines.push(
            `${rankEmoji(i)} **${username}**${arrow}\n` +
            `┣ ${findEmoji('diamondforanyicone')} **${total.toLocaleString()}** coins` +
            ` ┃ 💰 ${row.wallet.toLocaleString()} ┃ 🏦 ${row.bank.toLocaleString()}\n` +
            `┗ ✨ Level **${row.level}** ┃ ⚡ ${row.xp} XP`
          );
        }

        const description =
          `${findEmoji('diamondforanyicone')} **TOP 10 RICHEST PLAYERS** ${findEmoji('diamondforanyicone')}\n` +
          `${'─'.repeat(34)}\n\n` +
          lines.join('\n\n') +
          `\n\n${'─'.repeat(34)}\n` +
          `📊 Sorted by total wealth (wallet + bank)`;

        message.reply({
          embeds: [{
            title: `🏆 Nova Casino Leaderboard 🏆`,
            color: 0xf1c40f,
            description,
            thumbnail: { url: message.guild.iconURL({ dynamic: true }) ?? '' },
            footer: { text: `◀ = You  •  Use .cash to check your own balance` },
            timestamp: new Date()
          }]
        });
      }
    );
  }

  // ================= .daily =================
  if (command === "daily") {
    getUser(message.author.id, (user) => {

      const now = Date.now();
      const last = Number(user.daily);
      const DAY = 24 * 60 * 60 * 1000;

      if (last && !canClaimDaily(last) && message.author.id !== OWNER_ID) {
        const remaining = Math.ceil((DAY - (now - last)) / 1000 / 60);
        const hours = Math.floor(remaining / 60);
        const mins  = remaining % 60;
        const currentStreak = user.streak || 0;
        return message.reply({
          embeds: [{
            title: '⏰ Daily Already Claimed',
            color: 0xe74c3c,
            description: `Come back in **${hours > 0 ? `${hours}h ` : ''}${mins}m**`,
            fields: currentStreak > 0
              ? [{ name: '🔥 Current Streak', value: `**${currentStreak} days** — don't break it!`, inline: false }]
              : [],
            footer: { text: 'Claim every 24h to build your streak!' }
          }]
        });
      }

      // Streak logic: continues if within 48h of last claim, resets if missed
      let streak = user.streak || 0;
      const streakWindow = 48 * 60 * 60 * 1000;
      if (last && (now - last) > streakWindow) {
        streak = 1; // missed a day, reset
      } else {
        streak = streak + 1;
      }
      if (streak < 1) streak = 1;

      // Streak bonus: +5% per day, capped at +100%
      const streakBonusPct = Math.min(streak - 1, 20) * 5;
      const isMilestone = streak === 7 || streak === 14 || streak === 30 || streak % 50 === 0;

      hasItem(message.author.id, 'daily_boost', (boosted) => {
        let baseReward = getRandom(6250, 12500);
        let boostMsg = '';
        if (boosted) {
          baseReward = baseReward * 2;
          boostMsg = '📅 **Daily Boost activated!** Reward doubled!\n';
          consumeItem(message.author.id, 'daily_boost');
        }

        const streakBonus = Math.floor(baseReward * streakBonusPct / 100);
        const reward = baseReward + streakBonus;
        const newWallet = user.wallet + reward;

        db.run(
          `UPDATE users SET wallet = ?, daily = ?, streak = ? WHERE id = ?`,
          [newWallet, now, streak, message.author.id]
        );

        // Pick GIF based on milestone or streak level
        let gifType;
        if (isMilestone) gifType = 'celebrate';
        else if (streak >= 14) gifType = 'fire';
        else if (streak >= 7) gifType = 'dance';
        else gifType = 'happy';

        // Build streak display
        const streakBar = '🔥'.repeat(Math.min(streak, 7)) + (streak > 7 ? ` x${streak}` : '');
        let milestoneText = '';
        if (streak === 7)  milestoneText = '\n🎉 **7-Day Streak!** Keep it up!';
        if (streak === 14) milestoneText = '\n🌟 **14-Day Streak!** You\'re on fire!';
        if (streak === 30) milestoneText = '\n👑 **30-Day Streak!! LEGENDARY!!**';
        if (streak > 30 && streak % 50 === 0) milestoneText = `\n💎 **${streak}-Day Streak!! GODLIKE!!**`;

        const descParts = [];
        if (boostMsg) descParts.push(boostMsg);
        if (streakBonusPct > 0) descParts.push(`🔥 **Streak Bonus:** +${streakBonusPct}% (+${streakBonus.toLocaleString()} ${findEmoji('diamondforanyicone')})`);
        if (milestoneText) descParts.push(milestoneText);

        addXP(user, 20, (xp, lv, old) => {
          onLevelUp(old, lv, message.author.id, message.channel, message.author.username);
          fetchGif(gifType).then(gif => {
            message.reply({
              embeds: [{
                title: `${findEmoji('64403giftbox')} Daily Reward`,
                color: isMilestone ? 0xf1c40f : boosted ? 0x9b59b6 : streak >= 7 ? 0xff4500 : 0x2ecc71,
                description: descParts.length > 0 ? descParts.join('\n') : null,
                fields: [
                  { name: '💰 Reward', value: `+${reward.toLocaleString()} ${findEmoji('diamondforanyicone')}`, inline: true },
                  { name: '⚡ XP', value: `+20`, inline: true },
                  { name: '💵 Wallet', value: `${newWallet.toLocaleString()} ${findEmoji('diamondforanyicone')}`, inline: true },
                  { name: '🔥 Streak', value: `${streakBar}`, inline: false },
                ],
                footer: { text: streak < 20 ? `Claim tomorrow to reach ${streak + 1} days! (+${Math.min(streak, 20) * 5}% bonus)` : '🔥 MAX streak bonus reached! (100%)' },
                ...(gif ? { image: { url: gif } } : {})
              }]
            });
          });
        });
      });

    });
  }

  // ================= .work =================
  if (command === "work") {
    getUser(message.author.id, (user) => {

      const now = Date.now();
      const last = Number(user.work);

      if (last && (now - last < 30 * 60 * 1000) && message.author.id !== OWNER_ID) {
        return message.reply("⏰ You are tired. Come back later.");
      }

      const jobs = [
        "Bartender", "Casino Dealer", "Security Guard",
        "Taxi Driver", "Street Vendor", "Programmer"
      ];

      const job = jobs[Math.floor(Math.random() * jobs.length)];
      const reward = getRandom(2500, 6250) + (user.level * 250);
      const newWallet = user.wallet + reward;

      db.run(
        `UPDATE users SET wallet = ?, work = ? WHERE id = ?`,
        [newWallet, now, message.author.id]
      );

      addXP(user, 25, (xp, lv, old) => {
        onLevelUp(old, lv, message.author.id, message.channel, message.author.username);
        fetchGif('smug').then(gif => {
          message.reply({
            embeds: [{
              title: '♨ NOVA WORK',
              color: 0x3498db,
              fields: [
                { name: '💼 Job', value: job, inline: false },
                { name: '💰 Earned', value: `+${reward} ${findEmoji('diamondforanyicone')}`, inline: true },
                { name: '⚡ XP', value: `+25`, inline: true },
                { name: '✨ Level', value: `${lv}`, inline: true },
                { name: '💵 Wallet', value: `${newWallet} ${findEmoji('diamondforanyicone')}`, inline: true }
              ],
              ...(gif ? { image: { url: gif } } : {})
            }]
          });
        });
      });

    });
  }

  // ================= .give (OWNER ONLY) =================
  if (command === "give") {
    if (message.author.id !== OWNER_ID) return;

    const target = message.mentions.users.first();
    const amount = parseInt(args[1]);

    if (!target || !amount || amount <= 0) {
      return message.reply("❌ Usage: `.give @user <amount>`");
    }

    getUser(target.id, (user) => {
      const newWallet = user.wallet + amount;
      db.run(`UPDATE users SET wallet = ? WHERE id = ?`, [newWallet, target.id]);

      message.reply({
        embeds: [{
          title: `👑 Owner Grant`,
          color: 0xf1c40f,
          description: `**${target.username}** received **${amount.toLocaleString()}** ${findEmoji('diamondforanyicone')}\n💵 New Wallet: **${newWallet.toLocaleString()}** ${findEmoji('diamondforanyicone')}`
        }]
      });
    });
  }

  // ================= .transfer =================
  if (command === "transfer") {
    const target = message.mentions.users.first();
    const amount = parseInt(args[1]);

    if (!target) return message.reply("❌ Usage: `.transfer @user <amount>`");
    if (!amount || amount <= 0) return message.reply("❌ Usage: `.transfer @user <amount>`");
    if (target.id === message.author.id) return message.reply("❌ You can't transfer to yourself.");
    if (target.bot) return message.reply("❌ You can't transfer to a bot.");

    getUser(message.author.id, (sender) => {
      if (sender.wallet < amount) {
        return message.reply("❌ Not enough coins in wallet.");
      }

      getUser(target.id, (receiver) => {
        const newSenderWallet = sender.wallet - amount;
        const newReceiverWallet = receiver.wallet + amount;

        db.run(`UPDATE users SET wallet = ? WHERE id = ?`, [newSenderWallet, message.author.id]);
        db.run(`UPDATE users SET wallet = ? WHERE id = ?`, [newReceiverWallet, target.id]);

        fetchGif('wave').then(gif => {
          message.reply({
            embeds: [{
              title: '💸 Transfer Complete',
              color: 0x2ecc71,
              thumbnail: { url: message.author.displayAvatarURL({ dynamic: true }) },
              description:
`**${message.author.username}** → **${target.username}**

Amount : **${amount.toLocaleString()}** ${findEmoji('diamondforanyicone')}

💵 Your Wallet : **${newSenderWallet.toLocaleString()}** ${findEmoji('diamondforanyicone')}`,
              footer: { text: `Sent to ${target.username}` },
              ...(gif ? { image: { url: gif } } : {})
            }]
          });
        });
      });
    });
  }

  // ================= .dep (DEPOSIT) =================
  if (command === "dep") {
    const amount = args[0] === 'all' ? null : parseInt(args[0]);
    if ((!amount || amount <= 0) && args[0] !== 'all') return message.reply("❌ Usage: `.dep <amount>` or `.dep all`");

    getUser(message.author.id, (user) => {
      const deposit = args[0] === 'all' ? user.wallet : amount;

      if (deposit <= 0 || user.wallet < deposit) {
        return message.reply("❌ Not enough coins in wallet.");
      }

      const newWallet = user.wallet - deposit;
      const newBank = user.bank + deposit;

      db.run(
        `UPDATE users SET wallet = ?, bank = ? WHERE id = ?`,
        [newWallet, newBank, message.author.id]
      );

      message.reply({
        embeds: [{
          title: `${findEmoji('7834cardblack')} Deposited`,
          color: 0x2ecc71,
          fields: [
            { name: '💰 Amount', value: `+${deposit} ${findEmoji('diamondforanyicone')}`, inline: true },
            { name: '💵 Wallet', value: `${newWallet} ${findEmoji('diamondforanyicone')}`, inline: true },
            { name: `${findEmoji('7834cardblack')} Bank`, value: `${newBank} ${findEmoji('diamondforanyicone')}`, inline: true }
          ]
        }]
      });
    });
  }

  // ================= .with (WITHDRAW) =================
  if (command === "with") {
    const amount = args[0] === 'all' ? null : parseInt(args[0]);
    if ((!amount || amount <= 0) && args[0] !== 'all') return message.reply("❌ Usage: `.with <amount>` or `.with all`");

    getUser(message.author.id, (user) => {
      const withdraw = args[0] === 'all' ? user.bank : amount;

      if (withdraw <= 0 || user.bank < withdraw) {
        return message.reply("❌ Not enough coins in bank.");
      }

      const newWallet = user.wallet + withdraw;
      const newBank = user.bank - withdraw;

      db.run(
        `UPDATE users SET wallet = ?, bank = ? WHERE id = ?`,
        [newWallet, newBank, message.author.id]
      );

      message.reply({
        embeds: [{
          title: '💵 Withdrawn',
          color: 0xe67e22,
          fields: [
            { name: '💰 Amount', value: `+${withdraw} ${findEmoji('diamondforanyicone')}`, inline: true },
            { name: '💵 Wallet', value: `${newWallet} ${findEmoji('diamondforanyicone')}`, inline: true },
            { name: `${findEmoji('7834cardblack')} Bank`, value: `${newBank} ${findEmoji('diamondforanyicone')}`, inline: true }
          ]
        }]
      });
    });
  }

  // ================= .bork (LUCKY 9) =================
  if (command === "bork") {
    const rawBork = args[0];
    if (!rawBork) return message.reply("❌ Usage: `.bork <amount|all>`");

    if (activeGames.has(message.author.id)) {
      return message.reply("❌ You already have an active game! Hit or Stand first.");
    }

    getUser(message.author.id, (user) => {
      const { bet, maxBet, balance } = parseBet(rawBork, user);
      const icon = coinIcon();
      if (!bet || bet <= 0) return message.reply("❌ Invalid bet amount.");
      if (bet > maxBet) return message.reply(`❌ Max bet is **${maxBet.toLocaleString()}** ${icon}.`);
      if (bet > balance) return message.reply(`❌ Not enough coins in wallet.`);

      const playerCards = [drawCard(), drawCard()];
      const dealerCards = [drawCard(), drawCard()];
      const pScore = calcScore(playerCards);
      const dScore = calcScore(dealerCards);

      // Natural resolve (2-card score 9)
      if (pScore === 9 || dScore === 9) {
        const special = checkSpecial(playerCards);
        let payout = 0;
        let resultText = '';

        if (special === 'nine' && pScore > dScore) {
          payout = applyHouseFee(Math.floor(bet * 1.5));
          resultText = `🔥 NATURAL 9! x1.5 (−5% fee) → +${payout} ${icon}`;
        } else if (pScore > dScore) {
          payout = applyHouseFee(bet);
          resultText = `🎉 NATURAL WIN (−5% fee) → +${payout} ${icon}`;
        } else if (pScore < dScore) {
          payout = -bet;
          resultText = `❌ មេផ្ទុះ → -${bet} ${icon}`;
        } else {
          payout = 0;
          resultText = `🤝 NATURAL DRAW`;
        }

        const newBalance = balance + payout;
        updateBalance(message.author.id, newBalance);
        addXP(user, payout > 0 ? (special === 'nine' ? 30 : 15) : 5, (xp, lv, old) => onLevelUp(old, lv, message.author.id, message.channel, message.author.username));

        fetchGif(gifType(payout)).then(gif => {
          message.reply({
            embeds: [{
              title: '♠ NOVA LUCKY 9',
              color: payout > 0 ? 0x2ecc71 : payout < 0 ? 0xe74c3c : 0x95a5a6,
              fields: [
                { name: '결과', value: resultText, inline: false },
                { name: `🤖 Dealer [${dScore}]`, value: cardsDisplay(dealerCards), inline: true },
                { name: `👤 You [${pScore}]`, value: cardsDisplay(playerCards), inline: true },
                { name: '\u200b', value: '\u200b', inline: false },
                { name: '💰 Bet', value: `${bet} ${icon}`, inline: true },
                { name: '💵 Wallet', value: `${newBalance} ${icon}`, inline: true }
              ],
              ...(gif ? { image: { url: gif } } : {})
            }]
          });
        });
        return;
      }

      // Store active game
      activeGames.set(message.author.id, {
        bet,
        playerCards,
        dealerCards,
        wallet: balance,
        userId: message.author.id,
        username: message.author.username
      });

      setTimeout(() => {
        if (activeGames.has(message.author.id)) activeGames.delete(message.author.id);
      }, 2 * 60 * 1000);

      message.reply({
        embeds: [{
          title: '♠ NOVA LUCKY 9',
          color: 0x9b59b6,
          fields: [
            { name: `🤖 Dealer [?]`, value: `${cardEmoji(dealerCards[0].name)} ${cardEmoji('??')}`, inline: true },
            { name: `👤 You [${pScore}]`, value: cardsDisplay(playerCards), inline: true },
            { name: '\u200b', value: '\u200b', inline: false },
            { name: '💰 Bet', value: `${bet} ${icon}`, inline: true },
            { name: '💵 Wallet', value: `${balance} ${icon}`, inline: true }
          ],
          footer: { text: 'Hit for another card or Stand' }
        }],
        components: [buildGameButtons(message.author.id)]
      });

    });
  }

  // ================= .bj (BLACKJACK) =================
  if (command === "bj") {
    const rawBJ = args[0];
    if (!rawBJ) return message.reply("❌ Usage: `.bj <amount|all>`");

    if (activeBJGames.has(message.author.id)) {
      return message.reply("❌ You already have an active Blackjack game!");
    }

    getUser(message.author.id, (user) => {
      const { bet, maxBet, balance } = parseBet(rawBJ, user);
      const icon = coinIcon();
      if (!bet || bet <= 0) return message.reply("❌ Invalid bet amount.");
      if (bet > maxBet) return message.reply(`❌ Max bet is **${maxBet.toLocaleString()}** ${icon}.`);
      if (bet > balance) return message.reply(`❌ Not enough coins in wallet.`);

      const playerCards = [drawCard(), drawCard()];
      const dealerCards = [drawCard(), drawCard()];
      const pScore = calcBJScore(playerCards);
      const dScore = calcBJScore(dealerCards);

      const game = { bet, playerCards, dealerCards, wallet: balance, userId: message.author.id, username: message.author.username };

      // Natural Blackjack check
      const playerBJ = pScore === 21 && playerCards.length === 2;
      const dealerBJ = dScore === 21 && dealerCards.length === 2;

      if (playerBJ || dealerBJ) {
        let resultText, payout;
        if (playerBJ && dealerBJ) {
          payout = 0; resultText = `🤝 BOTH BLACKJACK — DRAW`;
        } else if (playerBJ) {
          payout = Math.floor(bet * 1.5); resultText = `🃏 BLACKJACK! x1.5 → +${payout} ${icon}`;
        } else {
          payout = -bet; resultText = `❌ DEALER BLACKJACK → -${bet} ${icon}`;
        }
        const newBalance = balance + payout;
        updateBalance(message.author.id, newBalance);
        addXP(user, payout > 0 ? 30 : 5, (xp, lv, old) => onLevelUp(old, lv, message.author.id, message.channel, message.author.username));
        fetchGif(gifType(payout)).then(gif => {
          message.reply({ embeds: [bjResultEmbed(game, playerCards, dealerCards, resultText, payout, newBalance, true, gif)] });
        });
        return;
      }

      activeBJGames.set(message.author.id, game);
      setTimeout(() => activeBJGames.delete(message.author.id), 2 * 60 * 1000);

      message.reply({
        embeds: [bjResultEmbed(game, playerCards, dealerCards, null, 0, balance, false)],
        components: [buildBJButtons(message.author.id)]
      });
    });
  }

  // ================= .leaderboard =================
  if (command === "leaderboard" || command === "lb") {
    db.all(`SELECT id, wallet, bank FROM users ORDER BY (wallet + bank) DESC LIMIT 10`, [], async (err, rows) => {
      if (err || !rows.length) return message.reply("❌ No data yet.");

      const medals = ['🥇', '🥈', '🥉'];
      const lines = await Promise.all(rows.map(async (row, i) => {
        let name;
        try {
          const member = await message.guild.members.fetch(row.id);
          name = member.displayName;
        } catch {
          name = `User`;
        }
        const rank = medals[i] || `**#${i + 1}**`;
        const total = row.wallet + row.bank;
        return `${rank} **${name}** — ${total} ${findEmoji('diamondforanyicone')} (💵 ${row.wallet} | 🏦 ${row.bank})`;
      }));

      message.reply({
        embeds: [{
          title: '🏆 Top 10 Richest Players',
          description: lines.join('\n'),
          color: 0xf1c40f
        }]
      });
    });
  }

  // ================= .level =================
  if (command === "level" || command === "rank") {
    const target = message.mentions.users.first() || message.author;
    getUser(target.id, async (user) => {
      try {
        const member = await message.guild.members.fetch(target.id);
        const imgBuffer = await generateLevelCard(user, member);
        const attachment = new AttachmentBuilder(imgBuffer, { name: 'level-card.png' });
        message.reply({ files: [attachment] });
      } catch (e) {
        console.error(e);
        message.reply('❌ Could not generate level card.');
      }
    });
  }

  // ================= .dice =================
  if (command === "dice") {
    const rawBet = args[0];
    if (!rawBet) return message.reply("❌ Usage: `.dice <amount|all>`");

    getUser(message.author.id, async (user) => {
      const { bet, maxBet, balance } = parseBet(rawBet, user);
      const icon = coinIcon();
      if (!bet || bet <= 0) return message.reply("❌ Invalid bet amount.");
      if (bet > maxBet) return message.reply(`❌ Max bet is **${maxBet.toLocaleString()}** ${icon}.`);
      if (bet > balance) return message.reply(`❌ Not enough coins in wallet.`);

      const playerRoll = getRandom(1, 6);
      const dealerRoll = getRandom(1, 6);
      const diceMap = ['', '⚀', '⚁', '⚂', '⚃', '⚄', '⚅'];

      let payout = 0;
      let resultText = '';
      let color = 0x95a5a6;

      if (playerRoll > dealerRoll) {
        payout = applyHouseFee(bet);
        resultText = `🎉 YOU WIN! (−5% fee) → +${payout.toLocaleString()} ${icon}`;
        color = 0x2ecc71;
      } else if (playerRoll < dealerRoll) {
        payout = -bet;
        resultText = `❌ YOU LOSE → -${bet.toLocaleString()} ${icon}`;
        color = 0xe74c3c;
      } else {
        payout = 0;
        resultText = `🤝 DRAW — bet returned`;
        color = 0x95a5a6;
      }

      const newBalance = balance + payout;
      updateBalance(message.author.id, newBalance);
      addXP(user, payout > 0 ? 10 : 3, (xp, lv, old) => onLevelUp(old, lv, message.author.id, message.channel, message.author.username));

      const diceRow = new ActionRowBuilder().addComponents(
        new ButtonBuilder().setCustomId(`dice_again_${message.author.id}_${bet}`).setLabel('🔄 Roll Again').setStyle(ButtonStyle.Primary),
        new ButtonBuilder().setCustomId(`dice_quit_${message.author.id}`).setLabel('❌ Stop').setStyle(ButtonStyle.Secondary)
      );

      const rollMsg = await message.reply({
        embeds: [{
          title: '🎲 NOVA DICE',
          color: 0x9b59b6,
          description: `👤 **You** rolled: 🎲 ...\n🤖 **Dealer** rolled: 🎲 ...`,
          fields: [{ name: '🎲 Rolling...', value: 'Dice are rolling!', inline: false }],
          footer: { text: 'May the odds be in your favour!' }
        }]
      });

      await new Promise(r => setTimeout(r, 1200));
      const gif = await fetchGif(gifType(payout));

      rollMsg.edit({
        embeds: [{
          title: '🎲 NOVA DICE',
          color,
          description:
            `👤 **You** rolled: ${diceMap[playerRoll]} **${playerRoll}**\n` +
            `🤖 **Dealer** rolled: ${diceMap[dealerRoll]} **${dealerRoll}**`,
          fields: [
            { name: '결과', value: resultText, inline: false },
            { name: '💰 Bet', value: `${bet.toLocaleString()} ${icon}`, inline: true },
            { name: '💵 Wallet', value: `${newBalance.toLocaleString()} ${icon}`, inline: true }
          ],
          footer: { text: 'Higher number wins • Tie = draw • 5% house fee on wins' },
          ...(gif ? { image: { url: gif } } : {})
        }],
        components: [diceRow]
      });
    });
  }

  // ================= .race =================
  if (command === "race") {
    const rawBet = args[0];
    const pick = parseInt(args[1]);
    if (!rawBet || !pick) return message.reply("❌ Usage: `.race <amount|all> <horse 1-4>`\nExample: `.race 1000 3`");
    if (pick < 1 || pick > 4) return message.reply("❌ Pick a horse between **1** and **4**.");

    const HORSES = [
      { name: '🐎 Storm',   emoji: '🐎', odds: 2.0  },
      { name: '🏇 Blaze',   emoji: '🏇', odds: 3.0  },
      { name: '🦄 Comet',   emoji: '🦄', odds: 5.0  },
      { name: '🐴 Thunder', emoji: '🐴', odds: 8.0  },
    ];

    getUser(message.author.id, (user) => {
      const { bet, maxBet, balance } = parseBet(rawBet, user);
      const icon = coinIcon();
      if (!bet || bet <= 0) return message.reply("❌ Invalid bet amount.");
      if (bet > maxBet) return message.reply(`❌ Max bet is **${maxBet.toLocaleString()}** ${icon}.`);
      if (bet > balance) return message.reply(`❌ Not enough coins in wallet.`);

      // Race simulation: each horse gets a random speed, winner is highest
      const speeds = HORSES.map((h, i) => ({
        index: i + 1,
        horse: h,
        speed: Math.random() / h.odds + Math.random() * 0.3
      }));
      speeds.sort((a, b) => b.speed - a.speed);
      const winner = speeds[0];

      // Build race track display
      const TRACK = 12;
      const positions = speeds.map((s, rank) => {
        const pos = Math.max(0, Math.floor((1 - rank / 3.5) * TRACK));
        const bar = '─'.repeat(pos) + s.horse.emoji + '─'.repeat(Math.max(0, TRACK - pos));
        return `${s.horse.horse.emoji} **${s.horse.horse.name.split(' ')[1]}** ${bar} 🏁`;
      });
      const trackDisplay = positions.join('\n');

      const playerHorse = HORSES[pick - 1];
      const won = winner.index === pick;

      let payout = 0;
      let resultText = '';
      let color;

      if (won) {
        const gross = Math.floor(bet * playerHorse.odds);
        payout = applyHouseFee(gross);
        resultText = `🏆 ${playerHorse.emoji} **${playerHorse.name}** WINS! x${playerHorse.odds} (−5% fee) → +${payout.toLocaleString()} ${icon}`;
        color = 0xf1c40f;
      } else {
        payout = -bet;
        resultText = `❌ ${winner.horse.emoji} **${winner.horse.name}** won! You lose → -${bet.toLocaleString()} ${icon}`;
        color = 0xe74c3c;
      }

      const newBalance = balance + payout;
      updateBalance(message.author.id, newBalance);
      addXP(user, payout > 0 ? 15 : 3, (xp, lv, old) => onLevelUp(old, lv, message.author.id, message.channel, message.author.username));

      const oddsTable = HORSES.map((h, i) =>
        `${h.emoji} **${h.name.split(' ')[1]}** (#${i+1}) — x${h.odds}${i + 1 === pick ? ' ← your pick' : ''}`
      ).join('\n');

      const raceRow = new ActionRowBuilder().addComponents(
        new ButtonBuilder().setCustomId(`race_again_${message.author.id}_${bet}_${pick}`).setLabel('🔄 Race Again').setStyle(ButtonStyle.Primary),
        new ButtonBuilder().setCustomId(`race_quit_${message.author.id}`).setLabel('❌ Stop').setStyle(ButtonStyle.Secondary)
      );
      fetchGif(gifType(payout)).then(gif => {
        message.reply({
          embeds: [{
            title: '🐎 NOVA HORSE RACE',
            color,
            description: `\`\`\`\n${speeds.map((s, rank) => {
              const pos = Math.max(1, Math.floor((1 - rank / 4.5) * TRACK));
              const bar = ' '.repeat(pos) + s.horse.emoji;
              return `${rank === 0 ? '🥇' : rank === 1 ? '🥈' : rank === 2 ? '🥉' : '4️⃣ '} ${bar} 🏁`;
            }).join('\n')}\n\`\`\``,
            fields: [
              { name: '결과', value: resultText, inline: false },
              { name: '📊 Odds', value: oddsTable, inline: false },
              { name: '💰 Bet', value: `${bet.toLocaleString()} ${icon}`, inline: true },
              { name: '💵 Wallet', value: `${newBalance.toLocaleString()} ${icon}`, inline: true }
            ],
            footer: { text: 'Higher odds = rarer win but bigger payout • 5% house fee on wins' },
            ...(gif ? { image: { url: gif } } : {})
          }],
          components: [raceRow]
        });
      });
    });
  }

  // ================= .slot =================
  if (command === "slot") {
    const rawBet = args[0];
    if (!rawBet) return message.reply("❌ Usage: `.slot <amount|all|free>`");

    getUser(message.author.id, async (user) => {
      // Handle free spin
      if (rawBet === 'free') {
        hasItem(message.author.id, 'free_spin', (has) => {
          if (!has) return message.reply(`❌ You don't have a **🎰 Free Spin**! Buy one at \`.market\`.`);
          consumeItem(message.author.id, 'free_spin');
          runSlot(message, user, 1000, true);
        });
        return;
      }

      const { bet, maxBet, balance } = parseBet(rawBet, user);
      const icon = coinIcon();
      if (!bet || bet <= 0) return message.reply("❌ Invalid bet amount.");
      if (bet > maxBet) return message.reply(`❌ Max bet is **${maxBet.toLocaleString()}** ${icon}.`);
      if (bet > balance) return message.reply(`❌ Not enough coins in wallet.`);
      runSlot(message, user, bet, false);
    });
  }


  // ================= .market =================
  if (command === "market" || command === "shop") {
    const coin = findEmoji('diamondforanyicone');
    const fields = Object.entries(MARKET_ITEMS).map(([id, item]) => ({
      name: `${item.name}  —  ${item.price.toLocaleString()} ${coin}`,
      value: item.desc,
      inline: false
    }));

    const itemEntries = Object.entries(MARKET_ITEMS);
    const rows = [];
    for (let i = 0; i < itemEntries.length; i += 3) {
      const chunk = itemEntries.slice(i, i + 3);
      rows.push(
        new ActionRowBuilder().addComponents(
          ...chunk.map(([id, item]) =>
            new ButtonBuilder()
              .setCustomId(`shop_buy_${id}_${message.author.id}`)
              .setLabel(`${item.name} — ${item.price.toLocaleString()}`)
              .setStyle(ButtonStyle.Primary)
          )
        )
      );
    }

    return message.reply({
      embeds: [{
        title: '🏪 Nova Market',
        color: 0x9b59b6,
        description: `Spend your coins on powerful items!\nAll items go straight into your inventory.`,
        fields,
        footer: { text: 'Click a button below to buy • Use .inv to view inventory' }
      }],
      components: rows
    });
  }

  // ================= .buy =================
  if (command === "buy") {
    const itemId = args[0]?.toLowerCase();
    if (!itemId) return message.reply(`❌ Usage: \`.buy <item_id>\`\nSee all items with \`.market\``);

    const item = MARKET_ITEMS[itemId];
    if (!item) return message.reply(`❌ Unknown item \`${itemId}\`. Use \`.market\` to see available items.`);

    getUser(message.author.id, (user) => {
      if (user.wallet < item.price) {
        return message.reply(`❌ Not enough coins! You need **${item.price.toLocaleString()}** ${findEmoji('diamondforanyicone')} but only have **${user.wallet.toLocaleString()}**.`);
      }

      const newWallet = user.wallet - item.price;

      // XP Potion: instant effect
      if (itemId === 'xp_potion') {
        db.run(`UPDATE users SET wallet = ? WHERE id = ?`, [newWallet, message.author.id]);
        fetchGif(item.gif).then(gif => {
          addXP(user, 500, (xp, lv, old) => {
            onLevelUp(old, lv, message.author.id, message.channel, message.author.username);
            message.reply({
              embeds: [{
                title: `${item.name} Used!`,
                color: 0x9b59b6,
                description: `⚗️ **500 XP** granted instantly!`,
                fields: [
                  { name: '💵 Wallet', value: `${newWallet.toLocaleString()} ${findEmoji('diamondforanyicone')}`, inline: true },
                  { name: '⚡ XP', value: `+500`, inline: true }
                ],
                ...(gif ? { image: { url: gif } } : {})
              }]
            });
          });
        });
        return;
      }

      db.run(`UPDATE users SET wallet = ? WHERE id = ?`, [newWallet, message.author.id]);
      addItem(message.author.id, itemId);

      fetchGif(item.gif).then(gif => {
        message.reply({
          embeds: [{
            title: `✅ Purchased ${item.name}`,
            color: 0x2ecc71,
            description: item.desc,
            fields: [
              { name: '💸 Cost', value: `-${item.price.toLocaleString()} ${findEmoji('diamondforanyicone')}`, inline: true },
              { name: '💵 Wallet', value: `${newWallet.toLocaleString()} ${findEmoji('diamondforanyicone')}`, inline: true }
            ],
            footer: { text: 'Use .inv to see your inventory' },
            ...(gif ? { image: { url: gif } } : {})
          }]
        });
      });
    });
  }

  // ================= .inv =================
  if (command === "inv" || command === "inventory") {
    getUser(message.author.id, (user) => {
      getInventory(message.author.id, (rows) => {
        if (rows.length === 0) {
          return message.reply({
            embeds: [{
              title: `🎒 ${message.author.username}'s Inventory`,
              color: 0x95a5a6,
              description: `You have no items. Buy some at \`.market\`!`
            }]
          });
        }

        const fields = rows.map(row => {
          const item = MARKET_ITEMS[row.item_id];
          if (!item) return null;
          return {
            name: `${item.name}  ×${row.quantity}`,
            value: item.desc,
            inline: false
          };
        }).filter(Boolean);

        return message.reply({
          embeds: [{
            title: `🎒 ${message.author.username}'s Inventory`,
            color: 0x9b59b6,
            thumbnail: { url: message.author.displayAvatarURL({ dynamic: true }) },
            fields,
            footer: { text: 'Items activate automatically when conditions are met' }
          }]
        });
      });
    });
  }

  // ================= .use =================
  if (command === "use") {
    const itemId = args[0]?.toLowerCase();

    if (!itemId) {
      return message.reply({
        embeds: [{
          title: '🎒 Use an Item',
          color: 0x9b59b6,
          description: 'Choose an item to use:',
          fields: [
            { name: '🎰 free_spin', value: '`.use free_spin` — Instantly spin the slot machine for free', inline: false },
            { name: '⚗️ xp_potion', value: '`.use xp_potion` — Grants 500 XP instantly', inline: false },
            { name: '🛡️ insurance', value: 'Passive — activates automatically on your next loss', inline: false },
            { name: '🍀 lucky_charm', value: 'Passive — activates automatically on your next win', inline: false },
            { name: '📅 daily_boost', value: 'Passive — activates automatically on your next `.daily`', inline: false },
          ],
          footer: { text: 'Use .inv to check your inventory quantities' }
        }]
      });
    }

    const item = MARKET_ITEMS[itemId];
    if (!item) return message.reply(`❌ Unknown item \`${itemId}\`. Check \`.inv\` for your items.`);

    const PASSIVE_ITEMS = ['insurance', 'lucky_charm', 'daily_boost'];
    if (PASSIVE_ITEMS.includes(itemId)) {
      return message.reply({
        embeds: [{
          title: `${item.name} — Passive Item`,
          color: 0x3498db,
          description: `**${item.name}** activates **automatically** — no need to use it manually!\n\n${item.desc}`,
          footer: { text: 'It will trigger the next time conditions are met in-game.' }
        }]
      });
    }

    getUser(message.author.id, (user) => {
      hasItem(message.author.id, itemId, (has) => {
        if (!has) {
          return message.reply(`❌ You don't have **${item.name}** in your inventory. Buy one at \`.market\`!`);
        }

        if (itemId === 'free_spin') {
          consumeItem(message.author.id, 'free_spin');
          return runSlot(message, user, 1000, true);
        }

        if (itemId === 'xp_potion') {
          consumeItem(message.author.id, 'xp_potion');
          fetchGif(item.gif).then(gif => {
            addXP(user, 500, (xp, lv, old) => {
              onLevelUp(old, lv, message.author.id, message.channel, message.author.username);
              message.reply({
                embeds: [{
                  title: `${item.name} Used!`,
                  color: 0x9b59b6,
                  description: `⚗️ **500 XP** granted instantly!`,
                  fields: [
                    { name: '⚡ XP', value: `+500`, inline: true },
                    { name: '✨ Level', value: `${lv}`, inline: true }
                  ],
                  ...(gif ? { image: { url: gif } } : {})
                }]
              });
            });
          });
        }
      });
    });
  }

  // ================= .help =================
  if (command === "help") {
    message.reply({
      embeds: [{
        title: `🤖 Nova Bork — Commands`,
        color: 0x9b59b6,
        fields: [
          {
            name: '💰 Economy',
            value: [
              '`.cash` — Check your wallet & bank',
              '`.daily` — Claim daily coins',
              '`.work` — Earn coins (cooldown)',
              '`.dep <amount|all>` — Deposit to bank',
              '`.with <amount|all>` — Withdraw from bank',
              '`.transfer @user <amount>` — Send coins',
              '`.lb` — Top 10 richest players',
              '`.market` — Browse the item shop',
              '`.buy <item>` — Purchase an item',
              '`.use <item>` — Use an item from inventory',
              '`.inv` — View your inventory',
            ].join('\n'),
            inline: false
          },
          {
            name: '♠ Lucky 9 — `.bork <amount|all>`',
            value: [
              'Goal: get closest to **9**',
              '🎴 Hit for more cards | ✋ Stand to end',
              '🔥 Score 9 = x2 | 999 = x5 | Triple = x4',
              `Max bet: **500,000** ${findEmoji('diamondforanyicone')}`,
              '`.borkhelp` for full rules',
            ].join('\n'),
            inline: false
          },
          {
            name: '🃏 Blackjack — `.bj <amount|all>`',
            value: [
              'Goal: beat dealer, get close to **21**',
              'A = 11 or 1 | J/Q/K/10 = 10',
              '🎴 Hit to draw | ✋ Stand to let dealer play',
              '🃏 Natural Blackjack = x1.5 | 🌟 Five Card Charlie = x2',
              `Max bet: **500,000** ${findEmoji('diamondforanyicone')}`,
            ].join('\n'),
            inline: false
          }
        ],
        footer: { text: 'All commands use a . prefix' }
      }]
    });
  }

  // ================= .borkhelp =================
  if (command === "borkhelp") {
    message.reply({
      embeds: [{
        title: '♠ Lucky 9 — Rules',
        color: 0x9b59b6,
        fields: [
          { name: '🃏 Card Values', value: 'A=1 · 2–9=face · 10/J/Q/K=0\nScore = total % 10', inline: false },
          { name: '🌟 999 (three 9s)', value: 'x5 bet', inline: true },
          { name: `${findEmoji('diamondforanyicone')} Triple same card`, value: 'x4 bet', inline: true },
          { name: '🔥 Score 9', value: 'x2 bet', inline: true },
          { name: '🎉 Normal win', value: 'x1 bet', inline: true },
          { name: '🎮 How to play', value: '`.bork <amount>` → HIT or STAND', inline: false }
        ]
      }]
    });
  }

});

client.login(process.env.TOKEN);
