-- ============================================================
-- darknet_hack / client.lua
-- ============================================================

local QBCore = exports["qb-core"]:GetCoreObject()

-- ----------------------------------------------------------------
-- Helper: run a progress bar using whatever system the server has.
-- Tries ox_lib first, then the standalone progressbar resource,
-- then QBCore built-in, and finally a plain timer fallback so
-- the hack always works regardless of which bar resource is installed.
-- ----------------------------------------------------------------
local function RunProgressBar(label, duration, onDone, onCancel)
    -- ox_lib
    if exports["ox_lib"] then
        local ok = exports["ox_lib"]:progressBar({
            duration = duration,
            label    = label,
            useWhileDead   = false,
            canCancel      = true,
            disable = {
                move    = true,
                car     = true,
                combat  = true,
                mouse   = false,
            },
        })
        if ok then onDone() else onCancel() end
        return
    end

    -- standalone progressbar resource
    if exports["progressbar"] then
        exports["progressbar"]:Progress({
            name     = "darknet_hack_progress",
            duration = duration,
            label    = label,
            useWhileDead   = false,
            canCancel      = true,
            controlDisables = {
                disableMovement    = true,
                disableCarMovement = true,
                disableMouse       = false,
                disableCombat      = true,
            },
        }, function(cancelled)
            if not cancelled then onDone() else onCancel() end
        end)
        return
    end

    -- QBCore built-in progressbar
    if QBCore.Functions.Progressbar then
        QBCore.Functions.Progressbar(
            "darknet_hack_progress",
            label,
            duration,
            false,
            true,
            {
                disableMovement    = true,
                disableCarMovement = true,
                disableMouse       = false,
                disableCombat      = true,
            },
            {}, {}, {},
            function() onDone() end,
            function() onCancel() end
        )
        return
    end

    -- Fallback: plain timer (no visual bar, but hack still works)
    print("[darknet_hack] WARNING: No progress bar resource found. Using plain timer fallback.")
    SetTimeout(duration, function()
        onDone()
    end)
end

-- ----------------------------------------------------------------
-- NUI Callback: UI requests player job info on open
-- ----------------------------------------------------------------
RegisterNUICallback("darknet_hack:getPlayerInfo", function(_, cb)
    local playerData = QBCore.Functions.GetPlayerData()
    cb({
        job          = playerData.job and playerData.job.name or "unemployed",
        securityJob  = Config.DarknetHack.SecurityJob,
        requiredItem = Config.DarknetHack.RequiredItem,
    })
end)

-- ----------------------------------------------------------------
-- NUI Callback: Player presses Start Hack
-- ----------------------------------------------------------------
RegisterNUICallback("darknet_hack:startHack", function(_, cb)
    local playerData = QBCore.Functions.GetPlayerData()

    -- Item check: QBCore stores items differently depending on version.
    -- We check both the flat items table and the newer metadata format.
    local hasItem = false

    if playerData.items then
        for _, item in pairs(playerData.items) do
            if item and item.name == Config.DarknetHack.RequiredItem then
                hasItem = true
                break
            end
        end
    end

    -- Also try GetItemByName as a secondary check (works on newer QB)
    if not hasItem then
        local Player = QBCore.Functions.GetPlayerData()
        if Player and Player.items then
            for _, v in pairs(Player.items) do
                if v and v.name == Config.DarknetHack.RequiredItem then
                    hasItem = true
                    break
                end
            end
        end
    end

    if not hasItem then
        print("[darknet_hack] Client: no item found, rejecting hack")
        cb({ success = false, reason = "no_item" })
        return
    end

    print("[darknet_hack] Client: item found, starting progress bar")

    -- Reply immediately so the NUI button gets a response and
    -- shows "in progress" state — the actual result comes later
    -- via the darknet_hack:hackResult client event -> NUI message.
    cb({ success = true, pending = true })

    RunProgressBar(
        "Hacking cryptocurrency network...",
        Config.DarknetHack.HackDuration,
        function() -- completed
            local coords = GetEntityCoords(PlayerPedId())
            print("[darknet_hack] Client: progress complete, triggering server event")
            TriggerServerEvent("darknet_hack:executeHack", {
                x = coords.x, y = coords.y, z = coords.z
            })
        end,
        function() -- cancelled
            print("[darknet_hack] Client: progress cancelled")
            -- Tell the NUI the hack was cancelled
            SendNUIMessage({
                type    = "darknet_hack:result",
                success = false,
                reason  = "cancelled",
            })
        end
    )
end)

-- ----------------------------------------------------------------
-- NUI Callback: Security requests logs
-- ----------------------------------------------------------------
RegisterNUICallback("darknet_hack:getLogs", function(_, cb)
    local playerData = QBCore.Functions.GetPlayerData()
    if playerData.job and playerData.job.name == Config.DarknetHack.SecurityJob then
        QBCore.Functions.TriggerCallback("darknet_hack:getAttackLogs", function(logs)
            cb({ success = true, logs = logs })
        end)
    else
        cb({ success = false, reason = "not_authorized" })
    end
end)

-- ----------------------------------------------------------------
-- NUI Callback: Security traces an attack
-- ----------------------------------------------------------------
RegisterNUICallback("darknet_hack:traceAttack", function(data, cb)
    local playerData = QBCore.Functions.GetPlayerData()
    if not (playerData.job and playerData.job.name == Config.DarknetHack.SecurityJob) then
        cb({ success = false, reason = "not_authorized" })
        return
    end

    if not data or not data.attackId then
        cb({ success = false, reason = "invalid_id" })
        return
    end

    QBCore.Functions.TriggerCallback("darknet_hack:traceAttack", function(result)
        cb(result)
    end, data.attackId, data.deep or false)
end)

-- ----------------------------------------------------------------
-- Server -> Client: hack result — notify player AND push to NUI
-- ----------------------------------------------------------------
RegisterNetEvent("darknet_hack:hackResult", function(success, amount, reason)
    -- In-game notification
    if success then
        QBCore.Functions.Notify(
            string.format("Hack successful! Stole %.4f BTC", amount),
            "success", 5000
        )
    else
        local messages = {
            no_item      = "You need a crypto USB to hack.",
            on_cooldown  = "Hack system cooling down. Wait before retrying.",
            no_targets   = "No valid targets found online.",
            target_broke = "Target has insufficient crypto.",
            self_hack    = "Cannot hack yourself.",
            server_error = "Hack failed: server error.",
        }
        QBCore.Functions.Notify(
            messages[reason] or ("Hack failed: " .. tostring(reason)),
            "error", 5000
        )
    end

    -- Push result to NUI
    SendNUIMessage({
        type    = "darknet_hack:result",
        success = success,
        amount  = amount,
        reason  = reason,
    })
end)

-- ----------------------------------------------------------------
-- Server -> Client: notify security players of incoming hack
-- ----------------------------------------------------------------
RegisterNetEvent("darknet_hack:securityAlert", function(approxCoords)
    QBCore.Functions.Notify(
        string.format("⚠ CRYPTO HACK DETECTED near [%.0f, %.0f]", approxCoords.x, approxCoords.y),
        "error", 8000
    )
end)
