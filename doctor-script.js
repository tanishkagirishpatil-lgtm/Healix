// Doctor Dashboard Script

let doctorData = null;
let patientsList = [];
let selectedPatientId = null;
let currentTrackingWeek = 1;
let socket = null;
const deliveredDoctorChatMessageIds = new Set();

// Initialize on page load
document.addEventListener('DOMContentLoaded', async function() {
    await checkAuth();
    await initializeDoctorDashboard();
    setupNotificationCheck();
    initializeSocket();
    // Update badges on page load
    try { updateDoctorBadges(); } catch (e) { /* ignore */ }
});

async function checkAuth() {
    // Check if user is logged in as doctor
    const userType = localStorage.getItem('userType');
    if (userType !== 'doctor') {
        window.location.href = 'index.html';
        return;
    }
}

async function initializeDoctorDashboard() {
    try {
        // Load list of patients
        await loadPatients();
        
        // Load doctor info
        const doctorEmail = localStorage.getItem('userEmail');
        const doctorName = localStorage.getItem('userName');
        document.querySelector('.logo-nav h2').textContent = `HELIX - Dr. ${doctorName || doctorEmail?.split('@')[0] || 'Doctor'}`;
    } catch (error) {
        console.error('Failed to initialize doctor dashboard:', error);
    }
}

async function loadPatients() {
    try {
        if (!window.helixAPI?.doctor?.getPatients) {
            console.warn('Doctor API not available');
            return;
        }
        
        console.log('Fetching patients from API...');
        const response = await window.helixAPI.doctor.getPatients();
        patientsList = response.patients || [];
        console.log('Patients loaded:', patientsList);
        
        // Display patients in grid
        displayPatients();
        
        // Populate patient selectors in other sections
        populatePatientSelectors();
    } catch (error) {
        console.error('Failed to load patients:', error);
        const patientsList = document.getElementById('patients-list');
        if (patientsList) {
            patientsList.innerHTML = '<p class="info-message">Failed to load patients. Make sure the server is running.</p>';
        }
    }
}

function displayPatients() {
    const patientsContainer = document.getElementById('patients-list');
    if (!patientsContainer) return;
    
    if (patientsList.length === 0) {
        patientsContainer.innerHTML = '<p class="info-message">No patients found</p>';
        return;
    }
    
    patientsContainer.innerHTML = patientsList.map(patient => `
        <div class="patient-card" onclick="selectPatient('${patient.id}')">
            <h3>${patient.name || 'Unnamed'}</h3>
            <p><strong>Age:</strong> ${patient.age || '-'}</p>
            <p><strong>Email:</strong> ${patient.email}</p>
            <p><strong>Addiction Level:</strong> <span class="level-badge">${patient.addictionLevel || 'Pending'}</span></p>
            <p><strong>Status:</strong> ${patient.status || 'Active'}</p>
            <button class="btn-primary" onclick="event.stopPropagation(); viewPatientDetails('${patient.id}')">View Details</button>
        </div>
    `).join('');
}

function populatePatientSelectors() {
    const selectors = ['history-patient-select', 'reports-patient-select', 'tracking-patient-select'];
    
    selectors.forEach(selectorId => {
        const select = document.getElementById(selectorId);
        if (select) {
            const options = patientsList.map(patient => 
                `<option value="${patient.id}">${patient.name || 'Unnamed'} (${patient.email})</option>`
            ).join('');
            select.innerHTML = '<option value="">-- Select a Patient --</option>' + options;
        }
    });
    
    // Populate chat patients list
    const chatPatients = document.getElementById('chat-patients');
    if (chatPatients) {
        chatPatients.innerHTML = patientsList.map(patient => `
            <div class="chat-patient-item" onclick="selectChatPatient('${patient.id}', '${patient.name || 'Unnamed'}')">
                <strong>${patient.name || 'Unnamed'}</strong>
                <small>${patient.email}</small>
            </div>
        `).join('');
    }
}

function selectPatient(patientId) {
    selectedPatientId = patientId;
    const patient = patientsList.find(p => p.id === patientId);
    if (patient) {
        console.log('Selected patient:', patient.name);
    }
}

function viewPatientDetails(patientId) {
    selectPatient(patientId);
    // Could navigate to a detailed view or open a modal
    alert(`View details for patient ${patientId}`);
}

function showSection(sectionId, navLink) {
    // Hide all sections
    document.querySelectorAll('.section').forEach(section => {
        section.classList.remove('active');
    });
    
    // Remove active class from nav links
    document.querySelectorAll('.nav-link').forEach(link => {
        link.classList.remove('active');
    });
    
    // Show selected section and mark nav link as active
    const section = document.getElementById(sectionId);
    if (section) {
        section.classList.add('active');
    }
    if (navLink) {
        navLink.classList.add('active');
    }
    // clear badges when opening each section
    try { 
        if (sectionId === 'doctor-chat') { setNavBadge('doctor-chat', false); } 
        else if (sectionId === 'patients') { setNavBadge('patients', false); }
        else if (sectionId === 'tracking') { setNavBadge('tracking', false); }
    } catch (e) {}
}

async function loadPatientHistory() {
    const select = document.getElementById('history-patient-select');
    const patientId = select.value;
    
    if (!patientId) {
        document.getElementById('patient-history-display').innerHTML = 
            '<p class="info-message">Select a patient to view their history</p>';
        return;
    }
    
    try {
        const patient = patientsList.find(p => p.id === patientId);
        const historyDisplay = document.getElementById('patient-history-display');
        
        historyDisplay.innerHTML = `
            <div class="patient-history">
                <h3>${patient.name || 'Unnamed'}</h3>
                <div class="history-details">
                    <p><strong>Email:</strong> ${patient.email}</p>
                    <p><strong>Age:</strong> ${patient.age || '-'}</p>
                    <p><strong>Addiction Level:</strong> <span class="level-badge">${patient.addictionLevel || 'Pending'}</span></p>
                    <p><strong>Address:</strong> ${patient.address || 'Not provided'}</p>
                    <p><strong>Medical History:</strong> ${patient.medicalHistory || 'Not provided'}</p>
                    <p><strong>Status:</strong> ${patient.status || 'Active'}</p>
                </div>
            </div>
        `;
    } catch (error) {
        console.error('Error loading patient history:', error);
        document.getElementById('patient-history-display').innerHTML = 
            '<p class="info-message error">Failed to load patient history</p>';
    }
}

async function loadPatientReports() {
    const select = document.getElementById('reports-patient-select');
    const patientId = select.value;
    
    if (!patientId) {
        document.getElementById('reports-display').innerHTML = 
            '<p class="info-message">Select a patient to view their reports</p>';
        return;
    }
    
    try {
        const patient = patientsList.find(p => p.id === patientId);
        const reportsDisplay = document.getElementById('reports-display');
        
        reportsDisplay.innerHTML = `
            <div class="patient-reports">
                <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 20px;">
                    <h3>Reports for ${patient.name || 'Unnamed'}</h3>
                    <button class="btn-primary" onclick="downloadReportPDF('${patientId}', '${(patient.name || 'Unnamed').replace(/'/g, "\\'")}')">📥 Download PDF</button>
                </div>
                <div class="report-section">
                    <h4>Addiction Assessment Report</h4>
                    <p><strong>Current Level:</strong> <span class="level-badge">${patient.addictionLevel || 'Pending Assessment'}</span></p>
                    <p>Patient has completed the addiction assessment.</p>
                </div>
                <div class="report-section">
                    <h4>Treatment Recommendations</h4>
                    <ul>
                        <li>Regular counseling sessions</li>
                        <li>Follow prescribed diet plan</li>
                        <li>Daily exercise routine</li>
                        <li>Weekly progress tracking</li>
                    </ul>
                </div>
                <div class="report-section">
                    <h4>Patient Compliance</h4>
                    <p>Monitor patient's adherence to recommended plans.</p>
                </div>
            </div>
        `;
    } catch (error) {
        console.error('Error loading patient reports:', error);
        document.getElementById('reports-display').innerHTML = 
            '<p class="info-message error">Failed to load patient reports</p>';
    }
}

let currentTrackingPatientId = null;

async function loadPatientTracking() {
    const select = document.getElementById('tracking-patient-select');
    const patientId = select.value;
    
    if (!patientId) {
        document.getElementById('tracking-display').innerHTML = 
            '<p class="info-message">Select a patient to view their progress tracking</p>';
        return;
    }
    
    currentTrackingPatientId = patientId;
    currentTrackingWeek = 1;
    
    try {
        await displayTrackingData();
    } catch (error) {
        console.error('Error loading tracking data:', error);
        document.getElementById('tracking-display').innerHTML = 
            '<p class="info-message error">Failed to load tracking data</p>';
    }
}
async function displayTrackingData() {
    // Mock tracking data (in real scenario, fetch from backend)
    const trackingDisplay = document.getElementById('tracking-display');
    
    const today = new Date();
    today.setDate(today.getDate() + (currentTrackingWeek - 1) * 7);
    const startOfWeek = new Date(today);
    const day = startOfWeek.getDay();
    const diff = startOfWeek.getDate() - day + (day === 0 ? -6 : 1);
    startOfWeek.setDate(diff);
    
    let html = '<div class="tracking-table-container"><table class="tracker-table"><thead><tr>';
    html += '<th>Date</th><th>Mood</th><th>Cravings</th><th>Exercise</th><th>Diet</th><th>Sleep</th><th>Notes</th></tr></thead><tbody>';
    
    // Try fetching progress for selected patient
    const patientId = currentTrackingPatientId || selectedPatientId;
    let progressMap = {};
    if (patientId && window.helixAPI?.patient?.getProgress) {
        try {
            const startDateStr = startOfWeek.toISOString().split('T')[0];
            const endOfWeek = new Date(startOfWeek);
            endOfWeek.setDate(startOfWeek.getDate() + 6);
            const endDateStr = endOfWeek.toISOString().split('T')[0];
            const resp = await window.helixAPI.patient.getProgress(startDateStr, endDateStr, patientId);
            if (resp && resp.progress) {
                resp.progress.forEach(p => {
                    const d = p.date || new Date(p.date).toISOString().split('T')[0];
                    progressMap[d] = p;
                });
            }
        } catch (error) {
            console.warn('Failed to fetch progress for doctor view:', error);
        }
    }

    for (let i = 0; i < 7; i++) {
        const date = new Date(startOfWeek);
        date.setDate(startOfWeek.getDate() + i);
        const iso = date.toISOString().split('T')[0];
        const dateStr = date.toLocaleDateString();
        const d = progressMap[iso] || {};
        html += `
            <tr>
                <td>${dateStr}</td>
                <td>${d.mood || '-'}</td>
                <td>${d.cravings || '-'}</td>
                <td>${d.exercise || '-'}</td>
                <td>${d.diet || '-'}</td>
                <td>${typeof d.sleep !== 'undefined' && d.sleep !== null ? d.sleep : '-'}</td>
                <td>${d.notes || '-'}</td>
            </tr>
        `;
    }
    
    html += '</tbody></table></div>';
    trackingDisplay.innerHTML = html;
    
    const startLabel = startOfWeek.toLocaleDateString();
    const endOfWeek = new Date(startOfWeek);
    endOfWeek.setDate(startOfWeek.getDate() + 6);
    const endLabel = endOfWeek.toLocaleDateString();
    document.getElementById('tracking-current-week').textContent = `Week ${currentTrackingWeek} (${startLabel} - ${endLabel})`;
}

async function changeTrackingWeek(delta) {
    currentTrackingWeek += delta;
    if (currentTrackingWeek < 1) currentTrackingWeek = 1;
    await displayTrackingData();
}

function selectChatPatient(patientId, patientName) {
    selectedPatientId = patientId;
    const chatPatients = document.getElementById('chat-patients').querySelectorAll('.chat-patient-item');
    chatPatients.forEach(item => item.classList.remove('active'));
    
    // Mark selected patient as active
    event.target.closest('.chat-patient-item').classList.add('active');
    
    // Load chat history
    loadDoctorChatHistory(patientId);
}

async function loadDoctorChatHistory(patientId) {
    const chatMessages = document.getElementById('doctor-chat-messages');
    try { setNavBadge('doctor-chat', false); } catch (e) {}
    
    try {
        if (!window.helixAPI?.chat?.getMessages) {
            chatMessages.innerHTML = `
                <div class="message doctor-message">
                    <div class="message-header">
                        <strong>System</strong>
                    </div>
                    <div class="message-content">Chat API not available</div>
                </div>
            `;
            return;
        }
        
        deliveredDoctorChatMessageIds.clear();
        const response = await window.helixAPI.chat.getMessages(patientId);
        
        if (!response.messages || response.messages.length === 0) {
            chatMessages.innerHTML = `
                <div class="message doctor-message">
                    <div class="message-header">
                        <strong>System</strong>
                    </div>
                    <div class="message-content">No previous messages. Start the conversation!</div>
                </div>
            `;
        } else {
            chatMessages.innerHTML = '';
            response.messages.forEach(msg => appendDoctorChatMessage(msg));
        }
    } catch (error) {
        console.error('Failed to load chat history:', error);
        chatMessages.innerHTML = '<p class="info-message">Unable to load messages.</p>';
    }
    // Update badges after loading chat
    try { updateDoctorBadges(); } catch (e) { /* ignore */ }
}

function formatDoctorMessage(msg) {
    const date = new Date(msg.createdAt);
    return `
        <div class="message ${msg.sender === 'doctor' ? 'doctor-message' : 'patient-message'}">
            <div class="message-header">
                <strong>${msg.sender === 'doctor' ? 'You' : 'Patient'}</strong>
                <span class="message-time">${date.toLocaleString()}</span>
            </div>
            <div class="message-content">${msg.message}</div>
        </div>
    `;
}

function appendDoctorChatMessage(message) {
    if (!message) return;
    const messageId = `${message?.sender}-${message?.message}-${message?.createdAt || Date.now()}`;
    if (deliveredDoctorChatMessageIds.has(messageId)) return;
    deliveredDoctorChatMessageIds.add(messageId);
    
    const chatMessages = document.getElementById('doctor-chat-messages');
    if (!chatMessages) return;
    
    const messageDiv = document.createElement('div');
    messageDiv.innerHTML = formatDoctorMessage(message);
    chatMessages.appendChild(messageDiv.firstElementChild);
    chatMessages.scrollTop = chatMessages.scrollHeight;
}

// Simple nav badge helper for doctor view
function setNavBadge(name, show) {
    try {
        const el = document.getElementById('nav-badge-' + name);
        if (!el) return;
        if (show) el.classList.add('show'); else el.classList.remove('show');
    } catch (e) { console.warn('setNavBadge error', e); }
}

async function sendDoctorMessage() {
    const input = document.getElementById('doctor-chat-input');
    const text = input.value.trim();
    
    if (!text || !selectedPatientId) {
        alert('Please select a patient and type a message');
        return;
    }
    
    let savedMessage = null;
    if (window.helixAPI?.chat?.sendMessage) {
        try {
            const response = await window.helixAPI.chat.sendMessage(selectedPatientId, text, 'doctor');
            savedMessage = response.chatMessage || response.message;
        } catch (error) {
            console.warn('Chat send API unavailable, storing locally instead.', error);
        }
    }
    
    appendDoctorChatMessage(savedMessage || {
        sender: 'doctor',
        message: text,
        createdAt: new Date(),
        patientId: selectedPatientId
    });
    
    input.value = '';
}

function setupNotificationCheck() {
    // Placeholder for future notification checks
}

function initializeSocket() {
    if (typeof io === 'undefined') {
        console.warn('Socket.io not loaded');
        return;
    }
    const SOCKET_BASE = (window.location && window.location.origin) ? window.location.origin : 'http://localhost:5000';

    socket = io(SOCKET_BASE, {
        transports: ['websocket'],
        path: '/socket.io',
        reconnectionAttempts: 10,
        timeout: 20000
    });

    const joinRoom = () => {
        const id = localStorage.getItem('userId');
        // Doctors join the shared 'doctors' room server-side as well
        socket.emit('join-doctor', id);
        console.log('Doctor socket joining rooms:', id ? `doctor_${id}` : '(no-id)', 'and doctors');
    };

    socket.on('connect', () => {
        console.log('Doctor socket connected:', socket.id, 'to', SOCKET_BASE);
        joinRoom();
    });

    socket.on('connect_error', (err) => {
        console.warn('Doctor socket connect_error:', err && err.message ? err.message : err);
    });

    socket.on('reconnect_attempt', (attempt) => {
        console.log('Doctor socket reconnect attempt:', attempt);
    });

    socket.on('new-patient-message', (message) => {
        if (!message) return;
        const pid = String(message.patientId);
        if (selectedPatientId && pid === String(selectedPatientId)) {
            appendDoctorChatMessage(message);
        } else {
            // show badge to indicate there's a new unread message
            try { setNavBadge('doctor-chat', true); } catch (e) {}
        }
    });

    socket.on('disconnect', (reason) => {
        console.log('Doctor socket disconnected:', reason);
    });
}

function logout() {
    // Clear local session data
    localStorage.removeItem('userType');
    localStorage.removeItem('userEmail');
    localStorage.removeItem('userId');
    localStorage.removeItem('userName');
    if (socket) {
        socket.disconnect();
    }
    window.location.href = 'index.html';
}

// Allow Enter key to send message
document.addEventListener('DOMContentLoaded', function() {
    const chatInput = document.getElementById('doctor-chat-input');
    if (chatInput) {
        chatInput.addEventListener('keypress', function(e) {
            if (e.key === 'Enter') {
                sendDoctorMessage();
            }
        });
    }
});

// ========== Doctor notification badge helpers ==========
function updateDoctorBadges() {
    try {
        updateDoctorPatientsBadge();
        updateDoctorTrackingBadge();
    } catch (e) { console.warn('updateDoctorBadges', e); }
}

function updateDoctorPatientsBadge() {
    try {
        // Show badge if any patient has unread or pending updates
        // (e.g., patient has submitted new tracker data or messages)
        const hasUnread = patientsList && patientsList.length > 0 && 
                         patientsList.some(p => p.hasUnreadMessages || p.pendingUpdates);
        setNavBadge('patients', hasUnread);
    } catch (e) { console.warn('updateDoctorPatientsBadge', e); }
}

function updateDoctorTrackingBadge() {
    try {
        // Show badge if any patient has pending tracker updates (hasn't filled today's tracker)
        const hasPendingTracking = patientsList && patientsList.length > 0 && 
                                  patientsList.some(p => !p.trackerUpdatedToday);
        setNavBadge('tracking', hasPendingTracking);
    } catch (e) { console.warn('updateDoctorTrackingBadge', e); }
}

// ========== PDF Download Function ==========
function downloadReportPDF(patientId, patientName) {
    try {
        const patient = patientsList.find(p => p.id === patientId);
        if (!patient) {
            alert('Patient not found');
            return;
        }

        const reportContent = `
<!DOCTYPE html>
<html>
<head>
    <meta charset="UTF-8">
    <style>
        body { font-family: Arial, sans-serif; margin: 20px; color: #333; }
        .header { text-align: center; margin-bottom: 30px; border-bottom: 2px solid #5b8cff; padding-bottom: 20px; }
        .header h1 { margin: 0; color: #5b8cff; }
        .header p { margin: 5px 0; font-size: 12px; color: #666; }
        .section { margin-bottom: 25px; }
        .section h3 { color: #2c3e50; border-left: 4px solid #5b8cff; padding-left: 10px; margin-top: 0; }
        .badge { display: inline-block; background: #ff6b6b; color: white; padding: 5px 12px; border-radius: 15px; font-weight: bold; font-size: 13px; }
        ul { margin: 10px 0; padding-left: 25px; }
        li { margin: 8px 0; }
        .footer { margin-top: 40px; padding-top: 20px; border-top: 1px solid #ddd; font-size: 11px; color: #999; text-align: center; }
        table { width: 100%; border-collapse: collapse; margin: 10px 0; }
        th, td { border: 1px solid #ddd; padding: 10px; text-align: left; }
        th { background-color: #f0f0f0; font-weight: bold; }
    </style>
</head>
<body>
    <div class="header">
        <h1>HELIX - Patient Report</h1>
        <p>Generated on: ${new Date().toLocaleString()}</p>
    </div>

    <div class="section">
        <h3>Patient Information</h3>
        <table>
            <tr><th>Name</th><td>${patient.name || 'Unnamed'}</td></tr>
            <tr><th>Email</th><td>${patient.email}</td></tr>
            <tr><th>Age</th><td>${patient.age || '-'}</td></tr>
            <tr><th>Status</th><td>${patient.status || 'Active'}</td></tr>
        </table>
    </div>

    <div class="section">
        <h3>Addiction Assessment Report</h3>
        <p><strong>Current Level:</strong> <span class="badge">${patient.addictionLevel || 'Pending Assessment'}</span></p>
        <p>Patient has completed the addiction assessment quiz and is being monitored for recovery progress.</p>
    </div>

    <div class="section">
        <h3>Treatment Recommendations</h3>
        <ul>
            <li>Regular counseling sessions twice a week</li>
            <li>Follow prescribed personalized diet plan</li>
            <li>Daily exercise routine as per fitness plan</li>
            <li>Weekly progress tracking and self-assessment</li>
            <li>Maintain regular communication with healthcare provider</li>
        </ul>
    </div>

    <div class="section">
        <h3>Patient Compliance & Monitoring</h3>
        <p>Patient is being monitored for:</p>
        <ul>
            <li>Adherence to recommended diet plan</li>
            <li>Completion of daily exercise routine</li>
            <li>Regular progress tracker updates</li>
            <li>Engagement in chat consultations with doctor</li>
            <li>Overall recovery progress and milestone achievements</li>
        </ul>
    </div>

    <div class="section">
        <h3>Medical & Address Information</h3>
        <p><strong>Address:</strong> ${patient.address || 'Not provided'}</p>
        <p><strong>Medical History:</strong> ${patient.medicalHistory || 'Not provided'}</p>
    </div>

    <div class="footer">
        <p>This report is confidential and generated for healthcare provider use only.</p>
        <p>HELIX - Addiction Recovery Support System</p>
    </div>
</body>
</html>
        `;

        const element = document.createElement('div');
        element.innerHTML = reportContent;

        const opt = {
            margin: 10,
            filename: `Report_${patientName.replace(/\s+/g, '_')}_${new Date().toISOString().split('T')[0]}.pdf`,
            image: { type: 'jpeg', quality: 0.98 },
            html2canvas: { scale: 2 },
            jsPDF: { orientation: 'portrait', unit: 'mm', format: 'a4' }
        };

        html2pdf().set(opt).from(element.innerHTML).save();
    } catch (error) {
        console.error('Error generating PDF:', error);
        alert('Failed to generate PDF. Please try again.');
    }
}


