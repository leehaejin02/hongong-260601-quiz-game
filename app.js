/* ===================================================
   상수
   =================================================== */
const DATA_FILES = {
  한국사:   '한국사',
  과학:     '과학',
  지리:     '지리',
  일반상식: '일반상식',
};

const CAT_ICONS = {
  한국사:   '🏛️',
  과학:     '🔬',
  지리:     '🌍',
  일반상식: '💡',
};

const SCORE_MESSAGES = [
  { min: 90, msg: '완벽해요! 상식왕 등극! 👑' },
  { min: 70, msg: '훌륭해요! 꽤 박식하시네요! 😊' },
  { min: 50, msg: '절반 성공! 조금만 더 공부해봐요! 📚' },
  { min:  0, msg: '아직 갈 길이 멀어요. 다시 도전! 💪' },
];

const OPTION_LABELS = ['①', '②', '③', '④'];
const LS_KEY = 'quiz_leaderboard_v1';

/* ===================================================
   상태
   =================================================== */
let state = {
  category:        null,
  questions:       [],
  current:         0,
  score:           0,
  userAnswers:     [],
  answered:        false,
  isFullChallenge: false,
  categoryScores:  {},   // { 한국사: { score, total }, ... }
};

/* ===================================================
   유틸리티
   =================================================== */
function shuffle(arr) {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

// 보기 순서를 섞고 정답 인덱스를 업데이트
function prepareQuestion(q) {
  const pairs   = q.options.map((text, i) => ({ text, isCorrect: i === q.answer }));
  const shuffled = shuffle(pairs);
  return {
    ...q,
    options: shuffled.map(p => p.text),
    answer:  shuffled.findIndex(p => p.isCorrect),
  };
}

function calcPct(score, total) {
  return Math.round((score / total) * 100);
}

function getScoreMsg(pct) {
  return SCORE_MESSAGES.find(m => pct >= m.min).msg;
}

function escapeHtml(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

/* ===================================================
   애니메이션 — 숫자 카운트업
   =================================================== */
function countUp(el, from, to, duration, suffix = '') {
  const start = performance.now();
  function tick(now) {
    const t    = Math.min((now - start) / duration, 1);
    const ease = 1 - Math.pow(1 - t, 3); // cubic ease-out
    el.textContent = Math.round(from + (to - from) * ease) + suffix;
    if (t < 1) requestAnimationFrame(tick);
  }
  requestAnimationFrame(tick);
}

/* ===================================================
   화면 전환
   =================================================== */
const screens = {
  home:        document.getElementById('screen-home'),
  quiz:        document.getElementById('screen-quiz'),
  result:      document.getElementById('screen-result'),
  leaderboard: document.getElementById('screen-leaderboard'),
};

function showScreen(name) {
  Object.values(screens).forEach(s => s.classList.remove('active'));
  screens[name].classList.add('active');
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

/* ===================================================
   데이터 로드 (QUIZ_DATA 전역 변수 사용 — 서버 불필요)
   =================================================== */
function loadQuestions(category) {
  const raw = QUIZ_DATA[category];
  if (!raw) throw new Error(`카테고리를 찾을 수 없습니다: ${category}`);
  return Promise.resolve(shuffle(raw).map(prepareQuestion));
}

function loadAllQuestions() {
  const all = Object.keys(QUIZ_DATA).flatMap(cat =>
    QUIZ_DATA[cat].map(q => ({ ...q, _category: cat }))
  );
  return Promise.resolve(shuffle(all).map(prepareQuestion));
}

/* ===================================================
   문제 렌더링
   =================================================== */
function renderQuestion() {
  const q     = state.questions[state.current];
  const total = state.questions.length;
  const num   = state.current + 1;
  state.answered = false;

  // 상단 정보
  document.getElementById('progress-text').textContent = `${num} / ${total}`;
  document.getElementById('category-badge').textContent = state.isFullChallenge
    ? `${CAT_ICONS[q._category] || ''} ${q._category}`
    : state.category;
  document.getElementById('progress-fill').style.width = `${(state.current / total) * 100}%`;

  // 문제 카드 애니메이션 초기화
  const card = document.getElementById('question-card');
  card.classList.remove('anim-correct', 'anim-wrong');
  void card.offsetWidth; // reflow

  // 문제 텍스트
  document.getElementById('question-num').textContent  = `문제 ${num}`;
  document.getElementById('question-text').textContent = q.question;

  // 보기 버튼 생성
  const box = document.getElementById('options-box');
  box.innerHTML = '';
  q.options.forEach((opt, i) => {
    const btn = document.createElement('button');
    btn.className = 'option-btn';
    btn.innerHTML = `<span class="opt-num">${OPTION_LABELS[i]}</span><span>${escapeHtml(opt)}</span>`;
    btn.addEventListener('click', () => selectAnswer(i));
    box.appendChild(btn);
  });

  // 피드백 숨김 / 다음 버튼 텍스트
  document.getElementById('feedback-box').classList.add('hidden');
  document.getElementById('btn-next').textContent = num < total ? '다음 문제 →' : '결과 보기 →';
}

/* ===================================================
   정답 선택
   =================================================== */
function selectAnswer(selectedIdx) {
  if (state.answered) return;
  state.answered = true;

  const q         = state.questions[state.current];
  const isCorrect = selectedIdx === q.answer;

  if (isCorrect) state.score++;
  state.userAnswers[state.current] = selectedIdx;

  // 전체 도전 카테고리별 점수 집계
  if (state.isFullChallenge && q._category) {
    const cs = state.categoryScores;
    if (!cs[q._category]) cs[q._category] = { score: 0, total: 0 };
    cs[q._category].total++;
    if (isCorrect) cs[q._category].score++;
  }

  // 보기 버튼 색상
  document.querySelectorAll('.option-btn').forEach((btn, i) => {
    btn.disabled = true;
    if (i === q.answer)         btn.classList.add('correct');
    else if (i === selectedIdx) btn.classList.add('wrong');
  });

  // 문제 카드 테두리 펄스
  const card = document.getElementById('question-card');
  void card.offsetWidth;
  card.classList.add(isCorrect ? 'anim-correct' : 'anim-wrong');

  // 진행 바 전진
  document.getElementById('progress-fill').style.width =
    `${((state.current + 1) / state.questions.length) * 100}%`;

  // 피드백 텍스트
  const label = document.getElementById('feedback-label');
  if (isCorrect) {
    label.textContent = '✅ 정답입니다!';
    label.className   = 'feedback-label is-correct';
  } else {
    label.textContent = `❌ 오답입니다! 정답: ${q.options[q.answer]}`;
    label.className   = 'feedback-label is-wrong';
  }

  document.getElementById('explanation-text').textContent = q.explanation;
  document.getElementById('feedback-box').classList.remove('hidden');
}

/* ===================================================
   다음 문제
   =================================================== */
function nextQuestion() {
  state.current++;
  if (state.current < state.questions.length) {
    renderQuestion();
  } else {
    showResult();
  }
}

/* ===================================================
   결과 화면
   =================================================== */
function showResult() {
  showScreen('result');

  const total   = state.questions.length;
  const pct     = calcPct(state.score, total);

  // 헤더
  document.getElementById('result-category-name').textContent =
    state.isFullChallenge ? '⚡ 전체 도전 (40문제)' : `📂 ${state.category}`;

  // 점수 카운트업 애니메이션
  document.getElementById('score-total').textContent = total;
  countUp(document.getElementById('score-num'), 0, state.score, 900);
  countUp(document.getElementById('score-percent'), 0, pct, 1000, '%');

  document.getElementById('score-msg').textContent = getScoreMsg(pct);

  // 닉네임 섹션 초기화
  document.getElementById('nickname-input').value = '';
  const saveMsg = document.getElementById('save-msg');
  saveMsg.classList.add('hidden');
  saveMsg.textContent = '';
  document.getElementById('btn-save-score').disabled = false;

  // 카테고리별 성적 (전체 도전만)
  const breakdown = document.getElementById('category-breakdown');
  if (state.isFullChallenge && Object.keys(state.categoryScores).length > 0) {
    breakdown.classList.remove('hidden');
    renderBreakdown();
  } else {
    breakdown.classList.add('hidden');
  }

  // 문제별 요약
  const list = document.getElementById('summary-list');
  list.innerHTML = '';
  state.questions.forEach((q, i) => {
    const isOk = state.userAnswers[i] === q.answer;
    const li   = document.createElement('li');
    li.className = 'summary-item';
    const catIcon = state.isFullChallenge && q._category
      ? `<span class="summary-cat-icon">${CAT_ICONS[q._category] || ''}</span>`
      : '';
    li.innerHTML = `
      <span class="summary-badge ${isOk ? 'ok' : 'fail'}">${isOk ? '✓' : '✗'}</span>
      <div class="summary-content">
        <span class="summary-q">${catIcon}Q${i + 1}. ${escapeHtml(q.question)}</span>
        ${!isOk ? `<span class="summary-ans">정답: ${escapeHtml(q.options[q.answer])}</span>` : ''}
      </div>
    `;
    list.appendChild(li);
  });
}

function renderBreakdown() {
  const grid = document.getElementById('breakdown-grid');
  grid.innerHTML = '';
  // 카테고리 원래 순서대로 표시
  Object.keys(DATA_FILES).forEach(cat => {
    const data = state.categoryScores[cat];
    if (!data) return;
    const p = calcPct(data.score, data.total);
    const div = document.createElement('div');
    div.className = 'breakdown-item';
    div.innerHTML = `
      <span class="breakdown-icon">${CAT_ICONS[cat] || '📝'}</span>
      <span class="breakdown-cat">${escapeHtml(cat)}</span>
      <span class="breakdown-score">${data.score} / ${data.total}</span>
      <span class="breakdown-pct">${p}%</span>
    `;
    grid.appendChild(div);
  });
}

/* ===================================================
   리더보드 (localStorage)
   =================================================== */
function loadLeaderboard() {
  try {
    return JSON.parse(localStorage.getItem(LS_KEY)) || [];
  } catch {
    return [];
  }
}

function saveLeaderboard(entries) {
  try {
    localStorage.setItem(LS_KEY, JSON.stringify(entries));
  } catch {
    // localStorage 사용 불가 환경
  }
}

function addScore(nickname) {
  const total   = state.questions.length;
  const pct     = calcPct(state.score, total);
  const entry   = {
    nickname,
    score:    state.score,
    total,
    pct,
    category: state.isFullChallenge ? '전체 도전' : state.category,
    date:     new Date().toISOString(),
  };
  const entries = loadLeaderboard();
  entries.push(entry);
  // 정렬: 퍼센트 내림차순 → 날짜 최신순
  entries.sort((a, b) =>
    b.pct !== a.pct
      ? b.pct - a.pct
      : new Date(b.date) - new Date(a.date)
  );
  saveLeaderboard(entries.slice(0, 50));
}

function renderLeaderboard() {
  const entries = loadLeaderboard().slice(0, 10);
  const list    = document.getElementById('lb-list');
  const empty   = document.getElementById('lb-empty');
  list.innerHTML = '';

  if (entries.length === 0) {
    empty.classList.remove('hidden');
    return;
  }
  empty.classList.add('hidden');

  const rankEmoji = ['🥇', '🥈', '🥉'];
  const rankClass = ['gold', 'silver', 'bronze'];

  entries.forEach((entry, i) => {
    const li      = document.createElement('li');
    li.className  = 'lb-item';
    const rClass  = i < 3 ? rankClass[i] : '';
    const rLabel  = i < 3 ? rankEmoji[i] : String(i + 1);
    const d       = new Date(entry.date);
    const dateStr = `${(d.getMonth() + 1).toString().padStart(2, '0')}.${d.getDate().toString().padStart(2, '0')}`;
    li.innerHTML  = `
      <span class="lb-rank ${rClass}">${rLabel}</span>
      <div class="lb-info">
        <div class="lb-row1">
          <span class="lb-nickname">${escapeHtml(entry.nickname)}</span>
          <span class="lb-score-pct">${entry.score}/${entry.total} · ${entry.pct}%</span>
        </div>
        <div class="lb-row2">
          <span class="lb-category">${escapeHtml(entry.category)}</span>
          <span class="lb-date">${dateStr}</span>
        </div>
      </div>
    `;
    list.appendChild(li);
  });
}

/* ===================================================
   게임 시작 헬퍼
   =================================================== */
function startGame(questions, category, isFullChallenge) {
  state.category        = category;
  state.isFullChallenge = isFullChallenge;
  state.categoryScores  = {};
  state.questions       = questions;
  state.current         = 0;
  state.score           = 0;
  state.userAnswers     = [];
  showScreen('quiz');
  renderQuestion();
}

/* ===================================================
   이벤트 바인딩
   =================================================== */

// 카테고리 버튼
document.querySelectorAll('.category-btn').forEach(btn => {
  btn.addEventListener('click', async () => {
    try {
      const cat = btn.dataset.category;
      const qs  = await loadQuestions(cat);
      startGame(qs, cat, false);
    } catch {
      alert('문제를 불러오지 못했습니다. 페이지를 새로고침 해주세요.');
    }
  });
});

// 전체 도전
document.getElementById('btn-full-challenge').addEventListener('click', async () => {
  try {
    const qs = await loadAllQuestions();
    startGame(qs, '전체 도전', true);
  } catch {
    alert('문제를 불러오지 못했습니다. 페이지를 새로고침 해주세요.');
  }
});

// 리더보드 열기
document.getElementById('btn-show-lb').addEventListener('click', () => {
  renderLeaderboard();
  showScreen('leaderboard');
});

// 리더보드 뒤로
document.getElementById('btn-lb-back').addEventListener('click', () => showScreen('home'));

// 리더보드 초기화
document.getElementById('btn-lb-clear').addEventListener('click', () => {
  if (confirm('리더보드를 초기화하시겠어요?')) {
    localStorage.removeItem(LS_KEY);
    renderLeaderboard();
  }
});

// 퀴즈 종료
document.getElementById('btn-quit').addEventListener('click', () => {
  if (confirm('퀴즈를 그만하시겠어요?')) showScreen('home');
});

// 다음 문제
document.getElementById('btn-next').addEventListener('click', nextQuestion);

// 점수 저장
document.getElementById('btn-save-score').addEventListener('click', () => {
  const input    = document.getElementById('nickname-input');
  const saveMsg  = document.getElementById('save-msg');
  const nickname = input.value.trim();

  if (!nickname) {
    saveMsg.textContent = '닉네임을 입력해주세요.';
    saveMsg.className   = 'save-msg error';
    saveMsg.classList.remove('hidden');
    input.focus();
    return;
  }

  addScore(nickname);
  saveMsg.textContent = '🎉 등록 완료! 리더보드에서 확인하세요.';
  saveMsg.className   = 'save-msg success';
  saveMsg.classList.remove('hidden');
  document.getElementById('btn-save-score').disabled = true;
});

// 닉네임 입력 중 엔터키
document.getElementById('nickname-input').addEventListener('keydown', e => {
  if (e.key === 'Enter') document.getElementById('btn-save-score').click();
});

// 다시 풀기
document.getElementById('btn-retry').addEventListener('click', async () => {
  try {
    const qs = state.isFullChallenge
      ? await loadAllQuestions()
      : await loadQuestions(state.category);
    startGame(qs, state.category, state.isFullChallenge);
  } catch {
    alert('문제를 불러오지 못했습니다.');
  }
});

// 다른 카테고리
document.getElementById('btn-home').addEventListener('click', () => showScreen('home'));
