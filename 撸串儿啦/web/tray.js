'use strict';
// A v1.5 checkpoint just before the player would have had to tap the corn.
// Replay through the same upgrade path as a saved game, outside campaign storage.
const moves=[4,12,11,13,0,1,2,3,20,0,2,21,14,18,22,7,8,15,27,28,26,29,3,15,5,6,24];
module.exports={stage:6,moves,oldFeedLength:18,manualTrayLength:moves.length,oldGravityLength:moves.length,pendingTray:true};
