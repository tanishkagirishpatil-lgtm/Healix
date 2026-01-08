// Helix API Client
// This file provides the API interface for the Helix application

console.log('🔵 api.js is loading...');

// Use the page origin as base so API calls work when served from the same host,
// but fall back to localhost:5000 for development when needed.
const BASE = (typeof window !== 'undefined' && window.location && window.location.origin) ? window.location.origin : 'http://localhost:5000';

console.log('🔵 api.js is loading...', 'BASE=', BASE);

window.helixAPI = {
    auth: {
        async login(email, password) {
            try {
                const response = await fetch(`${BASE}/api/auth/login`, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ email, password })
                });

                if (!response.ok) {
                    const error = await response.json().catch(() => ({}));
                    throw new Error(error.message || 'Login failed');
                }

                return await response.json();
            } catch (error) {
                // network errors in browsers are reported as TypeError: Failed to fetch
                if (error instanceof TypeError || (error.message && (error.message.includes('fetch') || error.message.includes('Failed to fetch') || error.message.includes('Failed to execute')))) {
                    throw new Error(`Cannot connect to server. Please make sure the backend server is running at ${BASE}`);
                }
                throw error;
            }
        },

        async register(userData) {
            try {
                const response = await fetch(`${BASE}/api/auth/register`, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify(userData)
                });

                if (!response.ok) {
                    const error = await response.json().catch(() => ({}));
                    throw new Error(error.message || 'Registration failed');
                }

                return await response.json();
            } catch (error) {
                if (error instanceof TypeError || (error.message && (error.message.includes('fetch') || error.message.includes('Failed to fetch')))) {
                    throw new Error(`Cannot connect to server. Please make sure the backend server is running at ${BASE}`);
                }
                throw error;
            }
        }
    },

    patient: {
        async getProgress(startDate, endDate, patientId) {
            try {
                const token = localStorage.getItem('token');
                const url = new URL(`${BASE}/api/patient/progress`);
                if (patientId) url.searchParams.set('patientId', patientId);
                if (startDate) url.searchParams.set('startDate', startDate);
                if (endDate) url.searchParams.set('endDate', endDate);

                const response = await fetch(url.toString(), { headers: { 'Authorization': `Bearer ${token}` } });

                if (!response.ok) throw new Error('Failed to fetch progress');
                return await response.json();
            } catch (error) {
                console.error('Error fetching progress:', error);
                return { progress: [] };
            }
        }
        ,
        async saveProgress(payload) {
            try {
                const token = localStorage.getItem('token');
                const response = await fetch(`${BASE}/api/patient/progress`, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${token}` },
                    body: JSON.stringify(payload)
                });

                if (!response.ok) {
                    const err = await response.json().catch(() => ({}));
                    throw new Error(err.message || 'Failed to save progress');
                }

                return await response.json();
            } catch (error) {
                console.error('Error saving progress:', error);
                throw error;
            }
        }
    },

    doctor: {
        async getPatients() {
            try {
                const token = localStorage.getItem('token');
                const response = await fetch(`${BASE}/api/doctor/patients`, { headers: { 'Authorization': `Bearer ${token}` } });
                if (!response.ok) throw new Error('Failed to fetch patients');
                return await response.json();
            } catch (error) {
                console.error('Error fetching patients:', error);
                return { patients: [] };
            }
        }
    },

    chat: {
        async getMessages(patientId) {
            try {
                const token = localStorage.getItem('token');
                const response = await fetch(`${BASE}/api/chat/messages/${patientId}`, { headers: { 'Authorization': `Bearer ${token}` } });
                if (!response.ok) throw new Error('Failed to fetch messages');
                return await response.json();
            } catch (error) {
                console.error('Error fetching messages:', error);
                return { messages: [] };
            }
        },

        async sendMessage(patientId, message, sender = 'patient') {
            try {
                const token = localStorage.getItem('token');
                const response = await fetch(`${BASE}/api/chat/send`, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${token}` },
                    body: JSON.stringify({ patientId, message, sender })
                });

                if (!response.ok) throw new Error('Failed to send message');
                return await response.json();
            } catch (error) {
                console.error('Error sending message:', error);
                throw error;
            }
        }
    }
};

console.log('✓ Helix API loaded');

