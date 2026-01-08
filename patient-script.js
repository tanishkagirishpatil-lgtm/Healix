// Patient Dashboard Script

// Load API script
const apiScript = document.createElement('script');
apiScript.src = 'api.js';
document.head.appendChild(apiScript);

let currentWeek = 1;
let addictionLevel = null;
let quizCompleted = false;
let quizAnswers = {};
let patientData = null;
let socket = null;
const deliveredChatMessageIds = new Set();
let chatRefreshInterval = null;

function getProgressStorageKey() {
    const email = localStorage.getItem('userEmail') || 'guest';
    return `helix_progress_${email}`;
}

function loadProgressFromStorage() {
    try {
        const raw = localStorage.getItem(getProgressStorageKey());
        return raw ? JSON.parse(raw) : {};
    } catch (err) {
        console.warn('Failed to parse progress storage', err);
        return {};
    }
}

function resetPatientChatMessages() {
    deliveredChatMessageIds.clear();
    const chatMessages = document.getElementById('chat-messages');
    if (chatMessages) {
        chatMessages.innerHTML = '';
    }
}

function getPatientChatMessageId(message) {
    if (message?._id) return message._id;
    return `${message?.sender}-${message?.message}-${message?.createdAt || Date.now()}`;
}

function saveProgressToStorage(progressMap) {
    try {
        localStorage.setItem(getProgressStorageKey(), JSON.stringify(progressMap));
    } catch (err) {
        console.warn('Failed to write progress storage', err);
    }
}

// Initialize on page load
document.addEventListener('DOMContentLoaded', async function() {
    await checkAuth();
    // Restore quiz info from local storage before rendering UI
    restoreQuizFromStorage();
    await syncQuizFromBackend();
    await initializeDashboard();
    populateProfileFromLocalData();
    if (!quizCompleted) {
        loadQuiz();
    } else {
        loadDietAndExercisePlans();
        updateAddictionLevelDisplay();
    }
function restoreQuizFromStorage() {
    const email = localStorage.getItem('userEmail') || 'guest';
    const stored = localStorage.getItem(`helix_quiz_${email}`);
    if (stored) {
        try {
            const parsed = JSON.parse(stored);
            quizAnswers = parsed.answers || {};
            addictionLevel = parsed.addictionLevel || null;
            quizCompleted = !!parsed.addictionLevel;
        } catch (err) {
            console.warn('Failed to parse stored quiz data', err);
        }
    }
}

async function syncQuizFromBackend() {
    if (!window.helixAPI?.patient?.getQuizResult) {
        return;
    }
    try {
        const { quiz } = await window.helixAPI.patient.getQuizResult();
        if (quiz) {
            quizAnswers = quiz.answers || {};
            addictionLevel = quiz.addictionLevel;
            quizCompleted = true;
            const email = localStorage.getItem('userEmail') || 'guest';
            localStorage.setItem(`helix_quiz_${email}`, JSON.stringify({
                answers: quizAnswers,
                addictionLevel
            }));
        }
    } catch (error) {
        console.warn('Unable to sync quiz from backend', error);
    }
}
    await loadTracker();
    initializeReminders();
    setupNotificationCheck();
    initializeSocket();
    await loadChatHistory();
    // update visual badges on load
    try { updateAllBadges(); } catch (e) { /* ignore */ }
});

function populateProfileFromLocalData() {
    const nameEl = document.getElementById('profile-name');
    const emailEl = document.getElementById('profile-email');
    const ageEl = document.getElementById('profile-age');
    const roleEl = document.getElementById('profile-role');
    const addressEl = document.getElementById('profile-address');
    const medicalEl = document.getElementById('profile-medical');

    const storedEmail = localStorage.getItem('userEmail');
    const storedRole = localStorage.getItem('userType');
    const storedName = localStorage.getItem('userName');
    const storedAge = localStorage.getItem('userAge');
    const storedAddress = localStorage.getItem('userAddress');
    const storedMedical = localStorage.getItem('userMedicalHistory');

    if (emailEl && storedEmail) {
        emailEl.textContent = storedEmail;
    }
    if (roleEl && storedRole) {
        roleEl.textContent = storedRole.charAt(0).toUpperCase() + storedRole.slice(1);
    }

    if (nameEl) {
        if (patientData?.name) {
            nameEl.textContent = patientData.name;
        } else if (storedName) {
            nameEl.textContent = storedName;
        }
    }

    if (ageEl) {
        if (patientData && typeof patientData.age !== 'undefined' && patientData.age !== null) {
            ageEl.textContent = patientData.age;
        } else if (storedAge) {
            ageEl.textContent = storedAge;
        }
    }

    if (addressEl && storedAddress) {
        addressEl.textContent = storedAddress;
    }

    if (medicalEl && storedMedical) {
        medicalEl.textContent = storedMedical;
    }
    
    // Load profile photo
    loadProfilePhoto();
}

async function checkAuth() {
    // Simple front-end auth check using localStorage
    const userType = localStorage.getItem('userType');
    if (userType !== 'patient') {
        window.location.href = 'index.html';
        return;
    }
}

async function initializeDashboard() {
    try {
        const hadQuizData = quizCompleted && addictionLevel;
        // If backend dashboard API exists, use it; otherwise fall back to local data
        if (window.helixAPI?.patient?.getDashboard) {
            const response = await window.helixAPI.patient.getDashboard();
            patientData = response.patient || null;
            addictionLevel = patientData?.addictionLevel;
            quizCompleted = patientData?.quizCompleted;
            quizAnswers = patientData?.quizAnswers || {};
            document.getElementById('recovery-days').textContent = response.recoveryDays || 0;
        } else {
            // Fallback: basic info from localStorage
            patientData = {
                name: localStorage.getItem('userName') || null,
                age: localStorage.getItem('userAge') ? Number(localStorage.getItem('userAge')) : null,
                _id: localStorage.getItem('userId') || 'local-patient'
            };
            if (!hadQuizData) {
                addictionLevel = null;
                quizCompleted = false;
                quizAnswers = {};
            }
            document.getElementById('recovery-days').textContent = 0;
        }
        
        // Set welcome name based on available data
        const welcomeNameEl = document.getElementById('welcome-name');
        if (welcomeNameEl) {
            if (patientData?.name) {
                welcomeNameEl.textContent = patientData.name;
            } else {
                const email = localStorage.getItem('userEmail') || 'Patient';
                welcomeNameEl.textContent = email.split('@')[0];
            }
        }

        if (addictionLevel) {
            document.getElementById('addiction-level').textContent = addictionLevel;
            document.getElementById('addiction-level').className = 'level-badge ' + getLevelColor(addictionLevel);
        }

        // Also update Medical History section basic info
        const mhNameEl = document.getElementById('patient-name');
        const mhAgeEl = document.getElementById('patient-age');
        if (mhNameEl) {
            mhNameEl.textContent = patientData?.name || localStorage.getItem('userName') || (localStorage.getItem('userEmail') || 'Patient').split('@')[0];
        }
        if (mhAgeEl) {
            const ageFromData = patientData && typeof patientData.age !== 'undefined' ? patientData.age : null;
            const ageFromStorage = localStorage.getItem('userAge');
            mhAgeEl.textContent = ageFromData ?? (ageFromStorage || '-');
        }
        
        // Update activity list
        if (typeof response !== 'undefined' && response.recentActivities && response.recentActivities.length > 0) {
            const activities = JSON.parse(localStorage.getItem('activities') || '[]');
            response.recentActivities.forEach(activity => {
                activities.unshift({
                    date: activity.date,
                    text: activity.exercise || activity.mood || activity.notes || 'Activity recorded'
                });
            });
            if (activities.length > 10) activities.pop();
            localStorage.setItem('activities', JSON.stringify(activities));
            updateActivityList();
        }
    } catch (error) {
        console.error('Failed to load dashboard:', error);
    }
}

function showSection(sectionId) {
    // Hide all sections
    document.querySelectorAll('.section').forEach(section => {
        section.classList.remove('active');
    });
    
    // Remove active class from all nav links
    document.querySelectorAll('.nav-link').forEach(link => {
        link.classList.remove('active');
    });
    
    // Show selected section
    document.getElementById(sectionId).classList.add('active');
    
    // Add active class to clicked nav link
    event.target.classList.add('active');
    
    // Load section-specific data
    if (sectionId === 'quiz') {
        if (!quizCompleted) {
            loadQuiz();
        } else {
            const quizContent = document.getElementById('quiz-content');
            if (quizContent) {
                quizContent.innerHTML = `<p class="quiz-taken-message">You have taken the Test</p>`;
            }
            const submitBtn = document.getElementById('submit-quiz');
            if (submitBtn) submitBtn.style.display = 'none';
            const resultDiv = document.getElementById('quiz-result');
            if (resultDiv) resultDiv.style.display = 'none';
        }
    } else if (sectionId === 'tracker') {
        loadTracker();
    } else if (sectionId === 'chat') {
        loadChatHistory();
        // Start polling for new messages every 3 seconds when chat is opened
        clearInterval(chatRefreshInterval);
        chatRefreshInterval = setInterval(() => {
            loadChatHistory();
        }, 3000);
        // clear chat badge when user opens chat
        try { setNavBadge('chat', false); } catch (e) {}
    } else if (sectionId === 'reminders') {
        loadReminderSettings();
        updateTodayExercises();
        loadReminderHistory();
        // Stop polling when leaving chat
        clearInterval(chatRefreshInterval);
    } else {
        // Stop polling when leaving chat
        clearInterval(chatRefreshInterval);
    }
}

function logout() {
    // Clear local session data and return to login
    localStorage.removeItem('userType');
    localStorage.removeItem('userEmail');
    localStorage.removeItem('userId');
    if (socket) {
        socket.disconnect();
    }
    window.location.href = 'index.html';
}


function loadQuiz() {
    const quizContent = document.getElementById('quiz-content');
    const questions = [
        {
            id: 1,
            question: "How often do you consume drugs or alcohol?",
            options: ["Never", "Monthly", "Weekly", "Daily", "Multiple times daily"]
        },
        {
            id: 2,
            question: "Do you experience withdrawal symptoms when you try to stop?",
            options: ["Never", "Sometimes", "Often", "Always"]
        },
        {
            id: 3,
            question: "Have you tried to quit before but couldn't?",
            options: ["Never tried", "Tried once", "Tried multiple times", "Can't stop"]
        },
        {
            id: 4,
            question: "Does substance use interfere with your daily responsibilities?",
            options: ["Never", "Rarely", "Sometimes", "Often", "Always"]
        },
        {
            id: 5,
            question: "Do you spend a lot of time obtaining, using, or recovering from substances?",
            options: ["No", "Sometimes", "Often", "Most of my time"]
        },
        {
            id: 6,
            question: "Have you given up important activities because of substance use?",
            options: ["No", "A few", "Many", "Most activities"]
        },
        {
            id: 7,
            question: "Do you continue using despite knowing it causes problems?",
            options: ["No", "Sometimes", "Often", "Yes, always"]
        },
        {
            id: 8,
            question: "Rate your cravings intensity (1-10)",
            options: ["1-2 (Mild)", "3-4 (Moderate)", "5-6 (Strong)", "7-8 (Very Strong)", "9-10 (Severe)"]
        },
        {
            id: 9,
            question: "How long have you been using substances?",
            options: ["Less than 6 months", "6 months - 1 year", "1-3 years", "3-5 years", "More than 5 years"]
        },
        {
            id: 10,
            question: "Has substance use affected your relationships?",
            options: ["No", "Slightly", "Moderately", "Severely"]
        }
    ];
    
    quizContent.innerHTML = '';
    questions.forEach((q, index) => {
        const questionDiv = document.createElement('div');
        questionDiv.className = 'quiz-question';
        questionDiv.innerHTML = `
            <h3>Question ${index + 1}: ${q.question}</h3>
            ${q.options.map((option, optIndex) => `
                <label class="quiz-option">
                    <input type="radio" name="q${q.id}" value="${optIndex}" 
                           ${quizAnswers[q.id] === optIndex ? 'checked' : ''} 
                           onchange="selectOption(this)">
                    ${option}
                </label>
            `).join('')}
        `;
        quizContent.appendChild(questionDiv);
    });
    
    document.getElementById('submit-quiz').style.display = 'block';
    document.getElementById('quiz-result').style.display = 'none';
}

function selectOption(radio) {
    radio.parentElement.classList.add('selected');
    document.querySelectorAll(`input[name="${radio.name}"]`).forEach(r => {
        if (r !== radio) {
            r.parentElement.classList.remove('selected');
        }
    });
}

async function submitQuiz() {
    const questions = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];
    let answers = {};
    
    questions.forEach(qId => {
        const selected = document.querySelector(`input[name="q${qId}"]:checked`);
        if (selected) {
            const score = parseInt(selected.value);
            answers[qId] = score;
        }
    });
    
    if (Object.keys(answers).length < questions.length) {
        alert('Please answer all questions before submitting.');
        return;
    }
    
    let result = null;

    if (window.helixAPI?.patient?.submitQuiz) {
        try {
            result = await window.helixAPI.patient.submitQuiz(answers);
        } catch (error) {
            console.warn('Backend quiz submission failed, using local scoring.', error);
        }
    }

    if (!result) {
        // Local scoring fallback:
        const totalScore = Object.values(answers).reduce((sum, val) => sum + val, 0);
        const maxScore = questions.length * 4;
        const percent = totalScore / maxScore;
        let derivedLevel = 'Low';
        if (percent >= 0.75) derivedLevel = 'Critical';
        else if (percent >= 0.5) derivedLevel = 'High';
        else if (percent >= 0.25) derivedLevel = 'Moderate';
        result = {
            addictionLevel: derivedLevel,
            score: totalScore
        };
    }

    addictionLevel = result.addictionLevel;
    quizCompleted = true;
    quizAnswers = answers;

    // Store quiz data locally
    const email = localStorage.getItem('userEmail') || 'guest';
    localStorage.setItem(`helix_quiz_${email}`, JSON.stringify({ answers, addictionLevel }));

    let levelLabel = '';
    switch (addictionLevel) {
        case 'Low': levelLabel = 'Low - Mild'; break;
        case 'Moderate': levelLabel = 'Moderate'; break;
        case 'High': levelLabel = 'High - Severe'; break;
        case 'Critical': levelLabel = 'Critical - Very Severe'; break;
        default: levelLabel = addictionLevel;
    }
    
    const resultDiv = document.getElementById('quiz-result');
    resultDiv.innerHTML = `
        <div class="plan-container">
            <h2>Assessment Complete</h2>
            <p><strong>Your Addiction Level:</strong> <span class="level-badge ${getLevelColor(addictionLevel)}">${levelLabel}</span></p>
            <p>Score: ${result.score} out of ${questions.length * 4}</p>
            <p>Based on your assessment, we have created personalized diet and exercise plans for you. 
            Please check the Diet Plan and Exercise Plan sections.</p>
        </div>
    `;
    resultDiv.style.display = 'block';
    
    updateAddictionLevelDisplay();
    loadDietAndExercisePlans();
    
    // Add to activity list
    const activities = JSON.parse(localStorage.getItem('activities') || '[]');
    activities.unshift({ date: new Date().toISOString(), text: 'Completed addiction assessment quiz' });
    if (activities.length > 10) activities.pop();
    localStorage.setItem('activities', JSON.stringify(activities));
    updateActivityList();
}

function getLevelColor(level) {
    const colors = {
        'Low': 'background: #2ecc71;',
        'Moderate': 'background: #f39c12;',
        'High': 'background: #e67e22;',
        'Critical': 'background: #e74c3c;'
    };
    return level || '';
}

function updateAddictionLevelDisplay() {
    if (addictionLevel) {
        const levelBadge = document.getElementById('addiction-level');
        levelBadge.textContent = addictionLevel;
        levelBadge.className = 'level-badge ' + getLevelColor(addictionLevel);
    }
}

function loadDietAndExercisePlans() {
    if (!addictionLevel) return;
    
    const dietCheckState = loadPlanCheckboxState('diet');
    const exerciseCheckState = loadPlanCheckboxState('exercise');

    const dietPlans = {
        'Low': {
            title: 'Mild Addiction - Balanced Recovery Diet',
            days: [
                { day: 'Monday', meals: ['Breakfast: Oatmeal with fruits', 'Lunch: Grilled chicken with vegetables', 'Dinner: Fish with brown rice'] },
                { day: 'Tuesday', meals: ['Breakfast: Greek yogurt with nuts', 'Lunch: Quinoa salad', 'Dinner: Lean turkey with sweet potato'] },
                { day: 'Wednesday', meals: ['Breakfast: Whole grain toast with avocado', 'Lunch: Chicken salad', 'Dinner: Salmon with vegetables'] },
                { day: 'Thursday', meals: ['Breakfast: Smoothie bowl', 'Lunch: Lentil soup', 'Dinner: Grilled chicken breast'] },
                { day: 'Friday', meals: ['Breakfast: Eggs with whole grain toast', 'Lunch: Turkey wrap', 'Dinner: Baked fish with quinoa'] },
                { day: 'Saturday', meals: ['Breakfast: Pancakes with berries', 'Lunch: Chicken stir-fry', 'Dinner: Lean beef with vegetables'] },
                { day: 'Sunday', meals: ['Breakfast: Omelet with vegetables', 'Lunch: Grilled chicken salad', 'Dinner: Fish with brown rice'] }
            ],
            tips: ['Stay hydrated with 8-10 glasses of water daily', 'Avoid processed foods', 'Include omega-3 rich foods', 'Eat regular meals to maintain blood sugar']
        },
        'Moderate': {
            title: 'Moderate Addiction - Structured Recovery Diet',
            days: [
                { day: 'Monday', meals: ['Breakfast: Protein smoothie with banana', 'Lunch: Grilled chicken with quinoa', 'Dinner: Baked salmon with vegetables', 'Snacks: Nuts and fruits'] },
                { day: 'Tuesday', meals: ['Breakfast: Scrambled eggs with spinach', 'Lunch: Turkey and vegetable wrap', 'Dinner: Lean beef with sweet potato', 'Snacks: Greek yogurt'] },
                { day: 'Wednesday', meals: ['Breakfast: Oatmeal with protein powder', 'Lunch: Chicken salad with avocado', 'Dinner: Fish with brown rice and vegetables', 'Snacks: Apple with almond butter'] },
                { day: 'Thursday', meals: ['Breakfast: Whole grain cereal with milk', 'Lunch: Lentil and vegetable soup', 'Dinner: Grilled chicken with quinoa', 'Snacks: Mixed nuts'] },
                { day: 'Friday', meals: ['Breakfast: Protein pancakes', 'Lunch: Turkey burger with salad', 'Dinner: Baked fish with vegetables', 'Snacks: Fresh fruits'] },
                { day: 'Saturday', meals: ['Breakfast: Omelet with vegetables', 'Lunch: Chicken stir-fry with rice', 'Dinner: Lean beef with sweet potato', 'Snacks: Greek yogurt'] },
                { day: 'Sunday', meals: ['Breakfast: Smoothie with protein', 'Lunch: Grilled chicken salad', 'Dinner: Salmon with quinoa and vegetables', 'Snacks: Nuts and berries'] }
            ],
            tips: ['Eat 5-6 small meals throughout the day', 'Include protein with every meal', 'Focus on whole, unprocessed foods', 'Limit caffeine and sugar', 'Consider nutritional supplements']
        },
        'High': {
            title: 'High Addiction - Intensive Recovery Diet',
            days: [
                { day: 'Monday', meals: ['Breakfast: High-protein smoothie', 'Mid-morning: Protein bar', 'Lunch: Grilled chicken with quinoa and vegetables', 'Afternoon: Nuts and fruits', 'Dinner: Baked salmon with sweet potato', 'Evening: Herbal tea'] },
                { day: 'Tuesday', meals: ['Breakfast: Eggs with vegetables and whole grain toast', 'Mid-morning: Greek yogurt', 'Lunch: Turkey with brown rice and vegetables', 'Afternoon: Apple with almond butter', 'Dinner: Lean beef with quinoa', 'Evening: Chamomile tea'] },
                { day: 'Wednesday', meals: ['Breakfast: Protein oatmeal', 'Mid-morning: Nuts', 'Lunch: Chicken salad with avocado', 'Afternoon: Fresh fruits', 'Dinner: Fish with vegetables', 'Evening: Green tea'] },
                { day: 'Thursday', meals: ['Breakfast: Scrambled eggs with spinach and toast', 'Mid-morning: Protein shake', 'Lunch: Lentil soup with whole grain bread', 'Afternoon: Greek yogurt', 'Dinner: Grilled chicken with sweet potato', 'Evening: Herbal tea'] },
                { day: 'Friday', meals: ['Breakfast: Smoothie bowl with protein', 'Mid-morning: Nuts and berries', 'Lunch: Turkey wrap with vegetables', 'Afternoon: Fresh fruits', 'Dinner: Baked fish with quinoa', 'Evening: Chamomile tea'] },
                { day: 'Saturday', meals: ['Breakfast: Omelet with vegetables', 'Mid-morning: Protein bar', 'Lunch: Chicken stir-fry with rice', 'Afternoon: Mixed nuts', 'Dinner: Lean beef with vegetables', 'Evening: Green tea'] },
                { day: 'Sunday', meals: ['Breakfast: High-protein pancakes', 'Mid-morning: Greek yogurt', 'Lunch: Grilled chicken salad', 'Afternoon: Fresh fruits', 'Dinner: Salmon with brown rice', 'Evening: Herbal tea'] }
            ],
            tips: ['Eat 6 small meals to stabilize blood sugar', 'High protein intake is essential', 'Include B-vitamins and magnesium supplements', 'Avoid all processed foods and sugar', 'Stay well-hydrated with water and herbal teas', 'Consider working with a nutritionist']
        },
        'Critical': {
            title: 'Critical Addiction - Medical Supervision Required',
            days: [
                { day: 'Daily Schedule', meals: ['Breakfast (7 AM): High-protein meal with complex carbs', 'Snack (10 AM): Protein shake with fruits', 'Lunch (12 PM): Lean protein with vegetables and whole grains', 'Snack (3 PM): Nuts and fresh fruits', 'Dinner (6 PM): Fish or lean meat with vegetables', 'Evening (8 PM): Herbal tea and light snack'] }
            ],
            tips: ['MEDICAL SUPERVISION REQUIRED - Please consult with your doctor', 'Strict meal timing every 3 hours', 'High protein and complex carbohydrates', 'Nutritional supplements as prescribed', 'Avoid all triggers including caffeine and sugar', 'Individualized meal plan may be needed']
        }
    };
    
    const exercisePlans = {
        'Low': {
            title: 'Mild Addiction - Light Exercise Plan',
            weekly: [
                { day: 'Monday', exercises: ['30 min walk', '10 min stretching'] },
                { day: 'Tuesday', exercises: ['20 min yoga', '15 min light cardio'] },
                { day: 'Wednesday', exercises: ['30 min walk', '10 min stretching'] },
                { day: 'Thursday', exercises: ['Rest day - light stretching'] },
                { day: 'Friday', exercises: ['20 min yoga', '15 min light cardio'] },
                { day: 'Saturday', exercises: ['45 min walk or bike ride'] },
                { day: 'Sunday', exercises: ['Rest day'] }
            ],
            tips: ['Start slow and gradually increase intensity', 'Focus on consistency over intensity', 'Combine with meditation or mindfulness']
        },
        'Moderate': {
            title: 'Moderate Addiction - Structured Exercise Plan',
            weekly: [
                { day: 'Monday', exercises: ['30 min brisk walk', '15 min strength training', '10 min stretching'] },
                { day: 'Tuesday', exercises: ['25 min cardio (jogging/biking)', '10 min yoga'] },
                { day: 'Wednesday', exercises: ['30 min strength training', '15 min stretching'] },
                { day: 'Thursday', exercises: ['25 min cardio', '10 min meditation'] },
                { day: 'Friday', exercises: ['30 min brisk walk', '15 min strength training'] },
                { day: 'Saturday', exercises: ['45 min outdoor activity', '20 min yoga'] },
                { day: 'Sunday', exercises: ['Rest day - light stretching and meditation'] }
            ],
            tips: ['Build endurance gradually', 'Include both cardio and strength training', 'Track your progress', 'Stay hydrated during exercise']
        },
        'High': {
            title: 'High Addiction - Intensive Exercise Plan',
            weekly: [
                { day: 'Monday', exercises: ['45 min cardio (jogging/biking/swimming)', '20 min strength training', '15 min stretching'] },
                { day: 'Tuesday', exercises: ['30 min HIIT workout', '20 min yoga', '10 min meditation'] },
                { day: 'Wednesday', exercises: ['45 min strength training', '20 min cardio', '15 min stretching'] },
                { day: 'Thursday', exercises: ['30 min cardio', '20 min strength training', '15 min yoga'] },
                { day: 'Friday', exercises: ['45 min full body workout', '20 min stretching', '10 min meditation'] },
                { day: 'Saturday', exercises: ['60 min outdoor activity (hiking/biking)', '20 min yoga'] },
                { day: 'Sunday', exercises: ['Rest day - light walk and meditation'] }
            ],
            tips: ['Exercise helps reduce cravings significantly', 'Combine with therapy sessions', 'Track heart rate and progress', 'Stay consistent daily', 'Consider working with a fitness trainer']
        },
        'Critical': {
            title: 'Critical Addiction - Supervised Exercise Plan',
            weekly: [
                { day: 'Daily Schedule', exercises: ['Morning: 30-45 min moderate cardio', 'Afternoon: 20-30 min strength training or yoga', 'Evening: 15 min stretching and meditation'] }
            ],
            tips: ['SUPERVISION REQUIRED - Consult your doctor before starting', 'Start very gradually', 'Focus on recovery and mood improvement', 'Exercise should be part of comprehensive treatment', 'Monitor physical response carefully']
        }
    };
    
    // Load diet plan
    const dietPlan = dietPlans[addictionLevel] || dietPlans['Moderate'];
    const dietContent = document.getElementById('diet-plan-content');
    dietContent.innerHTML = `
        <div class="plan-container">
            <h2>${dietPlan.title}</h2>
            ${dietPlan.days.map(day => `
                <div class="plan-day">
                    <h3>${day.day}</h3>
                    ${generatePlanItems(day.meals, 'diet', day.day, dietCheckState)}
                </div>
            `).join('')}
            <div class="plan-day">
                <h3>Important Tips</h3>
                ${generatePlanItems(dietPlan.tips, 'diet', 'Tips', dietCheckState, true)}
            </div>
        </div>
    `;
    
    // Load exercise plan
    const exercisePlan = exercisePlans[addictionLevel] || exercisePlans['Moderate'];
    const exerciseContent = document.getElementById('exercise-plan-content');
    exerciseContent.innerHTML = `
        <div class="plan-container">
            <h2>${exercisePlan.title}</h2>
            ${exercisePlan.weekly.map(day => `
                <div class="plan-day">
                    <h3>${day.day}</h3>
                    ${generatePlanItems(day.exercises, 'exercise', day.day, exerciseCheckState)}
                </div>
            `).join('')}
            <div class="plan-day">
                <h3>Exercise Tips</h3>
                ${generatePlanItems(exercisePlan.tips, 'exercise', 'Tips', exerciseCheckState, true)}
            </div>
        </div>
    `;
}

function getPlanCheckboxKey(type) {
    const email = localStorage.getItem('userEmail') || 'guest';
    return `helix_plan_check_${type}_${email}`;
}

function loadPlanCheckboxState(type) {
    try {
        return JSON.parse(localStorage.getItem(getPlanCheckboxKey(type))) || {};
    } catch (err) {
        console.warn('Failed to parse plan checkbox state for', type, err);
        return {};
    }
}

function savePlanCheckboxState(type, state) {
    localStorage.setItem(getPlanCheckboxKey(type), JSON.stringify(state));
}

function togglePlanItem(type, encodedDayKey, index, checked) {
    const dayKey = decodeURIComponent(encodedDayKey);
    const state = loadPlanCheckboxState(type);
    if (!state[dayKey]) state[dayKey] = {};
    state[dayKey][index] = checked;
    savePlanCheckboxState(type, state);
}

function handlePlanCheckboxChange(checkbox, type, encodedDayKey, index) {
    const label = checkbox.closest('.plan-item-label');
    if (label) {
        label.classList.toggle('completed', checkbox.checked);
    }
    togglePlanItem(type, encodedDayKey, index, checkbox.checked);
    try { updateAllBadges(); } catch (e) { /* ignore */ }
}

function generatePlanItems(items, type, dayLabel, state, isTips = false) {
    const savedState = state || {};
    const label = dayLabel || (type === 'diet' ? 'Meal' : 'Exercise');
    return items.map((text, idx) => {
        const dayKey = label;
        const isChecked = !!(savedState[dayKey] && savedState[dayKey][idx]);
        const encodedDayKey = encodeURIComponent(dayKey);
        const checkbox = isTips ? '' : `
            <input type="checkbox" class="plan-checkbox" ${isChecked ? 'checked' : ''} 
                onchange="handlePlanCheckboxChange(this, '${type}', '${encodedDayKey}', ${idx})">
        `;
        // For diet items, prefer icons from images/ (fruit.png / veg.png) with SVG fallback.
        let icon = '';
        if (type === 'diet' && !isTips) {
            const fruitSvg = `<svg class="inline-icon" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="fruit"><path fill="#FF4D4F" d="M17.5 6.5c-.7.2-1.4.3-2.1.1-.3-.1-.6-.3-.9-.5-.3-.2-.6-.5-.9-.8-.3-.3-.6-.6-1-.9-1-.8-2.9-.8-4 0-.3.2-.6.5-.9.8-.3.3-.6.6-.9.8-.3.2-.6.4-.9.5-.7.2-1.4.1-2.1-.1.2.8.6 1.6 1.2 2.3.9 1 2.1 1.7 3.4 1.8.3 0 .6 0 .9-.1.3-.1.6-.2.9-.2.3 0 .6.1.9.2.3.1.6.1.9.1 1.3 0 2.5-.6 3.4-1.6.6-.6 1-1.4 1.2-2.3zM12 22c4.4 0 8-2.9 8-6.5S16.4 9 12 9 4 11.9 4 15.5 7.6 22 12 22z"/></svg>`;
            const vegSvg = `<svg class="inline-icon" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="vegetable"><path fill="#6FCF97" d="M12 2l3 3 1-1 1 1-2 2 3 3-8 8-4-4 8-8-3-3 1-1 1 1z"/></svg>`;

            // Try to use an icon file based on the item text (slugified). Fall back to group icons in LOGO.
            const slug = text.toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '').slice(0, 60);
            // preferred filenames to try (png)
            const tryFiles = [`${slug}.png`, `${slug}.jpg`, `icons8-${slug}.png`, `icons8-${slug}-50.png`, 'icons8-fruits-and-vegetables-64.png', 'icons8-group-of-fruits-50.png', 'icons8-fruit-bag-50.png'];
            // Build an img tag that points to LOGO/first option; onerror it will hide itself leaving SVG visible
            const imgSrc = `LOGO/${tryFiles[0]}`;
            const imgTag = `<img class="plan-icon" src="${imgSrc}" onload="this.nextElementSibling&&(this.nextElementSibling.style.display='none')" onerror="this.style.display='none'" style="width:20px;height:20px;vertical-align:middle">`;
            // The fallback SVG will be visible if the image doesn't load
            icon = imgTag + (idx % 2 === 0 ? fruitSvg : vegSvg);
        }

        return `
            <div class="plan-item plan-item-with-checkbox">
                <label class="plan-item-label ${isChecked ? 'completed' : ''}">
                    ${checkbox}
                    ${icon}
                    <span>${text}</span>
                </label>
            </div>
        `;
    }).join('');
}

window.handlePlanCheckboxChange = handlePlanCheckboxChange;

async function loadTracker() {
    const tbody = document.getElementById('tracker-tbody');
    tbody.innerHTML = '';
    
    // Generate dates for current week
    const today = new Date();
    today.setDate(today.getDate() + (currentWeek - 1) * 7);
    const startOfWeek = new Date(today);
    const day = startOfWeek.getDay();
    const diff = startOfWeek.getDate() - day + (day === 0 ? -6 : 1); // Adjust to Monday
    startOfWeek.setDate(diff);
    
    const endOfWeek = new Date(startOfWeek);
    endOfWeek.setDate(startOfWeek.getDate() + 6);
    
    let progressMap = {};
    const startDateStr = startOfWeek.toISOString().split('T')[0];
    const endDateStr = endOfWeek.toISOString().split('T')[0];

    if (window.helixAPI?.patient?.getProgress) {
        try {
            const response = await window.helixAPI.patient.getProgress(startDateStr, endDateStr);
            if (response?.progress) {
                response.progress.forEach(p => {
                    const dateStr = p.date || new Date(p.date).toISOString().split('T')[0];
                    progressMap[dateStr] = {
                        mood: p.mood,
                        cravings: p.cravings,
                        exercise: p.exercise,
                        diet: p.diet,
                        sleep: p.sleep,
                        notes: p.notes
                    };
                });
            }
        } catch (error) {
            console.warn('Backend progress API failed, using local storage fallback.', error);
        }
    }

    // Fallback to local storage when API missing or returned nothing
    if (Object.keys(progressMap).length === 0) {
        progressMap = loadProgressFromStorage();
    } else {
        saveProgressToStorage(progressMap);
    }
        
    for (let i = 0; i < 7; i++) {
        const date = new Date(startOfWeek);
        date.setDate(startOfWeek.getDate() + i);
        const dateStr = date.toISOString().split('T')[0];
        
        const dayData = progressMap[dateStr] || {};
        
        const row = document.createElement('tr');
        row.innerHTML = `
                <td>${date.toLocaleDateString()}</td>
                <td>
                    <select class="tracker-input" onchange="saveTrackerData('${dateStr}', 'mood', this.value)">
                        <option value="">Select</option>
                        <option value="Excellent" ${dayData.mood === 'Excellent' ? 'selected' : ''}>Excellent</option>
                        <option value="Good" ${dayData.mood === 'Good' ? 'selected' : ''}>Good</option>
                        <option value="Fair" ${dayData.mood === 'Fair' ? 'selected' : ''}>Fair</option>
                        <option value="Poor" ${dayData.mood === 'Poor' ? 'selected' : ''}>Poor</option>
                    </select>
                </td>
                <td>
                    <select class="tracker-input" onchange="saveTrackerData('${dateStr}', 'cravings', this.value)">
                        <option value="">Select</option>
                        <option value="None" ${dayData.cravings === 'None' ? 'selected' : ''}>None</option>
                        <option value="Mild" ${dayData.cravings === 'Mild' ? 'selected' : ''}>Mild</option>
                        <option value="Moderate" ${dayData.cravings === 'Moderate' ? 'selected' : ''}>Moderate</option>
                        <option value="Strong" ${dayData.cravings === 'Strong' ? 'selected' : ''}>Strong</option>
                    </select>
                </td>
                <td>
                    <input type="text" class="tracker-input" value="${dayData.exercise || ''}" 
                           onchange="saveTrackerData('${dateStr}', 'exercise', this.value)" 
                           placeholder="e.g., 30 min walk">
                </td>
                <td>
                    <select class="tracker-input" onchange="saveTrackerData('${dateStr}', 'diet', this.value)">
                        <option value="">Select</option>
                        <option value="Full" ${dayData.diet === 'Full' ? 'selected' : ''}>Full</option>
                        <option value="Partial" ${dayData.diet === 'Partial' ? 'selected' : ''}>Partial</option>
                        <option value="None" ${dayData.diet === 'None' ? 'selected' : ''}>None</option>
                    </select>
                </td>
                <td>
                    <input type="number" class="tracker-input" value="${dayData.sleep || ''}" 
                           onchange="saveTrackerData('${dateStr}', 'sleep', this.value)" 
                           placeholder="Hours" min="0" max="24">
                </td>
                <td>
                    <input type="text" class="tracker-input" value="${dayData.notes || ''}" 
                           onchange="saveTrackerData('${dateStr}', 'notes', this.value)" 
                           placeholder="Notes...">
                </td>
            `;
        tbody.appendChild(row);
    }
    
    const startLabel = startOfWeek.toLocaleDateString();
    const endLabel = endOfWeek.toLocaleDateString();
    document.getElementById('current-week').textContent = `Week ${currentWeek} (${startLabel} - ${endLabel})`;
}

async function saveTrackerData(date, field, value) {
    const storedProgress = loadProgressFromStorage();
    storedProgress[date] = {
        ...(storedProgress[date] || {}),
        [field]: value
    };
    saveProgressToStorage(storedProgress);
    try { updateTrackerBadge(); } catch (e) { /* ignore */ }

    const payload = {
        date,
        mood: storedProgress[date].mood || '',
        cravings: storedProgress[date].cravings || '',
        exercise: storedProgress[date].exercise || '',
        diet: storedProgress[date].diet || '',
        sleep: storedProgress[date].sleep ? Number(storedProgress[date].sleep) : undefined,
        notes: storedProgress[date].notes || ''
    };

    if (window.helixAPI?.patient?.saveProgress) {
        try {
            await window.helixAPI.patient.saveProgress(payload);
        } catch (error) {
            console.warn('Failed to save progress to backend (saved locally instead).', error);
        }
    } else {
        console.info('No backend saveProgress API detected. Data stored locally only.');
    }
}

async function changeWeek(delta) {
    currentWeek += delta;
    if (currentWeek < 1) currentWeek = 1;
    await loadTracker();
}

// Save the currently visible week's tracker data to backend (one entry per date)
async function saveTrackerWeek() {
    const today = new Date();
    today.setDate(today.getDate() + (currentWeek - 1) * 7);
    const startOfWeek = new Date(today);
    const day = startOfWeek.getDay();
    const diff = startOfWeek.getDate() - day + (day === 0 ? -6 : 1); // Adjust to Monday
    startOfWeek.setDate(diff);

    const progressMap = loadProgressFromStorage();
    const patientId = patientData?._id || localStorage.getItem('userId');

    // Collect each day's data and save
    for (let i = 0; i < 7; i++) {
        const date = new Date(startOfWeek);
        date.setDate(startOfWeek.getDate() + i);
        const dateStr = date.toISOString().split('T')[0];

        const dayData = progressMap[dateStr] || {};

        const payload = {
            patientId,
            date: dateStr,
            mood: dayData.mood || '',
            cravings: dayData.cravings || '',
            exercise: dayData.exercise || '',
            diet: dayData.diet || '',
            sleep: dayData.sleep ? Number(dayData.sleep) : undefined,
            notes: dayData.notes || ''
        };

        if (window.helixAPI?.patient?.saveProgress) {
            try {
                await window.helixAPI.patient.saveProgress(payload);
            } catch (err) {
                console.warn('Failed to save progress for', dateStr, err);
            }
        }
    }

    // Persist locally as well and notify user
    saveProgressToStorage(progressMap);
    alert('Week saved. Doctor will be able to view the updated tracker.');
}

function updateActivityList() {
    const activities = JSON.parse(localStorage.getItem('activities') || '[]');
    const list = document.getElementById('recent-activities');
    list.innerHTML = activities.slice(0, 5).map(activity => {
        const date = new Date(activity.date).toLocaleDateString();
        return `<li>${date}: ${activity.text}</li>`;
    }).join('');
}

function initializeSocket() {
    if (typeof io === 'undefined') {
        console.warn('Socket.io not loaded');
        return;
    }
    // Prefer the page origin so socket connects to same host/port the page was served from
    const SOCKET_BASE = (window.location && window.location.origin) ? window.location.origin : 'http://localhost:5000';

    // Force websocket transport (avoids long polling 404 issues) and add diagnostics
    socket = io(SOCKET_BASE, {
        transports: ['websocket'],
        path: '/socket.io',
        reconnectionAttempts: 10,
        timeout: 20000
    });

    const joinRoom = () => {
        const id = patientData?._id || localStorage.getItem('userId');
        if (id) {
            socket.emit('join-patient', id);
            console.log('Joining patient room:', `patient_${id}`);
        }
    };

    socket.on('connect', () => {
        console.log('Socket connected:', socket.id, 'to', SOCKET_BASE);
        joinRoom();
    });

    socket.on('connect_error', (err) => {
        console.warn('Socket connect_error:', err && err.message ? err.message : err);
    });

    socket.on('reconnect_attempt', (attempt) => {
        console.log('Socket reconnect attempt:', attempt);
    });

    socket.on('new-message', (message) => {
        const id = patientData?._id || localStorage.getItem('userId');
        if (!message || !id) return;
        // Normalize IDs to string for comparison
        const msgPid = message.patientId ? String(message.patientId) : null;
        if (msgPid && msgPid === String(id)) {
            appendMessage(message);
        }
    });

    socket.on('disconnect', (reason) => {
        console.log('Socket disconnected:', reason);
    });
}

async function loadChatHistory() {
    const chatMessages = document.getElementById('chat-messages');
    const patientId = patientData?._id || localStorage.getItem('userId');
    if (!window.helixAPI?.chat?.getMessages || !patientId) {
        chatMessages.innerHTML = `
            <div class="message doctor-message">
                <div class="message-header">
                    <strong>Dr. Smith</strong>
                    <span class="message-time">Today</span>
                </div>
                <div class="message-content">Hello! How are you feeling today? Feel free to message me anytime.</div>
            </div>
        `;
        return;
    }
    
    try {
        resetPatientChatMessages();
        const response = await window.helixAPI.chat.getMessages(patientId);
        if (!response.messages || response.messages.length === 0) {
            chatMessages.innerHTML = `
                <div class="message doctor-message">
                    <div class="message-header">
                        <strong>Dr. Smith</strong>
                        <span class="message-time">Today</span>
                    </div>
                    <div class="message-content">Hello! How are you feeling today? Feel free to message me anytime.</div>
                </div>
            `;
        } else {
            response.messages.forEach(msg => appendMessage(msg));
        }
    } catch (error) {
        console.error('Failed to load chat history:', error);
        chatMessages.innerHTML = `<p class="info-message">Unable to load messages.</p>`;
    }
}

function formatMessage(msg) {
    const date = new Date(msg.createdAt);
    return `
        <div class="message ${msg.sender === 'doctor' ? 'doctor-message' : 'patient-message'}">
            <div class="message-header">
                <strong>${msg.sender === 'doctor' ? 'Dr. Smith' : 'You'}</strong>
                <span class="message-time">${date.toLocaleString()}</span>
            </div>
            <div class="message-content">${msg.message}</div>
        </div>
    `;
}

function appendMessage(message) {
    if (!message) return;
    const messageId = getPatientChatMessageId(message);
    if (deliveredChatMessageIds.has(messageId)) return;
    deliveredChatMessageIds.add(messageId);
    
    const chatMessages = document.getElementById('chat-messages');
    if (!chatMessages) return;
    
    const messageDiv = document.createElement('div');
    messageDiv.innerHTML = formatMessage(message);
    chatMessages.appendChild(messageDiv.firstElementChild);
    chatMessages.scrollTop = chatMessages.scrollHeight;
    // If user is not currently viewing chat, show nav badge
    try {
        const chatSection = document.getElementById('chat');
        if (!chatSection || !chatSection.classList.contains('active')) {
            setNavBadge('chat', true);
        }
    } catch (e) { /* ignore */ }
}

// ----------------- Notification badge helpers -----------------
function setNavBadge(name, show) {
    try {
        const el = document.getElementById('nav-badge-' + name);
        if (!el) return;
        if (show) el.classList.add('show'); else el.classList.remove('show');
    } catch (e) { console.warn('setNavBadge error', e); }
}

function updateAllBadges() {
    try {
        updateDietBadge();
        updateExerciseBadge();
        updateTrackerBadge();
        // chat badge is handled via appendMessage/socket events
    } catch (e) { console.warn('updateAllBadges', e); }
}

function updateDietBadge() {
    try {
        if (!addictionLevel) { setNavBadge('diet', false); return; }
        const saved = loadPlanCheckboxState('diet') || {};
        const todayName = new Date().toLocaleDateString('en-US', { weekday: 'long' });
        const dayState = saved[todayName] || {};
        // If any item for today is unchecked or no state exists -> show badge
        const hasItems = Object.keys(dayState).length > 0;
        const anyUnchecked = !hasItems || Object.values(dayState).some(v => !v);
        setNavBadge('diet', anyUnchecked);
    } catch (e) { console.warn('updateDietBadge', e); }
}

function updateExerciseBadge() {
    try {
        if (!addictionLevel) { setNavBadge('exercise', false); return; }
        const saved = loadPlanCheckboxState('exercise') || {};
        const todayName = new Date().toLocaleDateString('en-US', { weekday: 'long' });
        const dayState = saved[todayName] || {};
        const hasItems = Object.keys(dayState).length > 0;
        const anyUnchecked = !hasItems || Object.values(dayState).some(v => !v);
        setNavBadge('exercise', anyUnchecked);
    } catch (e) { console.warn('updateExerciseBadge', e); }
}

function updateTrackerBadge() {
    try {
        const progress = loadProgressFromStorage() || {};
        const today = new Date().toISOString().split('T')[0];
        const todayData = progress[today] || {};
        // show badge if any key is missing or empty (mood, cravings, exercise, diet, sleep, notes)
        const required = ['mood','cravings','exercise','diet','sleep','notes'];
        const needsFill = required.some(k => !todayData[k]);
        setNavBadge('tracker', needsFill);
    } catch (e) { console.warn('updateTrackerBadge', e); }
}

async function sendMessage() {
    const input = document.getElementById('chat-input');
    const text = input.value.trim();
    if (!text) return;
    
    const patientId = patientData?._id || localStorage.getItem('userId');
    if (!patientId) {
        alert('Patient data not loaded. Please refresh the page.');
        return;
    }
    
    let savedMessage = null;
    if (window.helixAPI?.chat?.sendMessage) {
        try {
            const response = await window.helixAPI.chat.sendMessage(patientId, text, 'patient');
            savedMessage = response.chatMessage || response.message;
        } catch (error) {
            console.warn('Chat send API unavailable, storing locally instead.', error);
        }
    }
    
    appendMessage(savedMessage || {
        sender: 'patient',
        message: text,
        createdAt: new Date(),
        patientId
    });
    
    input.value = '';
}

// Allow Enter key to send message
document.addEventListener('DOMContentLoaded', function() {
    const chatInput = document.getElementById('chat-input');
    if (chatInput) {
        chatInput.addEventListener('keypress', function(e) {
            if (e.key === 'Enter') {
                sendMessage();
            }
        });
    }
});

// ============ REMINDER & NOTIFICATION FUNCTIONS ============

let reminderIntervals = [];
let notificationPermission = 'default';

function initializeReminders() {
    checkNotificationPermission();
    loadReminderSettings();
    setupReminderIntervals();
}

function setupNotificationCheck() {
    // Check for notifications every minute
    setInterval(() => {
        checkAndSendReminders();
    }, 60000); // Check every minute
}

function checkNotificationPermission() {
    if (!('Notification' in window)) {
        document.getElementById('permission-status').textContent = 'Not Supported';
        document.getElementById('permission-status').style.color = 'red';
        return;
    }
    
    notificationPermission = Notification.permission;
    updatePermissionStatus();
}

function updatePermissionStatus() {
    const statusEl = document.getElementById('permission-status');
    const btnEl = document.getElementById('permission-btn');
    
    if (notificationPermission === 'granted') {
        statusEl.textContent = 'Granted ✓';
        statusEl.style.color = 'green';
        btnEl.textContent = 'Notifications Enabled';
        btnEl.disabled = true;
        btnEl.style.background = 'var(--secondary-color)';
    } else if (notificationPermission === 'denied') {
        statusEl.textContent = 'Denied ✗';
        statusEl.style.color = 'red';
        btnEl.textContent = 'Permission Denied';
        btnEl.disabled = true;
    } else {
        statusEl.textContent = 'Not Requested';
        statusEl.style.color = 'orange';
        btnEl.textContent = 'Enable Notifications';
        btnEl.disabled = false;
    }
}

async function requestNotificationPermission() {
    if (!('Notification' in window)) {
        alert('Your browser does not support notifications');
        return;
    }
    
    try {
        const permission = await Notification.requestPermission();
        notificationPermission = permission;
        updatePermissionStatus();
        
        if (permission === 'granted') {
            showNotification('Notifications Enabled', 'You will now receive exercise reminders!');
            setupReminderIntervals();
        }
    } catch (error) {
        console.error('Error requesting notification permission:', error);
    }
}

function showNotification(title, body, tag = 'helix-reminder') {
    if (Notification.permission === 'granted') {
        const notification = new Notification(title, {
            body: body,
            icon: '🔔',
            tag: tag,
            badge: '🔔'
        });
        
        notification.onclick = function() {
            window.focus();
            notification.close();
        };
        
        // Auto close after 5 seconds
        setTimeout(() => {
            notification.close();
        }, 5000);
        
        // Add to reminder history
        addToReminderHistory(title, body);
    }
}

function loadReminderSettings() {
    const settings = JSON.parse(localStorage.getItem('reminderSettings') || '{}');
    
    if (settings.enabled !== undefined) {
        document.getElementById('notifications-enabled').checked = settings.enabled;
    }
    if (settings.morningTime) {
        document.getElementById('morning-time').value = settings.morningTime;
    }
    if (settings.eveningTime) {
        document.getElementById('evening-time').value = settings.eveningTime;
    }
    if (settings.dietTime) {
        document.getElementById('diet-time').value = settings.dietTime;
    }
    
    updateReminderStatus();
}

function saveReminderSettings() {
    const settings = {
        enabled: document.getElementById('notifications-enabled').checked,
        morningTime: document.getElementById('morning-time').value,
        eveningTime: document.getElementById('evening-time').value,
        dietTime: document.getElementById('diet-time').value
    };
    
    localStorage.setItem('reminderSettings', JSON.stringify(settings));
    setupReminderIntervals();
    updateReminderStatus();
}

function toggleNotifications() {
    saveReminderSettings();
    if (document.getElementById('notifications-enabled').checked && Notification.permission !== 'granted') {
        requestNotificationPermission();
    }
}

function setupReminderIntervals() {
    // Clear existing intervals
    reminderIntervals.forEach(interval => clearInterval(interval));
    reminderIntervals = [];
    
    const settings = JSON.parse(localStorage.getItem('reminderSettings') || '{}');
    if (!settings.enabled || Notification.permission !== 'granted') {
        return;
    }
    
    // Set up daily reminders based on saved times
    checkAndSendReminders();
}

function checkAndSendReminders() {
    const settings = JSON.parse(localStorage.getItem('reminderSettings') || '{}');
    if (!settings.enabled || Notification.permission !== 'granted') {
        return;
    }
    
    const now = new Date();
    const currentTime = now.getHours() * 60 + now.getMinutes(); // Time in minutes
    const today = now.toISOString().split('T')[0];
    
    // Check if reminders were already sent today
    const sentToday = JSON.parse(localStorage.getItem('remindersSentToday') || '{}');
    
    // Morning exercise reminder
    if (settings.morningTime) {
        const [hours, minutes] = settings.morningTime.split(':').map(Number);
        const reminderTime = hours * 60 + minutes;
        const reminderKey = `${today}-morning`;
        
        if (currentTime >= reminderTime && currentTime < reminderTime + 5 && !sentToday[reminderKey]) {
            const exercisePlan = getTodaysExercise();
            showNotification(
                '🌅 Morning Exercise Reminder',
                exercisePlan || 'Time for your morning exercise! Check your exercise plan.',
                reminderKey
            );
            sentToday[reminderKey] = true;
        }
    }
    
    // Diet reminder
    if (settings.dietTime) {
        const [hours, minutes] = settings.dietTime.split(':').map(Number);
        const reminderTime = hours * 60 + minutes;
        const reminderKey = `${today}-diet`;
        
        if (currentTime >= reminderTime && currentTime < reminderTime + 5 && !sentToday[reminderKey]) {
            showNotification(
                '🍽️ Meal Reminder',
                'Time for your meal! Remember to follow your diet plan.',
                reminderKey
            );
            sentToday[reminderKey] = true;
        }
    }
    
    // Evening exercise reminder
    if (settings.eveningTime) {
        const [hours, minutes] = settings.eveningTime.split(':').map(Number);
        const reminderTime = hours * 60 + minutes;
        const reminderKey = `${today}-evening`;
        
        if (currentTime >= reminderTime && currentTime < reminderTime + 5 && !sentToday[reminderKey]) {
            const exercisePlan = getTodaysExercise();
            showNotification(
                '🌆 Evening Exercise Reminder',
                exercisePlan || 'Time for your evening exercise! Check your exercise plan.',
                reminderKey
            );
            sentToday[reminderKey] = true;
        }
    }
    
    localStorage.setItem('remindersSentToday', JSON.stringify(sentToday));
    
    // Reset sent reminders for next day
    const lastReset = localStorage.getItem('reminderResetDate');
    if (lastReset !== today) {
        localStorage.setItem('reminderResetDate', today);
        localStorage.setItem('remindersSentToday', JSON.stringify({}));
    }
    
    updateNextReminder();
}

function getTodaysExercise() {
    if (!addictionLevel) return null;
    
    const today = new Date().getDay(); // 0 = Sunday, 1 = Monday, etc.
    const dayNames = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
    const dayName = dayNames[today];
    
    const exercisePlans = {
        'Low': {
            'Monday': '30 min walk, 10 min stretching',
            'Tuesday': '20 min yoga, 15 min light cardio',
            'Wednesday': '30 min walk, 10 min stretching',
            'Thursday': 'Rest day - light stretching',
            'Friday': '20 min yoga, 15 min light cardio',
            'Saturday': '45 min walk or bike ride',
            'Sunday': 'Rest day'
        },
        'Moderate': {
            'Monday': '30 min brisk walk, 15 min strength training, 10 min stretching',
            'Tuesday': '25 min cardio (jogging/biking), 10 min yoga',
            'Wednesday': '30 min strength training, 15 min stretching',
            'Thursday': '25 min cardio, 10 min meditation',
            'Friday': '30 min brisk walk, 15 min strength training',
            'Saturday': '45 min outdoor activity, 20 min yoga',
            'Sunday': 'Rest day - light stretching and meditation'
        },
        'High': {
            'Monday': '45 min cardio, 20 min strength training, 15 min stretching',
            'Tuesday': '30 min HIIT workout, 20 min yoga, 10 min meditation',
            'Wednesday': '45 min strength training, 20 min cardio, 15 min stretching',
            'Thursday': '30 min cardio, 20 min strength training, 15 min yoga',
            'Friday': '45 min full body workout, 20 min stretching, 10 min meditation',
            'Saturday': '60 min outdoor activity (hiking/biking), 20 min yoga',
            'Sunday': 'Rest day - light walk and meditation'
        },
        'Critical': {
            'Daily': '30-45 min moderate cardio in morning, 20-30 min strength training or yoga in afternoon, 15 min stretching and meditation in evening'
        }
    };
    
    const plan = exercisePlans[addictionLevel] || exercisePlans['Moderate'];
    if (addictionLevel === 'Critical') {
        return plan['Daily'];
    }
    return plan[dayName] || 'Check your exercise plan';
}

function updateTodayExercises() {
    if (!addictionLevel || !quizCompleted) {
        return;
    }
    
    const todayExercise = getTodaysExercise();
    const todayDiv = document.getElementById('today-exercises');
    
    if (todayExercise) {
        const today = new Date().toLocaleDateString('en-US', { weekday: 'long' });
        todayDiv.innerHTML = `
            <div class="today-exercise-item">
                <h3>${today}'s Exercise Plan</h3>
                <p><strong>Exercises:</strong> ${todayExercise}</p>
                <p class="exercise-tip">💡 Remember: Regular exercise helps reduce cravings and improve mood!</p>
            </div>
        `;
    }
}

function updateReminderStatus() {
    const settings = JSON.parse(localStorage.getItem('reminderSettings') || '{}');
    const statusEl = document.getElementById('reminders-active-status');
    
    if (settings.enabled && Notification.permission === 'granted') {
        statusEl.textContent = 'Active ✓';
        statusEl.style.color = 'green';
    } else {
        statusEl.textContent = 'Inactive';
        statusEl.style.color = 'red';
    }
    
    updateNextReminder();
}

function updateNextReminder() {
    const settings = JSON.parse(localStorage.getItem('reminderSettings') || '{}');
    const nextReminderEl = document.getElementById('next-reminder');
    
    if (!settings.enabled || Notification.permission !== 'granted') {
        nextReminderEl.textContent = '-';
        return;
    }
    
    const now = new Date();
    const currentTime = now.getHours() * 60 + now.getMinutes();
    let nextTime = null;
    let nextLabel = '';
    
    // Find next reminder time
    if (settings.morningTime) {
        const [hours, minutes] = settings.morningTime.split(':').map(Number);
        const reminderTime = hours * 60 + minutes;
        if (reminderTime > currentTime) {
            nextTime = reminderTime;
            nextLabel = 'Morning Exercise';
        }
    }
    
    if (settings.dietTime) {
        const [hours, minutes] = settings.dietTime.split(':').map(Number);
        const reminderTime = hours * 60 + minutes;
        if (!nextTime || (reminderTime > currentTime && reminderTime < nextTime)) {
            nextTime = reminderTime;
            nextLabel = 'Meal Reminder';
        }
    }
    
    if (settings.eveningTime) {
        const [hours, minutes] = settings.eveningTime.split(':').map(Number);
        const reminderTime = hours * 60 + minutes;
        if (!nextTime || (reminderTime > currentTime && reminderTime < nextTime)) {
            nextTime = reminderTime;
            nextLabel = 'Evening Exercise';
        }
    }
    
    if (nextTime) {
        const hours = Math.floor(nextTime / 60);
        const minutes = nextTime % 60;
        nextReminderEl.textContent = `${nextLabel} at ${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}`;
    } else {
        nextReminderEl.textContent = 'All reminders sent for today';
    }
}

function addToReminderHistory(title, body) {
    const history = JSON.parse(localStorage.getItem('reminderHistory') || '[]');
    history.unshift({
        title: title,
        body: body,
        time: new Date().toISOString()
    });
    
    // Keep only last 50 reminders
    if (history.length > 50) {
        history.pop();
    }
    
    localStorage.setItem('reminderHistory', JSON.stringify(history));
    loadReminderHistory();
}

function loadReminderHistory() {
    const history = JSON.parse(localStorage.getItem('reminderHistory') || '[]');
    const historyDiv = document.getElementById('reminder-history');
    
    if (history.length === 0) {
        historyDiv.innerHTML = '<p>No reminders sent yet. Enable notifications to start receiving reminders.</p>';
        return;
    }
    
    historyDiv.innerHTML = history.slice(0, 10).map(item => {
        const date = new Date(item.time);
        return `
            <div class="reminder-history-item">
                <strong>${item.title}</strong>
                <p>${item.body}</p>
                <small>${date.toLocaleString()}</small>
            </div>
        `;
    }).join('');
}

// ========== Profile Photo & Edit Functions ==========
function loadProfilePhoto() {
    try {
        const email = localStorage.getItem('userEmail') || 'guest';
        const photoData = localStorage.getItem(`helix_profile_photo_${email}`);
        const photoImg = document.getElementById('profile-photo');
        const photoPlaceholder = document.getElementById('profile-photo-placeholder');
        
        if (photoData && photoImg) {
            photoImg.src = photoData;
            photoImg.style.display = 'block';
            if (photoPlaceholder) photoPlaceholder.style.display = 'none';
        }
    } catch (e) { console.warn('loadProfilePhoto', e); }
}

function handleProfilePhotoUpload(event) {
    const file = event.target.files[0];
    if (!file) return;
    
    const reader = new FileReader();
    reader.onload = function(e) {
        try {
            const photoData = e.target.result;
            const email = localStorage.getItem('userEmail') || 'guest';
            localStorage.setItem(`helix_profile_photo_${email}`, photoData);
            
            const photoImg = document.getElementById('profile-photo');
            const photoPlaceholder = document.getElementById('profile-photo-placeholder');
            if (photoImg) {
                photoImg.src = photoData;
                photoImg.style.display = 'block';
            }
            if (photoPlaceholder) photoPlaceholder.style.display = 'none';
            
            alert('Profile photo uploaded successfully!');
        } catch (error) {
            console.error('Error uploading photo:', error);
            alert('Failed to upload photo');
        }
    };
    reader.readAsDataURL(file);
}

function removeProfilePhoto() {
    try {
        const email = localStorage.getItem('userEmail') || 'guest';
        localStorage.removeItem(`helix_profile_photo_${email}`);
        
        const photoImg = document.getElementById('profile-photo');
        const photoPlaceholder = document.getElementById('profile-photo-placeholder');
        if (photoImg) {
            photoImg.src = '';
            photoImg.style.display = 'none';
        }
        if (photoPlaceholder) photoPlaceholder.style.display = 'block';
        
        alert('Profile photo removed');
    } catch (e) { console.warn('removeProfilePhoto', e); }
}

function toggleEditMode(section) {
    try {
        const displayDiv = document.getElementById(`${section}-display`);
        const editDiv = document.getElementById(`${section}-edit`);
        
        if (!displayDiv || !editDiv) return;
        
        const isEditing = editDiv.style.display !== 'none';
        
        if (isEditing) {
            // Cancel edit
            editDiv.style.display = 'none';
            displayDiv.style.display = 'block';
        } else {
            // Enter edit mode
            prepareEditForm(section);
            editDiv.style.display = 'block';
            displayDiv.style.display = 'none';
        }
    } catch (e) { console.warn('toggleEditMode', e); }
}

function prepareEditForm(section) {
    try {
        if (section === 'account') {
            document.getElementById('edit-name').value = document.getElementById('profile-name').textContent;
            document.getElementById('edit-age').value = document.getElementById('profile-age').textContent;
        } else if (section === 'medical') {
            document.getElementById('edit-address').value = document.getElementById('profile-address').textContent;
            document.getElementById('edit-medical').value = document.getElementById('profile-medical').textContent;
        }
    } catch (e) { console.warn('prepareEditForm', e); }
}

function saveProfileChanges(section) {
    try {
        if (section === 'account') {
            const name = document.getElementById('edit-name').value.trim();
            const age = document.getElementById('edit-age').value.trim();
            
            if (!name) {
                alert('Name cannot be empty');
                return;
            }
            
            localStorage.setItem('userName', name);
            if (age) localStorage.setItem('userAge', age);
            
            document.getElementById('profile-name').textContent = name;
            document.getElementById('patient-name').textContent = name;
            document.getElementById('profile-age').textContent = age || '-';
            document.getElementById('patient-age').textContent = age || '-';
            
        } else if (section === 'medical') {
            const address = document.getElementById('edit-address').value.trim();
            const medical = document.getElementById('edit-medical').value.trim();
            
            localStorage.setItem('userAddress', address);
            localStorage.setItem('userMedicalHistory', medical);
            
            document.getElementById('profile-address').textContent = address || 'Not provided';
            document.getElementById('profile-medical').textContent = medical || 'Not provided';
        }
        
        alert('Profile updated successfully!');
        toggleEditMode(section);
    } catch (error) {
        console.error('Error saving profile:', error);
        alert('Failed to save profile changes');
    }
}


