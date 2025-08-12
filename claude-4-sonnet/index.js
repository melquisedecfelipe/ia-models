/**
 * Banana Clicker Game - Minimalist retro clicker game with upgrades
 * Features: Click counting, banana collection, retro sounds, PWA support, upgrade system
 * @version 1.1.0
 * @author Generated with Claude
 * @fileoverview Main game logic and classes for the Banana Clicker game
 */

/**
 * Game configuration constants
 * @readonly
 * @enum {number|Array<number>}
 */
const GAME_CONFIG = Object.freeze({
    CLICKS_PER_BANANA: 100,
    RAINBOW_BANANA_INTERVAL: 1000, // Every 1000 bananas a rainbow appears
    SAVE_INTERVAL: 3000,
    EFFECT_DURATION: 1000,
    PULSE_DURATION: 600,
    ACHIEVEMENT_DURATION: 2500,
    AUDIO_FREQUENCIES: Object.freeze([440, 554, 659, 880]), // A4, C#5, E5, A5
    RAINBOW_AUDIO_FREQUENCIES: Object.freeze([523, 587, 659, 698, 784, 880, 988]), // C5, D5, E5, F5, G5, A5, B5
    BASE_CLICK_FREQUENCY: 600,
    ORIENTATION_CHANGE_DELAY: 300,
    // Security: Limit maximum values to prevent abuse
    MAX_CLICK_COUNT: 1000000,
    MAX_BANANA_COUNT: 10000,
    
    // Upgrade system configuration - Balanced for 100 clicks per banana
    UPGRADES: Object.freeze({
        AUTO_CLICK: {
            base_cost: 8,
            cost_multiplier: 1.4,
            base_interval: 2500, // 2.5 seconds - more responsive
            interval_reduction: 0.75, // Each level reduces interval by 25% - more impactful
            max_level: 30
        },
        EFFICIENCY: {
            base_cost: 20,
            cost_multiplier: 1.5,
            clicks_reduction: 10, // Reduces clicks needed by 10 per level - much more noticeable
            max_level: 15
        },
        BONUS: {
            base_cost: 35,
            cost_multiplier: 1.7,
            chance_increase: 12, // 12% per level - more frequent bonuses
            bonus_multiplier: 3, // 3x instead of 10x but much more consistent
            max_level: 8 // Max 96% chance at level 8
        }
    })
});

/**
 * Game state management
 * Handles game progress, audio context, and persistence
 */
class GameState {
    /**
     * Creates a new game state instance
     */
    /**
     * Initialize new game state with secure defaults
     * @param {boolean} [isProduction=true] - Whether running in production mode
     */
    constructor(isProduction = true) {
        // Core game state
        this.clickCount = 0;
        this.bananaCount = isProduction ? 0 : 20; // Testing bananas only in dev mode
        
        // Audio system
        this.audioContext = null;
        this.isAudioInitialized = false;
        
        // Upgrade system state
        this.upgrades = {
            auto_click_level: 0,
            efficiency_level: 0,
            bonus_level: 0
        };
        
        // System intervals and timers
        this.saveIntervalId = null;
        this.auto_click_interval_id = null;
        
        // Performance: Pre-bind methods to avoid repeated binding
        this._boundMethods = {
            saveProgress: this.saveProgress.bind(this),
            handleVisibilityChange: this._handleVisibilityChange.bind(this)
        };
        
        // Security: Input validation state
        this._lastSaveTime = 0;
        this._saveThrottleMs = 1000; // Minimum time between saves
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
     * Save game progress to localStorage with throttling and validation
     * Prevents data loss on unexpected app closure
     * @param {boolean} [force=false] - Force save even if throttled
     * @throws {Error} When localStorage is not available or quota exceeded
     */
    saveProgress(force = false) {
        const now = Date.now();
        
        // Performance: Throttle saves to prevent excessive localStorage writes
        if (!force && (now - this._lastSaveTime) < this._saveThrottleMs) {
            return;
        }
        
        try {
            // Security: Deep validation and sanitization
            const sanitizedData = this._sanitizeGameData({
                clickCount: this.clickCount,
                bananaCount: this.bananaCount,
                upgrades: { ...this.upgrades },
                timestamp: now,
                version: '1.1.0'
            });
            
            const serialized = JSON.stringify(sanitizedData);
            
            // Security: Prevent DoS attacks via large data
            if (serialized.length > 10000) {
                throw new Error('Game data exceeds maximum size limit');
            }
            
            localStorage.setItem('bananaClicker', serialized);
            this._lastSaveTime = now;
            
        } catch (error) {
            console.warn('Failed to save progress:', error);
            // Fire custom event for error handling
            window.dispatchEvent(new CustomEvent('gameError', { 
                detail: { type: 'save', error: error.message } 
            }));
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
            
            // Load upgrades if available (backwards compatibility)
            if (data.upgrades) {
                this.upgrades.auto_click_level = Math.min(Math.max(0, Math.floor(data.upgrades.auto_click_level)), GAME_CONFIG.UPGRADES.AUTO_CLICK.max_level);
                this.upgrades.efficiency_level = Math.min(Math.max(0, Math.floor(data.upgrades.efficiency_level)), GAME_CONFIG.UPGRADES.EFFICIENCY.max_level);
                this.upgrades.bonus_level = Math.min(Math.max(0, Math.floor(data.upgrades.bonus_level)), GAME_CONFIG.UPGRADES.BONUS.max_level);
            }
            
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
        const isBasicDataValid = (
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
        
        // Validate upgrades if present (for backwards compatibility)
        if (data.upgrades) {
            const upgradeValid = (
                typeof data.upgrades === 'object' &&
                typeof data.upgrades.auto_click_level === 'number' &&
                typeof data.upgrades.efficiency_level === 'number' &&
                typeof data.upgrades.bonus_level === 'number' &&
                data.upgrades.auto_click_level >= 0 &&
                data.upgrades.efficiency_level >= 0 &&
                data.upgrades.bonus_level >= 0 &&
                data.upgrades.auto_click_level <= GAME_CONFIG.UPGRADES.AUTO_CLICK.max_level &&
                data.upgrades.efficiency_level <= GAME_CONFIG.UPGRADES.EFFICIENCY.max_level &&
                data.upgrades.bonus_level <= GAME_CONFIG.UPGRADES.BONUS.max_level
            );
            return isBasicDataValid && upgradeValid;
        }
        
        return isBasicDataValid;
    }

    /**
     * Sanitize and validate game data before saving
     * @param {Object} data - Raw game data
     * @returns {Object} Sanitized data
     * @private
     */
    _sanitizeGameData(data) {
        return {
            clickCount: Math.min(Math.max(0, Math.floor(Number(data.clickCount) || 0)), GAME_CONFIG.MAX_CLICK_COUNT),
            bananaCount: Math.min(Math.max(0, Math.floor(Number(data.bananaCount) || 0)), GAME_CONFIG.MAX_BANANA_COUNT),
            upgrades: {
                auto_click_level: Math.min(Math.max(0, Math.floor(Number(data.upgrades?.auto_click_level) || 0)), GAME_CONFIG.UPGRADES.AUTO_CLICK.max_level),
                efficiency_level: Math.min(Math.max(0, Math.floor(Number(data.upgrades?.efficiency_level) || 0)), GAME_CONFIG.UPGRADES.EFFICIENCY.max_level),
                bonus_level: Math.min(Math.max(0, Math.floor(Number(data.upgrades?.bonus_level) || 0)), GAME_CONFIG.UPGRADES.BONUS.max_level)
            },
            timestamp: Number(data.timestamp) || Date.now(),
            version: String(data.version || '1.1.0')
        };
    }

    /**
     * Handle visibility change events for auto-save
     * @private
     */
    _handleVisibilityChange() {
        if (document.hidden) {
            this.saveProgress(true); // Force save when tab becomes hidden
        }
    }

    /**
     * Calculate upgrade cost based on current level
     * @param {string} upgrade_type - Type of upgrade ('AUTO_CLICK', 'EFFICIENCY', 'BONUS')
     * @param {number} current_level - Current upgrade level
     * @returns {number} Cost for next level
     */
    calculate_upgrade_cost(upgrade_type, current_level) {
        const config = GAME_CONFIG.UPGRADES[upgrade_type];
        if (!config) return Infinity;
        
        return Math.floor(config.base_cost * Math.pow(config.cost_multiplier, current_level));
    }

    /**
     * Get current clicks per banana considering efficiency upgrades
     * @returns {number} Modified clicks per banana
     */
    get_clicks_per_banana() {
        const base_clicks = GAME_CONFIG.CLICKS_PER_BANANA;
        const reduction = this.upgrades.efficiency_level * GAME_CONFIG.UPGRADES.EFFICIENCY.clicks_reduction;
        return Math.max(1, base_clicks - reduction);
    }

    /**
     * Get current auto-click interval in milliseconds
     * @returns {number} Auto-click interval (0 if no auto-click)
     */
    get_auto_click_interval() {
        if (this.upgrades.auto_click_level === 0) return 0;
        
        const base_interval = GAME_CONFIG.UPGRADES.AUTO_CLICK.base_interval;
        const reduction_factor = Math.pow(GAME_CONFIG.UPGRADES.AUTO_CLICK.interval_reduction, this.upgrades.auto_click_level);
        return Math.max(500, Math.floor(base_interval * reduction_factor)); // Minimum 0.5 seconds
    }

    /**
     * Get current bonus click chance percentage
     * @returns {number} Bonus chance percentage (0-100)
     */
    get_bonus_chance() {
        return this.upgrades.bonus_level * GAME_CONFIG.UPGRADES.BONUS.chance_increase;
    }

    /**
     * Purchase an upgrade if player has enough bananas
     * @param {string} upgrade_type - Type of upgrade ('AUTO_CLICK', 'EFFICIENCY', 'BONUS')
     * @returns {boolean} Success status
     * @throws {Error} Invalid upgrade type
     */
    purchase_upgrade(upgrade_type) {
        // Security: Validate upgrade type
        if (!GAME_CONFIG.UPGRADES[upgrade_type]) {
            throw new Error(`Invalid upgrade type: ${upgrade_type}`);
        }
        
        const upgrade_key = upgrade_type.toLowerCase() + '_level';
        const current_level = this.upgrades[upgrade_key];
        const cost = this.calculate_upgrade_cost(upgrade_type, current_level);
        const max_level = GAME_CONFIG.UPGRADES[upgrade_type].max_level;
        
        // Validate purchase constraints
        if (current_level >= max_level || this.bananaCount < cost) {
            return false;
        }
        
        // Apply changes atomically
        this.bananaCount -= cost;
        this.upgrades[upgrade_key]++;
        
        // Performance: Throttled save after purchase
        this.saveProgress();
        
        return true;
    }

    /**
     * Reset game state to initial values (for testing)
     */
    reset_game() {
        this.clickCount = 0;
        this.bananaCount = 0;
        this.upgrades = {
            auto_click_level: 0,
            efficiency_level: 0,
            bonus_level: 0
        };
        
        // Clear auto-click interval
        if (this.auto_click_interval_id) {
            clearInterval(this.auto_click_interval_id);
            this.auto_click_interval_id = null;
        }
        
        // Clear localStorage
        try {
            localStorage.removeItem('bananaClicker');
        } catch (error) {
            console.warn('Failed to clear localStorage:', error);
        }
    }

    /**
     * Start auto-save functionality
     */
    startAutoSave() {
        if (this.saveIntervalId) {
            clearInterval(this.saveIntervalId);
        }
        this.saveIntervalId = setInterval(this._boundMethods.saveProgress, GAME_CONFIG.SAVE_INTERVAL);
        
        // Performance: Auto-save on visibility change
        document.addEventListener('visibilitychange', this._boundMethods.handleVisibilityChange);
    }

    /**
     * Clean up resources to prevent memory leaks
     * @returns {Promise<void>} Cleanup completion promise
     */
    async cleanup() {
        // Clear all intervals
        if (this.saveIntervalId) {
            clearInterval(this.saveIntervalId);
            this.saveIntervalId = null;
        }
        
        // Remove event listeners to prevent memory leaks
        document.removeEventListener('visibilitychange', this._boundMethods.handleVisibilityChange);
        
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
            this.saveProgress(true); // Force final save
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
        
        // Upgrade panel elements
        this.upgradesPanel = document.getElementById('upgradesPanel');
        this.toggleUpgrades = document.getElementById('toggleUpgrades');
        this.toggleUpgradesText = document.getElementById('toggleUpgradesText');
        this.upgradesContent = document.getElementById('upgradesContent');
        
        // Auto-click upgrade elements
        this.autoClickLevel = document.getElementById('autoClickLevel');
        this.autoClickCost = document.getElementById('autoClickCost');
        this.buyAutoClick = document.getElementById('buyAutoClick');
        
        // Efficiency upgrade elements
        this.efficiencyLevel = document.getElementById('efficiencyLevel');
        this.efficiencyCost = document.getElementById('efficiencyCost');
        this.buyEfficiency = document.getElementById('buyEfficiency');
        
        // Bonus upgrade elements
        this.bonusLevel = document.getElementById('bonusLevel');
        this.bonusCost = document.getElementById('bonusCost');
        this.buyBonus = document.getElementById('buyBonus');
        
        // Reset button
        this.resetGame = document.getElementById('resetGame');
        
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
            'progressTextElement', 'bananasContainer', 'effectsContainer', 'gameBody',
            'upgradesPanel', 'toggleUpgrades', 'toggleUpgradesText', 'upgradesContent',
            'autoClickLevel', 'autoClickCost', 'buyAutoClick',
            'efficiencyLevel', 'efficiencyCost', 'buyEfficiency',
            'bonusLevel', 'bonusCost', 'buyBonus',
        ];
        
        for (const elementName of requiredElements) {
            if (!this[elementName]) {
                console.error(`Missing element: ${elementName}`);
                throw new Error(`Required DOM element ${elementName} not found`);
            }
        }
        console.log('All DOM elements validated successfully');
    }
}

/**
 * Audio system for retro sound effects
 */
class AudioSystem {
    /**
     * Initialize audio system with performance optimizations
     * @param {GameState} gameState - Game state reference
     */
    constructor(gameState) {
        this.gameState = gameState;
        
        // Performance: Audio throttling to prevent spam
        this._lastSoundTime = 0;
        this._soundThrottleMs = 30; // Max ~33 sounds per second
    }

    /**
     * Play click sound with frequency variation and throttling
     */
    playClickSound() {
        const now = Date.now();
        
        // Performance: Throttle audio to prevent browser overload
        if (now - this._lastSoundTime < this._soundThrottleMs) {
            return;
        }
        this._lastSoundTime = now;
        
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
 * Upgrade system management
 */
class UpgradeSystem {
    /**
     * @param {GameState} gameState - Game state instance
     * @param {DOMElements} domElements - DOM elements instance
     */
    constructor(gameState, domElements) {
        this.gameState = gameState;
        this.domElements = domElements;
        this.panel_collapsed = false;
        
        this.setupUpgradeEventListeners();
    }

    /**
     * Setup event listeners for upgrade interactions
     * Prevents event propagation to avoid triggering gameBody listeners
     */
    setupUpgradeEventListeners() {
        console.log('Setting up upgrade event listeners...');
        
        // Toggle upgrades panel
        this.domElements.toggleUpgrades.addEventListener('click', (event) => {
            console.log('Toggle upgrades clicked');
            event.stopPropagation();
            this.toggleUpgradesPanel();
        });

        // Auto-click upgrade
        this.domElements.buyAutoClick.addEventListener('click', (event) => {
            console.log('Buy auto-click clicked');
            event.stopPropagation();
            this.purchaseUpgrade('AUTO_CLICK');
        });

        // Efficiency upgrade
        this.domElements.buyEfficiency.addEventListener('click', (event) => {
            console.log('Buy efficiency clicked');
            event.stopPropagation();
            this.purchaseUpgrade('EFFICIENCY');
        });

        // Bonus upgrade
        this.domElements.buyBonus.addEventListener('click', (event) => {
            console.log('Buy bonus clicked');
            event.stopPropagation();
            this.purchaseUpgrade('BONUS');
        });

        // Reset game button
        this.domElements.resetGame?.addEventListener('click', (event) => {
            console.log('Reset game clicked');
            event.stopPropagation();
            this.resetGame();
        });

        // Prevent clicks on the entire upgrades panel from propagating
        this.domElements.upgradesPanel.addEventListener('click', (event) => {
            console.log('Upgrades panel clicked');
            event.stopPropagation();
        });
        
        console.log('Upgrade event listeners setup complete');
    }

    /**
     * Toggle the upgrades panel visibility
     */
    toggleUpgradesPanel() {
        this.panel_collapsed = !this.panel_collapsed;
        
        if (this.panel_collapsed) {
            this.domElements.upgradesContent.style.display = 'none';
            this.domElements.toggleUpgradesText.textContent = '+';
        } else {
            this.domElements.upgradesContent.style.display = 'block';
            this.domElements.toggleUpgradesText.textContent = '−';
        }
    }

    /**
     * Purchase an upgrade and update UI
     * @param {string} upgrade_type - Type of upgrade to purchase
     */
    purchaseUpgrade(upgrade_type) {
        const success = this.gameState.purchase_upgrade(upgrade_type);
        
        if (success) {
            this.updateUpgradeUI();
            
            // Trigger main game UI update to refresh banana count
            this.onUpgradePurchased?.();
            
            // Restart auto-click if it was purchased
            if (upgrade_type === 'AUTO_CLICK') {
                this.startAutoClick();
            }
            
            console.log(`Upgrade ${upgrade_type} purchased successfully!`);
        } else {
            console.log(`Failed to purchase upgrade ${upgrade_type} - insufficient bananas or max level reached`);
        }
    }

    /**
     * Reset the entire game
     */
    resetGame() {
        if (confirm('Tem certeza que deseja resetar o jogo? Todos os progressos serão perdidos.')) {
            this.stopAutoClick();
            this.gameState.reset_game();
            this.updateUpgradeUI();
            
            // Trigger main game UI update to refresh all counters
            this.onUpgradePurchased?.();
            
            console.log('Game reset successfully!');
        }
    }

    /**
     * Update all upgrade UI elements
     */
    updateUpgradeUI() {
        this.updateAutoClickUpgrade();
        this.updateEfficiencyUpgrade();
        this.updateBonusUpgrade();
    }

    /**
     * Update auto-click upgrade display
     */
    updateAutoClickUpgrade() {
        const level = this.gameState.upgrades.auto_click_level;
        const cost = this.gameState.calculate_upgrade_cost('AUTO_CLICK', level);
        const max_level = GAME_CONFIG.UPGRADES.AUTO_CLICK.max_level;
        
        this.domElements.autoClickLevel.textContent = level;
        
        if (level >= max_level) {
            this.domElements.autoClickCost.textContent = 'MAX';
            this.domElements.buyAutoClick.disabled = true;
        } else {
            this.domElements.autoClickCost.textContent = cost;
            this.domElements.buyAutoClick.disabled = this.gameState.bananaCount < cost;
        }
    }

    /**
     * Update efficiency upgrade display
     */
    updateEfficiencyUpgrade() {
        const level = this.gameState.upgrades.efficiency_level;
        const cost = this.gameState.calculate_upgrade_cost('EFFICIENCY', level);
        const max_level = GAME_CONFIG.UPGRADES.EFFICIENCY.max_level;
        
        this.domElements.efficiencyLevel.textContent = level;
        
        if (level >= max_level) {
            this.domElements.efficiencyCost.textContent = 'MAX';
            this.domElements.buyEfficiency.disabled = true;
        } else {
            this.domElements.efficiencyCost.textContent = cost;
            this.domElements.buyEfficiency.disabled = this.gameState.bananaCount < cost;
        }
    }

    /**
     * Update bonus upgrade display
     */
    updateBonusUpgrade() {
        const level = this.gameState.upgrades.bonus_level;
        const cost = this.gameState.calculate_upgrade_cost('BONUS', level);
        const max_level = GAME_CONFIG.UPGRADES.BONUS.max_level;
        
        this.domElements.bonusLevel.textContent = level;
        
        if (level >= max_level) {
            this.domElements.bonusCost.textContent = 'MAX';
            this.domElements.buyBonus.disabled = true;
        } else {
            this.domElements.bonusCost.textContent = cost;
            this.domElements.buyBonus.disabled = this.gameState.bananaCount < cost;
        }
    }

    /**
     * Start auto-click functionality if upgraded
     */
    startAutoClick() {
        this.stopAutoClick(); // Clear any existing interval
        
        const interval = this.gameState.get_auto_click_interval();
        if (interval > 0) {
            this.gameState.auto_click_interval_id = setInterval(() => {
                // Simulate a click at center of screen
                const fakeEvent = {
                    clientX: window.innerWidth / 2,
                    clientY: window.innerHeight / 2
                };
                // This will be called from the main game class
                this.onAutoClick?.(fakeEvent);
            }, interval);
            
            console.log(`Auto-click started with interval: ${interval}ms`);
        }
    }

    /**
     * Stop auto-click functionality
     */
    stopAutoClick() {
        if (this.gameState.auto_click_interval_id) {
            clearInterval(this.gameState.auto_click_interval_id);
            this.gameState.auto_click_interval_id = null;
            console.log('Auto-click stopped');
        }
    }
}

/**
 * Visual effects system with performance optimizations
 * Manages DOM-based visual effects with memory leak prevention
 */
class EffectsSystem {
    /**
     * Initialize effects system
     * @param {DOMElements} domElements - DOM elements reference
     */
    constructor(domElements) {
        this.domElements = domElements;
        
        // Performance: Pool effects to avoid repeated DOM creation
        this._effectPool = [];
        this._maxPoolSize = 10;
        
        // Performance: Track active effects for cleanup
        this._activeEffects = new Set();
        
        // Performance: Debounce effect creation
        this._lastEffectTime = 0;
        this._effectThrottleMs = 50; // Max 20 effects per second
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
     * Create click effect at specified coordinates with performance optimizations
     * @param {number} x - X coordinate (0 to window.innerWidth)
     * @param {number} y - Y coordinate (0 to window.innerHeight)
     * @param {string} [text='+1'] - Effect text to display
     */
    createClickEffect(x, y, text = '+1') {
        const now = Date.now();
        
        // Performance: Throttle effect creation to prevent spam
        if (now - this._lastEffectTime < this._effectThrottleMs) {
            return;
        }
        this._lastEffectTime = now;
        
        // Security: Validate and sanitize coordinates
        const safeX = Math.max(0, Math.min(window.innerWidth, Number(x) || 0));
        const safeY = Math.max(0, Math.min(window.innerHeight, Number(y) || 0));
        
        // Performance: Reuse pooled effects when possible
        const effect = this._getPooledEffect() || this._createNewEffect();
        
        // Configure effect
        effect.className = 'click-effect';
        effect.textContent = String(text); // Security: Ensure string conversion
        effect.style.left = `${safeX - 20}px`;
        effect.style.top = `${safeY - 20}px`;
        
        // Add to DOM and track
        this.domElements.effectsContainer.appendChild(effect);
        this._activeEffects.add(effect);
        
        // Schedule cleanup
        this._scheduleEffectCleanup(effect);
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
     * Get a pooled effect element or create new one
     * @returns {HTMLElement} Effect element
     * @private
     */
    _getPooledEffect() {
        return this._effectPool.length > 0 ? this._effectPool.pop() : null;
    }

    /**
     * Create a new effect element
     * @returns {HTMLElement} New effect element
     * @private
     */
    _createNewEffect() {
        const effect = document.createElement('div');
        return effect;
    }

    /**
     * Schedule effect cleanup with performance optimization
     * @param {HTMLElement} effect - Effect element to clean up
     * @private
     */
    _scheduleEffectCleanup(effect) {
        const timeoutId = setTimeout(() => {
            this._cleanupEffect(effect);
        }, GAME_CONFIG.EFFECT_DURATION);
        
        effect.dataset.timeoutId = timeoutId;
    }

    /**
     * Clean up effect and return to pool if possible
     * @param {HTMLElement} effect - Effect to clean up
     * @private
     */
    _cleanupEffect(effect) {
        // Remove from DOM
        if (effect.parentNode === this.domElements.effectsContainer) {
            this.domElements.effectsContainer.removeChild(effect);
        }
        
        // Remove from active tracking
        this._activeEffects.delete(effect);
        
        // Clear timeout
        if (effect.dataset.timeoutId) {
            clearTimeout(effect.dataset.timeoutId);
            delete effect.dataset.timeoutId;
        }
        
        // Return to pool if under limit
        if (this._effectPool.length < this._maxPoolSize) {
            // Reset styles for reuse
            effect.style.cssText = '';
            effect.className = '';
            effect.textContent = '';
            this._effectPool.push(effect);
        }
    }

    /**
     * Clean up all active effects (for memory management)
     * @public
     */
    cleanup() {
        // Clear all active effects
        for (const effect of this._activeEffects) {
            this._cleanupEffect(effect);
        }
        
        // Clear pools
        this._effectPool.length = 0;
        this._activeEffects.clear();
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
        // Security: Sanitize banana count to prevent injection
        const safeBananaCount = Math.max(0, Math.floor(Number(bananaCount) || 0));
        subtitle.textContent = `Total: ${safeBananaCount}`;
        
        popup.appendChild(title);
        popup.appendChild(subtitle);
        
        document.body.appendChild(popup);
        
        const duration = GAME_CONFIG.ACHIEVEMENT_DURATION;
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
        this.upgradeSystem = new UpgradeSystem(this.gameState, this.domElements);
        
        // Bind auto-click callback
        this.upgradeSystem.onAutoClick = (event) => this.handleClick(event, true);
        
        // Bind upgrade purchase callback to update main UI
        this.upgradeSystem.onUpgradePurchased = () => {
            this.updateUI();
            this.syncVisualBananas();
        };
        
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
        this.upgradeSystem.updateUpgradeUI();
        this.upgradeSystem.startAutoClick();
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
     * Synchronize visual bananas on screen with current banana count
     * Used when upgrades are purchased and bananas are spent
     */
    syncVisualBananas() {
        // Clear all current bananas
        this.domElements.bananasContainer.innerHTML = '';
        
        // Re-add bananas based on current count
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
        
        console.log(`Visual bananas synced: ${this.gameState.bananaCount} bananas on screen`);
    }

    /**
     * Update user interface elements
     */
    updateUI() {
        this.domElements.clickCountElement.textContent = this.gameState.clickCount.toLocaleString();
        this.domElements.bananaCountElement.textContent = this.gameState.bananaCount.toLocaleString();
        
        const clicks_per_banana = this.gameState.get_clicks_per_banana();
        const currentProgress = this.gameState.clickCount % clicks_per_banana;
        const progressPercentage = (currentProgress / clicks_per_banana) * 100;
        
        this.domElements.progressFillElement.style.width = `${progressPercentage}%`;
        this.domElements.progressTextElement.textContent = `${currentProgress}/${clicks_per_banana}`;
        
        // Update upgrade UI
        this.upgradeSystem.updateUpgradeUI();
    }

    /**
     * Handle click events (touch and mouse)
     * @param {Event} event - Click or touch event
     * @param {boolean} is_auto_click - Whether this is an auto-click
     */
    handleClick(event, is_auto_click = false) {
        // Initialize audio on first interaction (only for manual clicks)
        if (!this.gameState.isAudioInitialized && !is_auto_click) {
            this.gameState.initializeAudio();
        }
        
        // Calculate click value (with potential bonus)
        let click_value = 1;
        const bonus_chance = this.gameState.get_bonus_chance();
        
        if (bonus_chance > 0 && Math.random() * 100 < bonus_chance) {
            click_value = GAME_CONFIG.UPGRADES.BONUS.bonus_multiplier;
            console.log(`BONUS CLICK! ${click_value}x multiplier activated! (${bonus_chance}% chance)`);
        }
        
        this.gameState.clickCount += click_value;
        
        // Only play sound for manual clicks to avoid audio spam
        if (!is_auto_click) {
            this.audioSystem.playClickSound();
        }
        
        // Get click coordinates with secure fallbacks and validation
        const rawX = event.clientX || event.touches?.[0]?.clientX || window.innerWidth / 2;
        const rawY = event.clientY || event.touches?.[0]?.clientY || window.innerHeight / 2;
        
        // Security: Validate coordinates are within reasonable bounds
        const x = Math.max(0, Math.min(window.innerWidth, Number(rawX) || 0));
        const y = Math.max(0, Math.min(window.innerHeight, Number(rawY) || 0));
        
        this.effectsSystem.createClickEffect(x, y);
        this.effectsSystem.createPulseEffect(x, y);
        
        // Check for banana achievement with bounds checking using modified clicks per banana
        const clicks_per_banana = this.gameState.get_clicks_per_banana();
        if (this.gameState.clickCount % clicks_per_banana === 0) {
            // Security: Prevent banana count overflow
            if (this.gameState.bananaCount < GAME_CONFIG.MAX_BANANA_COUNT) {
                this.gameState.bananaCount++;
                
                // Check if it's a special rainbow banana
                const isRainbowBanana = this.gameState.bananaCount % GAME_CONFIG.RAINBOW_BANANA_INTERVAL === 0;
                
                this.effectsSystem.addRandomBanana(isRainbowBanana);
                this.audioSystem.playBananaSound(isRainbowBanana);
                this.effectsSystem.showAchievementPopup(this.gameState.bananaCount);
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
                this.upgradeSystem.stopAutoClick();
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
        console.log('Initializing game...');
        new BananaClickerGame();
        console.log('Game initialized successfully');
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
            padding: 24px;
            font-size: 10px;
            z-index: 9999;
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
    module.exports = { BananaClickerGame, GameState, AudioSystem, EffectsSystem, UpgradeSystem };
}