# 🍌 Banana - Minimalist

A minimalist banana clicker with retro 16-bit visuals and yellow background.

## 🎮 How to Play

- **Click anywhere on the screen** to increment the counter
- **Every 100 clicks** you earn a new pixel art banana that appears in a random position
- **Retro sounds** play with each click using Web Audio API
- **Vibrations** on mobile devices (if supported)
- **Progress saved** automatically in localStorage

## 🚀 Features

- **Minimalist Design**: Clean interface with yellow background
- **Full Screen Click**: Click anywhere to play
- **Pixel Art Bananas**: 16-bit bananas created purely with CSS
- **Random Positioning**: Bananas appear in random locations on screen
- **Synthetic Sounds**: 8-bit sound effects generated with Web Audio API
- **PWA Ready**: Can be installed as an app on device
- **Offline**: Works without internet connection through Service Worker
- **Mobile-First**: Optimized for mobile devices

## 📱 Installation

1. Open the app in mobile browser
2. Tap the browser menu
3. Select "Add to Home Screen" or "Install app"
4. The app will be installed as a native PWA

## 🛠️ Technologies Used

- **HTML5**: Semantic structure
- **CSS3**: Animations, gradients and responsive design
- **JavaScript ES6+**: Game logic and Web APIs
- **Web Audio API**: Synthetic sound generation
- **Service Worker**: Cache and offline functionality
- **PWA Manifest**: Installation as native app

## 🎯 Mobile Features

- **Touch Events**: Full support for touch gestures
- **Optimized Viewport**: Meta tags for mobile devices
- **Vibration**: Haptic feedback on clicks
- **Selection Prevention**: Touch-optimized interface
- **Portrait Orientation**: Vertical layout preference

## 🏃‍♂️ How to Run

1. Clone or download the files
2. Start a local HTTP server:
   ```bash
   python3 -m http.server 8000
   ```
3. Access `http://localhost:8000` in browser
4. To test on mobile, use the machine's IP on local network

## 🎨 Visual Characteristics

- **Yellow Background**: Minimalist design with single color #FFD700
- **Pixel Art Bananas**: 16-bit sprites created with pure CSS
- **Pixel Font**: Google Fonts "Press Start 2P"
- **Click Effects**: Pulses and "+1" animated at click position
- **Floating Interface**: Counters and progress bar overlaid

## 🔊 Audio System

- **Procedural Sounds**: Generated dynamically with oscillators
- **Frequency Variation**: Each click has slightly different sound
- **Achievement Sound**: Special melody when earning banana
- **Volume Control**: Adjusted to not be annoying

## 💾 Persistence

- **localStorage**: Progress saved automatically
- **Recovery**: State restored when reopening app
- **Sync**: Saving every 3 seconds

## 📐 Responsiveness

- **Breakpoints**: Adjustments for different resolutions
- **Clamp**: Font sizes that adapt
- **Flex Layout**: Flexible organization of elements
- **Mobile-First**: Developed prioritizing mobile devices

## 🌟 Easter Eggs

- **Keyboard Shortcuts**: Space or Enter to click (desktop)
- **Visual Effects**: Special achievement animations
- **Visual Counter**: Bananas accumulate on screen
- **Dynamic Progress**: Bar showing proximity to next banana

## 🎮 Game Mechanics

- **Click Counter**: Tracks total clicks made
- **Banana Counter**: Shows earned bananas
- **Progress Bar**: Visual indicator for next banana (0-100 clicks)
- **Random Spawn**: Each banana appears in a different location
- **Auto-save**: Progress preserved between sessions
- **Sound Feedback**: Audio confirmation for each action

## 📱 PWA Features

- **Installable**: Add to home screen on mobile
- **Offline Capable**: Works without internet connection
- **Fast Loading**: Cached resources for quick startup
- **Native Feel**: Behaves like a native mobile app
- **Background Sync**: Data persisted locally

## 🔧 Technical Details

- **No External Dependencies**: Pure vanilla JavaScript
- **CSS-only Graphics**: Bananas drawn with CSS gradients
- **Optimized Performance**: Efficient animations and memory usage
- **Cross-browser Compatible**: Works on modern browsers
- **Touch-optimized**: Designed for touch interactions

Made with Claude-4 Sonnet