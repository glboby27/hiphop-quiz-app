const QUIZ_FILES = [
    'hiphop_quiz_1_2_basic.json',
    'hiphop_quiz_3_b_popping.json',
    'hiphop_quiz_3_c_locking.json',
    'hiphop_quiz_3_d.house.json',
    'hiphop_quiz_3_e_hiphop.json',
    'hiphop_quiz_3_e_waacking.json',
    'hiphop_quiz_4_warmup.json',
    'hiphop_quiz_5_rythm.json',
    'hiphop_quiz_8_teaching.json',
    'hiphop_quiz_10_recovery.json',
    'hiphop_quiz_11_leadership.json',
    'hiphop_quiz_20_regulation.json',
    'hiphop_quiz_21_international.json'
];

// 브레이킹은 과목에서 빠졌다. hiphop_quiz_3_a_breaking.json은 위 목록에서 뺐고,
// 다른 파일에 섞여 있는 브레이킹 문제는 여기서 거른다.
const EXCLUDED_IDS = new Set([1003, 1004, 1006, 1007, 5003]);

const SETTINGS_KEY = 'hiphopQuizAppSettings';
const SETTINGS_VERSION = 2;
const PROGRESS_KEY = 'hiphopQuizAppProgress';
const RECENT_LIMIT = 40; // 최근에 나온 이만큼은 되도록 다시 내지 않는다
const READING_SPEED = 8; // 초당 글자 수. 긴 답은 이 속도에 맞춰 더 오래 보여준다
const STYLE_CATEGORY = '힙합댄스의 주요 스타일';

// 분야별 [슬리브 색, 라벨 색]. 주요 스타일은 subcategory로 나눈다.
// 슬리브와 라벨 위에는 검은 글자가 올라가므로 밝은 색만 쓴다.
const HOME_SLEEVE = ['#63b7e6', '#e8452c'];
const SLEEVES = {
    '힙합댄스의 기초와 역사': ['#f3bd2b', '#63b7e6'],
    '팝핑': ['#58a9e0', '#f3bd2b'],
    '락킹': ['#f49ab6', '#ee6a3a'],
    '하우스': ['#4fb588', '#f49ab6'],
    '힙합': ['#cfd34e', '#ee6a3a'],
    '와킹': ['#c9a2dc', '#f3bd2b'],
    '준비운동 및 스트레칭': ['#f7a65a', '#8fd0c4'],
    '음악과 리듬': ['#8fd0c4', '#ee6a3a'],
    '지도 방법': ['#d3b48a', '#63b7e6'],
    '부상 관리 및 회복': ['#f2c9b8', '#4fb588'],
    '지도자의 리더십': ['#a9b8d8', '#f3bd2b'],
    '전국체전/일반 힙합 경기 규정': ['#b9c4bd', '#ee6a3a'],
    '힙합인터내셔널': ['#45b5b8', '#f3bd2b']
};

// 톤암 각도: 거치대 / 판 바깥쪽 / 라벨 바로 앞
const ARM_REST = -4;
const ARM_START = 6;
const ARM_END = 30;

const SCROLL_INTERVALS = { slow: 50, normal: 25, fast: 12 };

const $ = (id) => document.getElementById(id);

function groupOf(question) {
    return question.category === STYLE_CATEGORY
        ? question.subcategory
        : question.category || '기타';
}

function applySleeve(element, [sleeve, label]) {
    element.style.setProperty('--sleeve', sleeve);
    element.style.setProperty('--label', label);
}

function shuffle(array) {
    const result = [...array];
    for (let i = result.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [result[i], result[j]] = [result[j], result[i]];
    }
    return result;
}

// 카테고리를 돌아가며 한 문제씩 뽑아 한쪽으로 쏠리지 않게 한다.
function selectBalancedQuestions(questions, count) {
    const byCategory = new Map();
    for (const q of shuffle(questions)) {
        if (!byCategory.has(q.category)) byCategory.set(q.category, []);
        byCategory.get(q.category).push(q);
    }
    const piles = [...byCategory.values()];
    const selected = [];
    for (let round = 0; selected.length < count && piles.some(p => p.length > round); round++) {
        for (const pile of piles) {
            if (round < pile.length && selected.length < count) selected.push(pile[round]);
        }
    }
    return shuffle(selected);
}

// 최근에 나온 문제는 새 문제가 모자랄 때만 쓴다.
function selectQuestions(questions, count, recentIds) {
    const recent = new Set(recentIds);
    const fresh = selectBalancedQuestions(questions.filter(q => !recent.has(q.id)), count);
    const rest = selectBalancedQuestions(questions.filter(q => recent.has(q.id)), count - fresh.length);
    return shuffle([...fresh, ...rest]);
}

function readStorage(key) {
    try {
        return JSON.parse(localStorage.getItem(key));
    } catch (error) {
        console.warn(`Failed to read ${key}:`, error);
        return null;
    }
}

function writeStorage(key, value) {
    try {
        localStorage.setItem(key, JSON.stringify(value));
    } catch (error) {
        console.warn(`Failed to write ${key}:`, error);
    }
}

class HipHopQuizApp {
    constructor() {
        this.quizData = [];
        this.questions = [];
        this.grades = [];        // 문제별 'known' | 'unknown' | 'none'(건너뜀, 시간 초과)
        this.excludedGroups = new Set();
        this.index = 0;
        this.phase = 'question'; // 'question'(A면) | 'answer'(B면)
        this.limit = 0;          // 현재 면의 제한 시간. 0이면 직접 넘긴다.
        this.timeLeft = 0;
        this.paused = false;
        this.clock = null;
        this.scrollTimer = null;
        this.lastScrollPosition = 0;

        const progress = readStorage(PROGRESS_KEY) || {};
        this.unknownIds = new Set(progress.unknown || []);
        this.recentIds = progress.recent || [];

        this.loadSettings();
        this.bindEvents();
        this.showStart();
        this.loadQuizData();
    }

    async loadQuizData() {
        const files = await Promise.all(QUIZ_FILES.map(async (file) => {
            try {
                const response = await fetch(file);
                if (!response.ok) throw new Error(`HTTP ${response.status}`);
                return await response.json();
            } catch (error) {
                console.warn(`Failed to load ${file}:`, error);
                return [];
            }
        }));
        this.quizData = files.flat()
            .filter(q => !EXCLUDED_IDS.has(q.id) && q.question.trim() && q.answer.trim());
        const empty = this.quizData.length === 0;
        $('load-error').hidden = !empty;
        $('view-all-btn').disabled = empty;
        this.renderGroupList();
        this.updateStart();
    }

    bindEvents() {
        $('settings').addEventListener('submit', (e) => {
            e.preventDefault();
            this.startQuiz();
        });
        $('settings').addEventListener('change', () => {
            this.saveSettings();
            this.updateStart();
        });
        $('review-btn').addEventListener('click', () => this.startReview());
        $('groups-btn').addEventListener('click', () => $('groups-dialog').showModal());
        $('group-list').addEventListener('change', () => this.updateGroups());
        $('groups-toggle').addEventListener('click', () => {
            const checked = this.excludedGroups.size > 0;
            $('group-list').querySelectorAll('input').forEach(input => { input.checked = checked; });
            this.updateGroups();
        });
        // 하나도 고르지 않고 닫으면 전체로 되돌린다
        $('groups-dialog').addEventListener('close', () => {
            if ($('group-list').querySelector('input:checked')) return;
            $('group-list').querySelectorAll('input').forEach(input => { input.checked = true; });
            this.updateGroups();
        });
        $('view-all-btn').addEventListener('click', () => this.showAllQuestions());

        $('next-btn').addEventListener('click', () => this.showAnswer());
        $('skip-btn').addEventListener('click', () => this.grade('none'));
        $('known-btn').addEventListener('click', () => this.grade('known'));
        $('unknown-btn').addEventListener('click', () => this.grade('unknown'));
        $('pause-btn').addEventListener('click', () => this.togglePause());
        $('quit-btn').addEventListener('click', () => this.confirmQuit());
        $('quit-dialog').addEventListener('close', () => {
            if ($('quit-dialog').returnValue === 'quit') this.showStart();
            else this.setPaused(this.pausedBeforeQuit);
        });

        $('retry-wrong-btn').addEventListener('click', () =>
            this.beginQuiz(shuffle(this.questions.filter((q, i) => this.grades[i] === 'unknown'))));
        $('retry-btn').addEventListener('click', () => this.startQuiz());
        $('home-btn').addEventListener('click', () => this.showStart());
        $('home-from-all-btn').addEventListener('click', () => this.showStart());

        $('auto-scroll-toggle').addEventListener('change', () => this.updateAutoScroll());
        $('scroll-speed').addEventListener('change', () => this.updateAutoScroll());

        document.addEventListener('keydown', (e) => {
            if (document.body.dataset.screen !== 'quiz') return;
            if (document.querySelector('dialog[open]')) return;
            if (e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
            if (e.code === 'Space' && !e.target.closest('button')) {
                e.preventDefault();
                if (this.phase === 'question') this.showAnswer();
            } else if (e.code === 'ArrowLeft' && this.phase === 'answer') {
                this.grade('unknown');
            } else if (e.code === 'ArrowRight' && this.phase === 'answer') {
                this.grade('known');
            } else if (e.code === 'KeyP') {
                this.togglePause();
            }
        });
    }

    // ---- 설정 ----

    readSettings() {
        const form = new FormData($('settings'));
        return {
            version: SETTINGS_VERSION,
            excludedGroups: [...this.excludedGroups],
            questionCount: Number(form.get('questionCount')),
            timeLimit: Number(form.get('timeLimit')),
            autoNext: form.get('autoNext'),
            priorityLevel: form.get('priorityLevel'),
            scrollSpeed: $('scroll-speed').value,
            autoScroll: $('auto-scroll-toggle').checked
        };
    }

    saveSettings() {
        writeStorage(SETTINGS_KEY, this.readSettings());
    }

    loadSettings() {
        const saved = readStorage(SETTINGS_KEY);
        if (!saved) return;
        // 예전 기본값(20문제, 5초, 5초)을 그대로 쓰던 사람은 새 기본값으로 옮긴다
        const untouched = saved.version !== SETTINGS_VERSION && saved.questionCount === 20
            && saved.timeLimit === 5 && String(saved.autoNext) === '5';
        const names = untouched
            ? ['priorityLevel']
            : ['questionCount', 'timeLimit', 'autoNext', 'priorityLevel'];
        for (const name of names) {
            const input = document.querySelector(`input[name="${name}"][value="${saved[name]}"]`);
            if (input) input.checked = true;
        }
        if (Array.isArray(saved.excludedGroups)) this.excludedGroups = new Set(saved.excludedGroups);
        if (saved.scrollSpeed in SCROLL_INTERVALS) $('scroll-speed').value = saved.scrollSpeed;
        if (typeof saved.autoScroll === 'boolean') $('auto-scroll-toggle').checked = saved.autoScroll;
    }

    // ---- 출제 범위 ----

    questionPool() {
        const minPriority = this.readSettings().priorityLevel === 'high' ? 10 : 5;
        return this.quizData.filter(q =>
            q.priority >= minPriority && !this.excludedGroups.has(groupOf(q)));
    }

    reviewPool() {
        return this.quizData.filter(q => this.unknownIds.has(q.id));
    }

    updateStart() {
        if (this.quizData.length === 0) return;
        const available = this.questionPool().length;
        const { questionCount } = this.readSettings();
        $('start-btn').disabled = available === 0;
        $('pool-note').textContent = available === 0
            ? '고른 분야에는 중요도 높은 문제가 없습니다. 중요도를 보통까지로 바꿔 주세요.'
            : available < questionCount ? `조건에 맞는 문제가 ${available}개라 ${available}문제만 나옵니다.` : '';

        const review = this.reviewPool().length;
        $('review-btn').hidden = review === 0;
        $('review-btn').textContent = `몰랐던 ${review}문제 복습`;
    }

    renderGroupList() {
        const groups = [...new Set(this.quizData.map(groupOf))];
        // 없어진 분야가 저장돼 있으면 버린다
        this.excludedGroups = new Set(groups.filter(g => this.excludedGroups.has(g)));
        if (this.excludedGroups.size === groups.length) this.excludedGroups.clear();
        $('group-list').replaceChildren(...groups.map((name) => {
            const label = document.createElement('label');
            const input = document.createElement('input');
            const text = document.createElement('span');
            input.type = 'checkbox';
            input.value = name;
            input.checked = !this.excludedGroups.has(name);
            text.textContent = name;
            applySleeve(label, SLEEVES[name] || HOME_SLEEVE);
            label.append(input, text);
            return label;
        }));
        this.updateGroups();
    }

    updateGroups() {
        const inputs = [...$('group-list').querySelectorAll('input')];
        const chosen = inputs.filter(input => input.checked).map(input => input.value);
        this.excludedGroups = new Set(inputs.filter(input => !input.checked).map(input => input.value));
        $('groups-done').disabled = chosen.length === 0;
        $('groups-toggle').textContent = chosen.length === inputs.length ? '모두 해제' : '모두 선택';
        $('groups-btn').textContent = chosen.length === inputs.length ? `전체 ${inputs.length}개`
            : chosen.length > 2 ? `${chosen[0]} 외 ${chosen.length - 1}개` : chosen.join(', ');
        if (chosen.length > 0) this.saveSettings();
        this.updateStart();
    }

    saveProgress() {
        writeStorage(PROGRESS_KEY, { unknown: [...this.unknownIds], recent: this.recentIds });
    }

    // ---- 화면 ----

    showScreen(name) {
        if (document.body.dataset.screen === 'all-questions') {
            this.lastScrollPosition = $('all-questions-list').scrollTop;
        }
        this.stopClock();
        clearInterval(this.scrollTimer);
        $('deck').classList.remove('flip'); // 다시 보일 때 뒤집기가 재생되지 않게
        document.querySelectorAll('.screen').forEach(s => s.classList.remove('active'));
        $(`${name}-screen`).classList.add('active');
        document.body.dataset.screen = name;
        window.scrollTo(0, 0);
    }

    showStart() {
        this.showScreen('start');
        this.updateStart();
        this.setSleeve(HOME_SLEEVE);
        $('side').textContent = 'A';
        $('timer').textContent = '';
        this.moveArm(ARM_REST, 0.5);
    }

    setSleeve(colors) {
        applySleeve(document.body, colors);
        document.querySelector('meta[name="theme-color"]').content = colors[0];
    }

    // ---- 퀴즈 ----

    startQuiz() {
        this.beginQuiz(selectQuestions(
            this.questionPool(), this.readSettings().questionCount, this.recentIds));
    }

    startReview() {
        this.beginQuiz(shuffle(this.reviewPool()).slice(0, this.readSettings().questionCount));
    }

    beginQuiz(questions) {
        if (questions.length === 0) return;
        this.saveSettings();
        this.questions = questions;
        this.grades = [];
        this.index = 0;
        this.showScreen('quiz');
        this.showQuestion();
        $('next-btn').focus({ preventScroll: true });
    }

    showQuestion() {
        const q = this.questions[this.index];
        const group = groupOf(q);
        this.phase = 'question';
        this.setSleeve(SLEEVES[group] || HOME_SLEEVE);
        this.recentIds = [...this.recentIds.filter(id => id !== q.id), q.id].slice(-RECENT_LIMIT);
        this.saveProgress();

        $('current-question').textContent = this.index + 1;
        $('total-questions').textContent = this.questions.length;
        this.renderProgress();
        $('question-category').textContent =
            q.subcategory && q.subcategory !== group ? `${group}, ${q.subcategory}` : group;
        $('question-text').textContent = q.question;
        $('question-text').classList.toggle('long', q.question.length > 34);
        $('answer-text').textContent = '';
        this.showControls();
        $('side').textContent = 'A';
        window.scrollTo(0, 0);

        this.startClock(this.readSettings().timeLimit);
    }

    showAnswer() {
        const q = this.questions[this.index];
        // 곧 사라질 버튼에 초점이 있었으면 답으로 옮긴다
        const moveFocus = [$('next-btn'), $('skip-btn')].includes(document.activeElement);
        this.phase = 'answer';
        $('answer-text').textContent = q.answer;
        $('answer-text').classList.toggle('long', q.answer.length > 60);
        this.showControls();
        if (moveFocus) $('answer-text').focus({ preventScroll: true });
        $('side').textContent = 'B';
        $('answer-text').scrollIntoView({ block: 'nearest' });
        this.flipRecord();

        const seconds = Number(this.readSettings().autoNext);
        this.startClock(seconds && Math.max(seconds, Math.ceil(q.answer.length / READING_SPEED)));
    }

    showControls() {
        const answered = this.phase === 'answer';
        $('next-btn').hidden = answered;
        $('skip-btn').hidden = answered;
        $('known-btn').hidden = !answered;
        $('unknown-btn').hidden = !answered;
    }

    grade(grade) {
        const { id } = this.questions[this.index];
        this.grades[this.index] = grade;
        if (grade === 'known') this.unknownIds.delete(id);
        if (grade === 'unknown') this.unknownIds.add(id);
        this.saveProgress();

        this.index++;
        if (this.index < this.questions.length) {
            this.showQuestion();
            $('next-btn').focus({ preventScroll: true });
        } else {
            this.showResults();
        }
    }

    // 제한 시간이 끝났을 때
    timeUp() {
        if (this.phase === 'question') this.showAnswer();
        else this.grade('none');
    }

    confirmQuit() {
        this.pausedBeforeQuit = this.paused;
        this.setPaused(true);
        $('quit-dialog').returnValue = '';
        $('quit-dialog').showModal();
    }

    renderProgress() {
        $('progress').replaceChildren(...this.questions.map((q, i) => {
            const step = document.createElement('i');
            step.className = this.grades[i] || (i === this.index ? 'now' : '');
            return step;
        }));
    }

    showResults() {
        this.showScreen('result');
        const numbered = this.questions.map((q, i) => ({ q, number: i + 1, grade: this.grades[i] }));
        const by = grade => numbered.filter(item => item.grade === grade);
        const unknown = by('unknown').length;

        $('result-score').textContent = `${by('known').length} / ${this.questions.length}`;
        $('result-note').textContent = '알았음';
        $('retry-wrong-btn').hidden = unknown === 0;
        $('retry-wrong-btn').textContent = `몰랐던 ${unknown}문제 다시`;

        const sections = [
            ['unknown', n => `몰랐던 ${n}문제`],
            ['none', n => `채점하지 않은 ${n}문제`],
            ['known', n => `알았던 ${n}문제`]
        ];
        $('question-results').replaceChildren(...sections.flatMap(([grade, title]) => {
            const items = by(grade);
            if (items.length === 0) return [];
            const section = document.createElement('section');
            const heading = document.createElement('h3');
            section.className = 'result-group';
            heading.textContent = title(items.length);
            section.append(heading, ...items.map(({ q, number }) => this.createRow(q, number)));
            return section;
        }));
    }

    // ---- 타이머와 턴테이블 ----

    startClock(limit) {
        this.stopClock();
        this.limit = limit;
        this.timeLeft = limit;
        this.paused = false;
        $('pause-btn').hidden = limit === 0;
        $('timer').textContent = limit || '';
        this.moveArm(ARM_START, 0.3);
        this.updatePlaying(true);
        if (limit === 0) return;

        this.clock = setInterval(() => {
            if (this.paused) return;
            this.timeLeft--;
            if (this.timeLeft <= 0) {
                this.timeUp();
                return;
            }
            $('timer').textContent = this.timeLeft;
            const played = (this.limit - this.timeLeft) / this.limit;
            this.moveArm(ARM_START + (ARM_END - ARM_START) * played, 1);
        }, 1000);
    }

    stopClock() {
        clearInterval(this.clock);
        this.updatePlaying(false);
    }

    togglePause() {
        if (this.limit > 0) this.setPaused(!this.paused);
    }

    setPaused(paused) {
        this.paused = paused;
        this.updatePlaying(!paused);
    }

    updatePlaying(playing) {
        $('deck').classList.toggle('playing', playing);
        $('pause-btn').textContent = this.paused ? '이어서 재생' : '일시정지';
    }

    moveArm(angle, seconds) {
        $('deck').style.setProperty('--arm', `${angle}deg`);
        $('deck').style.setProperty('--arm-time', `${seconds}s`);
    }

    flipRecord() {
        $('deck').classList.remove('flip');
        void $('deck').offsetWidth; // 애니메이션 다시 시작
        $('deck').classList.add('flip');
    }

    // ---- 목록 ----

    createRow(question, number) {
        const row = document.createElement('div');
        row.className = 'row';
        applySleeve(row, SLEEVES[groupOf(question)] || HOME_SLEEVE);
        for (const [className, text] of [['num', number], ['q', question.question], ['a', question.answer]]) {
            const cell = document.createElement('p');
            cell.className = className;
            cell.textContent = text;
            row.append(cell);
        }
        return row;
    }

    showAllQuestions() {
        this.showScreen('all-questions');
        const list = $('all-questions-list');
        if (!list.hasChildNodes()) this.renderAllQuestions(list);
        list.scrollTop = this.lastScrollPosition;
        this.updateAutoScroll();
    }

    renderAllQuestions(list) {
        $('total-questions-count').textContent = this.quizData.length;
        const groups = new Map();
        for (const q of this.quizData) {
            const group = groupOf(q);
            if (!groups.has(group)) groups.set(group, []);
            groups.get(group).push(q);
        }
        let number = 0;
        for (const [name, questions] of groups) {
            const section = document.createElement('section');
            const heading = document.createElement('h3');
            heading.textContent = name;
            section.append(heading, ...questions.map(q => this.createRow(q, ++number)));
            applySleeve(section, SLEEVES[name] || HOME_SLEEVE);
            list.append(section);

            const jump = document.createElement('button');
            jump.type = 'button';
            jump.textContent = name;
            applySleeve(jump, SLEEVES[name] || HOME_SLEEVE);
            jump.addEventListener('click', () => {
                list.scrollTop += section.getBoundingClientRect().top - list.getBoundingClientRect().top;
            });
            $('group-nav').append(jump);
        }
    }

    updateAutoScroll() {
        this.saveSettings();
        clearInterval(this.scrollTimer);
        if (!$('auto-scroll-toggle').checked) return;
        const list = $('all-questions-list');
        this.scrollTimer = setInterval(() => {
            const atEnd = list.scrollTop >= list.scrollHeight - list.clientHeight - 1;
            list.scrollTop = atEnd ? 0 : list.scrollTop + 1;
        }, SCROLL_INTERVALS[$('scroll-speed').value]);
    }
}

document.addEventListener('DOMContentLoaded', () => new HipHopQuizApp());
