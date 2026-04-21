// ============================================================
// darknet_hack.js
// Loaded by cuchi_computer's index.html AFTER applications.js
// ============================================================

// ---- Register app into cuchi_computer's Applications object ----
Applications["darknet_hack"] = {
    usable: true,
    width: 600,
    height: 520,
    appCode: `
<div id="app-darknet_hack" class="application">
    <h1 id="app-darknet_hack-title">
        <button id="darknet_hack-quit" class="app-exit"></button>
        <button id="darknet_hack-minimize" class="app-minimize"></button>
        &#9875; DarkNet Hack
    </h1>
    <div id="darknet_hack-wrapper">

        <div id="dnh-hacker-panel">
            <div id="dnh-status-bar">
                <span id="dnh-status-text">System ready.</span>
            </div>
            <button id="dnh-start-hack" class="dnh-btn dnh-btn-danger">
                &#9654; INITIATE CRYPTO HACK
            </button>
            <p class="dnh-info">Required item: <span id="dnh-required-item">crypto_usb</span></p>
            <div id="dnh-result-box" style="display:none;">
                <p id="dnh-result-text"></p>
            </div>
        </div>

        <div id="dnh-security-panel" style="display:none;">
            <h2>&#128269; Security Trace Console</h2>
            <button id="dnh-refresh-logs" class="dnh-btn">&#8635; Refresh Attack Logs</button>
            <div id="dnh-logs-container">
                <p class="dnh-muted">Press Refresh to load attack logs.</p>
            </div>
            <div id="dnh-trace-detail" style="display:none;">
                <h3>Trace Result</h3>
                <div id="dnh-trace-content"></div>
                <button id="dnh-deep-trace" class="dnh-btn dnh-btn-warn">&#9888; Deep Scan (Exact Location)</button>
                <button id="dnh-trace-back" class="dnh-btn">&#8592; Back to Logs</button>
            </div>
        </div>

    </div>
</div>`
};

// ================================================================
// State
// ================================================================
let dhCurrentAttackId = null;
let dhInitDone        = false;

// ================================================================
// Init — wires all buttons. Called every time the app is opened.
// ================================================================
function DarknetHackInit() {
    dhInitDone = true;

    console.log("[darknet_hack] Init started");

    // ---- Fetch player info (job, required item label) ----
    fetch(`https://${GetParentResourceName()}/darknet_hack:getPlayerInfo`, {
        method: "POST",
        body: JSON.stringify({})
    })
    .then(r => r.json())
    .then(data => {
        console.log("[darknet_hack] playerInfo:", JSON.stringify(data));

        const reqItemEl = document.getElementById("dnh-required-item");
        if (reqItemEl) reqItemEl.innerText = data.requiredItem || "crypto_usb";

        const isOfficer = data.job === data.securityJob;
        const secPanel  = document.getElementById("dnh-security-panel");
        if (secPanel) secPanel.style.display = isOfficer ? "block" : "none";

        // ---- HACK BUTTON ----
        const startBtn = document.getElementById("dnh-start-hack");
        if (!startBtn) {
            console.error("[darknet_hack] ERROR: dnh-start-hack button not found in DOM!");
            return;
        }

        // Clone to wipe any previous listeners
        const freshBtn = startBtn.cloneNode(true);
        startBtn.parentNode.replaceChild(freshBtn, startBtn);

        freshBtn.addEventListener("click", function () {
            console.log("[darknet_hack] Hack button clicked");
            freshBtn.disabled = true;
            DnhSetStatus("Contacting dark network...", "#f0a500");
            DnhHideResult();

            fetch(`https://${GetParentResourceName()}/darknet_hack:startHack`, {
                method: "POST",
                body: JSON.stringify({})
            })
            .then(r => r.json())
            .then(result => {
                console.log("[darknet_hack] startHack response:", JSON.stringify(result));

                if (result.pending) {
                    // Progress bar is running on the client.
                    // Final result arrives via window message when bar completes.
                    DnhSetStatus("Hacking in progress...", "#f0a500");
                    // Button stays disabled until result arrives
                } else {
                    freshBtn.disabled = false;
                    const reasons = {
                        no_item:   "Missing required item (" + (data.requiredItem || "crypto_usb") + ").",
                        cancelled: "Hack cancelled.",
                    };
                    DnhSetStatus("\u2717 " + (reasons[result.reason] || ("Error: " + result.reason)), "#e75656");
                }
            })
            .catch(err => {
                console.error("[darknet_hack] startHack fetch error:", err);
                freshBtn.disabled = false;
                DnhSetStatus("\u2717 Network error. Check F8 console.", "#e75656");
            });
        });

        // ---- SECURITY: REFRESH LOGS BUTTON ----
        if (isOfficer) {
            const refreshBtn = document.getElementById("dnh-refresh-logs");
            if (refreshBtn) {
                const freshRefresh = refreshBtn.cloneNode(true);
                refreshBtn.parentNode.replaceChild(freshRefresh, refreshBtn);

                freshRefresh.addEventListener("click", function () {
                    console.log("[darknet_hack] Refresh logs clicked");
                    freshRefresh.disabled = true;

                    fetch(`https://${GetParentResourceName()}/darknet_hack:getLogs`, {
                        method: "POST",
                        body: JSON.stringify({})
                    })
                    .then(r => r.json())
                    .then(res => {
                        freshRefresh.disabled = false;
                        console.log("[darknet_hack] logs:", JSON.stringify(res));
                        DnhRenderLogs(res.logs || []);
                    })
                    .catch(err => {
                        freshRefresh.disabled = false;
                        console.error("[darknet_hack] getLogs error:", err);
                    });
                });
            }
        }
    })
    .catch(err => {
        console.error("[darknet_hack] getPlayerInfo error:", err);
    });
}

// ================================================================
// Listen for result pushed from client.lua via SendNUIMessage
// ================================================================
window.addEventListener("message", function (event) {
    if (event.data.type !== "darknet_hack:result") return;

    console.log("[darknet_hack] Result message:", JSON.stringify(event.data));

    const startBtn = document.getElementById("dnh-start-hack");
    if (startBtn) startBtn.disabled = false;

    if (event.data.success) {
        const amount = parseFloat(event.data.amount || 0).toFixed(4);
        DnhSetStatus("\u2713 Hack successful!", "#2ecc71");
        DnhShowResult("Transferred: " + amount + " BTC", "#2ecc71");
    } else {
        const reasons = {
            no_item:      "Missing crypto_usb.",
            on_cooldown:  "System cooling down — wait before retrying.",
            no_targets:   "No valid targets found online.",
            target_broke: "Target has no crypto.",
            server_error: "Internal server error.",
            cancelled:    "Hack cancelled.",
        };
        DnhSetStatus("\u2717 " + (reasons[event.data.reason] || ("Failed: " + event.data.reason)), "#e75656");
        DnhHideResult();
    }
});

// ================================================================
// Lifecycle observer: re-init every time the app becomes visible.
// cuchi_computer sets style.display on the app div via OpenApp().
// ================================================================
(function attachLifecycleObserver() {
    const observer = new MutationObserver(function () {
        const appDiv = document.getElementById("app-darknet_hack");
        if (!appDiv) return;

        const isVisible  = appDiv.style.display !== "none" && appDiv.style.display !== "";
        const alreadyInit = appDiv.dataset.dhInit === "1";

        if (isVisible && !alreadyInit) {
            appDiv.dataset.dhInit = "1";
            dhInitDone = false;
            DarknetHackInit();
        }

        if (!isVisible && alreadyInit) {
            delete appDiv.dataset.dhInit;
            dhInitDone = false;
        }
    });

    observer.observe(document.body, {
        attributes: true,
        subtree: true,
        attributeFilter: ["style"]
    });
})();

// ================================================================
// Utilities
// ================================================================

function DnhSetStatus(html, color) {
    const el = document.getElementById("dnh-status-text");
    if (!el) return;
    el.innerHTML   = html;
    el.style.color = color || "white";
}

function DnhShowResult(text, color) {
    const box = document.getElementById("dnh-result-box");
    const txt = document.getElementById("dnh-result-text");
    if (!box || !txt) return;
    txt.innerText     = text;
    txt.style.color   = color || "white";
    box.style.display = "block";
}

function DnhHideResult() {
    const box = document.getElementById("dnh-result-box");
    if (box) box.style.display = "none";
}

function DnhTimeAgo(seconds) {
    if (seconds < 60)   return seconds + "s ago";
    if (seconds < 3600) return Math.floor(seconds / 60) + "m ago";
    return Math.floor(seconds / 3600) + "h ago";
}

function DnhRenderLogs(logs) {
    const container = document.getElementById("dnh-logs-container");
    if (!container) return;

    const traceDetail = document.getElementById("dnh-trace-detail");
    if (traceDetail) traceDetail.style.display = "none";

    if (!logs || logs.length === 0) {
        container.innerHTML = "<p class=\"dnh-muted\">No attack logs found.</p>";
        return;
    }

    container.innerHTML = "";
    logs.forEach(function (log) {
        const div     = document.createElement("div");
        div.className = "dnh-log-entry";
        div.innerHTML =
            "<span class=\"dnh-log-id\">[" + log.attackId + "]</span>" +
            "<span class=\"dnh-log-time\">" + DnhTimeAgo(log.timeAgo) + "</span>" +
            "<span class=\"dnh-log-loc\">~[" + log.approxLocation.x + ", " + log.approxLocation.y + "]</span>" +
            "<button class=\"dnh-btn dnh-btn-small\">Trace</button>";

        div.querySelector("button").addEventListener("click", function () {
            DnhFirstTrace(log.attackId);
        });
        container.appendChild(div);
    });
}

function DnhFirstTrace(attackId) {
    dhCurrentAttackId = attackId;

    fetch(`https://${GetParentResourceName()}/darknet_hack:traceAttack`, {
        method: "POST",
        body: JSON.stringify({ attackId: attackId, deep: false })
    })
    .then(r => r.json())
    .then(function (result) {
        if (!result.success) {
            alert("Trace failed: " + (result.reason || "unknown"));
            return;
        }

        const logsContainer = document.getElementById("dnh-logs-container");
        const refreshBtn    = document.getElementById("dnh-refresh-logs");
        const traceDetail   = document.getElementById("dnh-trace-detail");
        const traceContent  = document.getElementById("dnh-trace-content");
        const deepBtn       = document.getElementById("dnh-deep-trace");
        const backBtn       = document.getElementById("dnh-trace-back");

        if (logsContainer) logsContainer.style.display = "none";
        if (refreshBtn)    refreshBtn.style.display    = "none";
        if (traceDetail)   traceDetail.style.display   = "block";
        if (deepBtn)       deepBtn.style.display       = "inline-block";

        const time = new Date(result.timestamp * 1000).toLocaleString();
        if (traceContent) {
            traceContent.innerHTML =
                "<p><b>Attack ID:</b> " + result.attackId + "</p>" +
                "<p><b>Time:</b> " + time + "</p>" +
                "<p><b>Approximate Location:</b> [" + result.approxCoords.x.toFixed(1) + ", " + result.approxCoords.y.toFixed(1) + "]</p>" +
                "<p class=\"dnh-muted\">Run a deep scan to reveal exact coordinates and attacker identity.</p>";
        }

        if (deepBtn) {
            const freshDeep = deepBtn.cloneNode(true);
            deepBtn.parentNode.replaceChild(freshDeep, deepBtn);
            freshDeep.addEventListener("click", function () { DnhDeepTrace(attackId); });
        }

        if (backBtn) {
            const freshBack = backBtn.cloneNode(true);
            backBtn.parentNode.replaceChild(freshBack, backBtn);
            freshBack.addEventListener("click", function () {
                if (traceDetail)   traceDetail.style.display   = "none";
                if (logsContainer) logsContainer.style.display = "flex";
                if (refreshBtn)    refreshBtn.style.display    = "inline-block";
            });
        }
    });
}

function DnhDeepTrace(attackId) {
    fetch(`https://${GetParentResourceName()}/darknet_hack:traceAttack`, {
        method: "POST",
        body: JSON.stringify({ attackId: attackId, deep: true })
    })
    .then(r => r.json())
    .then(function (result) {
        const traceContent = document.getElementById("dnh-trace-content");
        const deepBtn      = document.getElementById("dnh-deep-trace");

        if (!result.success) {
            alert("Deep trace failed: " + (result.reason || "unknown"));
            return;
        }

        const time = new Date(result.timestamp * 1000).toLocaleString();
        if (traceContent) {
            traceContent.innerHTML =
                "<p><b>Attack ID:</b> " + result.attackId + "</p>" +
                "<p><b>Time:</b> " + time + "</p>" +
                "<p style=\"color:#2ecc71\"><b>Exact Coords:</b> " + result.coords.x.toFixed(2) + ", " + result.coords.y.toFixed(2) + ", " + result.coords.z.toFixed(2) + "</p>" +
                "<p style=\"color:#f0a500\"><b>Attacker CitizenID:</b> " + result.citizenid + "</p>" +
                "<p style=\"color:#f0a500\"><b>Server ID at attack:</b> " + result.serverSrc + "</p>" +
                "<p><b>Target CitizenID:</b> " + result.target + "</p>" +
                "<p><b>Amount Stolen:</b> " + parseFloat(result.amount).toFixed(4) + " BTC</p>";
        }

        if (deepBtn) deepBtn.style.display = "none";
    });
}
