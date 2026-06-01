/**
 * 선생님 대시보드 테스트용 가상 학생 데이터 주입기 (기본 10명)
 *
 * ⚠️  테스트 전용 — 실제 수업 사용 전 이 파일을 삭제하거나
 *     teacher.html 의 <script src="seed-teacher.js"></script> 태그를 제거하세요.
 *
 * 사용법 (두 가지 중 하나 선택):
 *   A. teacher.html 브라우저 콘솔(F12)에 이 파일 전체 내용 붙여넣기
 *   B. teacher.html <body> 마지막 줄 바로 위에 아래 줄 추가 후 새로고침:
 *        <script src="seed-teacher.js"></script>
 */
(function seedTeacherData(count) {
  count = Math.min(Math.max(parseInt(count) || 10, 1), 20);

  const LS_KEY     = 'quiz_leaderboard_v1';
  const CATEGORIES = ['한국사', '과학', '지리', '일반상식'];
  const TOTALS     = { '한국사': 10, '과학': 10, '지리': 10, '일반상식': 10 };

  const NICKNAMES = [
    '김민준', '이서연', '박지후', '최수아', '정하은',
    '윤도윤', '장서준', '임지유', '한예은', '오시우',
    '신아린', '류채원', '권민서', '나지안', '백현우',
    '송다연', '전이준', '조하린', '황유진', '문서아',
  ];

  function rInt(lo, hi) {
    return Math.floor(Math.random() * (hi - lo + 1)) + lo;
  }

  function rDate(maxDaysAgo) {
    const d = new Date();
    d.setDate(d.getDate() - rInt(0, maxDaysAgo));
    return d.toISOString().slice(0, 10);
  }

  function shuffle(arr) {
    const a = [...arr];
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  }

  const existing = JSON.parse(localStorage.getItem(LS_KEY) || '[]');
  const names    = shuffle(NICKNAMES).slice(0, count);
  const newRecs  = [];

  names.forEach(nick => {
    /* 1~4개 카테고리 랜덤 선택 */
    const cats = shuffle(CATEGORIES).slice(0, rInt(1, 4));
    cats.forEach(cat => {
      const total = TOTALS[cat];
      const pct   = rInt(30, 100);
      const score = Math.round(total * pct / 100);

      newRecs.push({
        nickname: nick,
        score,
        total,
        pct: Math.round((score / total) * 100),
        category: cat,
        date: rDate(30),
      });

      /* 약 35% 확률로 같은 카테고리 재응시 (성장 추이 테스트용) */
      if (Math.random() < 0.35) {
        const pct2   = Math.min(100, pct + rInt(-10, 20));
        const score2 = Math.round(total * pct2 / 100);
        newRecs.push({
          nickname: nick,
          score: score2,
          total,
          pct: Math.round((score2 / total) * 100),
          category: cat,
          date: rDate(7),
        });
      }
    });
  });

  /* 기존 데이터와 병합 → pct 내림차순 → date 최신순 → 상위 50개 보존 */
  const merged = [...existing, ...newRecs]
    .sort((a, b) => b.pct - a.pct || (b.date || '').localeCompare(a.date || ''))
    .slice(0, 50);

  localStorage.setItem(LS_KEY, JSON.stringify(merged));
  console.log(`[seed-teacher] 시드 완료: ${newRecs.length}건 추가 / 총 ${merged.length}건 저장`);

  /* teacher.html이 이미 열려 있으면 자동 새로고침 */
  if (typeof loadData === 'function') loadData();
})(10);
