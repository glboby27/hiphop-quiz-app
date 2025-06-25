class HipHopQuizApp {
    constructor() {
        this.quizData = [];
        this.currentQuestions = [];
        this.currentQuestionIndex = 0;
        this.score = 0;
        this.startTime = null;
        this.timer = null;
        this.timeLeft = 0;
        this.isPaused = false;
        this.autoNextTimer = null;
        this.autoNextTimeLeft = 0;
        this.isAutoNextPaused = false;
        this.timeLimit = 5;
        this.questionCount = 20;
        this.results = [];
        this.answerShown = false;
        this.usedQuestionIds = new Set(); // 사용된 문제 ID 추적
        
        this.initializeElements();
        this.loadQuizData();
        this.loadUserSettings(); // 사용자 설정 불러오기
        this.bindEvents();
        
        // 시작 화면 표시
        this.showStartScreen();
    }

    initializeElements() {
        // 화면 요소들
        this.startScreen = document.getElementById('start-screen');
        this.quizScreen = document.getElementById('quiz-screen');
        this.resultScreen = document.getElementById('result-screen');
        
        // 시작 화면 요소들
        this.questionCountSelect = document.getElementById('question-count');
        this.timeLimitSelect = document.getElementById('time-limit');
        this.startBtn = document.getElementById('start-btn');
        
        // 퀴즈 화면 요소들
        this.currentQuestionSpan = document.getElementById('current-question');
        this.totalQuestionsSpan = document.getElementById('total-questions');
        this.timerElement = document.getElementById('timer');
        this.currentScoreSpan = document.getElementById('current-score');
        this.questionCategorySpan = document.getElementById('question-category');
        this.questionSubcategorySpan = document.getElementById('question-subcategory');
        this.questionTextElement = document.getElementById('question-text');
        this.answerButtons = document.querySelector('.answer-buttons');
        this.skipBtn = document.getElementById('skip-btn');
        this.answerDisplay = document.getElementById('answer-display');
        this.correctAnswerText = document.getElementById('correct-answer-text');
        this.homeFromQuizBtn = document.getElementById('home-from-quiz-btn');
        
        // 결과 화면 요소들
        this.finalScoreSpan = document.getElementById('final-score');
        this.accuracySpan = document.getElementById('accuracy');
        this.timeTakenSpan = document.getElementById('time-taken');
        this.questionResultsContainer = document.getElementById('question-results');
        this.retryBtn = document.getElementById('retry-btn');
        this.homeBtn = document.getElementById('home-btn');
    }

    async loadQuizData() {
        try {
            const quizFiles = [
                'hiphop_quiz_1_2_basic.json',
                'hiphop_quiz_3_a_breaking.json',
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

            for (const file of quizFiles) {
                try {
                    const response = await fetch(file);
                    if (response.ok) {
                        const data = await response.json();
                        this.quizData.push(...data);
                    }
                } catch (error) {
                    console.warn(`Failed to load ${file}:`, error);
                }
            }

            console.log(`Loaded ${this.quizData.length} questions`);
        } catch (error) {
            console.error('Error loading quiz data:', error);
        }
    }

    bindEvents() {
        // 시작 버튼
        this.startBtn.addEventListener('click', () => {
            this.startQuiz();
        });

        // 건너뛰기
        this.skipBtn.addEventListener('click', () => {
            this.skipQuestion();
        });

        // 처음 화면으로
        this.homeFromQuizBtn.addEventListener('click', () => {
            this.showStartScreen();
        });

        // 일시정지/재생 버튼
        document.addEventListener('click', (e) => {
            if (e.target.closest('#pause-resume-btn')) {
                this.togglePause();
            }
            if (e.target.closest('#autoNextPauseResumeBtn')) {
                this.toggleAutoNextPause();
            }
        });

        // 결과 화면 버튼들
        this.retryBtn.addEventListener('click', () => {
            this.showStartScreen();
        });

        this.homeBtn.addEventListener('click', () => {
            this.showStartScreen();
        });
    }

    startQuiz() {
        console.log('startQuiz called');
        
        try {
            this.questionCount = parseInt(this.questionCountSelect.value);
            this.timeLimit = parseInt(this.timeLimitSelect.value);
            const priorityLevel = document.getElementById('priority-level').value;
            const autoNext = document.getElementById('auto-next').value;
            
            console.log('Settings:', { questionCount: this.questionCount, timeLimit: this.timeLimit, priorityLevel, autoNext });
            
            // 설정 저장
            this.saveUserSettings();
            
            // 우선순위에 따라 문제 필터링
            let filteredQuestions = this.quizData;
            if (priorityLevel !== 'all') {
                let minPriority = 0;
                if (priorityLevel === 'high') {
                    minPriority = 10;
                } else if (priorityLevel === 'normal') {
                    minPriority = 5;
                }
                console.log('Filtering by priority:', priorityLevel, 'minPriority:', minPriority);
                filteredQuestions = this.quizData.filter(q => q.priority >= minPriority);
                console.log('Questions with priority >=', minPriority, ':', filteredQuestions.length);
            }
            
            console.log('Filtered questions:', filteredQuestions.length);
            
            // 문제 수만큼 랜덤 선택
            this.currentQuestions = this.selectBalancedQuestions(filteredQuestions);
            this.currentQuestionIndex = 0;
            
            console.log('Selected questions:', this.currentQuestions.length);
            
            // 문제가 선택되지 않았을 때 처리
            if (this.currentQuestions.length === 0) {
                alert('선택된 우선순위에 해당하는 문제가 없습니다. 다른 우선순위를 선택해주세요.');
                return;
            }
            
            // 퀴즈 상태 초기화
            this.score = 0;
            this.results = [];
            this.startTime = new Date();
            
            // 화면 전환
            this.showQuizScreen();
            
            // 첫 번째 문제 표시
            this.displayQuestion();
            this.startTimer(this.timeLimit);
            
            console.log('Quiz started successfully');
        } catch (error) {
            console.error('Error in startQuiz:', error);
            alert('퀴즈 시작 중 오류가 발생했습니다: ' + error.message);
        }
    }

    selectBalancedQuestions(questions) {
        console.log('selectBalancedQuestions called with', questions.length, 'questions');
        
        if (!questions || questions.length === 0) {
            console.error('No questions available');
            return [];
        }
        
        // 카테고리별로 문제 그룹화
        const questionsByCategory = {};
        questions.forEach(q => {
            const category = q.category || '기타';
            if (!questionsByCategory[category]) {
                questionsByCategory[category] = [];
            }
            questionsByCategory[category].push(q);
        });

        console.log('Questions by category:', Object.keys(questionsByCategory));

        // 각 카테고리에서 문제 셔플
        Object.keys(questionsByCategory).forEach(category => {
            questionsByCategory[category] = this.shuffleArray(questionsByCategory[category]);
        });

        // 카테고리별로 골고루 문제 선택
        const selectedQuestions = [];
        const categories = Object.keys(questionsByCategory);
        let categoryIndex = 0;
        let questionIndex = 0;

        while (selectedQuestions.length < this.questionCount && categories.length > 0) {
            const category = categories[categoryIndex % categories.length];
            const categoryQuestions = questionsByCategory[category];
            
            if (questionIndex < categoryQuestions.length) {
                selectedQuestions.push(categoryQuestions[questionIndex]);
            }
            
            categoryIndex++;
            
            // 모든 카테고리를 한 바퀴 돌았으면 다음 문제로
            if (categoryIndex % categories.length === 0) {
                questionIndex++;
            }
            
            // 더 이상 선택할 문제가 없으면 종료
            if (questionIndex >= Math.max(...Object.values(questionsByCategory).map(q => q.length))) {
                break;
            }
        }

        console.log('Selected', selectedQuestions.length, 'questions');

        // 선택된 문제가 없으면 원본 배열에서 문제 수만큼 선택
        if (selectedQuestions.length === 0) {
            console.log('No questions selected by category, selecting from all questions');
            const shuffledQuestions = this.shuffleArray(questions);
            selectedQuestions = shuffledQuestions.slice(0, Math.min(this.questionCount, questions.length));
        }

        // 선택된 문제들을 다시 셔플
        return this.shuffleArray(selectedQuestions);
    }

    shuffleArray(array) {
        const shuffled = [...array];
        for (let i = shuffled.length - 1; i > 0; i--) {
            const j = Math.floor(Math.random() * (i + 1));
            [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
        }
        return shuffled;
    }

    showQuizScreen() {
        console.log('showQuizScreen called');
        console.log('startScreen:', this.startScreen);
        console.log('quizScreen:', this.quizScreen);
        console.log('resultScreen:', this.resultScreen);
        
        this.startScreen.style.display = 'none';
        this.resultScreen.style.display = 'none';
        this.quizScreen.style.display = 'block';
        
        console.log('Screen display updated');
    }

    showResultScreen() {
        this.startScreen.style.display = 'none';
        this.quizScreen.style.display = 'none';
        this.resultScreen.style.display = 'block';
        this.displayResults();
    }

    showStartScreen() {
        this.quizScreen.style.display = 'none';
        this.resultScreen.style.display = 'none';
        this.startScreen.style.display = 'block';
        this.resetQuiz();
    }

    displayQuestion() {
        if (this.currentQuestionIndex >= this.currentQuestions.length) {
            this.showResults();
            return;
        }

        const question = this.currentQuestions[this.currentQuestionIndex];
        
        // 안전 검사
        if (!question) {
            console.error('Question is undefined. Index:', this.currentQuestionIndex, 'Questions length:', this.currentQuestions.length);
            this.showResults();
            return;
        }
        
        // 문제 정보 업데이트
        this.currentQuestionSpan.textContent = this.currentQuestionIndex + 1;
        this.totalQuestionsSpan.textContent = this.currentQuestions.length;
        this.questionCategorySpan.textContent = question.category || '기타';
        this.questionSubcategorySpan.textContent = question.subcategory || '';
        this.questionTextElement.textContent = question.question;
        
        // 답안 숨기기
        this.answerDisplay.style.display = 'none';
        
        // 일시정지 상태 초기화
        this.isPaused = false;
        const icon = document.getElementById('pause-icon');
        if (icon) {
            icon.textContent = '⏸️';
        }
        
        // 타이머 시작
        this.startTimer(this.timeLimit);
    }

    startTimer(duration) {
        this.timeLeft = duration;
        this.isPaused = false;
        this.updateTimerDisplay();
        
        // 일시정지 아이콘 초기화
        const icon = document.getElementById('pause-icon');
        if (icon) {
            icon.textContent = '⏸️';
        }
        
        if (this.timer) {
            clearInterval(this.timer);
        }
        
        this.timer = setInterval(() => {
            if (!this.isPaused) {
                this.timeLeft--;
                this.updateTimerDisplay();
                
                if (this.timeLeft <= 0) {
                    clearInterval(this.timer);
                    this.showAnswer();
                }
            }
        }, 1000);
    }

    updateTimerDisplay() {
        const minutes = Math.floor(this.timeLeft / 60);
        const seconds = this.timeLeft % 60;
        this.timerElement.textContent = 
            `${minutes.toString().padStart(2, '0')}:${seconds.toString().padStart(2, '0')}`;
    }

    togglePause() {
        this.isPaused = !this.isPaused;
        const btn = document.getElementById('pause-resume-btn');
        const icon = document.getElementById('pause-icon');
        if (btn && icon) {
            icon.textContent = this.isPaused ? '▶️' : '⏸️';
        }
        console.log('Timer paused:', this.isPaused);
    }

    showAnswer() {
        clearInterval(this.timer);
        
        const currentQuestion = this.currentQuestions[this.currentQuestionIndex];
        
        // 안전 검사
        if (!currentQuestion) {
            console.error('Current question is undefined. Index:', this.currentQuestionIndex, 'Questions length:', this.currentQuestions.length);
            this.showResults();
            return;
        }
        
        this.answerDisplay.style.display = 'block';
        this.answerDisplay.innerHTML = `
            <div class="answer-header">
                <h3>답안</h3>
                <div class="auto-next-timer-container">
                    <div id="autoNextTimer" class="auto-next-timer ${this.getAutoNextValue() === '0' ? 'disabled' : ''}">00:00</div>
                    <button id="autoNextPauseResumeBtn" class="pause-resume-btn" ${this.getAutoNextValue() === '0' ? 'disabled' : ''}>⏸️</button>
                </div>
            </div>
            <div class="answer-content">
                <p>${currentQuestion.answer}</p>
            </div>
        `;
        
        // 자동 넘김 타이머 시작
        this.startAutoNextTimer();
    }

    getAutoNextValue() {
        return document.getElementById('auto-next').value;
    }

    startAutoNextTimer() {
        const autoNext = this.getAutoNextValue();
        if (autoNext === '0') {
            return;
        }
        
        const seconds = parseInt(autoNext);
        this.autoNextTimeLeft = seconds;
        this.isAutoNextPaused = false;
        this.updateAutoNextTimerDisplay();
        
        if (this.autoNextTimer) {
            clearInterval(this.autoNextTimer);
        }
        
        this.autoNextTimer = setInterval(() => {
            if (!this.isAutoNextPaused) {
                this.autoNextTimeLeft--;
                this.updateAutoNextTimerDisplay();
                
                if (this.autoNextTimeLeft <= 0) {
                    clearInterval(this.autoNextTimer);
                    this.nextQuestion();
                }
            }
        }, 1000);
    }

    updateAutoNextTimerDisplay() {
        const timerElement = document.getElementById('autoNextTimer');
        if (timerElement) {
            const minutes = Math.floor(this.autoNextTimeLeft / 60);
            const seconds = this.autoNextTimeLeft % 60;
            timerElement.textContent = `${minutes.toString().padStart(2, '0')}:${seconds.toString().padStart(2, '0')}`;
        }
    }

    toggleAutoNextPause() {
        this.isAutoNextPaused = !this.isAutoNextPaused;
        const btn = document.getElementById('autoNextPauseResumeBtn');
        if (btn) {
            btn.textContent = this.isAutoNextPaused ? '▶️' : '⏸️';
        }
    }

    nextQuestion() {
        clearInterval(this.autoNextTimer);
        
        this.currentQuestionIndex++;
        if (this.currentQuestionIndex >= this.currentQuestions.length) {
            this.showResults();
        } else {
            this.answerDisplay.style.display = 'none';
            this.displayQuestion();
        }
    }

    showResults() {
        this.showResultScreen();
        this.displayResults();
    }

    displayResults() {
        this.questionResultsContainer.innerHTML = '';
        
        this.currentQuestions.forEach((question, index) => {
            const resultDiv = document.createElement('div');
            resultDiv.className = 'question-result';
            resultDiv.innerHTML = `
                <div class="question-info">
                    <span class="question-number">문제 ${index + 1}</span>
                    <span class="question-category">${question.category || '기타'}</span>
                </div>
                <div class="question-content">
                    <p><strong>문제:</strong> ${question.question}</p>
                    <p><strong>답안:</strong> ${question.answer}</p>
                </div>
            `;
            this.questionResultsContainer.appendChild(resultDiv);
        });
    }

    resetQuiz() {
        this.currentQuestionIndex = 0;
        this.score = 0;
        this.results = [];
        this.answerShown = false;
        
        if (this.timer) {
            clearInterval(this.timer);
            this.timer = null;
        }
        
        if (this.autoNextTimer) {
            clearInterval(this.autoNextTimer);
            this.autoNextTimer = null;
        }
        
        this.timerElement.textContent = '00:05';
    }

    // 사용된 문제 ID 목록 초기화 (모든 문제를 다시 풀 수 있도록)
    resetUsedQuestions() {
        this.usedQuestionIds.clear();
        console.log('사용된 문제 목록이 초기화되었습니다.');
    }

    loadUserSettings() {
        // 사용자 설정 불러오기
        const userSettings = localStorage.getItem('hiphopQuizAppSettings');
        if (userSettings) {
            const settings = JSON.parse(userSettings);
            this.questionCount = settings.questionCount || 20;
            this.timeLimit = settings.timeLimit || 5;
            this.questionCountSelect.value = this.questionCount.toString();
            this.timeLimitSelect.value = this.timeLimit.toString();
            document.getElementById('priority-level').value = settings.priorityLevel || 'high';
            document.getElementById('auto-next').value = settings.autoNext || '0';
        }
    }

    saveUserSettings() {
        // 사용자 설정 저장
        const settings = {
            questionCount: parseInt(this.questionCountSelect.value),
            timeLimit: parseInt(this.timeLimitSelect.value),
            priorityLevel: document.getElementById('priority-level').value,
            autoNext: document.getElementById('auto-next').value
        };
        localStorage.setItem('hiphopQuizAppSettings', JSON.stringify(settings));
    }

    skipQuestion() {
        this.nextQuestion();
    }
}

// 앱 초기화
let quizApp;
document.addEventListener('DOMContentLoaded', () => {
    quizApp = new HipHopQuizApp();
}); 