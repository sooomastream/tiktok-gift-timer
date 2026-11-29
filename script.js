
// ========================================
// Settings
// ========================================

const ACTIVE_SECONDS = 10;
const INTERVAL_SECONDS = 50;
const MAX_SETS = 30;

const WEBSOCKET_URL = "ws://localhost:21213/";
const TEST_MODE = true;

const SESSION_ID = "001";
const STORAGE_KEY = "gift-timer-session";

// ========================================
// Elements
// ========================================

const timer = document.getElementById("timer");
const meter = document.getElementById("meter");

// ========================================
// State
// ========================================

let state = "idle";
let queue = 0;
let endTime = 0;

let acceptedSets = 0;
let completedSets = 0;

// ========================================
// Save / Load
// ========================================

function saveState() {
    try {
        localStorage.setItem(
            STORAGE_KEY,
            JSON.stringify({
                sessionId: SESSION_ID,
                state,
                queue,
                endTime,
                acceptedSets,
                completedSets
            })
        );
    } catch (error) {
        console.error("Save failed:", error);
    }
}

function loadState() {
    try {
        const saved = JSON.parse(
            localStorage.getItem(STORAGE_KEY)
        );

        if (!saved || saved.sessionId !== SESSION_ID) {
            return;
        }

        state = saved.state;
        queue = saved.queue;
        acceptedSets = saved.acceptedSets;
        completedSets = saved.completedSets;
        endTime = saved.endTime;

    } catch (error) {
        console.error("Load failed:", error);
    }
}

// ========================================
// Meter
// ========================================

function createMeter() {
    for (let i = 0; i < MAX_SETS; i++) {
        const segment = document.createElement("div");
        segment.className = "meter-segment";

        meter.appendChild(segment);
    }
}


function updateMeter() {
    const segments = meter.children;

    for (let i = 0; i < MAX_SETS; i++) {
        const segment = segments[i];

        segment.className = "meter-segment";

        if (i < completedSets) {
            segment.classList.add("completed");

        } else if (
            i === completedSets &&
            state !== "idle" &&
            i < acceptedSets
        ) {
            segment.classList.add("current");

        } else if (i < acceptedSets) {
            segment.classList.add("pending");

        } else {
            segment.classList.add("empty");

            if (i === acceptedSets) {
                segment.classList.add("empty-start");
            }

            if (i === MAX_SETS - 1) {
                segment.classList.add("empty-end");
            }
        }
    }
}

// ========================================
// Timer
// ========================================

function updateTimer() {
    let now = Date.now();

    if (state === "active" && now >= endTime) {
        startInterval();

    } else if (
        state === "interval" && now >= endTime
    ) {
        completedSets++;

        if (queue > 0) {
            startActive();
        } else {
            state = "idle";
            endTime = 0;
            saveState();
        }

        updateMeter();
    }

    now = Date.now();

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

}

// ========================================
// Set Display
// ========================================

function updateSets() {
    const remainingSets =
        acceptedSets - completedSets;

    sets.textContent =
        remainingSets > 0
            ? remainingSets + " Set"
            : "";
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

    saveState();
}

// ========================================
// Interval
// ========================================

function startInterval() {
    state = "interval";

    endTime =
        Date.now() + INTERVAL_SECONDS * 1000;

    saveState();
}

// ========================================
// Queue
// ========================================

function addCoins(coins) {
    if (!Number.isFinite(coins) || coins <= 0) {
        return;
    }

    coins = Math.floor(coins);

    const available = Math.max(
        0,
        MAX_SETS - acceptedSets
    );

    const accepted = Math.min(
        coins,
        available
    );

    acceptedSets += accepted;
    queue += accepted;

    console.log("Received:", coins);
    console.log("Accepted:", accepted);
    console.log("Total:", acceptedSets);
    console.log("Discarded:", coins - accepted);

    if (state === "idle" && queue > 0) {
        startActive();
    }

    saveState();
    updateMeter();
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

    // Count gift combos only when completed

    if (
        Number(data.giftType) === 1 &&
        !data.repeatEnd
    ) {
        return;
    }

    const coinValue = Number(data.diamondCount);
    const repeatCount = Number(data.repeatCount ?? 1);

    addCoins(coinValue * repeatCount);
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
// Reset
// ========================================

function resetSession() {
    state = "idle";
    queue = 0;
    endTime = 0;

    acceptedSets = 0;
    completedSets = 0;

    saveState();
    updateMeter();
    updateTimer();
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

            saveState();
            updateTimer();
        }

        if (key === "r") {
            resetSession();
        }
    });
}

// ========================================
// Initialize
// ========================================

createMeter();
loadState();

updateMeter();
updateTimer();

setInterval(updateTimer, 100);

connect();
