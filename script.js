// Login Page Script

// Make functions available immediately (before DOMContentLoaded)
// This ensures onclick handlers work even if scripts load slowly
let apiReady = false;

// Immediate test to verify script is loading
console.log('🔵 script.js is loading...');

// Wait for API to load
function waitForAPI() {
    return new Promise((resolve) => {
        if (window.helixAPI) {
            apiReady = true;
            resolve();
            return;
        }
        
        const checkInterval = setInterval(() => {
            if (window.helixAPI) {
                apiReady = true;
                clearInterval(checkInterval);
                resolve();
            }
        }, 100);
        
        // Timeout after 10 seconds (increased from 5)
        setTimeout(() => {
            if (!apiReady) {
                clearInterval(checkInterval);
                console.warn('API not loaded after 10 seconds, proceeding anyway');
                resolve();
            }
        }, 10000);
    });
}

// Initialize on page load
document.addEventListener('DOMContentLoaded', async () => {
    console.log('Page loaded, initializing...');
    console.log('Functions available:', {
        toggleRegisterMode: typeof toggleRegisterMode,
        switchTab: typeof switchTab,
        loginPatient: typeof loginPatient,
        loginDoctor: typeof loginDoctor
    });
    
    await waitForAPI();
    console.log('API ready:', apiReady);
    
    // Test backend connection on page load
    if (window.helixAPI) {
        testBackendConnection();
    }
    
    // Verify DOM elements are loaded
    console.log('DOM elements check:', {
        patientRegisterFields: !!document.getElementById('patient-register-fields'),
        doctorRegisterFields: !!document.getElementById('doctor-register-fields'),
        patientLoginBtn: !!document.getElementById('patient-login-btn'),
        doctorLoginBtn: !!document.getElementById('doctor-login-btn'),
        patientToggleLink: !!document.getElementById('patient-toggle-link'),
        doctorToggleLink: !!document.getElementById('doctor-toggle-link')
    });
});

// Test backend connection
async function testBackendConnection() {
    try {
        const response = await fetch('http://localhost:5000/api/health');
        if (response.ok) {
            const data = await response.json();
            console.log('✓ Backend connected:', data);
            return true;
        }
    } catch (error) {
        console.warn('⚠ Backend not connected. Make sure server is running at http://localhost:5000');
        console.warn('Start the server with: npm start');
        return false;
    }
}

// Define switchTab function early so it's available for onclick handlers
function switchTab(type, clickedElement) {
    console.log('switchTab called with type:', type, 'clickedElement:', clickedElement);
    try {
        // Remove active class from all tabs and forms
        document.querySelectorAll('.tab-btn').forEach(btn => btn.classList.remove('active'));
        document.querySelectorAll('.login-form').forEach(form => form.classList.remove('active'));
        
        // Add active class to clicked tab and corresponding form
        if (clickedElement) {
            clickedElement.classList.add('active');
            console.log('Added active class to clicked element');
        } else {
            // Fallback: find the button by text
            document.querySelectorAll('.tab-btn').forEach(btn => {
                if (btn.textContent.includes(type.charAt(0).toUpperCase() + type.slice(1))) {
                    btn.classList.add('active');
                    console.log('Added active class to button via fallback:', btn.textContent);
                }
            });
        }
        
        const loginForm = document.getElementById(`${type}-login`);
        if (loginForm) {
            loginForm.classList.add('active');
            console.log('Activated login form for:', type);
        } else {
            console.error('Login form not found for type:', type);
        }
    
    // Clear errors when switching tabs
    if (document.getElementById('patient-error')) {
        document.getElementById('patient-error').style.display = 'none';
        if (document.getElementById('patient-success')) {
            document.getElementById('patient-success').style.display = 'none';
        }
    }
    if (document.getElementById('doctor-error')) {
        document.getElementById('doctor-error').style.display = 'none';
        if (document.getElementById('doctor-success')) {
            document.getElementById('doctor-success').style.display = 'none';
        }
    }
    
    // Reset register mode when switching tabs
    isRegisterMode.patient = false;
    isRegisterMode.doctor = false;
    
    // Reset patient form to login mode
    if (document.getElementById('patient-register-fields')) {
        document.getElementById('patient-register-fields').style.display = 'none';
    }
    if (document.getElementById('patient-login-btn')) {
        document.getElementById('patient-login-btn').textContent = 'Login as Patient';
    }
    if (document.getElementById('patient-toggle-link')) {
        document.getElementById('patient-toggle-link').textContent = 'Register here';
    }
    if (document.getElementById('patient-toggle-text')) {
        document.getElementById('patient-toggle-text').textContent = 'Don\'t have an account? ';
    }
    
    // Reset doctor form to login mode
    if (document.getElementById('doctor-register-fields')) {
        document.getElementById('doctor-register-fields').style.display = 'none';
    }
    if (document.getElementById('doctor-login-btn')) {
        document.getElementById('doctor-login-btn').textContent = 'Login as Doctor';
    }
    if (document.getElementById('doctor-toggle-link')) {
        document.getElementById('doctor-toggle-link').textContent = 'Register here';
    }
    if (document.getElementById('doctor-toggle-text')) {
        document.getElementById('doctor-toggle-text').textContent = 'Don\'t have an account? ';
    }
    
    console.log('Tab switched to:', type);
    } catch (error) {
        console.error('Error switching tab:', error);
        console.error('Error stack:', error.stack);
        alert('Error switching tab: ' + error.message);
    }
}

function showError(elementId, message) {
    const errorDiv = document.getElementById(elementId);
    errorDiv.textContent = message;
    errorDiv.style.display = 'block';
}

function hideError(elementId) {
    const errorDiv = document.getElementById(elementId);
    if (errorDiv) errorDiv.style.display = 'none';
}

function showSuccess(elementId, message) {
    const successDiv = document.getElementById(elementId);
    if (successDiv) {
        successDiv.textContent = message;
        successDiv.style.display = 'block';
    }
}

function hideSuccess(elementId) {
    const successDiv = document.getElementById(elementId);
    if (successDiv) successDiv.style.display = 'none';
}

let isRegisterMode = {
    patient: false,
    doctor: false
};

// Define toggleRegisterMode function early so it's available for onclick handlers
function toggleRegisterMode(role) {
    console.log('toggleRegisterMode called with role:', role);
    try {
        // Toggle register mode
        isRegisterMode[role] = !isRegisterMode[role];
        console.log('Register mode for', role, 'is now:', isRegisterMode[role]);
        
        const registerFields = document.getElementById(`${role}-register-fields`);
        const loginBtn = document.getElementById(`${role}-login-btn`);
        const toggleLink = document.getElementById(`${role}-toggle-link`);
        const toggleText = document.getElementById(`${role}-toggle-text`);
        
        console.log('Elements found:', {
            registerFields: !!registerFields,
            loginBtn: !!loginBtn,
            toggleLink: !!toggleLink,
            toggleText: !!toggleText
        });
        
        // Check if elements exist
        if (!registerFields || !loginBtn || !toggleLink || !toggleText) {
            console.error(`Elements not found for ${role} role`);
            const missing = [];
            if (!registerFields) missing.push('register-fields');
            if (!loginBtn) missing.push('login-btn');
            if (!toggleLink) missing.push('toggle-link');
            if (!toggleText) missing.push('toggle-text');
            alert(`Unable to switch to ${role} registration mode. Missing elements: ${missing.join(', ')}. Please refresh the page.`);
            return;
        }
        
        if (isRegisterMode[role]) {
            // Show registration fields - completely reset and force visibility
            // Remove all classes first
            registerFields.className = '';
            registerFields.classList.add('register-fields-visible');
            
            // Completely remove style attribute
            registerFields.removeAttribute('style');
            
            // Set style using cssText (this replaces all styles)
            registerFields.style.cssText = 'display: block !important; visibility: visible !important; opacity: 1 !important;';
            
            // Also ensure parent form is visible
            const loginForm = document.getElementById(`${role}-login`);
            if (loginForm) {
                loginForm.classList.add('active');
                loginForm.style.display = 'block';
            }
            
            // Force browser to recalculate
            void registerFields.offsetHeight;
            
            loginBtn.textContent = `Register as ${role === 'patient' ? 'Patient' : 'Doctor'}`;
            toggleLink.textContent = 'Already have an account? Login here';
            toggleText.textContent = '';
            
            // Wait a tick and verify
            setTimeout(() => {
                const computed = window.getComputedStyle(registerFields);
                const rect = registerFields.getBoundingClientRect();
                console.log('Switched to REGISTER mode for', role);
                console.log('Registration fields classes:', registerFields.className);
                console.log('Registration fields style:', registerFields.style.cssText);
                console.log('Computed display:', computed.display);
                console.log('Computed visibility:', computed.visibility);
                console.log('Offset height:', registerFields.offsetHeight);
                console.log('Bounding rect:', rect);
                console.log('Is in viewport?', rect.top >= 0 && rect.left >= 0 && rect.bottom <= window.innerHeight && rect.right <= window.innerWidth);
                
                if (registerFields.offsetHeight === 0) {
                    console.error('⚠ Fields still hidden! Trying emergency fix...');
                    // Emergency: directly manipulate the DOM
                    registerFields.setAttribute('style', 'display: block !important; visibility: visible !important; opacity: 1 !important;');
                    registerFields.style.setProperty('display', 'block', 'important');
                } else if (registerFields.offsetHeight > 0) {
                    console.log('✓ Element has height:', registerFields.offsetHeight, '- Fields SHOULD be visible!');
                    // Make sure it's in view
                    registerFields.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
                }
            }, 10);
        } else {
            // Hide registration fields
            registerFields.classList.remove('register-fields-visible');
            registerFields.classList.add('register-fields-hidden');
            registerFields.setAttribute('style', 'display: none !important;');
            loginBtn.textContent = `Login as ${role === 'patient' ? 'Patient' : 'Doctor'}`;
            toggleLink.textContent = 'Register here';
            toggleText.textContent = 'Don\'t have an account? ';
            console.log('Switched to LOGIN mode for', role);
        }
        
        // Clear errors
        const errorDiv = document.getElementById(`${role}-error`);
        const successDiv = document.getElementById(`${role}-success`);
        if (errorDiv) errorDiv.style.display = 'none';
        if (successDiv) successDiv.style.display = 'none';
        
        // Scroll to top of form for better UX
        const loginForm = document.getElementById(`${role}-login`);
        if (loginForm) {
            loginForm.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }
    } catch (error) {
        console.error('Error toggling register mode:', error);
        console.error('Error stack:', error.stack);
        alert('An error occurred: ' + error.message + '. Please refresh the page and try again.');
    }
}

async function registerPatient(email, name, age) {
    const password = document.getElementById('patient-password').value;
    
    if (!email || !password) {
        showError('patient-error', 'Please enter both email and password');
        return;
    }
    
    if (password.length < 6) {
        showError('patient-error', 'Password must be at least 6 characters long');
        return;
    }
    
    if (!name || name.trim().length === 0) {
        showError('patient-error', 'Please enter your name');
        return;
    }
    
    try {
        const btn = document.getElementById('patient-login-btn');
        const startTime = Date.now();
        btn.disabled = true;
        btn.textContent = 'Registering...';
        hideError('patient-error');
        hideSuccess('patient-success');
        
        if (!window.helixAPI) {
            throw new Error('API not loaded. Please check if backend server is running.');
        }
        
        // Show progress with timeout
        let progressInterval = setInterval(() => {
            const elapsed = Math.floor((Date.now() - startTime) / 1000);
            if (elapsed > 0) {
                btn.textContent = `Registering... (${elapsed}s)`;
            }
            
            // Timeout after 10 seconds
            if (elapsed >= 10) {
                clearInterval(progressInterval);
                throw new Error('Request timed out. Please check if the backend server is running at http://localhost:5000');
            }
        }, 1000);
        
        const response = await window.helixAPI.auth.register({
            email,
            password,
            role: 'patient',
            name: name.trim(),
            age: age ? parseInt(age) : undefined
        });
        
        clearInterval(progressInterval);
        btn.textContent = 'Success! Logging in...';
    
        // Auto login after registration
        await loginPatientDirect(email, password);
    } catch (error) {
        const btn = document.getElementById('patient-login-btn');
        btn.disabled = false;
        btn.textContent = isRegisterMode.patient ? 'Register as Patient' : 'Login as Patient';
        
        let errorMessage = error.message || 'Registration failed.';
        
        // Check for specific connection errors
        if (error.message && (error.message.includes('fetch') || error.message.includes('Failed to fetch') || error.message.includes('Cannot connect'))) {
            errorMessage = `Cannot connect to server. 

Please make sure the backend server is running:

1. Open a terminal/command prompt
2. Navigate to the project folder
3. Run: npm install (if not done already)
4. Run: npm start (or npm run dev)

The server should be running at: http://localhost:5000

If MongoDB is not running, start it first:
- Windows: net start MongoDB
- Mac/Linux: sudo systemctl start mongod`;
        }
        
        showError('patient-error', errorMessage);
        console.error('Registration error:', error);
    }
}

async function loginPatient(event) {
    if (event) event.preventDefault();
    
    const email = document.getElementById('patient-email').value;
    const password = document.getElementById('patient-password').value;
    
    // Check if in register mode
    if (isRegisterMode.patient) {
        const name = document.getElementById('patient-name').value;
        const age = document.getElementById('patient-age').value;
        await registerPatient(email, name, age);
        return;
    }
    
    if (!email || !password) {
        showError('patient-error', 'Please enter both email and password');
        return;
    }
    
    await loginPatientDirect(email, password);
}

async function loginPatientDirect(email, password) {
    try {
        const btn = document.getElementById('patient-login-btn');
        btn.disabled = true;
        btn.textContent = 'Connecting to server...';
        hideError('patient-error');
        
        // Wait for API to be available
        if (!window.helixAPI) {
            await waitForAPI();
        }
        
        if (!window.helixAPI) {
            throw new Error('API not loaded. Please make sure the backend server is running at http://localhost:5000. Try refreshing the page and starting the server with: npm start');
        }
        
        const response = await window.helixAPI.auth.login(email, password);
        
        if (response.user.role === 'patient') {
            localStorage.setItem('userType', 'patient');
            localStorage.setItem('userEmail', email);
            localStorage.setItem('userId', response.user.id);
            // Store the user's display name so dashboards show correct name
            if (response.user && response.user.name) {
                localStorage.setItem('userName', response.user.name);
            } else {
                // Fallback to email prefix
                localStorage.setItem('userName', email.split('@')[0]);
            }
            
            // Redirect to patient dashboard
            window.location.href = 'patient-dashboard.html';
        } else {
            showError('patient-error', 'This account is not a patient account. Please use the doctor login.');
            btn.disabled = false;
            btn.textContent = 'Login as Patient';
        }
    } catch (error) {
        const btn = document.getElementById('patient-login-btn');
        btn.disabled = false;
        btn.textContent = 'Login as Patient';
        
        // If user doesn't exist, offer to register
        if (error.message && error.message.includes('Invalid email or password')) {
            showError('patient-error', 'User not found. Click "Register here" to create an account.');
        } else if (error.message && error.message.includes('fetch')) {
            showError('patient-error', 'Cannot connect to server. Please make sure the backend server is running at http://localhost:5000');
        } else {
            showError('patient-error', error.message || 'Login failed. Please check your credentials and try again.');
        }
        console.error('Login error:', error);
    }
}

async function registerDoctor(email, name, age) {
    const password = document.getElementById('doctor-password').value;
    
    if (!email || !password) {
        showError('doctor-error', 'Please enter both email and password');
        return;
    }
    
    if (password.length < 6) {
        showError('doctor-error', 'Password must be at least 6 characters long');
        return;
    }
    
    if (!name || name.trim().length === 0) {
        showError('doctor-error', 'Please enter your name');
        return;
    }
    
    try {
        const btn = document.getElementById('doctor-login-btn');
        const startTime = Date.now();
        btn.disabled = true;
        btn.textContent = 'Registering...';
        hideError('doctor-error');
        hideSuccess('doctor-success');
        
        if (!window.helixAPI) {
            throw new Error('API not loaded. Please check if backend server is running.');
        }
        
        // Show progress with timeout
        let progressInterval = setInterval(() => {
            const elapsed = Math.floor((Date.now() - startTime) / 1000);
            if (elapsed > 0) {
                btn.textContent = `Registering... (${elapsed}s)`;
            }
            
            // Timeout after 10 seconds
            if (elapsed >= 10) {
                clearInterval(progressInterval);
                throw new Error('Request timed out. Please check if the backend server is running at http://localhost:5000');
            }
        }, 1000);
        
        const response = await window.helixAPI.auth.register({
            email,
            password,
            role: 'doctor',
            name: name.trim(),
            age: age ? parseInt(age) : undefined
        });
        
        clearInterval(progressInterval);
        btn.textContent = 'Success! Logging in...';
    
        // Auto login after registration
        await loginDoctorDirect(email, password);
    } catch (error) {
        const btn = document.getElementById('doctor-login-btn');
        btn.disabled = false;
        btn.textContent = isRegisterMode.doctor ? 'Register as Doctor' : 'Login as Doctor';
        
        let errorMessage = error.message || 'Registration failed.';
        
        // Check for specific connection errors
        if (error.message && (error.message.includes('fetch') || error.message.includes('Failed to fetch') || error.message.includes('Cannot connect'))) {
            errorMessage = `Cannot connect to server. 

Please make sure the backend server is running:

1. Open a terminal/command prompt
2. Navigate to the project folder
3. Run: npm install (if not done already)
4. Run: npm start (or npm run dev)

The server should be running at: http://localhost:5000

If MongoDB is not running, start it first:
- Windows: net start MongoDB
- Mac/Linux: sudo systemctl start mongod`;
        }
        
        showError('doctor-error', errorMessage);
        console.error('Registration error:', error);
    }
}

async function loginDoctor(event) {
    if (event) event.preventDefault();
    
    const email = document.getElementById('doctor-email').value;
    const password = document.getElementById('doctor-password').value;
    
    // Check if in register mode
    if (isRegisterMode.doctor) {
        const name = document.getElementById('doctor-name').value;
        const age = document.getElementById('doctor-age').value;
        await registerDoctor(email, name, age);
        return;
    }
    
    if (!email || !password) {
        showError('doctor-error', 'Please enter both email and password');
        return;
    }
    
    await loginDoctorDirect(email, password);
}

async function loginDoctorDirect(email, password) {
    try {
        const btn = document.getElementById('doctor-login-btn');
        btn.disabled = true;
        btn.textContent = 'Connecting to server...';
        hideError('doctor-error');
        
        // Wait for API to be available
        if (!window.helixAPI) {
            await waitForAPI();
        }
        
        if (!window.helixAPI) {
            throw new Error('API not loaded. Please make sure the backend server is running at http://localhost:5000. Try refreshing the page and starting the server with: npm start');
        }
        
        const response = await window.helixAPI.auth.login(email, password);
        
        if (response.user.role === 'doctor') {
            localStorage.setItem('userType', 'doctor');
            localStorage.setItem('userEmail', email);
            localStorage.setItem('userId', response.user.id);
            // Store the doctor's display name as well
            if (response.user && response.user.name) {
                localStorage.setItem('userName', response.user.name);
            } else {
                localStorage.setItem('userName', email.split('@')[0]);
            }
            
            // Redirect to doctor dashboard
            window.location.href = 'doctor-dashboard.html';
        } else {
            showError('doctor-error', 'This account is not a doctor account. Please use the patient login.');
            btn.disabled = false;
            btn.textContent = 'Login as Doctor';
        }
    } catch (error) {
        const btn = document.getElementById('doctor-login-btn');
        btn.disabled = false;
        btn.textContent = 'Login as Doctor';
        
        // If user doesn't exist, offer to register
        if (error.message && error.message.includes('Invalid email or password')) {
            showError('doctor-error', 'User not found. Click "Register here" to create an account.');
        } else if (error.message && error.message.includes('fetch')) {
            showError('doctor-error', 'Cannot connect to server. Please make sure the backend server is running at http://localhost:5000');
        } else {
            showError('doctor-error', error.message || 'Login failed. Please check your credentials and try again.');
        }
        console.error('Login error:', error);
    }
}

// Make functions globally accessible immediately
// This ensures onclick handlers in HTML work even before DOMContentLoaded
window.toggleRegisterMode = toggleRegisterMode;
window.switchTab = switchTab;
window.loginPatient = loginPatient;
window.loginDoctor = loginDoctor;

console.log('✓ All functions registered globally');

// Also add event listeners as backup (in case onclick doesn't work)
document.addEventListener('DOMContentLoaded', function() {
    console.log('Setting up event listeners...');
    
    // Add click listeners to tab buttons
    const patientTab = document.querySelector('.tab-btn:first-of-type');
    const doctorTab = document.querySelector('.tab-btn:last-of-type');
    
    if (patientTab) {
        patientTab.addEventListener('click', function(e) {
            e.preventDefault();
            switchTab('patient', this);
        });
        console.log('✓ Patient tab listener added');
    }
    
    if (doctorTab) {
        doctorTab.addEventListener('click', function(e) {
            e.preventDefault();
            switchTab('doctor', this);
        });
        console.log('✓ Doctor tab listener added');
    }
    
    // Add click listeners to register links
    const patientRegisterLink = document.getElementById('patient-toggle-link');
    const doctorRegisterLink = document.getElementById('doctor-toggle-link');
    
    if (patientRegisterLink) {
        patientRegisterLink.addEventListener('click', function(e) {
            e.preventDefault();
            toggleRegisterMode('patient');
        });
        console.log('✓ Patient register link listener added');
    }
    
    if (doctorRegisterLink) {
        doctorRegisterLink.addEventListener('click', function(e) {
            e.preventDefault();
            toggleRegisterMode('doctor');
        });
        console.log('✓ Doctor register link listener added');
    }
    
    console.log('✓ All event listeners set up');
});

