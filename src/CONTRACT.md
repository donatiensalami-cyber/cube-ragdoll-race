# Cube Ragdoll Race — shared contract

Browser game, plain classic `<script>` files (NO ES modules), globals only.
Libraries (globals): `THREE` (three.js r128, vendor/three.min.js), `CANNON` (cannon.js 0.6.2,
vendor/cannon.min.js), `Peer` (PeerJS 1.5.4, vendor/peerjs.min.js).
Final build inlines everything into one `dist/cube-ragdoll-race.html` so it can be sent to a friend.

Load order in index.html: vendor/*.js, js/levels.js, js/net.js, js/rig.js, js/main.js

World conventions
- Units: metres. Y is up. Gravity (0,-20,0) (snappy feel). Physics step fixed 1/60.
- Courses START along **+Z** (pen at z≈0) and then wind with 90° turns (v6): use checkpoint/finish `yaw` for the direction of travel. Ground top surface around y=0 at the start.
- Player ragdoll: ~1.8 m tall, made of boxes; total mass ~ 30. It can jump ~1.4 m high and
  run ~7 m/s. It can dive forward. Gaps up to ~3.5 m are jumpable. Steps up to ~0.5 m climbable.
- Collision groups (cannon `collisionFilterGroup`): 1 = static/level, 2 = local player parts, 4 = remote player proxies.
  Level bodies: group 1, mask -1 (default is fine).

Materials: main.js creates `ctx.materials = { ground, ice, bouncy, player }` (CANNON.Material) and the
ContactMaterials between them. Levels just assign `body.material = ctx.materials.ice` etc.

---------------------------------------------------------------
## js/levels.js  (agent: MAPS)
Defines `window.Levels = [ levelDef, ... ]` (8 levels) and `window.Arenas.ring`.
ORDER: parc, chantier, docks, toits, rue (`size:'grande'`, 80-150 s for a human), laverie, parking, plage
(`size:'petite'`, 40-70 s).

levelDef = {
  id, name, description (one line, French), size: 'grande' | 'petite',
  bpm: number,                 // (v6) house tempo of the map: parc 126, chantier 128, docks 124, toits 130,
                               //      rue 132, laverie 130, parking 128, plage 124
  build(ctx) -> levelInstance
}
ctx = { THREE, CANNON, scene, world, materials, addBox, rng, ... } — levels use ONLY ctx.rng for randomness.
Every level body: collisionFilterGroup 1, mask -1. Kinematic obstacles are PURE functions of t (position = f(t),
velocity set consistently so riders are carried).

levelInstance = {
  spawn: {x, y, z, yaw},       // (v6) yaw: facing direction (0 = +Z, +PI/2 = +X); players spread by main.js
  checkpoints: [{x,y,z, w,h,d, yaw}],  // trigger boxes (centre + size, AXIS-ALIGNED world box); (v6) yaw = the
                               // direction of travel through it; respawn point = centre, respawn facing = yaw
  finish: {x,y,z, w,h,d, yaw}, // same, crossed along yaw
  killY,
  update(t, dt, _unused, env), // t = shared race clock. The 3rd argument (old coopState) is IGNORED (pass null).
  dispose(),                   // removes every mesh/body/texture/material it created (root group included)
  root,                        // THREE.Group holding all level meshes
  powerups: [{x,y,z}],
  coop: [],                    // (v6) ALWAYS EMPTY: no co-op devices, plates, levers or required passages
  forks: [{z0, z1, branches:[{x, w, name, bot, coop:false}], xf}],  // multipath hints (bots / minimap);
                               // x/z0/z1 are in the fork's segment frame; xf = {ox, oz, yaw} maps it to world
  route: [box],                // (v6, bot/minimap only) checkpoints + turn waypoints (`wp:true`) + finish, in order
  startGate: {x,y,z,w,h}, puzzleArea: {x,y,z,w,d},   // start pen (unchanged since v4, course starts along +Z)
  ladders: [{x, z, y0, y1, yaw, w}],                  // world coords, yaw = facing the wall
  enemies: [{type, x, y, z, leash}],                  // info only (dog, guard, gull, pigeon, goose, cat)
  hitEnemies(x, y, z, r, vx, vz, power) -> n          // punchable enemies (v5, unchanged)
  length, size, sun, bodies
}

env (passed to update) = {
  players: [{id, x, y, z, local}],
  hitLocal(vx, vy, vz, stun),  // enemies (v4)
  bpm, beat,                   // (v6) beat = t * bpm / 60 (beat 0 = GO)
  boostLocal(vx, vy, vz)       // (v6) adds velocity to the LOCAL player (main.js applies a 0.35 s cooldown)
}

### v6 notes (winding tracks, crazy vehicles, house rhythm, NO co-op)
- NO CO-OP AT ALL: every co-op device, optional shortcut, lever, plate and `required` passage was removed.
  Old spots are now solo fun: beat bridges, vehicles, boost pads, beat doors/shutters.
- Tracks snake: 90-degree turns (`Course.turn`: corner slab, outer walls, chevrons flashing on the beat, boost
  pad toward the exit), S-bends, and a spiral (parking). No straight longer than ~40 m without an event.
  Turn waypoints are in `route` (`wp:true`), never in `checkpoints`.
- Boost pads: levels test the local player box themselves and call `env.boostLocal` (0.7 s per-pad cooldown).
- Beat: obstacles snap on the beat (`fBeat` keyed motion over N beats: stomps, carts, shutters, doors, gusts,
  bridges, geysers, sprinklers, crane loads, barriers) and lights flash on the beat (chevrons, pads, neons).
  All beat motion is still a pure function of t (beat = t * bpm / 60).
- Vehicles / attractions (kinematic rides, `body._ride = true`, ping-pong with station dwell, pure f(t)):
  parc: tyrolienne (hook), petit train; chantier: catapultes, wagonnets (mine carts), crane ferry;
  docks: canon à mousses (player cannon), portique à conteneur (gantry container ride), swing bridge;
  toits: nacelles de laveur de vitres (cradles), trampolines over the alley, hung cradle ferry;
  rue: ride on the tram roof, grande échelle des pompiers (fire-engine basket over the wall), metro;
  laverie: tapis express (conveyors), toboggan à linge, turning drums; parking: caddies-fusées (rocket carts),
  auto-tamponneuses (bumper cars); plage: télécabine, toboggan final.
- Enemies, ladders, start pen, puzzleArea, killY, finish, dispose: unchanged. < ~450 meshes per level
  (currently 126-346).

### Older notes kept for reference
- v5 signature mechanics: parc water jets, chantier swinging crane loads, docks tide (tidal basins), toits
  wind gusts, rue rush-hour traffic, laverie drums + soap, parking barriers/backing cars, plage waves.
- Enemies (v4/v5): visual only (no bodies); chase the nearest player inside their leash; on contact call
  env.hitLocal(...) only for the local player, at most once per 1.8 s per enemy; ground enemies ignore players
  more than ~2.5 m above them; birds reach ~6 m. hitEnemies throws/stuns every enemy within r (+0.4)
  (vx, vz capped 12, plus up 3..7), stun 3 s, 2 hits (or power >= 2) -> it flees. Deterministic from arguments.

Visuals: chunky, colourful, low-poly boxes, readable. Clear start + finish (arch, flags).

---------------------------------------------------------------
## js/net.js  (agent: NETCODE)
Peer-to-peer over WebRTC with PeerJS cloud signalling (default PeerJS server). Star topology: host relays.
Defines `window.Net`:

  Net.host(playerInfo) -> Promise<roomCode>   // roomCode short & typeable e.g. 'K7Q3' (prefix peer id internally)
  Net.join(roomCode, playerInfo) -> Promise<void>   // resolves after host accepts and sends welcome
  Net.leave()
  Net.isHost : bool;  Net.id : string (my player id);  Net.roomCode
  Net.players : Map<id, {id, name, color, isHost}>   // includes self
  Net.on(evt, cb)   events:
     'players'  (playersMap)                 // roster changed (join/leave/rename)
     'msg'      (fromId, msgObject)          // reliable game messages (JSON-able)
     'state'    (fromId, stateObj)           // high-frequency player state (latest only)
     'disconnected' (reason)                 // lost host / failed
     'ping'     (ms)                          // optional rtt reports
  Net.send(msgObject)            // reliable broadcast to everyone else (host relays for clients)
  Net.sendTo(id, msgObject)      // reliable to one player (host relays)
  Net.sendState(stateObj)        // high-freq (~20 Hz) broadcast; may drop; host relays; stateObj is
                                 // { t:number, p: Array<number> } where p is a flat array of floats
                                 // (~11 parts × 7 = 77 floats). Quantise/compact as you like on the wire.
  Net.now() -> number            // shared clock in ms, = host's performance.now() estimate (NTP-style
                                 // offset estimation with periodic pings; smooth, monotonic). On host = local.
  Net.offline() -> void          // solo mode: Net works locally with no peers (host of a 1-player room
                                 // without touching the network).

playerInfo = { name, color (0xrrggbb number) }
Host-authoritative race messages are defined by main.js and just ride on Net.send; Net doesn't interpret them.
Must handle: host leaving (emit 'disconnected'), client leaving (roster update), late joiners (get roster),
max 8 players, PeerJS 'unavailable-id' collisions (retry new code), helpful errors (bad code -> reject).
Also `Net.setSignalServer(opts)` optional to point PeerJS at a custom server (used for local testing:
{host:'localhost', port:9000, path:'/', secure:false}).

---------------------------------------------------------------
## js/rig.js  (me / lead): `window.Rig = { createLocal(ctx, opts), createRemote(ctx, opts) }`
## js/main.js (me / lead): menus, lobby, camera, input, race flow, HUD, glue.
