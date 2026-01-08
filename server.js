// Backend Server for Helix Application
const express = require('express');
const mongoose = require('mongoose');
const cors = require('cors');
require('dotenv').config();
const path = require('path');

const app = express();
const PORT = process.env.PORT || 5000;

// Create HTTP server and attach socket.io for real-time chat
const http = require('http');
const server = http.createServer(app);
const { Server } = require('socket.io');
const io = new Server(server, {
    cors: {
        origin: '*'
    }
});

// Middleware
app.use(cors());
app.use(express.json());
// Serve frontend static files from project root
app.use(express.static(path.join(__dirname)));

// MongoDB Connection
const MONGODB_URI = process.env.MONGODB_URI || 'mongodb://localhost:27017/helix';

mongoose.connect(MONGODB_URI)
    .then(() => console.log('✓ MongoDB connected'))
    .catch(err => console.error('✗ MongoDB connection error:', err));

// User Schema
const userSchema = new mongoose.Schema({
    email: { type: String, required: true, unique: true },
    password: { type: String, required: true },
    role: { type: String, enum: ['patient', 'doctor'], required: true },
    name: { type: String },
    age: { type: Number },
    address: { type: String },
    medicalHistory: { type: String },
    addictionLevel: { type: String, default: 'Pending' },
    status: { type: String, default: 'Active' }
}, { timestamps: true });

const User = mongoose.model('User', userSchema);

// Health Check Endpoint
app.get('/api/health', (req, res) => {
    res.json({ status: 'ok', message: 'Helix API is running' });
});

// Additional Schemas
const progressSchema = new mongoose.Schema({
    patientId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    date: { type: String, required: true }, // YYYY-MM-DD
    mood: String,
    cravings: String,
    exercise: String,
    diet: String,
    sleep: Number,
    notes: String
}, { timestamps: true });
progressSchema.index({ patientId: 1, date: 1 }, { unique: true });

const quizResultSchema = new mongoose.Schema({
    patientId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    answers: { type: Object, default: {} },
    addictionLevel: { type: String, required: true },
    score: { type: Number, required: true }
}, { timestamps: true });

const chatMessageSchema = new mongoose.Schema({
    patientId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    sender: { type: String, enum: ['patient', 'doctor'], required: true },
    message: { type: String, required: true }
}, { timestamps: true });

const Progress = mongoose.model('Progress', progressSchema);
const QuizResult = mongoose.model('QuizResult', quizResultSchema);
const ChatMessage = mongoose.model('ChatMessage', chatMessageSchema);

// Register Endpoint
app.post('/api/auth/register', async (req, res) => {
    try {
        const { email, password, role, name, age, address, medicalHistory, addictionLevel, status } = req.body;
        
        const existingUser = await User.findOne({ email });
        if (existingUser) {
            return res.status(400).json({ message: 'User already exists' });
        }
        
        const user = new User({
            email,
            password,
            role,
            name,
            age,
            address,
            medicalHistory,
            addictionLevel: addictionLevel || undefined,
            status: status || undefined
        });
        
        await user.save();
        
        res.status(201).json({
            message: 'User registered successfully',
            user: {
                id: user._id,
                email: user.email,
                role: user.role,
                name: user.name,
                age: user.age,
                address: user.address,
                medicalHistory: user.medicalHistory,
                addictionLevel: user.addictionLevel,
                status: user.status
            }
        });
    } catch (error) {
        console.error('Registration error:', error);
        res.status(500).json({ message: error.message || 'Registration failed' });
    }
});

// Login Endpoint
app.post('/api/auth/login', async (req, res) => {
    try {
        const { email, password } = req.body;
        const user = await User.findOne({ email });
        if (!user || user.password !== password) {
            return res.status(401).json({ message: 'Invalid email or password' });
        }
        
        res.json({
            message: 'Login successful',
            user: {
                id: user._id,
                email: user.email,
                role: user.role,
                name: user.name,
                age: user.age,
                address: user.address,
                medicalHistory: user.medicalHistory,
                addictionLevel: user.addictionLevel,
                status: user.status
            }
        });
    } catch (error) {
        console.error('Login error:', error);
        res.status(500).json({ message: error.message || 'Login failed' });
    }
});

// Doctor - Get Patients
app.get('/api/doctor/patients', async (req, res) => {
    try {
        const patients = await User.find({ role: 'patient' }).select('name age email addictionLevel status address medicalHistory');
        res.json({
            patients: patients.map(p => ({
                id: p._id,
                name: p.name || 'Unnamed Patient',
                age: p.age || null,
                email: p.email,
                addictionLevel: p.addictionLevel || 'Pending',
                status: p.status || 'Active',
                address: p.address || '',
                medicalHistory: p.medicalHistory || ''
            }))
        });
    } catch (error) {
        console.error('Failed to fetch patients:', error);
        res.status(500).json({ message: 'Failed to fetch patients' });
    }
});

// Progress Endpoints
app.get('/api/patient/progress', async (req, res) => {
    try {
        const { patientId, startDate, endDate } = req.query;
        if (!patientId) {
            return res.status(400).json({ message: 'patientId is required' });
        }
        const query = { patientId };
        if (startDate && endDate) {
            query.date = { $gte: startDate, $lte: endDate };
        }
        const progress = await Progress.find(query).sort({ date: 1 });
        res.json({ progress });
    } catch (error) {
        console.error('Failed to fetch progress:', error);
        res.status(500).json({ message: 'Failed to fetch progress' });
    }
});

app.post('/api/patient/progress', async (req, res) => {
    try {
        const { patientId, date, mood, cravings, exercise, diet, sleep, notes } = req.body;
        if (!patientId || !date) {
            return res.status(400).json({ message: 'patientId and date are required' });
        }
        const update = { mood, cravings, exercise, diet, sleep, notes };
        const progress = await Progress.findOneAndUpdate(
            { patientId, date },
            update,
            { new: true, upsert: true, setDefaultsOnInsert: true }
        );
        res.json({ message: 'Progress saved', progress });
    } catch (error) {
        console.error('Failed to save progress:', error);
        res.status(500).json({ message: 'Failed to save progress' });
    }
});

// Quiz Endpoints
app.post('/api/patient/quiz', async (req, res) => {
    try {
        const { patientId, answers, addictionLevel, score } = req.body;
        if (!patientId || !addictionLevel || typeof score === 'undefined') {
            return res.status(400).json({ message: 'Missing quiz data' });
        }
        const quiz = await QuizResult.findOneAndUpdate(
            { patientId },
            { answers, addictionLevel, score },
            { new: true, upsert: true, setDefaultsOnInsert: true }
        );
        await User.findByIdAndUpdate(patientId, { addictionLevel });
        res.json({ message: 'Quiz saved', quiz });
    } catch (error) {
        console.error('Failed to save quiz:', error);
        res.status(500).json({ message: 'Failed to save quiz' });
    }
});

app.get('/api/patient/quiz/:patientId', async (req, res) => {
    try {
        const quiz = await QuizResult.findOne({ patientId: req.params.patientId });
        res.json({ quiz });
    } catch (error) {
        console.error('Failed to fetch quiz:', error);
        res.status(500).json({ message: 'Failed to fetch quiz' });
    }
});

// Chat Endpoints
app.get('/api/chat/messages/:patientId', async (req, res) => {
    try {
        const messages = await ChatMessage.find({ patientId: req.params.patientId }).sort({ createdAt: 1 });
        res.json({ messages });
    } catch (error) {
        console.error('Failed to fetch messages:', error);
        res.status(500).json({ message: 'Failed to fetch messages' });
    }
});

app.post('/api/chat/send', async (req, res) => {
    try {
        const { patientId, sender = 'patient', message } = req.body;
        if (!patientId || !message) {
            return res.status(400).json({ message: 'patientId and message are required' });
        }
        const chatMessage = await ChatMessage.create({ patientId, sender, message });
        // Emit real-time events for connected clients
        try {
            // Notify the patient room
            io.to(`patient_${patientId}`).emit('new-message', chatMessage);
            // Notify all doctors (doctors join the 'doctors' room)
            io.to('doctors').emit('new-patient-message', chatMessage);
        } catch (emitErr) {
            console.warn('Failed to emit socket event for chat message', emitErr);
        }

        res.json({ message: 'Message sent', chatMessage });
    } catch (error) {
        console.error('Failed to send message:', error);
        res.status(500).json({ message: 'Failed to send message' });
    }
});

// Start Server
// Socket.io connection handling
io.on('connection', (socket) => {
    console.log('Socket connected:', socket.id);

    socket.on('join-patient', (id) => {
        if (id) {
            socket.join(`patient_${id}`);
            console.log(`Socket ${socket.id} joined patient_${id}`);
        }
    });

    socket.on('join-doctor', (id) => {
        // Join a global 'doctors' room so doctors receive patient messages
        socket.join('doctors');
        if (id) {
            socket.join(`doctor_${id}`);
            console.log(`Socket ${socket.id} joined doctor_${id} and doctors room`);
        }
    });

    socket.on('disconnect', () => {
        console.log('Socket disconnected:', socket.id);
    });
});

server.listen(PORT, () => {
    console.log(`✓ Server running on http://localhost:${PORT}`);
    console.log(`✓ Health check: http://localhost:${PORT}/api/health`);
});

// Serve index.html at root (after other routes)
app.get('/', (req, res) => {
    res.sendFile(path.join(__dirname, 'index.html'));
});

