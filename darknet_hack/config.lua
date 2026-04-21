Config = Config or {}

Config.DarknetHack = {
    RequiredItem      = "crypto_usb",      -- item name in QBCore items
    HackCooldown      = 300,               -- seconds between hacks per player
    StealPercentMin   = 0.05,              -- min 5% of target's crypto stolen
    StealPercentMax   = 0.20,              -- max 20% of target's crypto stolen
    MinTargetCrypto   = 0.01,             -- target must have at least this much crypto
    SecurityJob       = "security",        -- job name that can access trace panel
    HackDuration      = 8000,             -- progress bar duration in ms
    FirstTraceRadius  = 200.0,            -- approx location offset radius (meters)
    MaxLogsInMemory   = 100,              -- max attack logs kept in server memory
    NotifySecurity    = true,             -- alert security job players on each hack
}
