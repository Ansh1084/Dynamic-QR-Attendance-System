require('dotenv').config();
const express = require('express');
const mongoose = require('mongoose');
const http = require('http');
const { Server } = require('socket.io');

const app = express();
const server = http.createServer(app);
const io = new Server(server, { cors: { origin: "*" } });

mongoose.connect(process.env.MONGO_URI);

const GlobalData = mongoose.model('GlobalData', new mongoose.Schema({
    totalSessionsCount: { type: Number, default: 0 },
    sessionNames: [String],
    activeSession: { type: String, default: "" }
}));

const Student = mongoose.model('Student', new mongoose.Schema({
    name: String, 
    rollNo: { type: String, uppercase: true, trim: true, unique: true }, 
    attendance: { type: [String], default: [] } 
}));

app.use(express.json());
app.use(express.static('public'));

let currentToken = ""; 
let previousToken = ""; 
let currentActiveSession = ""; 
let qrInterval;
let timerLoop;
let timeLeft = 0;
let maxDuration = 20;

// HELPER: Professional Logger
function log(msg, type = "INFO") {
    const timestamp = new Date().toLocaleTimeString();
    console.log(`[${timestamp}] [${type}] ${msg}`);
}

function startRotation(sessionID, seconds) {
    if (qrInterval) clearInterval(qrInterval);
    if (timerLoop) clearInterval(timerLoop);
    
    currentActiveSession = sessionID; 
    maxDuration = seconds;

    const rotate = () => {
        previousToken = currentToken; 
        currentToken = Math.random().toString(36).substring(2, 10).toUpperCase(); 
        timeLeft = seconds;
        
        log(`QR ROTATED | Token: ${currentToken} | Session: ${currentActiveSession}`);
        io.emit('new-qr', { token: currentToken, sessionID: currentActiveSession, duration: seconds });

        setTimeout(() => { 
            previousToken = ""; 
            log("BUFFER CLEARED: Old token expired.", "SYSTEM");
        }, 10000); 
    };

    rotate(); 
    qrInterval = setInterval(rotate, seconds * 1000);
    timerLoop = setInterval(() => {
        if(timeLeft > 0) {
            timeLeft--;
            io.emit('timer-tick', { timeLeft, maxTime: maxDuration });
        }
    }, 1000);
}

app.get('/api/dashboard', async (req, res) => {
    const students = await Student.find().sort({ rollNo: 1 });
    let global = await GlobalData.findOne() || await GlobalData.create({});
    res.json({ students, totalSessions: global.totalSessionsCount, allSessions: global.sessionNames, activeSession: global.activeSession });
});

app.get('/api/history/:rollNo', async (req, res) => {
    try {
        const roll = req.params.rollNo.trim().toUpperCase();
        const student = await Student.findOne({ rollNo: roll });
        const global = await GlobalData.findOne();
        if (!student) return res.status(404).json({ error: "Student not found" });
        res.json({
            name: student.name,
            attendance: student.attendance,
            totalSessions: global.totalSessionsCount,
            percentage: ((student.attendance.length / (global.totalSessionsCount || 1)) * 100).toFixed(1)
        });
    } catch (e) { res.status(500).send(); }
});

app.post('/api/students', async (req, res) => {
    try {
        const student = new Student({ name: req.body.name, rollNo: req.body.rollNo.toUpperCase() });
        await student.save();
        log(`NEW STUDENT REGISTERED: ${student.name} (${student.rollNo})`, "SUCCESS");
        io.emit('update-list'); 
        res.json({ success: true });
    } catch (e) { 
        log(`REGISTRATION FAILED: ${req.body.rollNo}`, "ERROR");
        res.status(500).json({ error: "Roll number already exists" }); 
    }
});

app.post('/api/mark', async (req, res) => {
    const { rollNo, token, sessionID } = req.body;
    const cleanRoll = rollNo.trim().toUpperCase();

    if (sessionID !== currentActiveSession) {
        log(`MARK FAILED: Session mismatch from ${cleanRoll}`, "WARN");
        return res.status(403).json({ error: "Session Mismatch!" });
    }

    const isValid = (token === currentToken) || (token === previousToken && previousToken !== "");
    if (!isValid) {
        log(`MARK FAILED: Expired token submitted by ${cleanRoll}`, "WARN");
        return res.status(403).json({ error: "QR Expired! Rescan now." });
    }

    const student = await Student.findOne({ rollNo: cleanRoll });
    if (!student) {
        log(`MARK FAILED: Roll ${cleanRoll} not in DB`, "ERROR");
        return res.status(404).json({ error: "Not registered" });
    }
    if (student.attendance.includes(sessionID)) {
        log(`MARK FAILED: ${cleanRoll} already present for ${sessionID}`, "WARN");
        return res.status(400).json({ error: "Already marked" });
    }

    student.attendance.push(sessionID);
    await student.save();
    
    log(`ATTENDANCE SUCCESS: ${student.name} (${cleanRoll}) checked in for ${sessionID}`, "SUCCESS");
    
    io.emit('live-checkin', { name: student.name, rollNo: student.rollNo, time: new Date().toLocaleTimeString() });
    io.emit('update-list'); 
    res.json({ success: true });
});

io.on('connection', (socket) => {
    log(`SOCKET CONNECTED: ${socket.id}`, "NETWORK");

    socket.on('request-qr', () => {
        if (currentToken && currentActiveSession) {
            socket.emit('new-qr', { token: currentToken, sessionID: currentActiveSession });
        }
    });

    socket.on('generate-qr', async (data) => {
        let global = await GlobalData.findOne() || await GlobalData.create({});
        const name = data.sessionID.trim();
        log(`SESSION STARTING: ${name} (Interval: ${data.interval}s)`, "SYSTEM");
        
        if (!global.sessionNames.includes(name)) {
            global.sessionNames.push(name);
            global.totalSessionsCount += 1;
        }
        global.activeSession = name;
        await global.save();
        startRotation(name, data.interval);
    });

    socket.on('stop-qr', async () => {
        log(`SESSION ENDED: ${currentActiveSession}`, "SYSTEM");
        let global = await GlobalData.findOne();
        global.activeSession = ""; await global.save();
        clearInterval(qrInterval); clearInterval(timerLoop);
        currentToken = ""; previousToken = ""; currentActiveSession = "";
        io.emit('session-ended');
    });

    socket.on('disconnect', () => {
        log(`SOCKET DISCONNECTED: ${socket.id}`, "NETWORK");
    });
});

server.listen(3000, '0.0.0.0', () => {
    console.log('-------------------------------------------');
    console.log('🚀 ATTENDANCE SERVER LIVE ON PORT 3000');
    console.log('-------------------------------------------');
});