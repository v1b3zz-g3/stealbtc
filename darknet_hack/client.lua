-- ============================================================
-- darknet_hack / client.lua
-- ============================================================

local QBCore = exports["qb-core"]:GetCoreObject()

-- ----------------------------------------------------------------
-- NUI Callback: UI requests player job + item info
-- ----------------------------------------------------------------
RegisterNUICallback("darknet_hack:getPlayerInfo", function(_, cb)
    local playerData = QBCore.Functions.GetPlayerData()

    -- Check for required item
    local hasItem = false
    if playerData.items then
        for _, item in pairs(playerData.items) do
            if item and item.name == Config.DarknetHack.RequiredItem then
                hasItem = true
                break
            end
        end
    end

    cb({
        job          = playerData.job and playerData.job.name or "unemployed",
        securityJob  = Config.DarknetHack.SecurityJob,
        requiredItem = Config.DarknetHack.RequiredItem,
        hasItem      = hasItem,
    })
end)

-- ----------------------------------------------------------------
-- NUI Callback: dnhscan — return list of online players with crypto
-- ----------------------------------------------------------------
RegisterNUICallback("darknet_hack:scanNodes", function(_, cb)
    local playerData = QBCore.Functions.GetPlayerData()

    -- Item check
    local hasItem = false
    if playerData.items then
        for _, item in pairs(playerData.items) do
            if item and item.name == Config.DarknetHack.RequiredItem then
                hasItem = true
                break
            end
        end
    end

    if not hasItem then
        cb({ nodes = {} })
        return
    end

    QBCore.Functions.TriggerCallback("darknet_hack:getTargetList", function(nodes)
        cb({ nodes = nodes or {} })
    end)
end)

-- ----------------------------------------------------------------
-- NUI Callback: Player finished the in-app progress bar → execute hack
-- ----------------------------------------------------------------
RegisterNUICallback("darknet_hack:startHack", function(data, cb)
    local playerData = QBCore.Functions.GetPlayerData()

    -- Item check server-side is authoritative, but do a quick client check
    local hasItem = false
    if playerData.items then
        for _, item in pairs(playerData.items) do
            if item and item.name == Config.DarknetHack.RequiredItem then
                hasItem = true
                break
            end
        end
    end

    if not hasItem then
        cb({ success = false, reason = "no_item" })
        return
    end

    -- Reply immediately so the NUI knows we accepted
    cb({ success = true, pending = true })

    -- Tell server to execute the actual steal
    local coords = GetEntityCoords(PlayerPedId())
    TriggerServerEvent("darknet_hack:executeHack", {
        x      = coords.x,
        y      = coords.y,
        z      = coords.z,
        nodeId = data and data.nodeId or nil,
    })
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
-- Server → Client: hack result — notify player AND push to NUI
-- ----------------------------------------------------------------
RegisterNetEvent("darknet_hack:hackResult", function(success, amount, reason)
    if success then
        QBCore.Functions.Notify(
            string.format("Hack successful! Transferred %.4f BTC", amount),
            "success", 5000
        )
    else
        local messages = {
            no_item      = "You need a crypto USB to hack.",
            on_cooldown  = "Hack system cooling down. Wait before retrying.",
            no_targets   = "No valid targets found online.",
            target_broke = "Target has insufficient crypto.",
            server_error = "Hack failed: server error.",
        }
        QBCore.Functions.Notify(
            messages[reason] or ("Hack failed: " .. tostring(reason)),
            "error", 5000
        )
    end

    -- Push result back into the tablet NUI
    SendNUIMessage({
        type    = "darknet_hack:result",
        success = success,
        amount  = amount,
        reason  = reason,
    })
end)

-- ----------------------------------------------------------------
-- Server → Client: notify security players of incoming hack
-- ----------------------------------------------------------------
RegisterNetEvent("darknet_hack:securityAlert", function(approxCoords)
    QBCore.Functions.Notify(
        string.format("CRYPTO HACK DETECTED near [%.0f, %.0f]", approxCoords.x, approxCoords.y),
        "error", 8000
    )
end)