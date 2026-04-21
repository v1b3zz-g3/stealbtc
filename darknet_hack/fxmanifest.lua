server_script '@sf_lib/src/include/server.lua'
client_script '@sf_lib/src/include/client.lua'
fx_version "cerulean"
game "gta5"
lua54 "yes"

name "darknet_hack"
description "Bitcoin Hacking App for cuchi_computer"
version "1.0.0"
author "darknet_hack"

shared_scripts {
    "config.lua"
}

client_scripts {
    "client.lua"
}

server_scripts {
    "@oxmysql/lib/MySQL.lua",
    "server.lua"
}

files {
    "nui/darknet_hack.css",
    "nui/darknet_hack.js"
}
