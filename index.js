/**
 * Updates the current date display in the header
 * @returns {void}
 */
function updateDate() {
    const now = new Date();
    const months = [
        'JANUARY', 'FEBRUARY', 'MARCH', 'APRIL', 'MAY', 'JUNE', 
        'JULY', 'AUGUST', 'SEPTEMBER', 'OCTOBER', 'NOVEMBER', 'DECEMBER'
    ];
    const month = months[now.getMonth()];
    const year = now.getFullYear();
    
    const dateElement = document.getElementById('current-date');
    if (dateElement) {
        dateElement.textContent = `${month} ${year}`;
        dateElement.setAttribute('datetime', `${year}-${String(now.getMonth() + 1).padStart(2, '0')}`);
    }
}

/**
 * Adds keyboard navigation support for clickable elements
 * @param {HTMLElement} element - The element to make keyboard accessible
 * @param {Function} callback - The function to execute on activation
 */
function addKeyboardSupport(element, callback) {
    element.addEventListener('keydown', (event) => {
        if (event.key === 'Enter' || event.key === ' ') {
            event.preventDefault();
            callback();
        }
    });
}

/**
 * Handles click events for non-link elements
 * @param {HTMLElement} element - The clicked element
 */
function handleElementClick(element) {
    const text = element.textContent?.trim();
    console.log('Element clicked:', text);
    
    // Add visual feedback
    element.style.transform = 'scale(0.98)';
    setTimeout(() => {
        element.style.transform = '';
    }, 150);
}

/**
 * Initializes the application and sets up event listeners
 * @returns {void}
 */
function initializeApp() {
    updateDate();
    
    // Add keyboard support for non-link clickable elements
    const clickableElements = document.querySelectorAll('[role="button"]');
    clickableElements.forEach(element => {
        addKeyboardSupport(element, () => handleElementClick(element));
        
        // Add click event for mouse users
        element.addEventListener('click', () => handleElementClick(element));
    });
    
    // Performance monitoring
    if ('performance' in window) {
        window.addEventListener('load', () => {
            const loadTime = performance.timing.loadEventEnd - performance.timing.navigationStart;
            console.log(`Page loaded in ${loadTime}ms`);
        });
    }
    
    // Add intersection observer for lazy loading images
    if ('IntersectionObserver' in window) {
        const imageObserver = new IntersectionObserver((entries, observer) => {
            entries.forEach(entry => {
                if (entry.isIntersecting) {
                    const img = entry.target;
                    img.src = img.dataset.src;
                    img.classList.remove('lazy');
                    observer.unobserve(img);
                }
            });
        });
        
        document.querySelectorAll('img[data-src]').forEach(img => {
            imageObserver.observe(img);
        });
    }
}

// Initialize when DOM is ready
if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initializeApp);
} else {
    initializeApp();
}

// Service Worker registration for offline support
if ('serviceWorker' in navigator) {
    window.addEventListener('load', () => {
        navigator.serviceWorker.register('/sw.js')
            .then(registration => {
                console.log('SW registered: ', registration);
            })
            .catch(registrationError => {
                console.log('SW registration failed: ', registrationError);
            });
    });
}

// Export functions for potential external use
if (typeof module !== 'undefined' && module.exports) {
    module.exports = {
        updateDate,
        addKeyboardSupport,
        handleElementClick,
        initializeApp
    };
}
