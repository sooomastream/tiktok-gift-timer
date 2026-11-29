
// ========================================
// Settings
// ========================================

const ACTIVE_SECONDS = 10;
const INTERVAL_SECONDS = 50;
const MAX_QUEUE = 30;

const WEBSOCKET_URL = "ws://localhost:21213/";
const TEST_MODE = true;

// ========================================
// Timer
// ========================================

const timer = document.getElementById("timer");
const sets = document.getElementById("sets");

let state = "idle";
let queue = 0;
let endTime = 0;

function updateTimer() {
    const now = Date.now();

    if (state === "active" && now >= endTime) {
        startInterval();
    } else if (state === "interval" && now >= endTime) {
        if (queue > 0) {
            startActive();
        } else {
            state = "idle";
            endTime = 0;
        }
    }

    const remaining = Math.max(
        0,
        Math.ceil((endTime - now) / 1000)
    );

    const minutes = Math.floor(remaining / 60);
    const seconds = remaining % 60;

    const timeText =
        String(minutes).padStart(2, "0") + ":" +
        String(seconds).padStart(2, "0");

    if (state === "active") {
        timer.textContent = "Dash " + timeText;
        timer.classList.add("blink");
    } else if (state === "interval") {
        timer.textContent = "Interval " + timeText;
        timer.classList.remove("blink");
    } else {
        timer.textContent = "00:00";
        timer.classList.remove("blink");
    }

    updateSets();
}

// ========================================
// Set Display
// ========================================

function updateSets() {
    const totalSets =
        queue + (state === "idle" ? 0 : 1);

    sets.textContent =
        totalSets > 0 ? totalSets + " Set" : "";
}

// ========================================
// Dash
// ========================================

function startActive() {
    if (queue <= 0) {
        return;
    }

    queue--;

    state = "active";
    endTime = Date.now() + ACTIVE_SECONDS * 1000;

    console.log("Dash started");
    console.log("Queue:", queue);
}

// ========================================
// Interval
// ========================================

function startInterval() {
    state = "interval";
    endTime = Date.now() + INTERVAL_SECONDS * 1000;

    console.log("Interval started");
}

// ========================================
// Queue
// ========================================

function addCoins(coins) {
    if (!Number.isFinite(coins) || coins <= 0) {
        return;
    }

    coins = Math.floor(coins);

    const current = state === "idle" ? 0 : 1;

    const available = Math.max(
        0,
        MAX_QUEUE - queue - current
    );

    const accepted = Math.min(coins, available);

    queue += accepted;

    console.log("Received coins:", coins);
    console.log("Accepted:", accepted);
    console.log("Discarded:", coins - accepted);

    if (state === "idle" && queue > 0) {
        startActive();
    }

    updateTimer();
}

// ========================================
// Gift Handler
// ========================================

function handleEvent(message) {
    if (message.event !== "gift") {
        return;
    }

    const data = message.data;

    if (!data) {
        return;
    }

    if (Number(data.giftType) === 1 && !data.repeatEnd) {
        return;
    }

    const coinValue = Number(data.diamondCount);
    const repeatCount = Number(data.repeatCount ?? 1);
    const totalCoins = coinValue * repeatCount;

    console.log("Gift:", data.giftName);
    console.log("Coins:", totalCoins);

    addCoins(totalCoins);
}

// ========================================
// TikFinity WebSocket
// ========================================

function connect() {
    const socket = new WebSocket(WEBSOCKET_URL);

    socket.onopen = () => {
        console.log("TikFinity: Connected");
    };

    socket.onmessage = (message) => {
        try {
            handleEvent(JSON.parse(message.data));
        } catch (error) {
            console.error(error);
        }
    };

    socket.onerror = () => {
        console.log("TikFinity: Connection Error");
    };

    socket.onclose = () => {
        console.log("TikFinity: Disconnected");
        setTimeout(connect, 3000);
    };
}

// ========================================
// Test Mode
// ========================================

if (TEST_MODE) {
    document.addEventListener("keydown", (event) => {
        if (event.repeat) {
            return;
        }

        const key = event.key.toLowerCase();

        const testCoins = {
            "1": 1,
            "2": 5,
            "3": 10,
            "4": 100
        };

        if (key in testCoins) {
            handleEvent({
                event: "gift",
                data: {
                    giftName: "Test Gift",
                    diamondCount: testCoins[key],
                    repeatCount: 1,
                    giftType: 1,
                    repeatEnd: true
                }
            });
        }

        if (key === "t" && state !== "idle") {
            endTime = Date.now() + 5000;
            updateTimer();
        }

        if (key === "r") {
            state = "idle";
            queue = 0;
            endTime = 0;

            updateTimer();
        }
    });
}

// ========================================
// Initialize
// ========================================

setInterval(updateTimer, 100);

updateTimer();
connect();
