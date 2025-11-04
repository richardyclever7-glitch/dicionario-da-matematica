const express = require('express');
const fetch = require('node-fetch');
const fs = require('fs');
const cors = require('cors');
require('dotenv').config();

const app = express();
app.use(cors());
app.use(express.json());
app.use(express.static('.'));

const OPENAI_KEY = process.env.OPENAI_API_KEY || '';
if(!OPENAI_KEY){
  console.warn('Aviso: OPENAI_API_KEY não definido. O servidor chamará a API sem chave e falhará.');
}

// load system prompt
const systemPrompt = fs.existsSync('prompt.txt') ? fs.readFileSync('prompt.txt', 'utf8') : 'Você é o narrador do jogo Dicionário da Matemática.';

let questionStore = {}; // id -> { answer, raw }

// helper id
function makeId(){ return Date.now().toString(36) + Math.floor(Math.random()*10000).toString(36); }

app.get('/api/pergunta', async (req, res) => {
  const nivel = req.query.nivel || '1';
  const tema = req.query.tema || 'misturado';
  const userMsg = `GERE UMA PERGUNTA JSON para nível ${nivel} e tema ${tema}. Retorne SOMENTE JSON no formato especificado no prompt do sistema.`;
  try {
    const body = {
      model: 'gpt-5-mini',
      messages: [
        { role: 'system', content: systemPrompt },
        { role: 'user', content: userMsg }
      ],
      max_tokens: 400,
      temperature: 0.6
    };
    const r = await fetch('https://api.openai.com/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Authorization': 'Bearer ' + OPENAI_KEY,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify(body)
    });
    const data = await r.json();
    const text = data?.choices?.[0]?.message?.content || '';
    // try to extract JSON
    let jsonStr = text.trim();
    if(jsonStr.startsWith('```')) jsonStr = jsonStr.replace(/```(?:json)?\n?/g,'').replace(/```$/,'').trim();
    let obj;
    try {
      obj = JSON.parse(jsonStr);
    } catch(e){
      // fallback: try to find first { ... } in text
      const m = jsonStr.match(/\{[\s\S]*\}/);
      if(m) obj = JSON.parse(m[0]);
    }
    if(!obj) return res.status(500).json({ error: 'Modelo não retornou JSON válido', text });
    // assign id and store answer
    const id = makeId();
    obj.id = id;
    questionStore[id] = { answer: String(obj.answer).trim(), raw: obj };
    // remove answer field from returned object to avoid exposing it
    const toSend = Object.assign({}, obj);
    delete toSend.answer;
    res.json(toSend);
  } catch (err){
    console.error(err);
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/responder', async (req, res) => {
  const { id, answer } = req.body;
  if(!id || !questionStore[id]) return res.status(400).json({ correct:false, explanation: 'ID de pergunta inválido. Peça outra pergunta.' });
  const correctAnswer = questionStore[id].answer;
  // build a small prompt to validate
  const checkPrompt = `A pergunta (JSON) era: ${JSON.stringify(questionStore[id].raw)}. A resposta correta (campo answer) é: "${correctAnswer}". O jogador respondeu: "${answer}".
Responda apenas com JSON: {"correct": true|false, "explanation":"texto curto (2-4 linhas) explicando por que está certo ou errado"}.`;
  try {
    const body = {
      model: 'gpt-5-mini',
      messages: [
        { role: 'system', content: systemPrompt },
        { role: 'user', content: checkPrompt }
      ],
      max_tokens: 200,
      temperature: 0.2
    };
    const r = await fetch('https://api.openai.com/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Authorization': 'Bearer ' + OPENAI_KEY,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify(body)
    });
    const data = await r.json();
    const text = data?.choices?.[0]?.message?.content || '';
    let jsonStr = text.trim();
    if(jsonStr.startsWith('```')) jsonStr = jsonStr.replace(/```(?:json)?\n?/g,'').replace(/```$/,'').trim();
    let obj;
    try { obj = JSON.parse(jsonStr); } catch(e){
      const m = jsonStr.match(/\{[\s\S]*\}/);
      if(m) obj = JSON.parse(m[0]);
    }
    if(!obj) return res.status(500).json({ correct:false, explanation: 'Erro ao validar resposta (modelo não retornou JSON).' });
    // return obj as-is
    res.json(obj);
  } catch (err){
    console.error(err);
    res.status(500).json({ correct:false, explanation: 'Erro interno ao validar resposta.' });
  }
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => console.log('Servidor rodando em porta', PORT));
