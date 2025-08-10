/**
 * Banana Game - Minimalist retro clicker game
 * Features: Click counting, banana collection, retro sounds, PWA support
 */

/**
 * Game configuration constants
 */
const GAME_CONFIG = {
    CLICKS_PER_BANANA: 100,
    SAVE_INTERVAL: 3000,
    EFFECT_DURATION: 1000,
    PULSE_DURATION: 600,
    ACHIEVEMENT_DURATION: 2500,
    AUDIO_FREQUENCIES: [440, 554, 659, 880], // A4, C#5, E5, A5
    BASE_CLICK_FREQUENCY: 600,
    ORIENTATION_CHANGE_DELAY: 300
};

/**
 * Game state management
 */
class GameState {
    constructor() {
        this.clickCount = 0;
        this.bananaCount = 0;
        this.audioContext = null;
        this.isAudioInitialized = false;
        this.saveIntervalId = null;
    }

    /**
     * Initialize audio context on first user interaction
     * @returns {boolean} Success status
     */
    initializeAudio() {
        if (!this.isAudioInitialized) {
            try {
                this.audioContext = new (window.AudioContext || window.webkitAudioContext)();
                this.isAudioInitialized = true;
                return true;
            } catch (error) {
                console.warn('Audio initialization failed:', error);
                return false;
            }
        }
        return true;
    }

    /**
     * Save game progress to localStorage
     * Prevents data loss on unexpected app closure
     */
    saveProgress() {
        try {
            const gameData = {
                clickCount: this.clickCount,
                bananaCount: this.bananaCount,
                timestamp: Date.now()
            };
            localStorage.setItem('bananaClicker', JSON.stringify(gameData));
        } catch (error) {
            console.warn('Failed to save progress:', error);
        }
    }

    /**
     * Load game progress from localStorage
     * @returns {boolean} Success status
     */
    loadProgress() {
        try {
            const saved = localStorage.getItem('bananaClicker');
            if (!saved) return false;

            const data = JSON.parse(saved);
            
            // Validate loaded data
            if (typeof data.clickCount === 'number' && typeof data.bananaCount === 'number') {
                this.clickCount = Math.max(0, data.clickCount);
                this.bananaCount = Math.max(0, data.bananaCount);
                return true;
            }
        } catch (error) {
            console.warn('Error loading progress:', error);
            // Clear corrupted data
            localStorage.removeItem('bananaClicker');
        }
        return false;
    }

    /**
     * Start auto-save functionality
     */
    startAutoSave() {
        if (this.saveIntervalId) {
            clearInterval(this.saveIntervalId);
        }
        this.saveIntervalId = setInterval(() => this.saveProgress(), GAME_CONFIG.SAVE_INTERVAL);
    }

    /**
     * Clean up resources
     */
    cleanup() {
        if (this.saveIntervalId) {
            clearInterval(this.saveIntervalId);
            this.saveIntervalId = null;
        }
        
        if (this.audioContext && this.audioContext.state !== 'closed') {
            this.audioContext.close();
        }
    }
}

/**
 * DOM elements cache for better performance
 */
class DOMElements {
    constructor() {
        this.clickCountElement = document.getElementById('clickCount');
        this.bananaCountElement = document.getElementById('bananaCount');
        this.progressFillElement = document.getElementById('progressFill');
        this.progressTextElement = document.getElementById('progressText');
        this.bananasContainer = document.getElementById('bananasContainer');
        this.effectsContainer = document.getElementById('effectsContainer');
        this.gameBody = document.getElementById('gameBody');
        
        // Validate required elements exist
        this.validateElements();
    }

    /**
     * Validate that all required DOM elements are present
     * @throws {Error} If required elements are missing
     */
    validateElements() {
        const requiredElements = [
            'clickCountElement', 'bananaCountElement', 'progressFillElement',
            'progressTextElement', 'bananasContainer', 'effectsContainer', 'gameBody'
        ];
        
        for (const elementName of requiredElements) {
            if (!this[elementName]) {
                throw new Error(`Required DOM element ${elementName} not found`);
            }
        }
    }
}

/**
 * Audio system for retro sound effects
 */
class AudioSystem {
    constructor(gameState) {
        this.gameState = gameState;
    }

    /**
     * Play click sound with frequency variation
     */
    playClickSound() {
        if (!this.gameState.isAudioInitialized) return;
        
        try {
            const { audioContext } = this.gameState;
            const oscillator = audioContext.createOscillator();
            const gainNode = audioContext.createGain();
            
            oscillator.connect(gainNode);
            gainNode.connect(audioContext.destination);
            
            oscillator.type = 'square';
            
            // Frequency variation based on click count for variety
            const variation = (this.gameState.clickCount % 5) * 100;
            oscillator.frequency.setValueAtTime(
                GAME_CONFIG.BASE_CLICK_FREQUENCY + variation, 
                audioContext.currentTime
            );
            
            // Short envelope for crisp sound
            gainNode.gain.setValueAtTime(0, audioContext.currentTime);
            gainNode.gain.linearRampToValueAtTime(0.08, audioContext.currentTime + 0.005);
            gainNode.gain.exponentialRampToValueAtTime(0.01, audioContext.currentTime + 0.05);
            
            oscillator.start(audioContext.currentTime);
            oscillator.stop(audioContext.currentTime + 0.05);
            
        } catch (error) {
            console.warn('Error playing click sound:', error);
        }
    }

    /**
     * Play special achievement sound with ascending melody
     */
    playBananaSound() {
        if (!this.gameState.isAudioInitialized) return;
        
        try {
            const { audioContext } = this.gameState;
            
            GAME_CONFIG.AUDIO_FREQUENCIES.forEach((freq, index) => {
                const oscillator = audioContext.createOscillator();
                const gainNode = audioContext.createGain();
                
                oscillator.connect(gainNode);
                gainNode.connect(audioContext.destination);
                oscillator.type = 'square';
                
                const startTime = audioContext.currentTime + (index * 0.1);
                oscillator.frequency.setValueAtTime(freq, startTime);
                
                gainNode.gain.setValueAtTime(0, startTime);
                gainNode.gain.linearRampToValueAtTime(0.1, startTime + 0.01);
                gainNode.gain.exponentialRampToValueAtTime(0.01, startTime + 0.08);
                
                oscillator.start(startTime);
                oscillator.stop(startTime + 0.08);
            });
            
        } catch (error) {
            console.warn('Error playing banana sound:', error);
        }
    }
}

/**
 * Visual effects system
 */
class EffectsSystem {
    constructor(domElements) {
        this.domElements = domElements;
    }

    /**
     * Create click effect at specified coordinates
     * @param {number} x - X coordinate
     * @param {number} y - Y coordinate
     */
    createClickEffect(x, y) {
        const effect = document.createElement('div');
        effect.className = 'click-effect';
        effect.textContent = '+1';
        
        // Position relative to click point
        effect.style.left = `${x - 20}px`;
        effect.style.top = `${y - 20}px`;
        
        this.domElements.effectsContainer.appendChild(effect);
        
        // Clean up after animation
        setTimeout(() => {
            if (this.domElements.effectsContainer.contains(effect)) {
                this.domElements.effectsContainer.removeChild(effect);
            }
        }, GAME_CONFIG.EFFECT_DURATION);
    }

    /**
     * Create background pulse effect
     * @param {number} x - X coordinate
     * @param {number} y - Y coordinate
     */
    createPulseEffect(x, y) {
        const pulse = document.createElement('div');
        pulse.className = 'pulse-effect';
        
        // Use CSS custom properties for position
        pulse.style.setProperty('--x', `${(x / window.innerWidth) * 100}%`);
        pulse.style.setProperty('--y', `${(y / window.innerHeight) * 100}%`);
        
        document.body.appendChild(pulse);
        
        setTimeout(() => {
            if (document.body.contains(pulse)) {
                document.body.removeChild(pulse);
            }
        }, GAME_CONFIG.PULSE_DURATION);
    }

    /**
     * Add banana at random position on screen
     */
    addRandomBanana() {
        const banana = document.createElement('div');
        
        // Randomly choose between yellow (ripe) and green (unripe) banana
        const isGreen = Math.random() < 0.3; // 30% chance for green banana
        banana.className = isGreen ? 'pixel-banana-green' : 'pixel-banana';
        
        // Calculate safe positioning area (avoiding UI elements)
        const margin = 60;
        const maxX = window.innerWidth - 50;
        const maxY = window.innerHeight - 120;
        
        const x = Math.random() * (maxX - margin) + margin;
        const y = Math.random() * (maxY - margin * 2) + margin * 2;
        
        banana.style.left = `${x}px`;
        banana.style.top = `${y}px`;
        
        // Random rotation for visual variety
        const rotation = Math.random() * 360;
        banana.style.transform = `rotate(${rotation}deg)`;
        
        this.domElements.bananasContainer.appendChild(banana);
    }

    /**
     * Show achievement popup with banana count
     * @param {number} bananaCount - Current banana count
     */
    showAchievementPopup(bananaCount) {
        const popup = document.createElement('div');
        popup.className = 'achievement-popup';
        
        // Use textContent for security (prevents XSS)
        const title = document.createElement('div');
        title.textContent = 'New Banana! 🍌';
        
        const subtitle = document.createElement('div');
        subtitle.style.cssText = 'margin-top: 10px; font-size: 10px;';
        subtitle.textContent = `Total: ${bananaCount}`;
        
        popup.appendChild(title);
        popup.appendChild(subtitle);
        
        document.body.appendChild(popup);
        
        setTimeout(() => {
            if (document.body.contains(popup)) {
                document.body.removeChild(popup);
            }
        }, GAME_CONFIG.ACHIEVEMENT_DURATION);
    }
}

/**
 * Main game controller
 */
class BananaClickerGame {
    constructor() {
        this.gameState = new GameState();
        this.domElements = new DOMElements();
        this.audioSystem = new AudioSystem(this.gameState);
        this.effectsSystem = new EffectsSystem(this.domElements);
        
        this.initialize();
    }

    /**
     * Initialize game systems and event listeners
     */
    initialize() {
        this.setupEventListeners();
        this.gameState.loadProgress();
        this.restoreBananas();
        this.updateUI();
        this.gameState.startAutoSave();
        this.setupServiceWorker();
    }

    /**
     * Restore bananas from saved game state
     */
    restoreBananas() {
        for (let i = 0; i < this.gameState.bananaCount; i++) {
            this.effectsSystem.addRandomBanana();
        }
    }

    /**
     * Update user interface elements
     */
    updateUI() {
        this.domElements.clickCountElement.textContent = this.gameState.clickCount.toLocaleString();
        this.domElements.bananaCountElement.textContent = this.gameState.bananaCount.toLocaleString();
        
        const currentProgress = this.gameState.clickCount % GAME_CONFIG.CLICKS_PER_BANANA;
        const progressPercentage = (currentProgress / GAME_CONFIG.CLICKS_PER_BANANA) * 100;
        
        this.domElements.progressFillElement.style.width = `${progressPercentage}%`;
        this.domElements.progressTextElement.textContent = `${currentProgress}/${GAME_CONFIG.CLICKS_PER_BANANA}`;
    }

    /**
     * Handle click events (touch and mouse)
     * @param {Event} event - Click or touch event
     */
    handleClick(event) {
        // Initialize audio on first interaction
        if (!this.gameState.isAudioInitialized) {
            this.gameState.initializeAudio();
        }
        
        this.gameState.clickCount++;
        this.audioSystem.playClickSound();
        
        // Get click coordinates with fallbacks
        const x = event.clientX || event.touches?.[0]?.clientX || window.innerWidth / 2;
        const y = event.clientY || event.touches?.[0]?.clientY || window.innerHeight / 2;
        
        this.effectsSystem.createClickEffect(x, y);
        this.effectsSystem.createPulseEffect(x, y);
        
        // Check for banana achievement
        if (this.gameState.clickCount % GAME_CONFIG.CLICKS_PER_BANANA === 0) {
            this.gameState.bananaCount++;
            this.effectsSystem.addRandomBanana();
            this.audioSystem.playBananaSound();
            this.effectsSystem.showAchievementPopup(this.gameState.bananaCount);
        }
        
        this.updateUI();
        
        // Mobile haptic feedback
        if (navigator.vibrate) {
            navigator.vibrate(30);
        }
    }

    /**
     * Handle keyboard shortcuts
     * @param {KeyboardEvent} event - Keyboard event
     */
    handleKeyboard(event) {
        if (event.code === 'Space' || event.code === 'Enter') {
            event.preventDefault();
            const fakeEvent = {
                clientX: window.innerWidth / 2,
                clientY: window.innerHeight / 2
            };
            this.handleClick(fakeEvent);
        }
    }

    /**
     * Handle orientation changes and window resize
     */
    handleOrientationChange() {
        setTimeout(() => {
            const bananas = this.domElements.bananasContainer.querySelectorAll('.pixel-banana');
            bananas.forEach(banana => {
                const currentX = parseFloat(banana.style.left);
                const currentY = parseFloat(banana.style.top);
                
                // Reposition if outside viewport
                if (currentX > window.innerWidth - 50) {
                    banana.style.left = `${window.innerWidth - 70}px`;
                }
                if (currentY > window.innerHeight - 120) {
                    banana.style.top = `${window.innerHeight - 140}px`;
                }
            });
        }, GAME_CONFIG.ORIENTATION_CHANGE_DELAY);
    }

    /**
     * Setup all event listeners
     */
    setupEventListeners() {
        // Primary game interactions
        this.domElements.gameBody.addEventListener('click', (e) => this.handleClick(e));
        this.domElements.gameBody.addEventListener('touchstart', (e) => {
            e.preventDefault();
            this.handleClick(e);
        });

        // Prevent unwanted behaviors
        document.addEventListener('selectstart', (e) => e.preventDefault());
        document.addEventListener('contextmenu', (e) => e.preventDefault());
        document.addEventListener('dragstart', (e) => e.preventDefault());

        // Keyboard shortcuts
        document.addEventListener('keydown', (e) => this.handleKeyboard(e));

        // Responsive handling
        window.addEventListener('orientationchange', () => this.handleOrientationChange());
        window.addEventListener('resize', () => this.handleOrientationChange());

        // Cleanup on page unload
        window.addEventListener('beforeunload', () => {
            this.gameState.saveProgress();
            this.gameState.cleanup();
        });
    }

    /**
     * Setup Progressive Web App service worker
     */
    setupServiceWorker() {
        if ('serviceWorker' in navigator) {
            window.addEventListener('load', () => {
                navigator.serviceWorker.register('/sw.js')
                    .then(registration => {
                        console.log('SW registered:', registration);
                    })
                    .catch(registrationError => {
                        console.warn('SW registration failed:', registrationError);
                    });
            });
        }
    }
}

// Initialize game when DOM is ready
if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => new BananaClickerGame());
} else {
    new BananaClickerGame();
}

// Export for potential testing
if (typeof module !== 'undefined' && module.exports) {
    module.exports = { BananaClickerGame, GameState, AudioSystem, EffectsSystem };
}