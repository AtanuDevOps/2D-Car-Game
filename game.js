// Game variables
const CANVAS_WIDTH = 800;
const CANVAS_HEIGHT = 500;
const TRACK_WIDTH = 600;
const TRACK_HEIGHT = 400;
const TRACK_BORDER = 10;
const FINISH_LINE_WIDTH = 10;
const FINISH_LINE_HEIGHT = 80;
const CAR_WIDTH = 30;
const CAR_HEIGHT = 50;
const MAX_SPEED = 5;
const ACCELERATION = 0.1;
const FRICTION = 0.05;
const TURN_SPEED = 0.05;
const RACE_LAPS = 3;

// Car colors for different players
const CAR_COLORS = ['#ff0000', '#00ff00', '#0000ff', '#ffff00', '#ff00ff'];

// Key mappings for different players
const KEY_MAPPINGS = [
    { up: 38, down: 40, left: 37, right: 39 },  // Player 1: Arrow keys
    { up: 87, down: 83, left: 65, right: 68 },  // Player 2: WASD
    { up: 73, down: 75, left: 74, right: 76 },  // Player 3: IJKL
    { up: 104, down: 98, left: 100, right: 102 }, // Player 4: Numpad 8456
    { up: 84, down: 71, left: 70, right: 72 }   // Player 5: TGFH
];

// DOM elements
let canvas, ctx;
let titleScreen, gameScreen, winnerScreen;
let playerCountInput, startGameBtn, playAgainBtn;
let countdownEl, positionsEl, playerControlsEl, winnerNameEl;

// Game state
let players = [];
let playerCount = 4;
let keysPressed = {};
let gameActive = false;
let countdown = 3;
let raceStarted = false;
let raceFinished = false;
let animationFrameId;

// Player class
class Player {
    constructor(id, color, keys) {
        this.id = id;
        this.name = `Player ${id + 1}`;
        this.color = color;
        this.keys = keys;
        this.x = CANVAS_WIDTH / 2 - CAR_WIDTH / 2;
        this.y = CANVAS_HEIGHT - 100 - (id * 60);
        this.width = CAR_WIDTH;
        this.height = CAR_HEIGHT;
        this.angle = 0;
        this.speed = 0;
        this.lap = 0;
        this.position = id + 1;
        this.finished = false;
        this.finishTime = 0;
    }

    update() {
        if (this.finished) return;

        // Handle controls
        if (keysPressed[this.keys.up]) {
            this.speed += ACCELERATION;
        } else if (keysPressed[this.keys.down]) {
            this.speed -= ACCELERATION / 2;
        } else {
            // Apply friction to slow down
            if (this.speed > 0) {
                this.speed -= FRICTION;
            } else if (this.speed < 0) {
                this.speed += FRICTION;
            }
            
            // Stop completely if speed is very low
            if (Math.abs(this.speed) < FRICTION) {
                this.speed = 0;
            }
        }

        // Limit speed
        if (this.speed > MAX_SPEED) {
            this.speed = MAX_SPEED;
        } else if (this.speed < -MAX_SPEED / 2) {
            this.speed = -MAX_SPEED / 2;
        }

        // Turn car
        if (this.speed !== 0) {
            if (keysPressed[this.keys.left]) {
                this.angle -= TURN_SPEED * (this.speed / MAX_SPEED);
            }
            if (keysPressed[this.keys.right]) {
                this.angle += TURN_SPEED * (this.speed / MAX_SPEED);
            }
        }

        // Move car
        this.x += Math.sin(this.angle) * this.speed;
        this.y -= Math.cos(this.angle) * this.speed;

        // Check track boundaries
        const trackLeft = (CANVAS_WIDTH - TRACK_WIDTH) / 2;
        const trackRight = trackLeft + TRACK_WIDTH;
        const trackTop = (CANVAS_HEIGHT - TRACK_HEIGHT) / 2;
        const trackBottom = trackTop + TRACK_HEIGHT;

        // Slow down if off track
        if (this.x < trackLeft || this.x + this.width > trackRight || 
            this.y < trackTop || this.y + this.height > trackBottom) {
            this.speed *= 0.95; // Slow down when off track
        }

        // Check if crossed finish line
        const finishLineX = CANVAS_WIDTH / 2 - FINISH_LINE_WIDTH / 2;
        const finishLineY = trackTop;
        
        if (this.y < finishLineY + FINISH_LINE_HEIGHT && 
            this.y + this.height > finishLineY &&
            this.x < finishLineX + FINISH_LINE_WIDTH && 
            this.x + this.width > finishLineX) {
            
            // Only count lap if car is moving forward and has moved away from the line before
            if (this.speed > 0 && this.y > finishLineY + FINISH_LINE_HEIGHT + 50) {
                this.lap++;
                
                // Check if race is finished
                if (this.lap >= RACE_LAPS && !this.finished) {
                    this.finished = true;
                    this.finishTime = Date.now();
                    checkRaceEnd();
                }
            }
        }
    }

    draw() {
        ctx.save();
        
        // Translate to car center
        ctx.translate(this.x + this.width / 2, this.y + this.height / 2);
        
        // Rotate car
        ctx.rotate(this.angle);
        
        // Draw car body
        ctx.fillStyle = this.color;
        ctx.fillRect(-this.width / 2, -this.height / 2, this.width, this.height);
        
        // Draw car details
        ctx.fillStyle = '#000000';
        ctx.fillRect(-this.width / 2, -this.height / 2 + 5, this.width, 10);
        ctx.fillRect(-this.width / 2, this.height / 2 - 15, this.width, 10);
        
        ctx.restore();
    }
}

// Initialize game
function init() {
    // Get DOM elements
    canvas = document.getElementById('gameCanvas');
    ctx = canvas.getContext('2d');
    
    titleScreen = document.getElementById('titleScreen');
    gameScreen = document.getElementById('gameScreen');
    winnerScreen = document.getElementById('winnerScreen');
    
    playerCountInput = document.getElementById('playerCount');
    startGameBtn = document.getElementById('startGame');
    playAgainBtn = document.getElementById('playAgain');
    
    countdownEl = document.getElementById('countdown');
    positionsEl = document.getElementById('positions');
    playerControlsEl = document.getElementById('playerControls');
    winnerNameEl = document.getElementById('winnerName');
    
    // Set canvas size
    canvas.width = CANVAS_WIDTH;
    canvas.height = CANVAS_HEIGHT;
    
    // Add event listeners
    startGameBtn.addEventListener('click', startGame);
    playAgainBtn.addEventListener('click', resetGame);
    
    window.addEventListener('keydown', function(e) {
        keysPressed[e.keyCode] = true;
    });
    
    window.addEventListener('keyup', function(e) {
        keysPressed[e.keyCode] = false;
    });
    
    // Show player controls
    updatePlayerControls();
}

// Start game
function startGame() {
    playerCount = parseInt(playerCountInput.value);
    if (playerCount < 2) playerCount = 2;
    if (playerCount > 5) playerCount = 5;
    
    // Create players
    players = [];
    for (let i = 0; i < playerCount; i++) {
        players.push(new Player(i, CAR_COLORS[i], KEY_MAPPINGS[i]));
    }
    
    // Hide title screen, show game screen
    titleScreen.style.display = 'none';
    gameScreen.style.display = 'block';
    
    // Start countdown
    gameActive = true;
    countdown = 3;
    countdownEl.textContent = countdown;
    
    setTimeout(startCountdown, 1000);
}

// Countdown before race starts
function startCountdown() {
    countdown--;
    
    if (countdown > 0) {
        countdownEl.textContent = countdown;
        setTimeout(startCountdown, 1000);
    } else {
        countdownEl.textContent = 'GO!';
        raceStarted = true;
        
        setTimeout(function() {
            countdownEl.textContent = '';
            gameLoop();
        }, 1000);
    }
}

// Main game loop
function gameLoop() {
    if (!gameActive) return;
    
    // Clear canvas
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    
    // Draw track
    drawTrack();
    
    // Update and draw players
    for (let player of players) {
        player.update();
        player.draw();
    }
    
    // Update positions
    updatePositions();
    
    // Request next frame
    animationFrameId = requestAnimationFrame(gameLoop);
}

// Draw race track
function drawTrack() {
    const trackLeft = (CANVAS_WIDTH - TRACK_WIDTH) / 2;
    const trackTop = (CANVAS_HEIGHT - TRACK_HEIGHT) / 2;
    
    // Outer track
    ctx.fillStyle = '#888888';
    ctx.fillRect(trackLeft - TRACK_BORDER, trackTop - TRACK_BORDER, 
                 TRACK_WIDTH + TRACK_BORDER * 2, TRACK_HEIGHT + TRACK_BORDER * 2);
    
    // Inner track
    ctx.fillStyle = '#444444';
    ctx.fillRect(trackLeft, trackTop, TRACK_WIDTH, TRACK_HEIGHT);
    
    // Finish line
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(CANVAS_WIDTH / 2 - FINISH_LINE_WIDTH / 2, trackTop, 
                 FINISH_LINE_WIDTH, FINISH_LINE_HEIGHT);
    
    // Checkered pattern on finish line
    ctx.fillStyle = '#000000';
    const squareSize = 10;
    for (let i = 0; i < FINISH_LINE_HEIGHT / squareSize; i++) {
        for (let j = 0; j < FINISH_LINE_WIDTH / squareSize; j++) {
            if ((i + j) % 2 === 0) {
                ctx.fillRect(CANVAS_WIDTH / 2 - FINISH_LINE_WIDTH / 2 + j * squareSize, 
                             trackTop + i * squareSize, squareSize, squareSize);
            }
        }
    }
}

// Update player positions
function updatePositions() {
    // Sort players by lap and position on track
    const sortedPlayers = [...players].sort((a, b) => {
        if (a.lap !== b.lap) {
            return b.lap - a.lap;
        }
        if (a.finished && b.finished) {
            return a.finishTime - b.finishTime;
        }
        if (a.finished) return -1;
        if (b.finished) return 1;
        return 0;
    });
    
    // Update positions
    for (let i = 0; i < sortedPlayers.length; i++) {
        sortedPlayers[i].position = i + 1;
    }
    
    // Update positions display
    let positionsHTML = '';
    for (let i = 0; i < sortedPlayers.length; i++) {
        const player = sortedPlayers[i];
        positionsHTML += `<div style="color:${player.color}">${player.position}. ${player.name} - Lap ${player.lap}/${RACE_LAPS}</div>`;
    }
    positionsEl.innerHTML = positionsHTML;
}

// Check if race is finished
function checkRaceEnd() {
    // Count finished players
    const finishedCount = players.filter(p => p.finished).length;
    
    // If all players finished or at least one player finished
    if (finishedCount === players.length || (finishedCount > 0 && finishedCount >= Math.ceil(players.length / 2))) {
        endRace();
    }
}

// End the race and show winner
function endRace() {
    gameActive = false;
    raceFinished = true;
    cancelAnimationFrame(animationFrameId);
    
    // Find winner (player with position 1)
    const winner = players.find(p => p.position === 1);
    
    // Show winner screen
    gameScreen.style.display = 'none';
    winnerScreen.style.display = 'block';
    
    // Set winner name with color
    winnerNameEl.textContent = winner.name;
    winnerNameEl.style.color = winner.color;
}

// Reset game to start again
function resetGame() {
    // Reset game state
    players = [];
    keysPressed = {};
    gameActive = false;
    raceStarted = false;
    raceFinished = false;
    
    // Show title screen
    titleScreen.style.display = 'block';
    gameScreen.style.display = 'none';
    winnerScreen.style.display = 'none';
}

// Update player controls display
function updatePlayerControls() {
    let controlsHTML = '';
    
    for (let i = 0; i < 5; i++) {
        const keys = KEY_MAPPINGS[i];
        let keyNames = '';
        
        switch(i) {
            case 0:
                keyNames = 'Arrow Keys';
                break;
            case 1:
                keyNames = 'WASD';
                break;
            case 2:
                keyNames = 'IJKL';
                break;
            case 3:
                keyNames = 'Numpad 8456';
                break;
            case 4:
                keyNames = 'TGFH';
                break;
        }
        
        controlsHTML += `<div class="player-control" style="color:${CAR_COLORS[i]}">Player ${i+1}: ${keyNames}</div>`;
    }
    
    playerControlsEl.innerHTML = controlsHTML;
}

// Initialize the game when the page loads
window.addEventListener('load', init);