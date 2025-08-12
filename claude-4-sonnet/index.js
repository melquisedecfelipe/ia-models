/**
 * Banana Game - Minimalist retro clicker game
 * Features: Click counting, banana collection, retro sounds, PWA support
 * @version 1.0.0
 * @author Generated with Claude
 */

/**
 * Game configuration constants
 * @readonly
 * @enum {number|Array<number>}
 */
const GAME_CONFIG = Object.freeze({
    CLICKS_PER_BANANA: 100,
    RAINBOW_BANANA_INTERVAL: 10, // Every 1000 bananas a rainbow appears
    SAVE_INTERVAL: 3000,
    EFFECT_DURATION: 1000,
    PULSE_DURATION: 600,
    ACHIEVEMENT_DURATION: 2500,
    RAINBOW_ACHIEVEMENT_DURATION: 4000,
    AUDIO_FREQUENCIES: Object.freeze([440, 554, 659, 880]), // A4, C#5, E5, A5
    RAINBOW_AUDIO_FREQUENCIES: Object.freeze([523, 587, 659, 698, 784, 880, 988]), // C5, D5, E5, F5, G5, A5, B5
    BASE_CLICK_FREQUENCY: 600,
    ORIENTATION_CHANGE_DELAY: 300,
    // Security: Limit maximum values to prevent abuse
    MAX_CLICK_COUNT: 1000000,
    MAX_BANANA_COUNT: 10000
});

/**
 * Game state management
 * Handles game progress, audio context, and persistence
 */
class GameState {
    /**
     * Creates a new game state instance
     */
    constructor() {
        this.clickCount = 0;
        this.bananaCount = 0;
        this.audioContext = null;
        this.isAudioInitialized = false;
        this.saveIntervalId = null;
        
        // Performance: Bind methods to avoid repeated binding in event listeners
        this.saveProgress = this.saveProgress.bind(this);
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
     * @throws {Error} When localStorage is not available or quota exceeded
     */
    saveProgress() {
        try {
            // Security: Validate data before saving
            const sanitizedData = {
                clickCount: Math.min(Math.max(0, Math.floor(this.clickCount)), GAME_CONFIG.MAX_CLICK_COUNT),
                bananaCount: Math.min(Math.max(0, Math.floor(this.bananaCount)), GAME_CONFIG.MAX_BANANA_COUNT),
                timestamp: Date.now(),
                version: '1.0.0' // For future migration compatibility
            };
            
            const serialized = JSON.stringify(sanitizedData);
            
            // Security: Check for reasonable data size (prevent DoS)
            if (serialized.length > 10000) {
                throw new Error('Game data too large to save');
            }
            
            localStorage.setItem('bananaClicker', serialized);
        } catch (error) {
            console.warn('Failed to save progress:', error);
            // Optionally notify user about save failure
            throw error;
        }
    }

    /**
     * Load game progress from localStorage with comprehensive validation
     * @returns {boolean} Success status
     */
    loadProgress() {
        try {
            const saved = localStorage.getItem('bananaClicker');
            if (!saved) return false;

            const data = JSON.parse(saved);
            
            // Security: Comprehensive validation to prevent malicious data
            if (!this.validateGameData(data)) {
                console.warn('Invalid game data detected, clearing save');
                localStorage.removeItem('bananaClicker');
                return false;
            }
            
            // Apply loaded data with bounds checking
            this.clickCount = Math.min(Math.max(0, Math.floor(data.clickCount)), GAME_CONFIG.MAX_CLICK_COUNT);
            this.bananaCount = Math.min(Math.max(0, Math.floor(data.bananaCount)), GAME_CONFIG.MAX_BANANA_COUNT);
            return true;
            
        } catch (error) {
            console.warn('Error loading progress:', error);
            // Clear corrupted data
            localStorage.removeItem('bananaClicker');
        }
        return false;
    }
    
    /**
     * Validates game data structure and values
     * @param {Object} data - Data to validate
     * @returns {boolean} Whether data is valid
     * @private
     */
    validateGameData(data) {
        return (
            data &&
            typeof data === 'object' &&
            typeof data.clickCount === 'number' &&
            typeof data.bananaCount === 'number' &&
            Number.isFinite(data.clickCount) &&
            Number.isFinite(data.bananaCount) &&
            data.clickCount >= 0 &&
            data.bananaCount >= 0 &&
            data.clickCount <= GAME_CONFIG.MAX_CLICK_COUNT &&
            data.bananaCount <= GAME_CONFIG.MAX_BANANA_COUNT
        );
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
     * Clean up resources to prevent memory leaks
     * @returns {Promise<void>} Cleanup completion promise
     */
    async cleanup() {
        // Clear intervals
        if (this.saveIntervalId) {
            clearInterval(this.saveIntervalId);
            this.saveIntervalId = null;
        }
        
        // Clean up audio context
        if (this.audioContext && this.audioContext.state !== 'closed') {
            try {
                await this.audioContext.close();
            } catch (error) {
                console.warn('Error closing audio context:', error);
            }
        }
        
        // Final save before cleanup
        try {
            this.saveProgress();
        } catch (error) {
            console.warn('Failed to save during cleanup:', error);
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
     * @param {boolean} isRainbow - If true, plays special rainbow sound
     */
    playBananaSound(isRainbow = false) {
        if (!this.gameState.isAudioInitialized) return;
        
        try {
            const { audioContext } = this.gameState;
            const frequencies = isRainbow ? GAME_CONFIG.RAINBOW_AUDIO_FREQUENCIES : GAME_CONFIG.AUDIO_FREQUENCIES;
            const waveType = isRainbow ? 'sawtooth' : 'square';
            const noteDelay = isRainbow ? 0.08 : 0.1;
            const volume = isRainbow ? 0.15 : 0.1;
            
            frequencies.forEach((freq, index) => {
                const oscillator = audioContext.createOscillator();
                const gainNode = audioContext.createGain();
                
                oscillator.connect(gainNode);
                gainNode.connect(audioContext.destination);
                oscillator.type = waveType;
                
                const startTime = audioContext.currentTime + (index * noteDelay);
                oscillator.frequency.setValueAtTime(freq, startTime);
                
                // For rainbow, add vibrato
                if (isRainbow) {
                    const lfo = audioContext.createOscillator();
                    const lfoGain = audioContext.createGain();
                    lfo.connect(lfoGain);
                    lfoGain.connect(oscillator.frequency);
                    lfo.frequency.setValueAtTime(5, startTime); // 5Hz vibrato
                    lfoGain.gain.setValueAtTime(10, startTime); // Vibrato depth
                    lfo.start(startTime);
                    lfo.stop(startTime + 0.12);
                }
                
                gainNode.gain.setValueAtTime(0, startTime);
                gainNode.gain.linearRampToValueAtTime(volume, startTime + 0.01);
                gainNode.gain.exponentialRampToValueAtTime(0.01, startTime + (isRainbow ? 0.12 : 0.08));
                
                oscillator.start(startTime);
                oscillator.stop(startTime + (isRainbow ? 0.12 : 0.08));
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
     * Determines banana type based on deterministic seed
     * @param {number} seed - Number used as seed to generate consistent type
     * @returns {string} - CSS class of the banana
     */
    getBananaTypeFromSeed(seed) {
        // Use seed to generate deterministic pseudo-random number
        const random = Math.abs(Math.sin(seed * 12.9898)) * 43758.5453;
        const value = random - Math.floor(random);
        
        if (value < 0.15) { // 15% chance for super ripe banana
            return 'pixel-banana-overripe';
        } else if (value < 0.45) { // 30% chance for green banana (15% + 30% = 45%)
            return 'pixel-banana-green';
        } else { // 55% chance for normal yellow banana (rest)
            return 'pixel-banana';
        }
    }

    /**
     * Create click effect at specified coordinates with input validation
     * @param {number} x - X coordinate (0 to window.innerWidth)
     * @param {number} y - Y coordinate (0 to window.innerHeight)
     */
    createClickEffect(x, y) {
        // Security: Validate coordinates to prevent abuse
        const safeX = Math.max(0, Math.min(window.innerWidth, Number(x) || 0));
        const safeY = Math.max(0, Math.min(window.innerHeight, Number(y) || 0));
        
        const effect = document.createElement('div');
        effect.className = 'click-effect';
        
        // Security: Use textContent instead of innerHTML to prevent XSS
        effect.textContent = '+1';
        
        // Position relative to click point
        effect.style.left = `${safeX - 20}px`;
        effect.style.top = `${safeY - 20}px`;
        
        this.domElements.effectsContainer.appendChild(effect);
        
        // Performance: Use a single timeout with cleanup check
        const cleanupTimeout = setTimeout(() => {
            if (effect.parentNode === this.domElements.effectsContainer) {
                this.domElements.effectsContainer.removeChild(effect);
            }
        }, GAME_CONFIG.EFFECT_DURATION);
        
        // Store timeout for potential early cleanup
        effect.dataset.timeoutId = cleanupTimeout;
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
     * @param {boolean} isRainbow - If true, creates a special rainbow banana
     * @param {string|null} specificType - Specific banana type (for restoration)
     */
    addRandomBanana(isRainbow = false, specificType = null) {
        const banana = document.createElement('div');
        
        if (isRainbow) {
            banana.className = 'pixel-banana-rainbow';
        } else if (specificType) {
            banana.className = specificType;
        } else {
            // Probability system for banana variants
            const random = Math.random();
            
            if (random < 0.15) { // 15% chance for super ripe banana
                banana.className = 'pixel-banana-overripe';
            } else if (random < 0.45) { // 30% chance for green banana (15% + 30% = 45%)
                banana.className = 'pixel-banana-green';
            } else { // 55% chance for normal yellow banana (rest)
                banana.className = 'pixel-banana';
            }
        }
        
        // Calculate safe positioning area (avoiding UI elements)
        const margin = 60; // Same space for all bananas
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
     * @param {boolean} isRainbow - If true, shows special rainbow popup
     */
    showAchievementPopup(bananaCount, isRainbow = false) {
        const popup = document.createElement('div');
        popup.className = isRainbow ? 'rainbow-achievement-popup' : 'achievement-popup';
        
        // Use textContent for security (prevents XSS)
        const title = document.createElement('div');
        title.textContent = isRainbow ? 'RAINBOW BANANA! 🍌' : 'New Banana! 🍌';
        
        const subtitle = document.createElement('div');
        subtitle.style.cssText = 'margin-top: 10px; font-size: 10px;';
        // Security: Sanitize banana count to prevent injection
        const safeBananaCount = Math.max(0, Math.floor(Number(bananaCount) || 0));
        subtitle.textContent = isRainbow ? 
            `Special! Total: ${safeBananaCount}` : 
            `Total: ${safeBananaCount}`;
        
        popup.appendChild(title);
        popup.appendChild(subtitle);
        
        document.body.appendChild(popup);
        
        const duration = isRainbow ? GAME_CONFIG.RAINBOW_ACHIEVEMENT_DURATION : GAME_CONFIG.ACHIEVEMENT_DURATION;
        setTimeout(() => {
            if (document.body.contains(popup)) {
                document.body.removeChild(popup);
            }
        }, duration);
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
        for (let i = 1; i <= this.gameState.bananaCount; i++) {
            // Check if this banana should be rainbow based on number
            const isRainbowBanana = i % GAME_CONFIG.RAINBOW_BANANA_INTERVAL === 0;
            
            if (isRainbowBanana) {
                this.effectsSystem.addRandomBanana(true);
            } else {
                // Use deterministic seed to maintain consistency between saves
                const bananaType = this.effectsSystem.getBananaTypeFromSeed(i);
                this.effectsSystem.addRandomBanana(false, bananaType);
            }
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
        
        // Get click coordinates with secure fallbacks and validation
        const rawX = event.clientX || event.touches?.[0]?.clientX || window.innerWidth / 2;
        const rawY = event.clientY || event.touches?.[0]?.clientY || window.innerHeight / 2;
        
        // Security: Validate coordinates are within reasonable bounds
        const x = Math.max(0, Math.min(window.innerWidth, Number(rawX) || 0));
        const y = Math.max(0, Math.min(window.innerHeight, Number(rawY) || 0));
        
        this.effectsSystem.createClickEffect(x, y);
        this.effectsSystem.createPulseEffect(x, y);
        
        // Check for banana achievement with bounds checking
        if (this.gameState.clickCount % GAME_CONFIG.CLICKS_PER_BANANA === 0) {
            // Security: Prevent banana count overflow
            if (this.gameState.bananaCount < GAME_CONFIG.MAX_BANANA_COUNT) {
                this.gameState.bananaCount++;
                
                // Check if it's a special rainbow banana
                const isRainbowBanana = this.gameState.bananaCount % GAME_CONFIG.RAINBOW_BANANA_INTERVAL === 0;
                
                this.effectsSystem.addRandomBanana(isRainbowBanana);
                this.audioSystem.playBananaSound(isRainbowBanana);
                this.effectsSystem.showAchievementPopup(this.gameState.bananaCount, isRainbowBanana);
            }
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
            const bananas = this.domElements.bananasContainer.querySelectorAll('.pixel-banana, .pixel-banana-green, .pixel-banana-rainbow, .pixel-banana-overripe');
            bananas.forEach(banana => {
                const currentX = parseFloat(banana.style.left);
                const currentY = parseFloat(banana.style.top);
                
                // Uniform margin for all bananas
                const margin = 70;
                
                // Reposition if outside viewport
                if (currentX > window.innerWidth - 50) {
                    banana.style.left = `${window.innerWidth - margin}px`;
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

        // Cleanup on page unload with error handling
        window.addEventListener('beforeunload', () => {
            try {
                this.gameState.saveProgress();
            } catch (error) {
                console.warn('Failed to save on unload:', error);
            }
        });
        
        // More comprehensive cleanup on visibility change
        document.addEventListener('visibilitychange', () => {
            if (document.hidden) {
                try {
                    this.gameState.saveProgress();
                } catch (error) {
                    console.warn('Failed to save on visibility change:', error);
                }
            }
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

/**
 * Initialize game when DOM is ready with error handling
 */
function initializeGame() {
    try {
        new BananaClickerGame();
    } catch (error) {
        console.error('Failed to initialize game:', error);
        // Show user-friendly error message
        const errorDiv = document.createElement('div');
        errorDiv.style.cssText = `
            position: fixed;
            top: 50%;
            left: 50%;
            transform: translate(-50%, -50%);
            background: #ff4444;
            color: white;
            padding: 20px;
            border-radius: 10px;
            z-index: 9999;
            font-family: monospace;
        `;
        errorDiv.textContent = 'Game failed to load. Please refresh the page.';
        document.body.appendChild(errorDiv);
    }
}

if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initializeGame);
} else {
    initializeGame();
}

// Export for potential testing
if (typeof module !== 'undefined' && module.exports) {
    module.exports = { BananaClickerGame, GameState, AudioSystem, EffectsSystem };
}