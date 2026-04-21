-- ============================================================
-- darknet_hack / server.lua
-- All crypto read/write happens here. Never trust the client.
-- ============================================================

local QBCore        = exports["qb-core"]:GetCoreObject()
local AttackLogs    = {}          -- in-memory log table
local PlayerCooldowns = {}        -- [citizenid] = os.time() of last successful hack

math.randomseed(os.time())

-- ----------------------------------------------------------------
-- Helpers
-- ----------------------------------------------------------------

local function GenerateAttackId()
    return string.format("ATK-%d-%d", os.time(), math.random(1000, 9999))
end

-- Read the "crypto" field from players.money JSON column
local function GetPlayerCrypto(citizenid, cb)
    MySQL.query("SELECT money FROM players WHERE citizenid = ?", { citizenid }, function(result)
        if not result or not result[1] then
            cb(nil, nil)
            return
        end
        local ok, moneyData = pcall(json.decode, result[1].money)
        if not ok or type(moneyData) ~= "table" then
            cb(nil, nil)
            return
        end
        cb(moneyData.crypto or 0.0, moneyData)
    end)
end

-- Write updated crypto back, preserving cash/bank etc.
local function SetPlayerCrypto(citizenid, newValue, cb)
    MySQL.query("SELECT money FROM players WHERE citizenid = ?", { citizenid }, function(result)
        if not result or not result[1] then
            if cb then cb(false) end
            return
        end
        local ok, moneyData = pcall(json.decode, result[1].money)
        if not ok or type(moneyData) ~= "table" then
            if cb then cb(false) end
            return
        end
        moneyData.crypto = math.max(0.0, newValue)   -- never go negative
        MySQL.update(
            "UPDATE players SET money = ? WHERE citizenid = ?",
            { json.encode(moneyData), citizenid },
            function(rows)
                if cb then cb(rows > 0) end
            end
        )
    end)
end

local function LogAttack(entry)
    table.insert(AttackLogs, 1, entry)
    while #AttackLogs > Config.DarknetHack.MaxLogsInMemory do
        table.remove(AttackLogs)
    end
end

-- Pick a random online player that is not the attacker
local function PickRandomTarget(attackerCitizenId)
    local players = QBCore.Functions.GetPlayers()
    local valid   = {}
    for _, src in ipairs(players) do
        local p = QBCore.Functions.GetPlayer(src)
        if p and p.PlayerData.citizenid ~= attackerCitizenId then
            table.insert(valid, p)
        end
    end
    if #valid == 0 then return nil end
    return valid[math.random(1, #valid)]
end

-- ----------------------------------------------------------------
-- Server Event: Execute hack (triggered after progress bar)
-- ----------------------------------------------------------------
RegisterNetEvent("darknet_hack:executeHack", function(coordsTable)
    local src    = source
    local player = QBCore.Functions.GetPlayer(src)
    if not player then return end

    local attackerCitizenId = player.PlayerData.citizenid

    -- 1. Validate required item server-side
    local hasItem = player.Functions.GetItemByName(Config.DarknetHack.RequiredItem)
    if not hasItem then
        TriggerClientEvent("darknet_hack:hackResult", src, false, nil, "no_item")
        return
    end

    -- 2. Cooldown check
    local now      = os.time()
    local lastHack = PlayerCooldowns[attackerCitizenId] or 0
    if (now - lastHack) < Config.DarknetHack.HackCooldown then
        TriggerClientEvent("darknet_hack:hackResult", src, false, nil, "on_cooldown")
        return
    end

    -- 3. Pick a target
    local target = PickRandomTarget(attackerCitizenId)
    if not target then
        TriggerClientEvent("darknet_hack:hackResult", src, false, nil, "no_targets")
        return
    end

    local targetCitizenId = target.PlayerData.citizenid

    -- 4. Read target crypto from DB
    GetPlayerCrypto(targetCitizenId, function(targetCrypto)
        if not targetCrypto then
            TriggerClientEvent("darknet_hack:hackResult", src, false, nil, "server_error")
            return
        end

        if targetCrypto < Config.DarknetHack.MinTargetCrypto then
            TriggerClientEvent("darknet_hack:hackResult", src, false, nil, "target_broke")
            return
        end

        -- 5. Calculate steal amount (random % between min and max)
        local pct         = Config.DarknetHack.StealPercentMin +
                            math.random() * (Config.DarknetHack.StealPercentMax - Config.DarknetHack.StealPercentMin)
        local stealAmount = math.floor(targetCrypto * pct * 10000) / 10000  -- 4 decimal precision

        -- 6. Deduct from target in DB
        SetPlayerCrypto(targetCitizenId, targetCrypto - stealAmount, function(targetOk)
            if not targetOk then
                TriggerClientEvent("darknet_hack:hackResult", src, false, nil, "server_error")
                return
            end

            -- 7. Credit attacker in DB
            GetPlayerCrypto(attackerCitizenId, function(attackerCrypto)
                if not attackerCrypto then
                    -- Best-effort rollback target
                    SetPlayerCrypto(targetCitizenId, targetCrypto)
                    TriggerClientEvent("darknet_hack:hackResult", src, false, nil, "server_error")
                    return
                end

                SetPlayerCrypto(attackerCitizenId, attackerCrypto + stealAmount, function(attackerOk)
                    if not attackerOk then
                        SetPlayerCrypto(targetCitizenId, targetCrypto)
                        TriggerClientEvent("darknet_hack:hackResult", src, false, nil, "server_error")
                        return
                    end

                    -- 8. Sync QBCore in-memory wallet so /wallet reflects instantly
                    player.Functions.SetMoney("crypto", attackerCrypto + stealAmount)
                    target.Functions.SetMoney("crypto", targetCrypto - stealAmount)

                    -- 9. Set cooldown
                    PlayerCooldowns[attackerCitizenId] = os.time()

                    -- 10. Build attack log
                    local attackId  = GenerateAttackId()
                    local attackLog = {
                        attackId  = attackId,
                        citizenid = attackerCitizenId,
                        source    = src,
                        coords    = coordsTable,
                        timestamp = os.time(),
                        target    = targetCitizenId,
                        amount    = stealAmount,
                    }
                    LogAttack(attackLog)

                    -- 11. Notify attacker
                    TriggerClientEvent("darknet_hack:hackResult", src, true, stealAmount, nil)

                    -- 12. Alert security job players
                    if Config.DarknetHack.NotifySecurity then
                        local radius    = Config.DarknetHack.FirstTraceRadius
                        local approxCoords = {
                            x = coordsTable.x + (math.random() * 2 - 1) * radius,
                            y = coordsTable.y + (math.random() * 2 - 1) * radius,
                        }
                        for _, secSrc in ipairs(QBCore.Functions.GetPlayers()) do
                            local secPlayer = QBCore.Functions.GetPlayer(secSrc)
                            if secPlayer and secPlayer.PlayerData.job
                               and secPlayer.PlayerData.job.name == Config.DarknetHack.SecurityJob then
                                TriggerClientEvent("darknet_hack:securityAlert", secSrc, approxCoords)
                            end
                        end
                    end

                    print(string.format(
                        "[darknet_hack] %s (src:%d) stole %.4f BTC from %s",
                        attackerCitizenId, src, stealAmount, targetCitizenId
                    ))
                end)
            end)
        end)
    end)
end)

-- ----------------------------------------------------------------
-- Callback: Security fetches sanitized attack log list
-- ----------------------------------------------------------------
QBCore.Functions.CreateCallback("darknet_hack:getAttackLogs", function(source, cb)
    local player = QBCore.Functions.GetPlayer(source)
    if not player then cb({}) return end

    if player.PlayerData.job and player.PlayerData.job.name ~= Config.DarknetHack.SecurityJob then
        cb({})
        return
    end

    local sanitized = {}
    for _, log in ipairs(AttackLogs) do
        table.insert(sanitized, {
            attackId       = log.attackId,
            timestamp      = log.timestamp,
            timeAgo        = os.time() - log.timestamp,
            target         = log.target,
            approxLocation = {
                x = math.floor(log.coords.x),
                y = math.floor(log.coords.y),
            },
        })
    end
    cb(sanitized)
end)

-- ----------------------------------------------------------------
-- Callback: Security traces a specific attack
-- data.deep = true  → returns exact coords + attacker identity
-- data.deep = false → returns approximate coords only
-- ----------------------------------------------------------------
QBCore.Functions.CreateCallback("darknet_hack:traceAttack", function(source, cb, attackId, deep)
    local player = QBCore.Functions.GetPlayer(source)
    if not player then cb({ success = false }) return end

    if player.PlayerData.job and player.PlayerData.job.name ~= Config.DarknetHack.SecurityJob then
        cb({ success = false, reason = "not_authorized" })
        return
    end

    local found = nil
    for _, log in ipairs(AttackLogs) do
        if log.attackId == attackId then
            found = log
            break
        end
    end

    if not found then
        cb({ success = false, reason = "not_found" })
        return
    end

    if deep then
        cb({
            success   = true,
            deep      = true,
            attackId  = found.attackId,
            citizenid = found.citizenid,
            serverSrc = found.source,
            coords    = { x = found.coords.x, y = found.coords.y, z = found.coords.z },
            timestamp = found.timestamp,
            target    = found.target,
            amount    = found.amount,
        })
    else
        local r    = Config.DarknetHack.FirstTraceRadius
        local offX = (math.random() * 2 - 1) * r
        local offY = (math.random() * 2 - 1) * r
        cb({
            success      = true,
            deep         = false,
            attackId     = found.attackId,
            timestamp    = found.timestamp,
            approxCoords = {
                x = found.coords.x + offX,
                y = found.coords.y + offY,
            },
        })
    end
end)
