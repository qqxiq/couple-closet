const express = require('express');
const path = require('path');
const fs = require('fs');
const { v4: uuidv4 } = require('uuid');

const app = express();
const PORT = process.env.PORT || 3000;
const DATA_FILE = path.join(__dirname, 'data.json');

// 数据文件
function readData() {
  if (!fs.existsSync(DATA_FILE)) {
    writeData({ clothes: [], outfits: [], ratings: [], cloth_ratings: [] });
  }
  return JSON.parse(fs.readFileSync(DATA_FILE, 'utf-8'));
}
function writeData(data) {
  fs.writeFileSync(DATA_FILE, JSON.stringify(data, null, 2));
}

app.use(express.json({ limit: '50mb' }));
app.use(express.static(path.join(__dirname, 'public')));

// Ping
app.get('/api/ping', (req, res) => res.json({ ok: true }));

// ========== 衣物 API ==========

app.get('/api/clothes', (req, res) => {
  const { category, owner } = req.query;
  let clothes = readData().clothes;
  if (owner) clothes = clothes.filter(c => c.owner === owner);
  if (category) clothes = clothes.filter(c => c.category === category);
  clothes.sort((a, b) => (b.created_at || '').localeCompare(a.created_at || ''));
  res.json(clothes);
});

app.post('/api/clothes', (req, res) => {
  const { name, category, note, owner, image } = req.body;
  if (!name || !category || !image) {
    return res.status(400).json({ error: '缺少必填字段' });
  }
  const data = readData();
  const cloth = {
    id: uuidv4(),
    name,
    category,
    image,
    note: note || '',
    owner: owner || 'me',
    created_at: new Date().toISOString().slice(0, 19)
  };
  data.clothes.push(cloth);
  writeData(data);
  res.json(cloth);
});

app.delete('/api/clothes/:id', (req, res) => {
  const data = readData();
  const idx = data.clothes.findIndex(c => c.id === req.params.id);
  if (idx === -1) return res.status(404).json({ error: '未找到' });
  data.clothes.splice(idx, 1);
  writeData(data);
  res.json({ success: true });
});

// ========== 搭配 API ==========

app.get('/api/outfits', (req, res) => {
  const data = readData();
  const outfits = data.outfits.map(o => {
    const items = (o.items || []).map(id => {
      const cloth = data.clothes.find(c => c.id === id);
      return cloth || { id, name: '已删除', image: '', category: '' };
    });
    const ratings = data.ratings.filter(r => r.outfit_id === o.id);
    const avg_score = ratings.length > 0 
      ? Math.round(ratings.reduce((s, r) => s + r.score, 0) / ratings.length * 10) / 10 
      : null;
    return { ...o, items, rating_details: ratings, avg_score, rating_count: ratings.length };
  });
  outfits.sort((a, b) => (b.created_at || '').localeCompare(a.created_at || ''));
  res.json(outfits);
});

app.post('/api/outfits', (req, res) => {
  const { name, items, note } = req.body;
  if (!name || !items || !Array.isArray(items) || items.length === 0) {
    return res.status(400).json({ error: '缺少必填字段' });
  }
  const data = readData();
  const outfit = {
    id: uuidv4(),
    name,
    items,
    note: note || '',
    created_at: new Date().toISOString().slice(0, 19)
  };
  data.outfits.push(outfit);
  writeData(data);
  res.json(outfit);
});

app.delete('/api/outfits/:id', (req, res) => {
  const data = readData();
  data.outfits = data.outfits.filter(o => o.id !== req.params.id);
  data.ratings = data.ratings.filter(r => r.outfit_id !== req.params.id);
  writeData(data);
  res.json({ success: true });
});

// ========== 评分 API ==========

app.post('/api/ratings', (req, res) => {
  const { outfit_id, rater, score, comment } = req.body;
  if (!outfit_id || !rater || score === undefined) {
    return res.status(400).json({ error: '缺少必填字段' });
  }
  const data = readData();
  const idx = data.ratings.findIndex(r => r.outfit_id === outfit_id && r.rater === rater);
  if (idx >= 0) {
    data.ratings[idx].score = score;
    data.ratings[idx].comment = comment || '';
    data.ratings[idx].created_at = new Date().toISOString().slice(0, 19);
  } else {
    data.ratings.push({
      id: uuidv4(),
      outfit_id,
      rater,
      score,
      comment: comment || '',
      created_at: new Date().toISOString().slice(0, 19)
    });
  }
  writeData(data);
  const ratings = data.ratings.filter(r => r.outfit_id === outfit_id);
  res.json({
    success: true,
    avg_score: ratings.length > 0 ? Math.round(ratings.reduce((s, r) => s + r.score, 0) / ratings.length * 10) / 10 : null,
    rating_count: ratings.length
  });
});

// ========== 衣物评分 API ==========

app.get('/api/cloth-ratings/:cloth_id', (req, res) => {
  const data = readData();
  const ratings = (data.cloth_ratings || []).filter(r => r.cloth_id === req.params.cloth_id);
  res.json(ratings);
});

app.post('/api/cloth-ratings', (req, res) => {
  const { cloth_id, rater, score, comment } = req.body;
  if (!cloth_id || !rater || score === undefined || score === null) {
    return res.status(400).json({ error: '缺少必填字段' });
  }
  const data = readData();
  if (!data.cloth_ratings) data.cloth_ratings = [];
  const idx = data.cloth_ratings.findIndex(r => r.cloth_id === cloth_id && r.rater === rater);
  if (idx >= 0) {
    data.cloth_ratings[idx].score = score;
    data.cloth_ratings[idx].comment = comment || '';
    data.cloth_ratings[idx].created_at = new Date().toISOString().slice(0, 19);
  } else {
    data.cloth_ratings.push({
      id: uuidv4(),
      cloth_id,
      rater,
      score,
      comment: comment || '',
      created_at: new Date().toISOString().slice(0, 19)
    });
  }
  writeData(data);
  const ratings = data.cloth_ratings.filter(r => r.cloth_id === cloth_id);
  res.json({
    success: true,
    avg_score: ratings.length > 0 ? Math.round(ratings.reduce((s, r) => s + r.score, 0) / ratings.length * 10) / 10 : null,
    rating_count: ratings.length
  });
});

app.listen(PORT, () => {
  console.log(`情侣电子衣柜已启动: http://localhost:${PORT}`);
});
