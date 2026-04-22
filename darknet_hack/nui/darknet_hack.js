// ============================================================
// darknet_hack.js  —  loaded by cuchi_computer AFTER script.js
// Commands registered immediately (no DOMContentLoaded wrapper)
// ============================================================

// ---- 1. App registration ----
Applications["darknet_hack"] = {
    usable : true,
    width  : 600,
    height : 560,
    appCode: `
<div id="app-darknet_hack" class="application">
    <h1 id="app-darknet_hack-title">
        <button id="darknet_hack-quit"     class="app-exit"></button>
        <button id="darknet_hack-minimize" class="app-minimize"></button>
        &#9875; DarkNet Hack
    </h1>
    <div id="darknet_hack-wrapper">

        <div id="dnh-status-bar">
            <span id="dnh-status-text">System ready.</span>
        </div>

        <div id="dnh-main-panel">

            <div class="dnh-card">
                <div class="dnh-card-header">
                    <span class="dnh-step-badge">01</span>
                    <span class="dnh-card-title">NETWORK SCAN</span>
                </div>
                <button id="dnh-scan-btn" class="dnh-action-btn">&#11041; SCAN NETWORK</button>
                <div id="dnh-node-list" style="display:none;">
                    <p class="dnh-list-label">// NODES DETECTED</p>
                    <div id="dnh-node-entries"></div>
                </div>
            </div>

            <div class="dnh-card">
                <div class="dnh-card-header">
                    <span class="dnh-step-badge">02</span>
                    <span class="dnh-card-title">SELECT TARGET</span>
                </div>
                <div id="dnh-connect-waiting"><p class="dnh-muted">— Scan first —</p></div>
                <div id="dnh-target-display" style="display:none;">
                    <span class="dnh-target-label">TARGET:</span>
                    <span id="dnh-target-id" class="dnh-target-value">—</span>
                    <span id="dnh-target-btc" class="dnh-target-btc"></span>
                </div>
            </div>

            <div class="dnh-card">
                <div class="dnh-card-header">
                    <span class="dnh-step-badge">03</span>
                    <span class="dnh-card-title">INITIATE HACK</span>
                </div>
                <div id="dnh-execute-waiting"><p class="dnh-muted">— Select a target first —</p></div>
                <button id="dnh-execute-btn" class="dnh-action-btn dnh-execute-btn" style="display:none;">&#9889; INITIATE CRYPTO HACK</button>
                <div id="dnh-progress-wrap" style="display:none;">
                    <p id="dnh-progress-label" class="dnh-muted">Breaching...</p>
                    <div id="dnh-progress-track">
                        <div id="dnh-progress-bar"></div>
                    </div>
                    <div style="display:flex;justify-content:space-between;margin-top:4px;">
                        <span id="dnh-progress-pct" style="font-size:12px;opacity:0.6;">0%</span>
                        <button id="dnh-abort-btn" class="dnh-abort-btn">&#10005; ABORT</button>
                    </div>
                </div>
                <div id="dnh-result-box" style="display:none;">
                    <p id="dnh-result-text"></p>
                </div>
            </div>

        </div>

        <div id="dnh-security-panel" style="display:none;">
            <div class="dnh-divider"></div>
            <div class="dnh-card">
                <div class="dnh-card-header">
                    <span class="dnh-step-badge" style="background:#f0a500;">SEC</span>
                    <span class="dnh-card-title">SECURITY CONSOLE</span>
                </div>
                <button id="dnh-refresh-logs" class="dnh-action-btn">&#8635; REFRESH ATTACK LOGS</button>
                <div id="dnh-logs-container"><p class="dnh-muted">Press refresh to load logs.</p></div>
                <div id="dnh-trace-detail" style="display:none;">
                    <div id="dnh-trace-content"></div>
                    <div style="display:flex;gap:8px;margin-top:10px;">
                        <button id="dnh-deep-trace" class="dnh-action-btn" style="flex:1;">&#9888; DEEP SCAN</button>
                        <button id="dnh-trace-back" class="dnh-action-btn" style="flex:1;">&#8592; BACK</button>
                    </div>
                </div>
            </div>
        </div>

    </div>
</div>`
};

// ================================================================
// State
// ================================================================
var dhConnectedNode = null;
var dhConnectedBtc  = 0;
var dhHacking       = false;
var dhProgressStart = null;
var dhProgressDur   = 8000;
var dhProgressRaf   = null;
var dhAbortListener = null;

// ================================================================
// Console Commands — registered immediately, no DOMContentLoaded
// ================================================================
CommandsList["dnhscan"] = {
    description: function() { return "scan for hackable crypto nodes on the network."; },
    action: function(_args) {
        AddConsoleLine("dnhscan", "<span style='color:#4d3dff'>Scanning dark network...</span>");
        DnhDoScan(function(nodes) {
            if (!nodes || nodes.length === 0) {
                AddConsoleLine("", "<span style='color:#e75656'>No targets found online.</span>");
                return;
            }
            var out = "<span style='color:#80BDCF'>Found <b>" + nodes.length + "</b> node(s):</span><br>";
            nodes.forEach(function(n) {
                out += "&nbsp;<span style='color:green'>[" + n.id + "]</span> &nbsp;" + parseFloat(n.crypto).toFixed(4) + " BTC<br>";
            });
            out += "<br><span style='color:#80BDCF'>Use <u>dnhconnect &lt;id&gt;</u> to target a node.</span>";
            AddConsoleLine("", out);
        });
    }
};

CommandsList["dnhconnect"] = {
    description: function() { return "connect to a scanned node. Usage: dnhconnect [nodeId]"; },
    action: function(args) {
        if (!args || args.length === 0) {
            AddConsoleLine("dnhconnect", "<span style='color:#e75656'>Usage: dnhconnect &lt;nodeId&gt;</span>");
            return;
        }
        dhConnectedNode = args[0];
        AddConsoleLine("dnhconnect " + args[0],
            "<span style='color:green'>Tunnel established to node <b>" + args[0] + "</b>.</span><br>" +
            "<span style='color:#80BDCF'>Run <u>dnhexecute</u> to steal crypto.</span>");
    }
};

CommandsList["dnhexecute"] = {
    description: function() { return "execute the crypto hack on the connected node."; },
    action: function(_args) {
        if (!dhConnectedNode) {
            AddConsoleLine("dnhexecute", "<span style='color:#e75656'>No node connected. Run dnhscan then dnhconnect first.</span>");
            return;
        }
        if (dhHacking) {
            AddConsoleLine("dnhexecute", "<span style='color:#f0a500'>Hack already in progress.</span>");
            return;
        }
        AddConsoleLine("dnhexecute",
            "<span style='color:#f0a500'>Initiating exploit on <b>" + dhConnectedNode + "</b>... Open the DarkNet Hack app to monitor.</span>");
        OpenApp("darknet_hack");
        setTimeout(function() { DnhStartProgress(dhConnectedNode); }, 150);
    }
};

// ================================================================
// Shared scan logic
// ================================================================
function DnhDoScan(callback) {
    fetch("https://" + GetParentResourceName() + "/darknet_hack:getPlayerInfo", {
        method: "POST", body: JSON.stringify({})
    })
    .then(function(r) { return r.json(); })
    .then(function(info) {
        if (!info.hasItem) {
            DnhSetStatus("Missing item: " + (info.requiredItem || "crypto_usb"), "#e75656");
            if (callback) callback(null);
            return;
        }
        fetch("https://" + GetParentResourceName() + "/darknet_hack:scanNodes", {
            method: "POST", body: JSON.stringify({})
        })
        .then(function(r) { return r.json(); })
        .then(function(res) {
            if (callback) callback(res && res.nodes ? res.nodes : []);
        });
    })
    .catch(function() { if (callback) callback(null); });
}

// ================================================================
// Progress bar
// ================================================================
function DnhStartProgress(nodeId) {
    dhHacking       = true;
    dhProgressStart = Date.now();

    DnhSetStatus("Exploiting node " + nodeId + "...", "#f0a500");
    DnhHideResult();

    var execBtn  = document.getElementById("dnh-execute-btn");
    var progWrap = document.getElementById("dnh-progress-wrap");
    var bar      = document.getElementById("dnh-progress-bar");
    var label    = document.getElementById("dnh-progress-label");
    var pctEl    = document.getElementById("dnh-progress-pct");

    if (execBtn)  execBtn.style.display  = "none";
    if (progWrap) progWrap.style.display = "block";
    if (bar)      bar.style.width        = "0%";
    if (label)    label.innerText        = "Breaching node " + nodeId + "...";
    if (pctEl)    pctEl.innerText        = "0%";

    var abortBtn = document.getElementById("dnh-abort-btn");
    if (abortBtn) abortBtn.onclick = function() { DnhAbortProgress("Hack aborted."); };

    dhAbortListener = function(e) {
        if ((e.key === "x" || e.key === "X") && dhHacking) DnhAbortProgress("Hack aborted by user.");
    };
    document.addEventListener("keydown", dhAbortListener);

    function tick() {
        if (!dhHacking) return;
        var elapsed = Date.now() - dhProgressStart;
        var pct     = Math.min(100, (elapsed / dhProgressDur) * 100);
        if (bar)   bar.style.width = pct + "%";
        if (pctEl) pctEl.innerText = Math.floor(pct) + "%";
        if (elapsed >= dhProgressDur) {
            DnhFinishProgress(nodeId);
        } else {
            dhProgressRaf = requestAnimationFrame(tick);
        }
    }
    dhProgressRaf = requestAnimationFrame(tick);
}

function DnhAbortProgress(reason) {
    dhHacking = false;
    if (dhProgressRaf)   { cancelAnimationFrame(dhProgressRaf); dhProgressRaf = null; }
    if (dhAbortListener) { document.removeEventListener("keydown", dhAbortListener); dhAbortListener = null; }

    var progWrap = document.getElementById("dnh-progress-wrap");
    var execBtn  = document.getElementById("dnh-execute-btn");
    if (progWrap) progWrap.style.display = "none";
    if (execBtn && dhConnectedNode) execBtn.style.display = "block";

    DnhSetStatus(reason, "#e75656");
    dhConnectedNode = null;
}

function DnhFinishProgress(nodeId) {
    dhHacking = false;
    if (dhProgressRaf)   { cancelAnimationFrame(dhProgressRaf); dhProgressRaf = null; }
    if (dhAbortListener) { document.removeEventListener("keydown", dhAbortListener); dhAbortListener = null; }

    var progWrap = document.getElementById("dnh-progress-wrap");
    if (progWrap) progWrap.style.display = "none";

    DnhSetStatus("Contacting server...", "#f0a500");

    fetch("https://" + GetParentResourceName() + "/darknet_hack:startHack", {
        method: "POST",
        body: JSON.stringify({ nodeId: nodeId })
    })
    .then(function(r) { return r.json(); })
    .then(function(result) {
        dhConnectedNode = null;
        if (result && result.pending) {
            DnhSetStatus("Transfer in progress...", "#f0a500");
        } else {
            var reasons = { no_item: "Missing crypto_usb.", on_cooldown: "System cooling down.", cancelled: "Cancelled." };
            DnhSetStatus((reasons[result && result.reason] || "Unknown error."), "#e75656");
        }
    })
    .catch(function() {
        dhConnectedNode = null;
        DnhSetStatus("Connection lost.", "#e75656");
    });
}

// ================================================================
// Listen for server result pushed from client.lua
// ================================================================
window.addEventListener("message", function(event) {
    if (event.data.type !== "darknet_hack:result") return;

    dhHacking       = false;
    dhConnectedNode = null;

    var progWrap = document.getElementById("dnh-progress-wrap");
    if (progWrap) progWrap.style.display = "none";

    if (event.data.success) {
        var amount = parseFloat(event.data.amount || 0).toFixed(4);
        DnhSetStatus("Hack successful!", "#2ecc71");
        DnhShowResult("Transferred: " + amount + " BTC to your wallet.", "#2ecc71");
    } else {
        var reasons = {
            no_item:      "Missing crypto_usb.",
            on_cooldown:  "Cooling down - wait before retrying.",
            no_targets:   "No valid targets online.",
            target_broke: "Target has no crypto.",
            server_error: "Internal server error.",
            cancelled:    "Cancelled.",
        };
        DnhSetStatus((reasons[event.data.reason] || "Failed: " + event.data.reason), "#e75656");
        DnhHideResult();
    }
});

// ================================================================
// App lifecycle observer — re-init every time app opens
// ================================================================
(function() {
    var observer = new MutationObserver(function() {
        var appDiv = document.getElementById("app-darknet_hack");
        if (!appDiv) return;
        var visible = appDiv.style.display !== "none" && appDiv.style.display !== "";
        var wasInit = appDiv.dataset.dhInit === "1";
        if (visible && !wasInit) {
            appDiv.dataset.dhInit = "1";
            DarknetHackInit();
        }
        if (!visible && wasInit) {
            delete appDiv.dataset.dhInit;
            // Clean up if hack was running
            if (dhHacking) DnhAbortProgress("App closed.");
        }
    });
    observer.observe(document.body, { attributes: true, subtree: true, attributeFilter: ["style"] });
})();

function DarknetHackInit() {
    DnhSetStatus("Checking system...", "#80BDCF");
    DnhHideResult();

    // Reset UI state
    var connectWaiting = document.getElementById("dnh-connect-waiting");
    var targetDisplay  = document.getElementById("dnh-target-display");
    var executeWaiting = document.getElementById("dnh-execute-waiting");
    var execBtn        = document.getElementById("dnh-execute-btn");
    var progWrap       = document.getElementById("dnh-progress-wrap");
    var nodeList       = document.getElementById("dnh-node-list");

    if (connectWaiting) connectWaiting.style.display = "block";
    if (targetDisplay)  targetDisplay.style.display  = "none";
    if (executeWaiting) executeWaiting.style.display = "block";
    if (execBtn)        execBtn.style.display        = "none";
    if (progWrap)       progWrap.style.display       = "none";
    if (nodeList)       nodeList.style.display       = "none";

    fetch("https://" + GetParentResourceName() + "/darknet_hack:getPlayerInfo", {
        method: "POST", body: JSON.stringify({})
    })
    .then(function(r) { return r.json(); })
    .then(function(data) {
        if (!data.hasItem) {
            DnhSetStatus("Missing item: " + (data.requiredItem || "crypto_usb"), "#e75656");
        } else {
            DnhSetStatus("System ready. Scan for nodes.", "#80BDCF");
        }
        var isOfficer = data.job === data.securityJob;
        var secPanel  = document.getElementById("dnh-security-panel");
        if (secPanel) secPanel.style.display = isOfficer ? "block" : "none";
        if (isOfficer) DnhWireSecurityPanel();
    })
    .catch(function() { DnhSetStatus("System ready.", "#80BDCF"); });

    // Wire scan button
    var scanBtn = document.getElementById("dnh-scan-btn");
    if (!scanBtn) return;
    scanBtn.disabled = false;
    scanBtn.innerHTML = "&#11041; SCAN NETWORK";
    scanBtn.onclick = function() {
        scanBtn.disabled = true;
        scanBtn.innerHTML = "&#11041; SCANNING...";
        DnhSetStatus("Scanning dark network...", "#f0a500");

        DnhDoScan(function(nodes) {
            scanBtn.disabled  = false;
            scanBtn.innerHTML = "&#11041; RESCAN NETWORK";

            if (!nodes || nodes.length === 0) {
                DnhSetStatus("No targets online. Try again later.", "#e75656");
                return;
            }

            DnhSetStatus(nodes.length + " node(s) found. Select a target.", "#2ecc71");

            var listEl    = document.getElementById("dnh-node-list");
            var entriesEl = document.getElementById("dnh-node-entries");
            if (!listEl || !entriesEl) return;

            entriesEl.innerHTML = "";
            nodes.forEach(function(n) {
                var row = document.createElement("div");
                row.className = "dnh-node-row";
                row.innerHTML =
                    "<span class='dnh-node-id'>[" + n.id + "]</span>" +
                    "<span class='dnh-node-btc'>" + parseFloat(n.crypto).toFixed(4) + " BTC</span>" +
                    "<button class='dnh-select-btn'>SELECT</button>";

                row.querySelector("button").onclick = function() {
                    dhConnectedNode = n.id;
                    dhConnectedBtc  = n.crypto;

                    // Show step 2
                    var cw   = document.getElementById("dnh-connect-waiting");
                    var tdisp = document.getElementById("dnh-target-display");
                    var tid  = document.getElementById("dnh-target-id");
                    var tbtc = document.getElementById("dnh-target-btc");
                    if (cw)    cw.style.display    = "none";
                    if (tdisp) tdisp.style.display = "flex";
                    if (tid)   tid.innerText       = n.id;
                    if (tbtc)  tbtc.innerText      = parseFloat(n.crypto).toFixed(4) + " BTC";

                    // Show step 3
                    var ew = document.getElementById("dnh-execute-waiting");
                    var eb = document.getElementById("dnh-execute-btn");
                    if (ew) ew.style.display = "none";
                    if (eb) {
                        eb.style.display = "block";
                        eb.disabled      = false;
                        eb.onclick       = function() { DnhStartProgress(dhConnectedNode); };
                    }

                    DnhSetStatus("Tunnel ready. Press INITIATE CRYPTO HACK.", "#2ecc71");

                    // Dim unselected rows
                    document.querySelectorAll(".dnh-node-row").forEach(function(r) { r.style.opacity = "0.5"; });
                    row.style.opacity = "1";
                    row.style.border  = "1px solid #2ecc71";
                };
                entriesEl.appendChild(row);
            });
            listEl.style.display = "block";
        });
    };
}

// ================================================================
// Security panel
// ================================================================
function DnhWireSecurityPanel() {
    var refreshBtn = document.getElementById("dnh-refresh-logs");
    if (!refreshBtn) return;
    var fresh = refreshBtn.cloneNode(true);
    refreshBtn.parentNode.replaceChild(fresh, refreshBtn);
    fresh.addEventListener("click", function() {
        fresh.disabled = true;
        fetch("https://" + GetParentResourceName() + "/darknet_hack:getLogs", {
            method: "POST", body: JSON.stringify({})
        })
        .then(function(r) { return r.json(); })
        .then(function(res) { fresh.disabled = false; DnhRenderLogs(res.logs || []); })
        .catch(function() { fresh.disabled = false; });
    });
}

function DnhRenderLogs(logs) {
    var container   = document.getElementById("dnh-logs-container");
    var traceDetail = document.getElementById("dnh-trace-detail");
    if (!container) return;
    if (traceDetail) traceDetail.style.display = "none";
    if (!logs || logs.length === 0) {
        container.innerHTML = "<p class='dnh-muted'>No attack logs found.</p>";
        return;
    }
    container.innerHTML = "";
    logs.forEach(function(log) {
        var div = document.createElement("div");
        div.className = "dnh-log-entry";
        div.innerHTML =
            "<span class='dnh-log-id'>[" + log.attackId + "]</span>" +
            "<span class='dnh-log-time'>" + DnhTimeAgo(log.timeAgo) + "</span>" +
            "<span class='dnh-log-loc'>~[" + log.approxLocation.x + ", " + log.approxLocation.y + "]</span>" +
            "<button class='dnh-select-btn'>TRACE</button>";
        div.querySelector("button").addEventListener("click", function() { DnhFirstTrace(log.attackId); });
        container.appendChild(div);
    });
}

function DnhFirstTrace(attackId) {
    fetch("https://" + GetParentResourceName() + "/darknet_hack:traceAttack", {
        method: "POST", body: JSON.stringify({ attackId: attackId, deep: false })
    })
    .then(function(r) { return r.json(); })
    .then(function(result) {
        if (!result.success) return;
        var logsEl    = document.getElementById("dnh-logs-container");
        var refreshEl = document.getElementById("dnh-refresh-logs");
        var detailEl  = document.getElementById("dnh-trace-detail");
        var contentEl = document.getElementById("dnh-trace-content");
        var deepBtn   = document.getElementById("dnh-deep-trace");
        var backBtn   = document.getElementById("dnh-trace-back");

        if (logsEl)    logsEl.style.display    = "none";
        if (refreshEl) refreshEl.style.display = "none";
        if (detailEl)  detailEl.style.display  = "block";

        if (contentEl) {
            contentEl.innerHTML =
                "<p><b>Attack ID:</b> " + result.attackId + "</p>" +
                "<p><b>Time:</b> " + new Date(result.timestamp * 1000).toLocaleString() + "</p>" +
                "<p><b>Approx Location:</b> [" + result.approxCoords.x.toFixed(1) + ", " + result.approxCoords.y.toFixed(1) + "]</p>" +
                "<p class='dnh-muted'>Run deep scan for exact coords and identity.</p>";
        }

        if (deepBtn) {
            var fd = deepBtn.cloneNode(true);
            deepBtn.parentNode.replaceChild(fd, deepBtn);
            fd.addEventListener("click", function() { DnhDeepTrace(attackId); });
        }
        if (backBtn) {
            var fb = backBtn.cloneNode(true);
            backBtn.parentNode.replaceChild(fb, backBtn);
            fb.addEventListener("click", function() {
                if (detailEl)  detailEl.style.display  = "none";
                if (logsEl)    logsEl.style.display    = "flex";
                if (refreshEl) refreshEl.style.display = "inline-block";
            });
        }
    });
}

function DnhDeepTrace(attackId) {
    fetch("https://" + GetParentResourceName() + "/darknet_hack:traceAttack", {
        method: "POST", body: JSON.stringify({ attackId: attackId, deep: true })
    })
    .then(function(r) { return r.json(); })
    .then(function(result) {
        if (!result.success) return;
        var contentEl = document.getElementById("dnh-trace-content");
        var deepBtn   = document.getElementById("dnh-deep-trace");
        if (contentEl) {
            contentEl.innerHTML =
                "<p><b>Attack ID:</b> " + result.attackId + "</p>" +
                "<p><b>Time:</b> " + new Date(result.timestamp * 1000).toLocaleString() + "</p>" +
                "<p style='color:#2ecc71'><b>Exact Coords:</b> " + result.coords.x.toFixed(2) + ", " + result.coords.y.toFixed(2) + ", " + result.coords.z.toFixed(2) + "</p>" +
                "<p style='color:#f0a500'><b>Attacker CitizenID:</b> " + result.citizenid + "</p>" +
                "<p style='color:#f0a500'><b>Server ID:</b> " + result.serverSrc + "</p>" +
                "<p><b>Target:</b> " + result.target + "</p>" +
                "<p><b>Amount Stolen:</b> " + parseFloat(result.amount).toFixed(4) + " BTC</p>";
        }
        if (deepBtn) deepBtn.style.display = "none";
    });
}

// ================================================================
// Utilities
// ================================================================
function DnhSetStatus(html, color) {
    var el = document.getElementById("dnh-status-text");
    if (!el) return;
    el.innerHTML   = html;
    el.style.color = color || "white";
}

function DnhShowResult(text, color) {
    var box = document.getElementById("dnh-result-box");
    var txt = document.getElementById("dnh-result-text");
    if (!box || !txt) return;
    txt.innerText     = text;
    txt.style.color   = color || "white";
    box.style.display = "block";
}

function DnhHideResult() {
    var box = document.getElementById("dnh-result-box");
    if (box) box.style.display = "none";
}

function DnhTimeAgo(seconds) {
    if (seconds < 60)   return seconds + "s ago";
    if (seconds < 3600) return Math.floor(seconds / 60) + "m ago";
    return Math.floor(seconds / 3600) + "h ago";
}