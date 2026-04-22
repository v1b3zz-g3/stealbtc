// ============================================================
// darknet_hack.js
//
// LOAD ORDER (from index.html):
//   commands.js  → script.js  → darknet_hack.js
//
// By the time this file executes:
//   ✓ CommandsList  exists  (defined at parse time in commands.js)
//   ✓ Applications  exists  (defined at parse time in applications.js)
//   ✗ apps[]        may not exist yet  (built inside DOMContentLoaded in script.js)
//   ✗ OpenApp etc.  may not exist yet  (defined inside DOMContentLoaded in script.js)
//
// Strategy:
//   • Register console commands IMMEDIATELY — CommandsList is ready.
//   • Inject DOM + wire buttons on the "show" message, which fires
//     only after the player opens the computer, well after both
//     DOMContentLoaded handlers have finished.
// ============================================================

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
var dhBootstrapped  = false;

// ================================================================
// STEP 1 — Register console commands immediately at parse time.
//           CommandsList is a plain object in commands.js, always
//           available by the time this script executes.
// ================================================================
CommandsList["dnhscan"] = {
    description: function () { return "scan for hackable crypto nodes on the network."; },
    action: function (_args) {
        AddConsoleLine("dnhscan", "<span style='color:#4d3dff'>Scanning dark network...</span>");
        DnhDoScan(function (nodes) {
            if (!nodes || nodes.length === 0) {
                AddConsoleLine("", "<span style='color:#e75656'>No targets found online.</span>");
                return;
            }
            var out = "<span style='color:#80BDCF'>Found <b>" + nodes.length + "</b> node(s):</span><br>";
            nodes.forEach(function (n) {
                out += "&nbsp;<span style='color:green'>[" + n.id + "]</span> &nbsp;"
                     + parseFloat(n.crypto).toFixed(4) + " BTC<br>";
            });
            out += "<br><span style='color:#80BDCF'>Use <u>dnhconnect &lt;id&gt;</u> to target a node.</span>";
            AddConsoleLine("", out);
        });
    }
};

CommandsList["dnhconnect"] = {
    description: function () { return "connect to a scanned node. Usage: dnhconnect [nodeId]"; },
    action: function (args) {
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
    description: function () { return "execute the crypto hack on the connected node."; },
    action: function (_args) {
        if (!dhConnectedNode) {
            AddConsoleLine("dnhexecute",
                "<span style='color:#e75656'>No node connected. Run dnhscan then dnhconnect first.</span>");
            return;
        }
        if (dhHacking) {
            AddConsoleLine("dnhexecute", "<span style='color:#f0a500'>Hack already in progress.</span>");
            return;
        }
        AddConsoleLine("dnhexecute",
            "<span style='color:#f0a500'>Initiating exploit on <b>" + dhConnectedNode +
            "</b>... Open the DarkNet Hack app to monitor.</span>");
        OpenApp("darknet_hack");
        setTimeout(function () { DarknetHackInit(true); }, 150);
    }
};

// ================================================================
// STEP 2 — App HTML template
// ================================================================
var dhAppCode = `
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
                <button id="dnh-execute-btn" class="dnh-action-btn dnh-execute-btn" style="display:none;">
                    &#9889; INITIATE CRYPTO HACK
                </button>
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
</div>`;

// ================================================================
// STEP 3 — Bootstrap DOM once, triggered by the "show" message.
//           At that point script.js's DOMContentLoaded is 100%
//           done, so apps[], OpenApp, MakeElementDraggable etc.
//           all exist.
// ================================================================
function DnhBootstrap() {
    if (dhBootstrapped) return;
    dhBootstrapped = true;

    var desktop = document.getElementById("desktop");
    if (!desktop) return;

    // Inject only if not already present
    if (!document.getElementById("app-darknet_hack")) {
        var iconBtn = document.createElement("button");
        iconBtn.id        = "darknet_hack";
        iconBtn.className = "desktop-icon";
        iconBtn.innerHTML = '<img src="assets/images/darknet_hack.png">Darknet_hack';
        desktop.appendChild(iconBtn);

        var tmp = document.createElement("div");
        tmp.innerHTML = dhAppCode;
        desktop.appendChild(tmp.firstElementChild);
    }

    var appEl = document.getElementById("app-darknet_hack");
    if (appEl) {
        appEl.style.cssText = "display:none;width:600px;height:560px;";
        MakeElementDraggable(appEl);
        appEl.onmousedown = function (e) { FocusApp(e, "darknet_hack"); };
    }

    if (typeof apps !== "undefined" && apps.indexOf("darknet_hack") === -1) {
        apps.push("darknet_hack");
    }

    var iconEl = document.getElementById("darknet_hack");
    if (iconEl) iconEl.onclick = function () { OpenApp("darknet_hack"); };

    var quitBtn = document.getElementById("darknet_hack-quit");
    if (quitBtn) quitBtn.onclick = function () { CloseApp("darknet_hack"); };

    var minBtn = document.getElementById("darknet_hack-minimize");
    if (minBtn) minBtn.onclick = function () { MinimizeApp("darknet_hack"); };

    // MutationObserver: re-init every time the app panel becomes visible
    (function () {
        var observer = new MutationObserver(function () {
            var appDiv = document.getElementById("app-darknet_hack");
            if (!appDiv) return;
            var visible = appDiv.style.display !== "none" && appDiv.style.display !== "";
            var wasInit = appDiv.dataset.dhInit === "1";
            if (visible && !wasInit) {
                appDiv.dataset.dhInit = "1";
                DarknetHackInit(false);
            }
            if (!visible && wasInit) {
                delete appDiv.dataset.dhInit;
                if (dhHacking) DnhAbortProgress("App closed.");
            }
        });
        observer.observe(document.body, {
            attributes     : true,
            subtree        : true,
            attributeFilter: ["style"]
        });
    })();
}

// ================================================================
// Message listener — two jobs:
//   1. Trigger DnhBootstrap on first "show"
//   2. Handle server hack result
// ================================================================
window.addEventListener("message", function (event) {
    var d = event.data;
    if (!d) return;

    if (d.type === "show") {
        // Use setTimeout(0) so script.js's own "show" handler
        // (and its Load/setTimeout chain) has already been queued
        // before we touch the DOM.
        setTimeout(DnhBootstrap, 0);
    }

    if (d.type === "darknet_hack:result") {
        dhHacking       = false;
        dhConnectedNode = null;

        var progWrap = document.getElementById("dnh-progress-wrap");
        if (progWrap) progWrap.style.display = "none";

        if (d.success) {
            DnhSetStatus("Hack successful!", "#2ecc71");
            DnhShowResult("Transferred: " + parseFloat(d.amount || 0).toFixed(4) + " BTC to your wallet.", "#2ecc71");
        } else {
            var msgs = {
                no_item:      "Missing crypto_usb.",
                on_cooldown:  "Cooling down — wait before retrying.",
                no_targets:   "No valid targets online.",
                target_broke: "Target has no crypto.",
                server_error: "Internal server error.",
                cancelled:    "Cancelled.",
            };
            DnhSetStatus(msgs[d.reason] || ("Failed: " + d.reason), "#e75656");
            DnhHideResult();
        }
    }
});

// ================================================================
// DarknetHackInit — runs every time the app panel opens
// @param {boolean} autoStartHack  true when called from dnhexecute
// ================================================================
function DarknetHackInit(autoStartHack) {
    DnhSetStatus("Checking system...", "#80BDCF");
    DnhHideResult();

    var cw    = document.getElementById("dnh-connect-waiting");
    var tdisp = document.getElementById("dnh-target-display");
    var ew    = document.getElementById("dnh-execute-waiting");
    var eb    = document.getElementById("dnh-execute-btn");
    var pw    = document.getElementById("dnh-progress-wrap");
    var nl    = document.getElementById("dnh-node-list");

    if (cw)    cw.style.display    = "block";
    if (tdisp) tdisp.style.display = "none";
    if (ew)    ew.style.display    = "block";
    if (eb)    eb.style.display    = "none";
    if (pw)    pw.style.display    = "none";
    if (nl)    nl.style.display    = "none";

    fetch("https://" + GetParentResourceName() + "/darknet_hack:getPlayerInfo", {
        method: "POST", body: JSON.stringify({})
    })
    .then(function (r) { return r.json(); })
    .then(function (data) {
        if (!data.hasItem) {
            DnhSetStatus("Missing item: " + (data.requiredItem || "crypto_usb"), "#e75656");
        } else {
            DnhSetStatus("System ready. Scan for nodes.", "#80BDCF");
        }

        var isOfficer = data.job === data.securityJob;
        var secPanel  = document.getElementById("dnh-security-panel");
        if (secPanel) secPanel.style.display = isOfficer ? "block" : "none";
        if (isOfficer) DnhWireSecurityPanel();

        if (autoStartHack && dhConnectedNode && data.hasItem) {
            DnhStartProgress(dhConnectedNode);
        }
    })
    .catch(function () { DnhSetStatus("System ready.", "#80BDCF"); });

    // Wire scan button — clone to drop stale listeners
    var scanBtn = document.getElementById("dnh-scan-btn");
    if (!scanBtn) return;
    var fs = scanBtn.cloneNode(true);
    scanBtn.parentNode.replaceChild(fs, scanBtn);
    fs.disabled  = false;
    fs.innerHTML = "&#11041; SCAN NETWORK";
    fs.onclick   = function () {
        fs.disabled  = true;
        fs.innerHTML = "&#11041; SCANNING...";
        DnhSetStatus("Scanning dark network...", "#f0a500");

        DnhDoScan(function (nodes) {
            fs.disabled  = false;
            fs.innerHTML = "&#11041; RESCAN NETWORK";

            if (!nodes || nodes.length === 0) {
                DnhSetStatus("No targets online. Try again later.", "#e75656");
                return;
            }
            DnhSetStatus(nodes.length + " node(s) found. Select a target.", "#2ecc71");

            var listEl    = document.getElementById("dnh-node-list");
            var entriesEl = document.getElementById("dnh-node-entries");
            if (!listEl || !entriesEl) return;

            entriesEl.innerHTML = "";
            nodes.forEach(function (n) {
                var row = document.createElement("div");
                row.className = "dnh-node-row";
                row.innerHTML =
                    "<span class='dnh-node-id'>[" + n.id + "]</span>" +
                    "<span class='dnh-node-btc'>" + parseFloat(n.crypto).toFixed(4) + " BTC</span>" +
                    "<button class='dnh-select-btn'>SELECT</button>";

                row.querySelector("button").onclick = function () {
                    dhConnectedNode = n.id;
                    dhConnectedBtc  = n.crypto;

                    var cw2    = document.getElementById("dnh-connect-waiting");
                    var tdisp2 = document.getElementById("dnh-target-display");
                    var tid    = document.getElementById("dnh-target-id");
                    var tbtc   = document.getElementById("dnh-target-btc");
                    if (cw2)    cw2.style.display    = "none";
                    if (tdisp2) tdisp2.style.display = "flex";
                    if (tid)    tid.innerText         = n.id;
                    if (tbtc)   tbtc.innerText        = parseFloat(n.crypto).toFixed(4) + " BTC";

                    var ew2 = document.getElementById("dnh-execute-waiting");
                    var eb2 = document.getElementById("dnh-execute-btn");
                    if (ew2) ew2.style.display = "none";
                    if (eb2) {
                        var fe = eb2.cloneNode(true);
                        eb2.parentNode.replaceChild(fe, eb2);
                        fe.style.display = "block";
                        fe.disabled      = false;
                        fe.onclick       = function () { DnhStartProgress(dhConnectedNode); };
                    }

                    DnhSetStatus("Tunnel ready. Press INITIATE CRYPTO HACK.", "#2ecc71");

                    document.querySelectorAll(".dnh-node-row").forEach(function (r) {
                        r.style.opacity     = "0.5";
                        r.style.borderColor = "transparent";
                    });
                    row.style.opacity     = "1";
                    row.style.borderColor = "#2ecc71";
                };
                entriesEl.appendChild(row);
            });
            listEl.style.display = "block";
        });
    };
}

// ================================================================
// Scan helper
// ================================================================
function DnhDoScan(callback) {
    fetch("https://" + GetParentResourceName() + "/darknet_hack:getPlayerInfo", {
        method: "POST", body: JSON.stringify({})
    })
    .then(function (r) { return r.json(); })
    .then(function (info) {
        if (!info.hasItem) {
            DnhSetStatus("Missing item: " + (info.requiredItem || "crypto_usb"), "#e75656");
            if (callback) callback(null);
            return;
        }
        fetch("https://" + GetParentResourceName() + "/darknet_hack:scanNodes", {
            method: "POST", body: JSON.stringify({})
        })
        .then(function (r) { return r.json(); })
        .then(function (res) {
            if (callback) callback(res && res.nodes ? res.nodes : []);
        });
    })
    .catch(function () { if (callback) callback(null); });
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
    if (abortBtn) {
        var fa = abortBtn.cloneNode(true);
        abortBtn.parentNode.replaceChild(fa, abortBtn);
        fa.onclick = function () { DnhAbortProgress("Hack aborted."); };
    }

    dhAbortListener = function (e) {
        if ((e.key === "x" || e.key === "X") && dhHacking) DnhAbortProgress("Hack aborted by user.");
    };
    document.addEventListener("keydown", dhAbortListener);

    function tick() {
        if (!dhHacking) return;
        var elapsed = Date.now() - dhProgressStart;
        var pct     = Math.min(100, (elapsed / dhProgressDur) * 100);
        var b = document.getElementById("dnh-progress-bar");
        var p = document.getElementById("dnh-progress-pct");
        if (b) b.style.width = pct + "%";
        if (p) p.innerText   = Math.floor(pct) + "%";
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
    .then(function (r) { return r.json(); })
    .then(function (result) {
        dhConnectedNode = null;
        if (result && result.pending) {
            DnhSetStatus("Transfer in progress...", "#f0a500");
        } else {
            var msgs = { no_item: "Missing crypto_usb.", on_cooldown: "System cooling down.", cancelled: "Cancelled." };
            DnhSetStatus(msgs[result && result.reason] || "Unknown error.", "#e75656");
        }
    })
    .catch(function () {
        dhConnectedNode = null;
        DnhSetStatus("Connection lost.", "#e75656");
    });
}

// ================================================================
// Security panel
// ================================================================
function DnhWireSecurityPanel() {
    var btn = document.getElementById("dnh-refresh-logs");
    if (!btn) return;
    var fb = btn.cloneNode(true);
    btn.parentNode.replaceChild(fb, btn);
    fb.addEventListener("click", function () {
        fb.disabled = true;
        fetch("https://" + GetParentResourceName() + "/darknet_hack:getLogs", {
            method: "POST", body: JSON.stringify({})
        })
        .then(function (r) { return r.json(); })
        .then(function (res) { fb.disabled = false; DnhRenderLogs(res.logs || []); })
        .catch(function () { fb.disabled = false; });
    });
}

function DnhRenderLogs(logs) {
    var container = document.getElementById("dnh-logs-container");
    var detail    = document.getElementById("dnh-trace-detail");
    if (!container) return;
    if (detail) detail.style.display = "none";
    if (!logs || logs.length === 0) {
        container.innerHTML = "<p class='dnh-muted'>No attack logs found.</p>";
        return;
    }
    container.innerHTML = "";
    logs.forEach(function (log) {
        var div = document.createElement("div");
        div.className = "dnh-log-entry";
        div.innerHTML =
            "<span class='dnh-log-id'>[" + log.attackId + "]</span>" +
            "<span class='dnh-log-time'>" + DnhTimeAgo(log.timeAgo) + "</span>" +
            "<span class='dnh-log-loc'>~[" + log.approxLocation.x + ", " + log.approxLocation.y + "]</span>" +
            "<button class='dnh-select-btn'>TRACE</button>";
        div.querySelector("button").addEventListener("click", function () { DnhFirstTrace(log.attackId); });
        container.appendChild(div);
    });
}

function DnhFirstTrace(attackId) {
    fetch("https://" + GetParentResourceName() + "/darknet_hack:traceAttack", {
        method: "POST", body: JSON.stringify({ attackId: attackId, deep: false })
    })
    .then(function (r) { return r.json(); })
    .then(function (res) {
        if (!res.success) return;
        var logsEl    = document.getElementById("dnh-logs-container");
        var refreshEl = document.getElementById("dnh-refresh-logs");
        var detailEl  = document.getElementById("dnh-trace-detail");
        var contentEl = document.getElementById("dnh-trace-content");
        var deepBtn   = document.getElementById("dnh-deep-trace");
        var backBtn   = document.getElementById("dnh-trace-back");

        if (logsEl)    logsEl.style.display    = "none";
        if (refreshEl) refreshEl.style.display = "none";
        if (detailEl)  detailEl.style.display  = "block";
        if (contentEl) contentEl.innerHTML =
            "<p><b>Attack ID:</b> " + res.attackId + "</p>" +
            "<p><b>Time:</b> " + new Date(res.timestamp * 1000).toLocaleString() + "</p>" +
            "<p><b>Approx Location:</b> [" + res.approxCoords.x.toFixed(1) + ", " + res.approxCoords.y.toFixed(1) + "]</p>" +
            "<p class='dnh-muted'>Run deep scan for exact coords and identity.</p>";

        if (deepBtn) {
            var fd = deepBtn.cloneNode(true);
            deepBtn.parentNode.replaceChild(fd, deepBtn);
            fd.addEventListener("click", function () { DnhDeepTrace(attackId); });
        }
        if (backBtn) {
            var fb = backBtn.cloneNode(true);
            backBtn.parentNode.replaceChild(fb, backBtn);
            fb.addEventListener("click", function () {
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
    .then(function (r) { return r.json(); })
    .then(function (res) {
        if (!res.success) return;
        var contentEl = document.getElementById("dnh-trace-content");
        var deepBtn   = document.getElementById("dnh-deep-trace");
        if (contentEl) contentEl.innerHTML =
            "<p><b>Attack ID:</b> " + res.attackId + "</p>" +
            "<p><b>Time:</b> " + new Date(res.timestamp * 1000).toLocaleString() + "</p>" +
            "<p style='color:#2ecc71'><b>Exact Coords:</b> " + res.coords.x.toFixed(2) + ", " + res.coords.y.toFixed(2) + ", " + res.coords.z.toFixed(2) + "</p>" +
            "<p style='color:#f0a500'><b>Attacker CitizenID:</b> " + res.citizenid + "</p>" +
            "<p style='color:#f0a500'><b>Server ID:</b> " + res.serverSrc + "</p>" +
            "<p><b>Target:</b> " + res.target + "</p>" +
            "<p><b>Amount Stolen:</b> " + parseFloat(res.amount).toFixed(4) + " BTC</p>";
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