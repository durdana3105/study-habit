// Timer Application - Complete JavaScript
class PomodoroTimer {
    constructor() {
        // Timer state
        this.timer = null;
        this.timeLeft = 25 * 60; // 25 minutes in seconds
        this.isRunning = false;
        this.isWorkSession = true;
        this.sessionsCompleted = 0;
        this.totalFocusTime = 0; // in minutes
        this.currentStreak = 0;
        this.sessionHistory = [];
        this.settings = {
            workTime: 25,
            breakTime: 5,
            longBreakTime: 15,
            autoStartNext: true,
            soundEnabled: true
        };
        
        // DOM Elements
        this.timerDisplay = document.getElementById('timerDisplay');
        this.timerMode = document.getElementById('timerMode');
        this.startBtn = document.getElementById('startBtn');
        this.pauseBtn = document.getElementById('pauseBtn');
        this.resetBtn = document.getElementById('resetBtn');
        this.skipBtn = document.getElementById('skipBtn');
        this.sessionsCompletedEl = document.getElementById('sessionsCompleted');
        this.totalFocusTimeEl = document.getElementById('totalFocusTime');
        this.currentStreakEl = document.getElementById('currentStreak');
        this.sessionList = document.getElementById('sessionList');
        this.workTimeInput = document.getElementById('workTime');
        this.breakTimeInput = document.getElementById('breakTime');
        this.longBreakInput = document.getElementById('longBreakTime');
        this.saveSettingsBtn = document.getElementById('saveSettings');
        
        // Initialize
        this.init();
    }
    
    init() {
        this.loadFromStorage();
        this.setupEventListeners();
        this.updateTimerDisplay();
        this.updateStats();
        this.updateSessionHistory();
        
        // Request notification permission
        this.requestNotificationPermission();
        
        // Show welcome message
        this.showWelcomeMessage();
    }
    
    setupEventListeners() {
        this.startBtn.addEventListener('click', () => this.startTimer());
        this.pauseBtn.addEventListener('click', () => this.pauseTimer());
        this.resetBtn.addEventListener('click', () => this.resetTimer());
        this.skipBtn.addEventListener('click', () => this.skipSession());
        this.saveSettingsBtn.addEventListener('click', () => this.saveSettings());
        
        // Keyboard shortcuts
        document.addEventListener('keydown', (e) => {
            switch(e.key) {
                case ' ':
                case 'Enter':
                    e.preventDefault();
                    if (this.isRunning) {
                        this.pauseTimer();
                    } else {
                        this.startTimer();
                    }
                    break;
                case 'r':
                case 'R':
                    if (e.ctrlKey) this.resetTimer();
                    break;
                case 's':
                case 'S':
                    if (e.ctrlKey) this.skipSession();
                    break;
            }
        });
        
        // Service Worker for PWA
        if ('serviceWorker' in navigator) {
            window.addEventListener('load', () => {
                navigator.serviceWorker.register('/sw.js').catch(error => {
                    console.log('Service Worker registration failed:', error);
                });
            });
        }
    }
    
    loadFromStorage() {
        const savedData = localStorage.getItem('pomodoroData');
        if (savedData) {
            const data = JSON.parse(savedData);
            this.sessionsCompleted = data.sessionsCompleted || 0;
            this.totalFocusTime = data.totalFocusTime || 0;
            this.currentStreak = data.currentStreak || 0;
            this.sessionHistory = data.sessionHistory || [];
            this.settings = { ...this.settings, ...(data.settings || {}) };
            
            // Update settings inputs
            this.workTimeInput.value = this.settings.workTime;
            this.breakTimeInput.value = this.settings.breakTime;
            this.longBreakInput.value = this.settings.longBreakTime;
            
            // Reset timer based on settings
            this.resetToDefaultTime();
        }
    }
    
    saveToStorage() {
        const data = {
            sessionsCompleted: this.sessionsCompleted,
            totalFocusTime: this.totalFocusTime,
            currentStreak: this.currentStreak,
            sessionHistory: this.sessionHistory,
            settings: this.settings,
            lastUpdated: new Date().toISOString()
        };
        localStorage.setItem('pomodoroData', JSON.stringify(data));
    }
    
    saveSettings() {
        this.settings.workTime = parseInt(this.workTimeInput.value);
        this.settings.breakTime = parseInt(this.breakTimeInput.value);
        this.settings.longBreakTime = parseInt(this.longBreakInput.value);
        
        // Reset timer with new settings
        this.resetToDefaultTime();
        this.saveToStorage();
        
        // Show confirmation
        this.showNotification('Settings saved successfully!', 'success');
    }
    
    resetToDefaultTime() {
        this.timeLeft = this.settings.workTime * 60;
        this.isWorkSession = true;
        this.updateTimerDisplay();
        this.updateTimerMode();
    }
    
    formatTime(seconds) {
        const mins = Math.floor(seconds / 60);
        const secs = seconds % 60;
        return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
    }
    
    updateTimerDisplay() {
        this.timerDisplay.textContent = this.formatTime(this.timeLeft);
        
        // Visual effects
        if (this.timeLeft < 60 && this.timeLeft > 0) {
            this.timerDisplay.style.color = '#e74c3c';
            this.timerDisplay.style.animation = 'pulse 1s infinite';
        } else if (this.isWorkSession) {
            this.timerDisplay.style.color = '#2c3e50';
        } else {
            this.timerDisplay.style.color = '#2ecc71';
        }
        
        // Update page title
        document.title = `${this.formatTime(this.timeLeft)} - ${this.isWorkSession ? 'Work' : 'Break'} | FocusTimer`;
    }
    
    updateTimerMode() {
        let modeText, modeClass;
        
        if (this.isWorkSession) {
            modeText = '<i class="fas fa-briefcase"></i> WORK SESSION';
            modeClass = 'work-mode';
        } else {
            // Check if it's a long break
            if (this.sessionsCompleted > 0 && this.sessionsCompleted % 4 === 0) {
                modeText = '<i class="fas fa-coffee"></i> LONG BREAK';
                modeClass = 'long-break-mode';
                this.timeLeft = this.settings.longBreakTime * 60;
            } else {
                modeText = '<i class="fas fa-coffee"></i> SHORT BREAK';
                modeClass = 'break-mode';
                this.timeLeft = this.settings.breakTime * 60;
            }
        }
        
        this.timerMode.innerHTML = modeText;
        this.timerMode.className = `timer-mode ${modeClass}`;
        this.updateTimerDisplay();
    }
    
    updateStats() {
        this.sessionsCompletedEl.textContent = this.sessionsCompleted;
        this.totalFocusTimeEl.textContent = this.totalFocusTime;
        this.currentStreakEl.textContent = this.currentStreak;
    }
    
    updateSessionHistory() {
        this.sessionList.innerHTML = '';
        
        if (this.sessionHistory.length === 0) {
            this.sessionList.innerHTML = '<li>No sessions completed yet</li>';
            return;
        }
        
        // Show today's sessions only
        const today = new Date().toDateString();
        const todaySessions = this.sessionHistory.filter(session => {
            return new Date(session.time).toDateString() === today;
        });
        
        if (todaySessions.length === 0) {
            this.sessionList.innerHTML = '<li>No sessions completed today</li>';
            return;
        }
        
        // Show last 6 sessions
        todaySessions.slice(-6).reverse().forEach(session => {
            const li = document.createElement('li');
            const time = new Date(session.time).toLocaleTimeString([], { 
                hour: '2-digit', 
                minute: '2-digit' 
            });
            
            // Create icon based on session type
            let icon = 'fas fa-briefcase';
            let color = '#e74c3c';
            if (session.type === 'Long Break') {
                icon = 'fas fa-umbrella-beach';
                color = '#9b59b6';
            } else if (session.type === 'Short Break') {
                icon = 'fas fa-coffee';
                color = '#2ecc71';
            }
            
            li.innerHTML = `
                <div>
                    <i class="${icon}" style="color: ${color}; margin-right: 10px;"></i>
                    <span>${session.type}</span>
                </div>
                <span style="font-family: 'Roboto Mono', monospace;">${time}</span>
            `;
            this.sessionList.appendChild(li);
        });
    }
    
    startTimer() {
        if (this.isRunning) return;
        
        this.isRunning = true;
        this.startBtn.disabled = true;
        this.pauseBtn.disabled = false;
        this.startBtn.innerHTML = '<i class="fas fa-play"></i> Running...';
        
        this.timer = setInterval(() => {
            this.timeLeft--;
            this.updateTimerDisplay();
            
            if (this.timeLeft <= 0) {
                clearInterval(this.timer);
                this.sessionComplete();
            }
        }, 1000);
    }
    
    pauseTimer() {
        clearInterval(this.timer);
        this.isRunning = false;
        this.startBtn.disabled = false;
        this.pauseBtn.disabled = true;
        this.startBtn.innerHTML = '<i class="fas fa-play"></i> Resume';
    }
    
    resetTimer() {
        clearInterval(this.timer);
        this.isRunning = false;
        this.startBtn.disabled = false;
        this.pauseBtn.disabled = true;
        this.startBtn.innerHTML = '<i class="fas fa-play"></i> Start Timer';
        
        this.updateTimerMode();
        this.updateTimerDisplay();
    }
    
    skipSession() {
        clearInterval(this.timer);
        this.isRunning = false;
        this.startBtn.disabled = false;
        this.pauseBtn.disabled = true;
        this.startBtn.innerHTML = '<i class="fas fa-play"></i> Start Timer';
        
        this.switchSession();
    }
    
    sessionComplete() {
        // Update stats
        if (this.isWorkSession) {
            this.sessionsCompleted++;
            this.totalFocusTime += this.settings.workTime;
            this.currentStreak++;
            
            // Add to history
            this.sessionHistory.push({
                type: 'Work',
                time: new Date().toISOString()
            });
        } else {
            // Add break to history
            const breakType = (this.sessionsCompleted > 0 && this.sessionsCompleted % 4 === 0) 
                ? 'Long Break' 
                : 'Short Break';
            
            this.sessionHistory.push({
                type: breakType,
                time: new Date().toISOString()
            });
        }
        
        // Play sound
        this.playNotificationSound();
        
        // Show notification
        this.showSessionCompleteNotification();
        
        // Switch session
        this.switchSession();
        
        // Update UI
        this.updateStats();
        this.updateSessionHistory();
        this.saveToStorage();
        
        // Auto-start next session if enabled
        if (this.settings.autoStartNext) {
            setTimeout(() => this.startTimer(), 1000);
        }
    }
    
    switchSession() {
        this.isWorkSession = !this.isWorkSession;
        this.updateTimerMode();
    }
    
    playNotificationSound() {
        if (!this.settings.soundEnabled) return;
        
        try {
            const audio = new Audio();
            audio.src = this.isWorkSession 
                ? 'https://assets.mixkit.co/sfx/preview/mixkit-correct-answer-tone-2870.mp3'
                : 'https://assets.mixkit.co/sfx/preview/mixkit-alarm-digital-clock-beep-989.mp3';
            audio.volume = 0.3;
            audio.play().catch(e => console.log('Audio play failed:', e));
        } catch (e) {
            console.log('Sound notification failed:', e);
        }
    }
    
    async requestNotificationPermission() {
        if (!('Notification' in window)) return;
        
        if (Notification.permission === 'default') {
            try {
                await Notification.requestPermission();
            } catch (error) {
                console.log('Notification permission error:', error);
            }
        }
    }
    
    showSessionCompleteNotification() {
        if (!('Notification' in window)) return;
        
        const title = this.isWorkSession ? 'Break Time! 🎉' : 'Back to Work! ⏰';
        const body = this.isWorkSession 
            ? `Great job! You've completed ${this.sessionsCompleted} work session${this.sessionsCompleted !== 1 ? 's' : ''}. Time for a ${this.sessionsCompleted % 4 === 0 ? 'long' : 'short'} break.`
            : 'Break is over! Ready for another productive session?';
        
        if (Notification.permission === 'granted') {
            new Notification(title, { 
                body: body,
                icon: '/icon-192x192.png'
            });
        }
        
        // Also show in-page notification
        this.showNotification(title, this.isWorkSession ? 'success' : 'info');
    }
    
    showNotification(message, type = 'info') {
        // Create notification element
        const notification = document.createElement('div');
        notification.className = `notification notification-${type}`;
        notification.innerHTML = `
            <div class="notification-content">
                <i class="fas ${type === 'success' ? 'fa-check-circle' : 'fa-info-circle'}"></i>
                <span>${message}</span>
            </div>
            <button class="notification-close">&times;</button>
        `;
        
        // Add styles
        const style = document.createElement('style');
        style.textContent = `
            .notification {
                position: fixed;
                top: 20px;
                right: 20px;
                background: white;
                padding: 15px 20px;
                border-radius: 10px;
                box-shadow: 0 5px 20px rgba(0,0,0,0.15);
                display: flex;
                align-items: center;
                justify-content: space-between;
                min-width: 300px;
                max-width: 400px;
                z-index: 1000;
                animation: slideIn 0.3s ease;
                border-left: 4px solid #4a6fa5;
            }
            .notification-success {
                border-left-color: #2ecc71;
            }
            .notification-info {
                border-left-color: #3498db;
            }
            .notification-content {
                display: flex;
                align-items: center;
                gap: 10px;
            }
            .notification-close {
                background: none;
                border: none;
                font-size: 1.5rem;
                cursor: pointer;
                color: #95a5a6;
                padding: 0;
                width: 24px;
                height: 24px;
                display: flex;
                align-items: center;
                justify-content: center;
            }
            @keyframes slideIn {
                from { transform: translateX(100%); opacity: 0; }
                to { transform: translateX(0); opacity: 1; }
            }
        `;
        
        document.head.appendChild(style);
        document.body.appendChild(notification);
        
        // Add close functionality
        notification.querySelector('.notification-close').addEventListener('click', () => {
            notification.style.animation = 'slideOut 0.3s ease';
            setTimeout(() => notification.remove(), 300);
        });
        
        // Auto-remove after 5 seconds
        setTimeout(() => {
            if (notification.parentNode) {
                notification.style.animation = 'slideOut 0.3s ease';
                setTimeout(() => notification.remove(), 300);
            }
        }, 5000);
    }
    
    showWelcomeMessage() {
        const lastVisit = localStorage.getItem('lastVisit');
        const today = new Date().toDateString();
        
        if (!lastVisit || lastVisit !== today) {
            this.showNotification('Welcome to FocusTimer Pro! Use Spacebar to start/pause timer.', 'info');
            localStorage.setItem('lastVisit', today);
        }
    }
}

// Initialize the application when DOM is loaded
document.addEventListener('DOMContentLoaded', () => {
    const app = new PomodoroTimer();
    window.pomodoroApp = app; // Make accessible from console if needed
    
    // Add some initial animations
    setTimeout(() => {
        document.querySelectorAll('.stat-box').forEach((box, index) => {
            box.style.animationDelay = `${index * 0.1}s`;
            box.style.animation = 'fadeIn 0.5s ease forwards';
        });
    }, 500);
});