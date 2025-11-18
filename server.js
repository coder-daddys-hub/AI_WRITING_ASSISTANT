// server.js
const express = require('express');
const bodyParser = require('body-parser');

const app = express();

app.use(bodyParser.json());

const MODEL = process.env.MODEL || 'llama3.1';
const OLLAMA_URL = process.env.OLLAMA_URL || 'http://127.0.0.1:11434/api/generate';

// util to call Ollama (adjust if your Ollama API differs)
async function callModel(prompt, max_tokens = 256) {
  const body = {
    model: MODEL,
    prompt: prompt,
    stream: false,
    max_tokens: max_tokens,
  };

  const res = await fetch(OLLAMA_URL, {
    method: 'POST',
    headers: {'Content-Type': 'application/json'},
    body: JSON.stringify(body),
  });
  if (!res.ok) {
    const text = await res.text();
    throw new Error('Model request failed: ' + res.status + ' ' + await res.text());
  }
  const json = await res.json();
  // this depends on how Ollama returns output - adjust if necessary
  // try to pull text from a few common shapes:
  if (json.text) return json.text;
  if (json.choices && json.choices[0] && json.choices[0].text) return json.choices[0].text;
  // fallback: stringify
  return JSON.stringify(json);
}

// Loads story bible files
const fs = require('fs');
const path = require('path');
function loadStoryBible() {
  const folder = path.join(__dirname, 'story_bible');
  const files = fs.readdirSync(folder);
  const data = {};
  for (const f of files) {
    const key = path.basename(f, path.extname(f));
    data[key] = fs.readFileSync(path.join(folder, f), 'utf8');
  }
  return data;
}

// Endpoints
app.get('/health', (req, res) => res.json({ok: true}));

app.post('/rewrite', async (req, res) => {
  try {
    const { text, style } = req.body;
    const bible = loadStoryBible();
    //const system = `You are the creative assistant for the book. Use the story bible below:\n\n${bible.characters || ''}\n\n${bible.rules || ''}\n\n${bible.styles || ''}\n\n`;
    const system = `Tu es l'assistant créatif pour l'écriture de mon livre. Utilise la bible d'histoire suivante:\n\n${bible.characters || ''}\n\n${bible.rules || ''}\n\n${bible.styles || ''}\n\n`;
    //const prompt = `${system}\nRewrite the following text in the style "${style}". Keep meaning and respond in the same language as the given text but improve flow, clarity and richness. Keep it within the world rules.\n\n---\n${text}\n---\nPlease return just the rewritten text.`;
    const prompt = `${system}\nRéécris le texte dans le style suivant "${style}". Conserve la signification mais améliore le flot, la clareté et la richesse. Conserve le texte dans les règles du monde.\n\n---\n${text}\n---\nS'il te plait ne retourne que le texte réécrit.`;
    const out = await callModel(prompt, 400);
    res.json({ result: out });
  } catch (e) { res.status(500).json({error: e.message}); }
});

app.post('/ideas', async (req, res) => {
  try {
    const { seed } = req.body;
    const bible = loadStoryBible();
    //const prompt = `${bible.characters || ''}\n${bible.rules || ''}\n\nGenerate 3 micro-scenes that fit the world and could follow: ${seed}`;
    const prompt = `${bible.characters || ''}\n${bible.rules || ''}\n\nGénère 3 micro-scènes qui correspondent au monde et pourrait suivre: ${seed}`;    
    const out = await callModel(prompt, 300);
    res.json({ result: out });
  } catch (e) { res.status(500).json({error: e.message}); }
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => console.log(`Story brain server running on http://localhost:${PORT}`));
