// Front-end logic: requests perguntas e envia respostas ao servidor
const API_BASE = ''; // deixamos em branco para o Render servir do mesmo host
let level = 1;
let levelHits = 0;
let totalCorrect = 0;
let currentQuestion = null;

const area = document.getElementById('area');
const choicesDiv = document.getElementById('choices');
const textAnswer = document.getElementById('textAnswer');
const submitText = document.getElementById('submitText');
const nextBtn = document.getElementById('nextBtn');
const resetBtn = document.getElementById('resetBtn');
const status = document.getElementById('status');
const levelSpan = document.getElementById('level');
const levelHitsSpan = document.getElementById('levelHits');
const totalCorrectSpan = document.getElementById('totalCorrect');
const progressBar = document.getElementById('progressBar');
const feedback = document.getElementById('feedback');

function updateUI(){
  levelSpan.textContent = level;
  levelHitsSpan.textContent = levelHits;
  totalCorrectSpan.textContent = totalCorrect;
  const pct = Math.min(100, Math.round((levelHits / 5) * 100));
  progressBar.style.width = pct + '%';
}

async function callApi(path, options){
  status.textContent = 'Carregando...';
  try {
    const resp = await fetch(path, options);
    const data = await resp.json();
    status.textContent = 'OK';
    return data;
  } catch (e){
    console.error(e);
    status.textContent = 'Erro';
    throw e;
  }
}

async function generateQuestion(){
  const theme = document.getElementById('themeSelect').value || 'misturado';
  const res = await callApi(`/api/pergunta?nivel=${level}&tema=${encodeURIComponent(theme)}`);
  if(!res) { area.textContent = 'Erro ao gerar pergunta.'; return; }
  currentQuestion = res;
  showQuestion(res);
}

function showQuestion(q){
  area.textContent = q.text || 'Questão inválida';
  choicesDiv.innerHTML = '';
  choicesDiv.style.display = 'none';
  textAnswer.value = '';
  if(q.type === 'mcq' && Array.isArray(q.choices)){
    choicesDiv.style.display = 'flex';
    q.choices.forEach(c => {
      const btn = document.createElement('button');
      btn.className = 'choice';
      btn.textContent = c;
      btn.onclick = async () => {
        disableAll(true);
        const letter = c.trim().slice(0,1);
        await submitAnswer({ id: q.id, answer: letter });
        disableAll(false);
      };
      choicesDiv.appendChild(btn);
    });
  } else {
    choicesDiv.style.display = 'none';
  }
  updateUI();
}

function disableAll(flag){
  nextBtn.disabled = flag;
  submitText.disabled = flag;
  const ch = document.querySelectorAll('.choice');
  ch.forEach(b => b.disabled = flag);
}

// enviar resposta
async function submitAnswer(payload){
  try {
    const res = await callApi('/api/responder', {
      method: 'POST',
      headers: {'Content-Type':'application/json'},
      body: JSON.stringify(payload)
    });
    handleResult(res);
  } catch (e) {
    area.textContent = 'Erro ao enviar resposta.';
  }
}

function handleResult(result){
  // result: { correct: bool, explanation: str }
  if(!result) return;
  feedback.textContent = result.explanation || '';
  if(result.correct){
    totalCorrect++;
    levelHits++;
    area.textContent = '✅ Correto!\n\n' + (result.explanation || '');
    if(levelHits >= 5 && level < 10){
      level++;
      levelHits = 0;
      area.textContent += `\n\n🎉 Subiu para o nível ${level}!`;
    } else if(levelHits >= 5 && level >= 10){
      area.textContent += '\n\nVocê completou 5 acertos no nível 10 — prepare-se para a Questão Lendária!';
    }
  } else {
    area.textContent = '❌ Errado.\n\n' + (result.explanation || '');
  }
  updateUI();
  // próxima pergunta automática (delay curto)
  setTimeout(() => {
    generateQuestion();
  }, 1500);
}

submitText.onclick = async () => {
  if(!currentQuestion) { area.textContent = 'Peça uma pergunta primeiro.'; return; }
  const ans = textAnswer.value.trim();
  if(!ans){ area.textContent = 'Digite algo.'; return; }
  disableAll(true);
  await submitAnswer({ id: currentQuestion.id, answer: ans });
  disableAll(false);
};

nextBtn.onclick = generateQuestion;
resetBtn.onclick = () => {
  level = 1; levelHits = 0; totalCorrect = 0; currentQuestion = null;
  updateUI();
  area.textContent = 'Jogo reiniciado. Clique em Nova Pergunta.';
  feedback.textContent = '';
};

updateUI();
