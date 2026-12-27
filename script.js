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

class HipHopQuizApp {
    constructor() {
        this.quizData = [];
        this.questions = [];
        this.index = 0;
        this.phase = 'question'; // 'question'(A면) | 'answer'(B면)
        this.limit = 0;          // 현재 면의 제한 시간. 0이면 직접 넘긴다.
        this.timeLeft = 0;
        this.paused = false;
        this.clock = null;
        this.scrollTimer = null;
        this.lastScrollPosition = 0;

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
        this.quizData = files.flat().filter(q => !EXCLUDED_IDS.has(q.id));
        const empty = this.quizData.length === 0;
        $('load-error').hidden = !empty;
        $('start-btn').disabled = empty;
        $('view-all-btn').disabled = empty;
    }

    bindEvents() {
        $('settings').addEventListener('submit', (e) => {
            e.preventDefault();
            this.startQuiz();
        });
        $('settings').addEventListener('change', () => this.saveSettings());
        $('view-all-btn').addEventListener('click', () => this.showAllQuestions());

        $('next-btn').addEventListener('click', () => this.advance());
        $('skip-btn').addEventListener('click', () => this.nextQuestion());
        $('pause-btn').addEventListener('click', () => this.togglePause());
        $('quit-btn').addEventListener('click', () => this.showStart());

        $('retry-btn').addEventListener('click', () => this.startQuiz());
        $('home-btn').addEventListener('click', () => this.showStart());
        $('home-from-all-btn').addEventListener('click', () => this.showStart());

        $('auto-scroll-toggle').addEventListener('change', () => this.updateAutoScroll());
        $('scroll-speed').addEventListener('change', () => this.updateAutoScroll());

        document.addEventListener('keydown', (e) => {
            if (document.body.dataset.screen !== 'quiz') return;
            if (e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
            if (e.code === 'Space' && !e.target.closest('button')) {
                e.preventDefault();
                this.advance();
            } else if (e.code === 'KeyP') {
                this.togglePause();
            }
        });
    }

    // ---- 설정 ----

    readSettings() {
        const form = new FormData($('settings'));
        return {
            questionCount: Number(form.get('questionCount')),
            timeLimit: Number(form.get('timeLimit')),
            autoNext: form.get('autoNext'),
            priorityLevel: form.get('priorityLevel'),
            scrollSpeed: $('scroll-speed').value,
            autoScroll: $('auto-scroll-toggle').checked
        };
    }

    saveSettings() {
        try {
            localStorage.setItem(SETTINGS_KEY, JSON.stringify(this.readSettings()));
        } catch (error) {
            console.warn('Failed to save settings:', error);
        }
    }

    loadSettings() {
        let saved = null;
        try {
            saved = JSON.parse(localStorage.getItem(SETTINGS_KEY));
        } catch (error) {
            console.warn('Failed to load settings:', error);
        }
        if (!saved) return;
        for (const name of ['questionCount', 'timeLimit', 'autoNext', 'priorityLevel']) {
            const input = document.querySelector(`input[name="${name}"][value="${saved[name]}"]`);
            if (input) input.checked = true;
        }
        if (saved.scrollSpeed in SCROLL_INTERVALS) $('scroll-speed').value = saved.scrollSpeed;
        if (typeof saved.autoScroll === 'boolean') $('auto-scroll-toggle').checked = saved.autoScroll;
    }

    // ---- 화면 ----

    showScreen(name) {
        if (document.body.dataset.screen === 'all-questions') {
            this.lastScrollPosition = $('all-questions-list').scrollTop;
        }
        this.stopClock();
        clearInterval(this.scrollTimer);
        document.querySelectorAll('.screen').forEach(s => s.classList.remove('active'));
        $(`${name}-screen`).classList.add('active');
        document.body.dataset.screen = name;
        window.scrollTo(0, 0);
    }

    showStart() {
        this.showScreen('start');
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
        const { questionCount, priorityLevel } = this.readSettings();
        const minPriority = priorityLevel === 'high' ? 10 : 5;
        this.saveSettings();
        this.questions = selectBalancedQuestions(
            this.quizData.filter(q => q.priority >= minPriority), questionCount);
        if (this.questions.length === 0) return;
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

        $('current-question').textContent = this.index + 1;
        $('total-questions').textContent = this.questions.length;
        $('question-category').textContent =
            q.subcategory && q.subcategory !== group ? `${group}, ${q.subcategory}` : group;
        $('question-text').textContent = q.question;
        $('question-text').classList.toggle('long', q.question.length > 34);
        $('answer-text').textContent = '';
        $('next-btn').textContent = '답 보기';
        $('skip-btn').hidden = false;
        $('side').textContent = 'A';
        window.scrollTo(0, 0);

        this.startClock(this.readSettings().timeLimit);
    }

    showAnswer() {
        const q = this.questions[this.index];
        this.phase = 'answer';
        $('answer-text').textContent = q.answer;
        $('answer-text').classList.toggle('long', q.answer.length > 60);
        $('next-btn').textContent =
            this.index + 1 < this.questions.length ? '다음 문제' : '결과 보기';
        $('skip-btn').hidden = true;
        $('side').textContent = 'B';
        $('answer-text').scrollIntoView({ block: 'nearest' });
        this.flipRecord();

        this.startClock(Number(this.readSettings().autoNext));
    }

    advance() {
        if (this.phase === 'question') this.showAnswer();
        else this.nextQuestion();
    }

    nextQuestion() {
        this.index++;
        if (this.index < this.questions.length) this.showQuestion();
        else this.showResults();
    }

    showResults() {
        this.showScreen('result');
        $('result-count').textContent = this.questions.length;
        $('question-results').replaceChildren(
            ...this.questions.map((q, i) => this.createRow(q, i + 1, 'li')));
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
                this.advance();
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
        if (this.limit === 0) return;
        this.paused = !this.paused;
        this.updatePlaying(!this.paused);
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

    createRow(question, number, tag) {
        const row = document.createElement(tag);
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
            section.append(heading, ...questions.map(q => this.createRow(q, ++number, 'div')));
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
