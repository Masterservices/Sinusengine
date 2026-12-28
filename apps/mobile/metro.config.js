const config = require("expo/metro-config").getDefaultConfig(__dirname);
config.resolver.assetExts.push("snf");
module.exports = config;
