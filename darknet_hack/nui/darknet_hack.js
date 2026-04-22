// ============================================================
// darknet_hack.js  —  loaded by cuchi_computer AFTER applications.js
// ============================================================
// IMPORTANT: Do NOT also define "darknet_hack" in applications.js.
// This file is the single source of truth for that app entry.
// ============================================================

// ---- 1. Register app into Applications (remove from applications.js!) ----
Applications["darknet_hack"] = {
    usable : true,
    width  : 580,
    height : 500,
    appCode: `
<div id="app-darknet_hack" class="application">
    <h1 id="app-darknet_hack-title">
        <button id="darknet_hack-quit"     class="app-exit"></button>
        <button id="darknet_hack-minimize" class="app-minimize"></button>
        &#9875; DarkNet Hack
    </h1>
    <div id="darknet_hack-wrapper">

        <div id="dnh-hacker-panel">
            <div id="dnh-status-bar">
                <span id="dnh-status-text">System ready. Use the console to begin.</span>
            </div>

            <div id="dnh-instructions">
                <p class="dnh-step"><span class="dnh-step-num">1</span> Open <b>Console</b> and run <code>dnhscan</code> to locate crypto nodes.</p>
                <p class="dnh-step"><span class="dnh-step-num">2</span> Run <code>dnhconnect &lt;nodeId&gt;</code> to establish a tunnel.</p>
                <p class="dnh-step"><span class="dnh-step-num">3</span> Run <code>dnhexecute</code> to steal funds.</p>
            </div>

            <div id="dnh-progress-wrap" style="display:none;">
                <p id="dnh-progress-label" class="dnh-muted">Hacking…</p>
                <div id="dnh-progress-track"><div id="dnh-progress-bar"></div></div>
                <p id="dnh-progress-cancel-hint" class="dnh-muted" style="font-size:11px;margin-top:4px;">Press <kbd>X</kbd> to abort</p>
            </div>

            <div id="dnh-result-box" style="display:none;">
                <p id="dnh-result-text"></p>
            </div>

            <div id="dnh-node-list" style="display:none;">
                <p class="dnh-section-title">&#9673; LIVE CRYPTO NODES</p>
                <div id="dnh-node-entries"></div>
            </div>
        </div>

        <div id="dnh-security-panel" style="display:none;">
            <div class="dnh-divider"></div>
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
let dhConnectedNode   = null;   // nodeId chosen with dnhconnect
let dhHacking         = false;
let dhProgressTimer   = null;
let dhProgressStart   = null;
let dhProgressDur     = 8000;
let dhAbortListener   = null;

// ================================================================
// Console commands injected into cuchi_computer's CommandsList
// ================================================================

// We wait for DOMContentLoaded so CommandsList is guaranteed to exist.
document.addEventListener("DOMContentLoaded", function () {

    // ---- dnhscan ------------------------------------------------
    CommandsList["dnhscan"] = {
        description: function () { return "scan for hackable crypto nodes on the network."; },
        action: function (_args) {
            AddConsoleLine("dnhscan", "<span style='color:#4d3dff'>Scanning dark network…</span>");

            fetch(`https://${GetParentResourceName()}/darknet_hack:getPlayerInfo`, {
                method: "POST", body: JSON.stringify({})
            })
            .then(r => r.json())
            .then(function (info) {
                // Check item
                if (!info.hasItem) {
                    AddConsoleLine("", "<span style='color:#e75656'>&#10007; Missing required item: <b>" + (info.requiredItem || "crypto_usb") + "</b>. Insert the USB stick first.</span>");
                    return;
                }

                fetch(`https://${GetParentResourceName()}/darknet_hack:scanNodes`, {
                    method: "POST", body: JSON.stringify({})
                })
                .then(r => r.json())
                .then(function (res) {
                    if (!res || !res.nodes || res.nodes.length === 0) {
                        AddConsoleLine("", "<span style='color:#f0a500'>No targets found online. Try again later.</span>");
                        return;
                    }

                    let out = "<span style='color:#80BDCF'>Found <b>" + res.nodes.length + "</b> node(s):</span><br>";
                    res.nodes.forEach(function (n) {
                        out += "&nbsp; <span style='color:green'>[" + n.id + "]</span> &nbsp;"
                             + "Wallet: <b>" + parseFloat(n.crypto).toFixed(4) + " BTC</b><br>";
                    });
                    out += "<br><span style='color:#80BDCF'>Use <u>dnhconnect &lt;id&gt;</u> to target a node.</span>";
                    AddConsoleLine("", out);

                    // Also populate the in-app node list
                    DnhShowNodeList(res.nodes);
                });
            })
            .catch(function (err) {
                AddConsoleLine("", "<span style='color:#e75656'>dnhscan error: " + err + "</span>");
            });
        }
    };

    // ---- dnhconnect ---------------------------------------------
    CommandsList["dnhconnect"] = {
        description: function () { return "establish a tunnel to a scanned node.  Usage: dnhconnect [nodeId]"; },
        action: function (args) {
            if (!args || args.length === 0) {
                AddConsoleLine("dnhconnect", "<span style='color:#e75656'>Usage: dnhconnect &lt;nodeId&gt;</span>");
                return;
            }
            var nodeId = args[0];
            dhConnectedNode = nodeId;
            AddConsoleLine("dnhconnect " + nodeId,
                "<span style='color:green'>Tunnel established to node <b>" + nodeId + "</b>.</span><br>"
              + "<span style='color:#80BDCF'>Run <u>dnhexecute</u> to initiate the crypto transfer.</span>");
        }
    };

    // ---- dnhexecute ---------------------------------------------
    CommandsList["dnhexecute"] = {
        description: function () { return "execute the crypto hack on the connected node."; },
        action: function (_args) {
            if (!dhConnectedNode) {
                AddConsoleLine("dnhexecute", "<span style='color:#e75656'>No node connected. Run <u>dnhscan</u> then <u>dnhconnect</u> first.</span>");
                return;
            }
            if (dhHacking) {
                AddConsoleLine("dnhexecute", "<span style='color:#f0a500'>Hack already in progress…</span>");
                return;
            }

            AddConsoleLine("dnhexecute",
                "<span style='color:#f0a500'>Initiating exploit on node <b>" + dhConnectedNode + "</b>…</span><br>"
              + "<span style='color:#80BDCF'>Monitor progress in the <u>DarkNet Hack</u> app. Press <b>X</b> to abort.</span>");

            // Open / focus the app so the progress bar is visible
            OpenApp("darknet_hack");
            DnhStartProgress(dhConnectedNode);
        }
    };
});

// ================================================================
// Progress bar (runs inside the tablet app, no external resource)
// ================================================================
function DnhStartProgress(nodeId) {
    dhHacking      = true;
    dhProgressStart = Date.now();

    DnhSetStatus("Exploiting node " + nodeId + "…", "#f0a500");
    DnhHideResult();

    var wrap  = document.getElementById("dnh-progress-wrap");
    var bar   = document.getElementById("dnh-progress-bar");
    var label = document.getElementById("dnh-progress-label");
    if (wrap)  wrap.style.display  = "block";
    if (bar)   bar.style.width     = "0%";
    if (label) label.innerText     = "Hacking node " + nodeId + "…";

    // Keyboard abort listener
    dhAbortListener = function (e) {
        if (e.key === "x" || e.key === "X") {
            DnhAbortProgress("Hack aborted by user.");
        }
    };
    document.addEventListener("keydown", dhAbortListener);

    // Animate the bar
    var tick = setInterval(function () {
        if (!dhHacking) { clearInterval(tick); return; }
        var elapsed  = Date.now() - dhProgressStart;
        var pct      = Math.min(100, (elapsed / dhProgressDur) * 100);
        if (bar) bar.style.width = pct + "%";

        if (elapsed >= dhProgressDur) {
            clearInterval(tick);
            DnhFinishProgress(nodeId);
        }
    }, 50);
}

function DnhAbortProgress(reason) {
    dhHacking = false;
    if (dhAbortListener) {
        document.removeEventListener("keydown", dhAbortListener);
        dhAbortListener = null;
    }
    var wrap = document.getElementById("dnh-progress-wrap");
    if (wrap) wrap.style.display = "none";

    DnhSetStatus("&#10007; " + reason, "#e75656");
    DnhHideResult();
    dhConnectedNode = null;
}

function DnhFinishProgress(nodeId) {
    // Clean up abort listener
    if (dhAbortListener) {
        document.removeEventListener("keydown", dhAbortListener);
        dhAbortListener = null;
    }
    var wrap = document.getElementById("dnh-progress-wrap");
    if (wrap) wrap.style.display = "none";

    DnhSetStatus("Contacting server…", "#f0a500");

    // Tell the client script to actually execute the server-side hack
    fetch(`https://${GetParentResourceName()}/darknet_hack:startHack`, {
        method: "POST",
        body: JSON.stringify({ nodeId: nodeId })
    })
    .then(r => r.json())
    .then(function (result) {
        dhHacking = false;
        dhConnectedNode = null;

        if (result && result.pending) {
            // Waiting for server event darknet_hack:result
            DnhSetStatus("Transfer in progress…", "#f0a500");
        } else {
            var reasons = {
                no_item:     "Missing crypto_usb.",
                on_cooldown: "System cooling down.",
                cancelled:   "Hack cancelled.",
            };
            DnhSetStatus("&#10007; " + (reasons[result && result.reason] || "Unknown error."), "#e75656");
        }
    })
    .catch(function () {
        dhHacking = false;
        dhConnectedNode = null;
        DnhSetStatus("&#10007; Connection lost.", "#e75656");
    });
}

// ================================================================
// Listen for result pushed from client.lua via SendNUIMessage
// ================================================================
window.addEventListener("message", function (event) {
    if (event.data.type !== "darknet_hack:result") return;

    dhHacking       = false;
    dhConnectedNode = null;

    var startBtn = document.getElementById("dnh-start-hack");
    if (startBtn) startBtn.disabled = false;

    if (event.data.success) {
        var amount = parseFloat(event.data.amount || 0).toFixed(4);
        DnhSetStatus("&#10003; Hack successful!", "#2ecc71");
        DnhShowResult("Transferred: " + amount + " BTC to your wallet.", "#2ecc71");
    } else {
        var reasons = {
            no_item:      "Missing crypto_usb.",
            on_cooldown:  "System cooling down — wait before retrying.",
            no_targets:   "No valid targets found online.",
            target_broke: "Target has no crypto.",
            server_error: "Internal server error.",
            cancelled:    "Hack cancelled.",
        };
        DnhSetStatus("&#10007; " + (reasons[event.data.reason] || ("Failed: " + event.data.reason)), "#e75656");
        DnhHideResult();
    }
});

// ================================================================
// Init — wires security panel.  Called once per app open.
// ================================================================
function DarknetHackInit() {
    fetch(`https://${GetParentResourceName()}/darknet_hack:getPlayerInfo`, {
        method: "POST", body: JSON.stringify({})
    })
    .then(r => r.json())
    .then(function (data) {
        var reqItemEl = document.getElementById("dnh-required-item");
        if (reqItemEl) reqItemEl.innerText = data.requiredItem || "crypto_usb";

        var isOfficer = data.job === data.securityJob;
        var secPanel  = document.getElementById("dnh-security-panel");
        if (secPanel) secPanel.style.display = isOfficer ? "block" : "none";

        if (isOfficer) {
            var refreshBtn = document.getElementById("dnh-refresh-logs");
            if (refreshBtn) {
                var fresh = refreshBtn.cloneNode(true);
                refreshBtn.parentNode.replaceChild(fresh, refreshBtn);
                fresh.addEventListener("click", function () {
                    fresh.disabled = true;
                    fetch(`https://${GetParentResourceName()}/darknet_hack:getLogs`, {
                        method: "POST", body: JSON.stringify({})
                    })
                    .then(r => r.json())
                    .then(function (res) {
                        fresh.disabled = false;
                        DnhRenderLogs(res.logs || []);
                    })
                    .catch(function () { fresh.disabled = false; });
                });
            }
        }
    })
    .catch(function (err) {
        console.error("[darknet_hack] getPlayerInfo error:", err);
    });
}

// ================================================================
// Lifecycle: re-init every time the app div becomes visible
// ================================================================
(function () {
    var observer = new MutationObserver(function () {
        var appDiv = document.getElementById("app-darknet_hack");
        if (!appDiv) return;

        var visible  = appDiv.style.display !== "none" && appDiv.style.display !== "";
        var wasInit  = appDiv.dataset.dhInit === "1";

        if (visible && !wasInit) {
            appDiv.dataset.dhInit = "1";
            DarknetHackInit();
        }
        if (!visible && wasInit) {
            delete appDiv.dataset.dhInit;
        }
    });
    observer.observe(document.body, { attributes: true, subtree: true, attributeFilter: ["style"] });
})();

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

function DnhShowNodeList(nodes) {
    var wrap    = document.getElementById("dnh-node-list");
    var entries = document.getElementById("dnh-node-entries");
    if (!wrap || !entries) return;

    entries.innerHTML = "";
    nodes.forEach(function (n) {
        var p = document.createElement("p");
        p.className = "dnh-node-row";
        p.innerHTML = "<span class='dnh-node-id'>[" + n.id + "]</span>"
                    + " &nbsp; <span class='dnh-node-btc'>" + parseFloat(n.crypto).toFixed(4) + " BTC</span>";
        entries.appendChild(p);
    });

    wrap.style.display = "block";
}

function DnhTimeAgo(seconds) {
    if (seconds < 60)   return seconds + "s ago";
    if (seconds < 3600) return Math.floor(seconds / 60) + "m ago";
    return Math.floor(seconds / 3600) + "h ago";
}

function DnhRenderLogs(logs) {
    var container   = document.getElementById("dnh-logs-container");
    var traceDetail = document.getElementById("dnh-trace-detail");
    if (!container) return;
    if (traceDetail) traceDetail.style.display = "none";

    if (!logs || logs.length === 0) {
        container.innerHTML = "<p class=\"dnh-muted\">No attack logs found.</p>";
        return;
    }
    container.innerHTML = "";
    logs.forEach(function (log) {
        var div = document.createElement("div");
        div.className = "dnh-log-entry";
        div.innerHTML =
            "<span class='dnh-log-id'>[" + log.attackId + "]</span>"
          + "<span class='dnh-log-time'>" + DnhTimeAgo(log.timeAgo) + "</span>"
          + "<span class='dnh-log-loc'>~[" + log.approxLocation.x + ", " + log.approxLocation.y + "]</span>"
          + "<button class='dnh-btn dnh-btn-small'>Trace</button>";
        div.querySelector("button").addEventListener("click", function () {
            DnhFirstTrace(log.attackId);
        });
        container.appendChild(div);
    });
}

function DnhFirstTrace(attackId) {
    fetch(`https://${GetParentResourceName()}/darknet_hack:traceAttack`, {
        method: "POST", body: JSON.stringify({ attackId: attackId, deep: false })
    })
    .then(r => r.json())
    .then(function (result) {
        if (!result.success) { alert("Trace failed: " + (result.reason || "unknown")); return; }

        var logsContainer = document.getElementById("dnh-logs-container");
        var refreshBtn    = document.getElementById("dnh-refresh-logs");
        var traceDetail   = document.getElementById("dnh-trace-detail");
        var traceContent  = document.getElementById("dnh-trace-content");
        var deepBtn       = document.getElementById("dnh-deep-trace");
        var backBtn       = document.getElementById("dnh-trace-back");

        if (logsContainer) logsContainer.style.display = "none";
        if (refreshBtn)    refreshBtn.style.display    = "none";
        if (traceDetail)   traceDetail.style.display   = "block";

        var time = new Date(result.timestamp * 1000).toLocaleString();
        if (traceContent) {
            traceContent.innerHTML =
                "<p><b>Attack ID:</b> " + result.attackId + "</p>"
              + "<p><b>Time:</b> " + time + "</p>"
              + "<p><b>Approximate Location:</b> [" + result.approxCoords.x.toFixed(1) + ", " + result.approxCoords.y.toFixed(1) + "]</p>"
              + "<p class='dnh-muted'>Run a deep scan to reveal exact coordinates and attacker identity.</p>";
        }

        if (deepBtn) {
            var fd = deepBtn.cloneNode(true);
            deepBtn.parentNode.replaceChild(fd, deepBtn);
            fd.addEventListener("click", function () { DnhDeepTrace(attackId); });
        }
        if (backBtn) {
            var fb = backBtn.cloneNode(true);
            backBtn.parentNode.replaceChild(fb, backBtn);
            fb.addEventListener("click", function () {
                if (traceDetail)   traceDetail.style.display   = "none";
                if (logsContainer) logsContainer.style.display = "flex";
                if (refreshBtn)    refreshBtn.style.display    = "inline-block";
            });
        }
    });
}

function DnhDeepTrace(attackId) {
    fetch(`https://${GetParentResourceName()}/darknet_hack:traceAttack`, {
        method: "POST", body: JSON.stringify({ attackId: attackId, deep: true })
    })
    .then(r => r.json())
    .then(function (result) {
        var traceContent = document.getElementById("dnh-trace-content");
        var deepBtn      = document.getElementById("dnh-deep-trace");
        if (!result.success) { alert("Deep trace failed: " + (result.reason || "unknown")); return; }

        var time = new Date(result.timestamp * 1000).toLocaleString();
        if (traceContent) {
            traceContent.innerHTML =
                "<p><b>Attack ID:</b> " + result.attackId + "</p>"
              + "<p><b>Time:</b> " + time + "</p>"
              + "<p style='color:#2ecc71'><b>Exact Coords:</b> " + result.coords.x.toFixed(2) + ", " + result.coords.y.toFixed(2) + ", " + result.coords.z.toFixed(2) + "</p>"
              + "<p style='color:#f0a500'><b>Attacker CitizenID:</b> " + result.citizenid + "</p>"
              + "<p style='color:#f0a500'><b>Server ID at attack:</b> " + result.serverSrc + "</p>"
              + "<p><b>Target CitizenID:</b> " + result.target + "</p>"
              + "<p><b>Amount Stolen:</b> " + parseFloat(result.amount).toFixed(4) + " BTC</p>";
        }
        if (deepBtn) deepBtn.style.display = "none";
    });
}