"""Builds sounds/effects.pak(+.mp3.pak) and the land loops from CC0 sound packs.

  python -I tools/sounds/make.py <folder with the downloaded packs> [sheet.png]

Each pack sits in its own folder, named after its page (see sounds/CREDITS.md). Every clip is made mono, trimmed, faded and set to the loudness in its row:
the loudest 120 ms after K-weighting (ITU-R BS.1770), in dB. That number was measured from the sound the row replaces, or from its nearest neighbour in the game.
A .pak is: 4 bytes little-endian length of the JSON index, the index {name:[[offset,bytes],...]}, then the clips one after the other.
Needs numpy, scipy and imageio_ffmpeg."""
import sys, os, json, struct, subprocess, glob, tempfile
import numpy as np, imageio_ffmpeg
from scipy.signal import lfilter
from concurrent.futures import ThreadPoolExecutor
F = imageio_ffmpeg.get_ffmpeg_exe(); FS = 48000
SRC = sys.argv[1]; OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'sounds')
C1, C2, R, M, W, B, K, V, G = ('80-cc0-creature-sfx', '80-cc0-creture-sfx-2', '80-cc0-rpg-sfx', '100-cc0-metal-and-wood-sfx', '40-cc0-water-splash-slime-sfx',
    '75-cc0-breaking-falling-hit-sfx', '150-combat-sound-effects', 'rpg-sound-pack', 'goblins-sound-pack')
E, S, SW, CU, IS, H, H2, ST, MG = 'electricity-game-sound-pack', '20-sword-sound-effects-attacks-and-clashes', 'swishes-sound-pack', 'cure-magic', 'ice-breakingshattering', '100-cc0-sfx', '100-cc0-sfx-2', 'steam-release-sounds', 'magic-spell-sfx'
AV, WN, GM, GV, BC = '25-sounds-from-avalanche-minigame', 'chain-winch-sounds', 'ghost-monster-voice-moaning-growling', 'ghost-voice-pack', 'birdcricketfrog-and-mosquito-sounds'
# name: (loudness dB, longest seconds, [(pack, part of the file name[, speed[, start]]), ...])
LF, MB, MS, SH = '20-rustles-dry-leaves/rustle', 'monster-or-beast-sounds/Monsters or Beasts', 'mechanical-sounds', 'steam-whistle'
NSP_, SPK_ = 12, 1.45
T = {
 # weapon pass of 2026-12-27: a boulder that rolls (short pieces that overlap), a pebble in the eye, a pebble that dazes, sparks off somebody hit by lightning, one bat's wing beats
 'bldroll': (-17, 1.0, [('@roll', 0), ('@roll', 1), ('@roll', 2)]), 'eyehit': (-15.5, .45, [('@squish', 0), ('@squish', 1)]), 'stunhit': (-15.5, .8, [('+', [(1, 0, (K, 'punch_medium_002', .85)), (.75, .02, ('@dazed', 0))]), ('+', [(1, 0, (K, 'punch_medium_004', .85)), (.75, .02, ('@dazed', 1))])]),
 'sparkhit': (-16, .6, [('@sparks', 0), ('@sparks', 1), ('@sparks', 2)]), 'batflap': (-22, .3, [('@flap', 0), ('@flap', 1), ('@flap', 2), ('@flap', 3)]),
 # weapon notes of 2026-12-27, seventh list: the idol's head comes off and is kicked about, a squashed spider, a leech's gulp
 'idolbreak': (-15.5, 1.1, [('+', [(1, 0, (B, 'rock_breaking_03', .8)), (.8, .06, (B, 'rock_falling_04', .85)), (.6, .02, (K, 'punch_medium_002', .7))])]), 'idolkick': (-17.5, .45, [(B, 'rock_breaking_01', 1.25), (B, 'rock_breaking_02', 1.25)]),
 'spiderdie': (-16.5, .8, [('+', [(1, 0, (W, 'slime_13', 1.0)), (.8, .04, (C2, 'bug_08', .7))])]), 'leech': (-20, .5, [(W, 'slime_05', 1.15), (W, 'slime_08', 1.15)]),
 # weapon notes of 2026-12-26, second list
 'toss': (-19.5, .35, [(SW, 'swish-13', .42), (SW, 'swish-12', .4)]), 'magthrow': (-18.5, .5, [('+', [(1, 0, (SW, 'swish-11', .4)), (.5, .02, (M, 'metal_hit_04', 1.3))])]), 'magland': (-16, .7, [('+', [(1, 0, (M, 'metal_hit_01', .7)), (.9, 0, (B, 'metal_falling_03')), (.8, 0, (K, 'punch_heavy_001', .6))])]),
 'splat': (-15.5, .8, [('+', [(1, 0, (W, 'slime_13', .8)), (.8, .03, (W, 'splash_08', .7))]), ('+', [(1, 0, (W, 'slime_09', .8)), (.8, .03, (W, 'splash_04', .75))])]), 'websplat': (-18.5, .4, [(W, 'slime_05', 1.15), (W, 'slime_08', 1.1), (W, 'slime_11', 1.2)]),
 'glass': (-15.5, .9, [(B, 'glass_breaking_01'), (B, 'glass_breaking_03'), (B, 'glass_breaking_05')]), 'minion': (-17, 1.0, [('+', [(1, .12, (G, 'goblin-7', 1.25)), (.8, 0, (W, 'bubble_02', .8)), (.6, 0, (K, 'Retro Charge Magic 11', 1.3))]), ('+', [(1, .12, (G, 'goblin-10', 1.25)), (.8, 0, (W, 'bubble_01', .8)), (.6, 0, (K, 'Retro Charge Magic 11', 1.2))])]),
 'rumble': (-18, 1.3, [('@dig', 0), ('@dig', 1)]), 'fangup': (-15.5, .9, [('+', [(1, 0, (B, 'rock_breaking_01', .75)), (.8, .05, (C2, 'attack_02', .65, .3)), (.6, .02, (B, 'rock_falling_04', .8))])]), 'eggthrow': (-19, .45, [('+', [(1, 0, (SW, 'swish-5', .42)), (.7, .05, (W, 'bubble_03', 1.3))])]), 'eggland': (-16.5, .7, [('+', [(1, 0, (B, 'bfh1_breaking_03', 1.2)), (1, .03, (W, 'slime_13', .75))]), ('+', [(1, 0, (B, 'bfh1_breaking_01', 1.2)), (1, .03, (W, 'slime_10', .75))])]),
 'batcry': (-22, 1.1, [('@chirps', 0), ('@chirps', 1), ('@chirps', 2)]), 'ballwhoosh': (-16.5, 1.6, [('@whirl', 2)]), 'ballthud': (-14.5, .8, [('+', [(1, 0, (K, 'punch_heavy_003', .5)), (.7, 0, (M, 'metal_hit_01', .5)), (.6, .02, (B, 'rock_falling_05', .8))]), ('+', [(1, 0, (K, 'punch_heavy_001', .5)), (.7, 0, (M, 'metal_hit_04', .5)), (.6, .02, (B, 'rock_falling_02', .8))])]),
 'spikehit': (-15.5, .6, [('+', [(1, 0, (K, 'punch_medium_002', .75)), (.8, 0, (K, 'knife_slice2', .8))]), ('+', [(1, 0, (K, 'punch_medium_004', .75)), (.8, 0, (K, 'knife_slice_', .8))])]), 'boomhit': (-16, .5, [('+', [(1, 0, (B, 'wood_hit_01', .8)), (.8, 0, (K, 'punch_medium_000', .8))]), ('+', [(1, 0, (B, 'wood_hit_03', .8)), (.8, 0, (K, 'punch_medium_002', .8))])]),
 'fbhit': (-15.5, 1.0, [(K, 'Fire Spell Impact 5', 1.2, .2), (K, 'Fire Spell Impact 3', 1.25, .22)]), 'lancehit': (-15.5, .8, [('+', [(1, 0, (IS, 'IceShatters__LedasLuzta33', 1.15)), (.7, 0, (K, 'punch_medium_002', .8))]), ('+', [(1, 0, (IS, 'IceShatters__LedasLuzta5', 1.15)), (.7, 0, (K, 'punch_medium_004', .8))])]),
 'zaphit': (-16.5, .7, [(K, 'Lightning Spell Impact 1', 1.15, .42), (K, 'Lightning Spell Impact 1', 1.35, .42)]), 'chainhook': (-16, .8, [('+', [(1, 0, (R, 'chain_01', .85)), (.9, 0, (M, 'metal_hit_04', .7))]), ('+', [(1, 0, (R, 'chain_02', .85)), (.9, 0, (M, 'metal_hit_01', .7))])]),
 'lavabub': (-18.5, 1.3, [('+', [(1, 0, (W, 'bubble_01', .5)), (.8, .25, (W, 'bubble_02', .45)), (.5, 0, (R, 'spell_fire_04', .7))]), ('+', [(1, 0, (W, 'bubble_03', .5)), (.8, .3, (W, 'bubble_01', .42)), (.5, 0, (R, 'spell_fire_03', .7))])]), 'lavasplat': (-16.5, .7, [('+', [(1, 0, (W, 'slime_13', .6)), (.7, 0, (R, 'spell_fire_06', .8))]), ('+', [(1, 0, (W, 'slime_09', .6)), (.7, 0, (R, 'spell_fire_05', .8))])]),
 'freeze': (-17, .8, [('+', [(1, 0, (K, 'Ice Spell Impact 5', 1.15)), (.6, .02, (IS, 'IceShatters__LedasLuzta4', 1.3))])]), 'petrify': (-15.5, .9, [('+', [(1, 0, (B, 'rock_breaking_03', .75)), (.8, .04, (B, 'rock_falling_06', .7)), (.6, 0, (K, 'punch_heavy_004', .55))])]),
 'tarspray': (-17, .9, [('+', [(1, 0, (W, 'slime_10', .7)), (.8, .1, (W, 'slime_04', .65)), (.5, 0, (SW, 'swish-3', .35))])]), 'hamclank': (-15, .8, [('+', [(1, 0, (M, 'metal_hit_01', .8)), (.7, 0, (M, '/hammer_01', .7)), (.7, 0, (K, 'punch_heavy_002', .55))])]), 'iceslide': (-19, .75, [('@skid', 0), ('@skid', 1)]),
 # digging a bush: a different rustle every time, and a twig that snaps when the bush is gone
 'bush': (-17, .5, [(LF, '/rustle' + n, .8, s) for n, s in (('09', .04), ('10', .02), ('15', .05), ('16', .05), ('18', .06), ('19', .17))]), 'bushgone': (-15.5, .8, [(LF, '/rustle' + n, .8, s) for n, s in (('02', 0), ('14', .1), ('20', .05))]), 'twig': (-20, .4, [(M, 'wood_cracking_01'), (M, 'wood_cracking_03', 1.15)]),
 # a bomb that rolls into a bush: leaves give way and spring back; two bombs that knock together
 'bushbump': (-16.5, .55, [('+', [(1, 0, (LF, '/rustle' + n, .95, s)), (.45, 0, (K, 'punch_medium_00' + p, .6))]) for n, s, p in (('02', 0, '0'), ('14', .1, '2'), ('20', .05, '4'))]),
 'clack': (-16, .35, [('+', [(1, 0, (M, 'metal_hit_0' + n, .72)), (.6, 0, (B, 'rock_breaking_0' + p, 1.3))]) for n, p in (('1', '1'), ('4', '2'), ('1', '3'))]),
 # the bosses of the Lava Forge secrets
 'rjhurt': (-16.5, .9, [(MB, '/Beast Growl 1.', .85), (MB, '/Beast Growl.', .75)]), 'rjroar': (-13.5, 2.4, [(MB, '/Beast Growl 3', .85)]), 'rjdie': (-14, 2.4, [(MB, '/Beast Growl 2', .8)]),
 'chhurt': (-16.5, .6, [(MB, '/Yucky Beast 1'), (MB, '/Yucky Beast.')]), 'chroar': (-14, .9, [(MB, '/Yucky Beast 5', .85), (MB, '/Yucky Beast 4', .85)]), 'chdie': (-14.5, 1.6, [(MB, '/Dieing Beast', .85)]), 'crowd': (-19, 4.5, [('crowd-shoutingspeaking-ambience', '/crowd_shouting.', 1, 3), ('crowd-shoutingspeaking-ambience', '/crowd_shouting.', 1, 12)]),
 'gdwail': (-15.5, 1.3, [(MB, '/Spirit Shout', .9)]), 'whistle': (-16, 2.3, [(SH, '/steam_whistle')]), 'kettle': (-17, 2.0, [(SH, '/steamwhistle_0', 1.15)]), 'clank': (-16.5, .5, [(MS, '/clank1'), (MS, '/mechanical1', .9)]),
 # weapons
 # weapon fixes of 2026-12-26: a charge's thumping feet and the slam at its end, stalactites and a bone spear landing, a bomb going under
 'stomp': (-19.5, .32, [(K, 'punch_heavy_000', .62), (K, 'punch_heavy_001', .6), (K, 'punch_heavy_002', .62), (K, 'punch_heavy_004', .6)]), 'thud': (-14.5, .7, [(K, 'melee__Impact_01', .8), (K, 'melee__Impact_02', .8), (K, 'punch_heavy_003', .55)]),
 'stalhit': (-16, .8, [(B, 'rock_breaking_01'), (B, 'rock_breaking_03'), (B, 'rock_falling_05'), (B, 'rock_falling_07')]), 'bonehit': (-16, .5, [(K, 'punch_medium_000', .7), (K, 'punch_medium_002', .7), (K, 'punch_medium_004', .7)]),
 'bonestk': (-17, .5, [(B, 'wood_hit_01', .85), (B, 'wood_hit_03', .85)]), 'plunge': (-15.5, 1.2, [(W, 'splash_02', .7), (W, 'splash_04', .7), (W, 'splash_08', .7)]),
 'fire': (-15, 1.5, [(K, 'Fire Spell Impact 2'), (K, 'Fire Spell Impact 3')]), 'armageddon': (-14, 2.0, [(K, 'Fire Spell Impact 1')]), 'meteor': (-16, 1.5, [(K, 'Fire Spell Impact 5')]),
 'maw': (-17, 1.3, [(R, 'spell_fire_04'), (R, 'spell_fire_03')]), 'fireball': (-17, 1.1, [('+', [(1, 0, (R, 'spell_fire_01')), (.8, 0, (SW, 'swish-11', .42))]), ('+', [(1, 0, (R, 'spell_fire_05', .85)), (.8, 0, (SW, 'swish-3', .42))])]), 'hellfire': (-15, 1.9, [(K, 'Fire Spell Impact 2', .8)]),
 'geyser': (-17, 1.2, [(ST, 'Marker _3', .7), (ST, 'Marker _1', .75)]), 'plague': (-17.7, .8, [(R, 'creature_slime_01'), (W, 'slime_09'), (W, 'slime_13')]), 'tar': (-18, .8, [(W, 'slime_10', .8), (W, 'slime_04', .8)]),
 'hatch': (-17.5, .8, [(C1, 'eat_02'), (B, 'bfh1_breaking_03')]), 'spore': (-18, 1.15, [('@sprout', 0), ('@sprout', 1)]), 'web': (-19, .6, [(W, 'slime_11'), (W, 'slime_08'), (W, 'slime_05')]),
 'spider': (-18, .6, [(C2, 'bug_08', .85), (C2, 'bug_13', .8)]), 'venom': (-18, .5, [(V, 'bite-small.'), (V, 'bite-small2'), (V, 'bite-small3')]), 'spikeset': (-18.5, .5, [(M, 'metal_hit_01'), (M, 'metal_hit_04')]),
 'spikes': (-15, SPK_, [('+', [(1, i * .075, (B, 'rock_breaking_0%d' % (i % 3 + 1), .85 + .08 * (i * 5 % 4))) for i in range(NSP_)] + [(.7, i * .075, (B, 'rock_falling_0%d' % (i % 7 + 1), .9)) for i in range(0, NSP_, 2)])]), 'chain': (-17.5, .9, [(R, 'chain_01'), (R, 'chain_02'), (R, 'chain_03')]), 'ballspin': (-17, 1.1, [(R, 'chain_03', .7), (R, 'chain_02', .6)]),
 'boomer': (-19.5, .46, [('@whirl', 0), ('@whirl', 1)]), 'sword': (-18, .7, [(S, '__sword.1.'), (S, '__sword.2'), (S, '__sword.5'), (S, '__sword.6')]), 'spear': (-17.5, .6, [(K, 'knife_slice_'), (K, 'knife_slice2')]),
 'fang': (-16, .7, [(C2, 'attack_02', .8), (C2, 'attack_04', .8)]), 'thunder': (-14.5, 1.9, [(K, 'Lightning Spell Impact 3'), (K, 'Lightning Spell Impact 5')]), 'chainzap': (-16.5, 1.1, [(K, 'HeavyZap'), (K, 'Lightning Spell Impact 1')]),
 'zaplet': (-20.5, .4, [(K, 'ElectroZap'), (K, 'ElectroZap', 1.2)]), 'bm_lightning': (-15.9, 1.5, [(K, 'Lightning Spell Impact 2'), (K, 'Lightning Spell Impact 4')]), 'totem': (-17.5, .7, [(AV, 'totem_open')]), 'totemx': (-17.5, .7, [(AV, 'totem_close')]),
 'frost': (-14.5, 1.4, [(K, 'Ice Spell Impact 1'), (K, 'Ice Spell Impact 4')]), 'bm_frost': (-15.8, 1.3, [(K, 'Ice Spell Impact 2'), (K, 'Ice Spell Impact 3')]), 'lance': (-17.5, .8, [(K, 'Ice Spell Impact 5')]),
 'shatter': (-13.5, .7, [(IS, 'IceShatters__LedasLuzta33'), (IS, 'IceShatters__LedasLuzta4'), (IS, 'IceShatters__LedasLuzta5')]), 'blackice': (-16.6, 1.0, [('ice-spells', 'coldsnap'), ('ice-spells', 'ice.wav')]),
 'slip': (-21, .4, [(SW, 'swish-1.', .45), (SW, 'swish-4', .45)]), 'melt': (-20, .8, [(ST, 'Marker _5'), (ST, 'Marker _2')]), 'bm_poison': (-18.5, 1.0, [(ST, 'Marker _4', .7), (W, 'bubble_03')]),
 'cloud': (-18.8, 1.5, [(K, 'Wind Spell Impact 3')]), 'echo': (-18, 1.0, [(H, 'gong_02')]), 'blink': (-20, .6, [(E, 'teleport_1')]), 'tele': (-18.5, 1.2, [('teleport-spell', 'teleport.wav')]), 'warp': (-17, 1.8, [(MG, 'magical_3_1'), (MG, 'magical_1_0')]),
 'drill': (-17.5, 1.05, [('@drill', 0)]), 'polarity': (-18.5, 1.1, [(E, 'powerdown')]), 'magnet': (-17.2, .8, [(K, 'EMP_01'), (K, 'EMP_02')]), 'spring': (-19.5, .7, [(H, 'spring_02'), (H, 'spring_07'), (H, 'spring_09')]),
 'mirror': (-18.5, 1.0, [(CU, 'Cure2')]), 'reflect': (-16.5, .8, [(H2, 'glass_05'), (H2, 'glass_06')]), 'decoy': (-20, .9, [(K, 'Retro Charge Magic 11')]), 'cloak': (-18, 1.4, [(K, 'Wind Spell Impact 2')]), 'sight': (-18, 2.2, [(GV, 'output _8_')]),
 'gaze': (-17, 1.0, [(K, 'Earth Spell Impact 2')]), 'drain': (-17, 1.6, [('energy-drain', 'PowerDrain')]), 'blood': (-16, .9, [(R, 'creature_die_01', 1.2)]), 'curse': (-15.5, 2.4, [(GV, 'output _12_')]), 'wail': (-12.5, 1.9, [('ghost', 'ghost.wav')]),
 'raise': (-16.5, 1.6, [(GM, 'wav__qubodup-GhostMoan05')]), 'rage': (-16.5, .8, [(C2, 'roar_04', 1.15), (C2, 'monster_12', 1.15)]), 'arms': (-15.5, 1.75, [('@trumpet', 0), ('@trumpet', 1)]), 'greed': (-20, .7, [(R, 'item_coins_01'), (R, 'item_coins_02'), (R, 'item_coins_03')]),
 'whoosh': (-17.5, .35, [(SW, 'swish-3', .55), (SW, 'swish-5', .55), (SW, 'swish-11', .5)]), 'ward': (-17.5, 1.1, [(CU, 'Cure1'), (CU, 'Cure3')]), 'stoneskin': (-16.5, 1.0, [(K, 'Earth Spell Impact 4')]), 'armed': (-19, .4, [(R, 'lock_02'), (H2, 'lock_open_01')]),
 'swap': (-18, 1.0, [(V, 'battle__magic1')]), 'burrow': (-16, .9, [(B, 'rock_falling_03', .8), (R, 'stones_02', .8)]), 'unburrow': (-17.5, .8, [(B, 'rock_falling_01', .85), (R, 'stones_01', .85)]), 'slug': (-17.5, .5, [(W, 'slime_15'), (C2, 'slime_07')]),
 'stalactite': (-16, 1.2, [('cave-in', 'starninjas_0', 1, 1.2), (B, 'rock_falling_01')]), 'quake': (-13.5, 1.5, [(K, 'Earth Spell Impact 5'), (K, 'Earth Spell Impact 1')]), 'steel': (-17, .6, [(S, 'sword_clash.3'), (S, 'sword_clash.4'), (S, 'sword_clash.8')]),
 # things you pick up, press and open
 'pick': (-18, .7, [(R, 'item_gem_01'), (R, 'item_gem_04')]), 'key': (-17.5, .7, [(M, 'keys_05'), (M, 'keys_06')]), 'coin': (-17.5, 1.2, [(R, 'item_coins_04')]), 'chime': (-17, 1.3, [(CU, 'Cure5'), (CU, 'Cure8')]), 'tick': (-18, .3, [(H, 'switch_01'), (H, 'switch_02')]),
 'gong': (-13.5, 1.5, [(H, 'gong_01', .85)]), 'bell': (-15.5, 1.6, [(H, 'bell_01', .75), (H, 'bell_03', .75)]), 'gate': (-17, 1.7, [(WN, 'Marker _5'), (WN, 'Marker _7')]), 'lever': (-16.5, .5, [(M, 'metal_slam_01'), (M, 'metal_close_01')]),
 'talk': (-24, .2, [(H, 'plop_01'), (H, 'plop_02')]), 'splash': (-18, .9, [(W, 'splash_02'), (W, 'splash_04'), (W, 'splash_08')]), 'crate': (-18, .6, [(M, 'wood_hit_03'), (M, 'wood_slam_02')]), 'flame': (-18, .9, [('catching-fire', 'flame_0'), (R, 'spell_fire_06', .9)]),
 # voices: creatures, soldiers and bosses
 'roar': (-13.5, 1.2, [(C2, 'roar_05', .85), (C2, 'roar_06', .85), (R, 'creature_roar_03', .9)]), 'stoneroar': (-13.5, 1.6, [(R, 'creature_roar_02', .8), (C1, 'monster_07', .8)]),
 'manhurt': (-17.5, .6, [(C2, 'human_01'), (C2, 'human_02'), (C2, 'human_05')]), 'mandie': (-16, .8, [(C2, 'human_03'), (C2, 'human_06'), (C2, 'human_07')]), 'manwake': (-18, .6, [(C2, 'human_04'), (C2, 'human_08')]), 'swing': (-19, .35, [(SW, 'swish-2', .6), (SW, 'swish-6', .6), (SW, 'swish-8', .6)]), 'bigswing': (-16.5, .5, [(SW, 'swish-3', .38), (SW, 'swish-8', .38)]),
 'dogpain': (-17, .5, [(C1, 'barking_01'), (C1, 'barking_02')]), 'dogdie': (-16.5, .6, [(C2, 'die_01', .85)]), 'bughurt': (-18.5, .5, [(C1, 'bug_03'), (C2, 'bug_10'), (C2, 'bug_13')]), 'bugdie': (-17, .8, [(C2, 'die_04')]), 'bugbite': (-17.5, .5, [(V, 'bite-small.', .8), (V, 'bite-small3', .8)]),
 'rockhurt': (-17, .5, [(B, 'rock_falling_04', .8), (B, 'rock_falling_06', .8), (R, 'stones_04', .8)]), 'rockdie': (-14.5, 1.5, [('cave-in', 'starninjas_0', .9, 1.0)]), 'giant': (-15.5, .9, [(V, 'giant1', .9), (V, 'giant2', .9), (V, 'giant5', .9)]),
 'frog': (-18, .8, [('mutant-frog', 'mutant_frog-1'), ('mutant-frog', 'mutant_frog-2.wav')]), 'froghurt': (-17.5, .6, [('frog-croaks', 'croak_01_0'), ('frog-croaks', 'croak_04')]), 'frogdie': (-16.5, .8, [(C1, 'burp_02')]),
 'treehurt': (-17.5, .4, [(M, 'wood_cracking_02'), (M, 'wood_cracking_03'), (M, 'wood_cracking_04')]), 'treewake': (-17, .7, [(M, 'wood_squeak_01', .6), (M, 'wood_squeak_02', .6)]), 'treedie': (-15.5, .9, [(M, 'wood_breaking_02', .7), (M, 'wood_falling_06', .8)]), 'treeswing': (-16.5, .5, [(M, 'wood_slam_02', .8)]),
 'spirit': (-17.5, .9, [(V, 'shade3'), (V, 'shade5'), (V, 'shade10')]), 'spiritdie': (-16.5, 1.4, [(V, 'shade8'), (V, 'shade9')]), 'moan': (-18, 1.7, [(GM, 'wav__qubodup-GhostMoan05', 1.2), ('ghost-breath', 'ghostbreath')]), 'gust': (-17.5, 1.4, [(K, 'Wind Spell Impact 5'), (AV, 'Misc__gust')]),
 'vult': (-18, 1.3, [('@vulture', 0), ('@vulture', 1)]), 'vulthurt': (-17, .7, [('@vulture', 2), ('@vulture', 3)]), 'bird': (-18, 1.1, [('vulture-imitation', 'vulture-1.wav')]), 'eagle': (-18, 1.0, [('@eagle', 0), ('@eagle', 1)]), 'caw': (-16.5, .7, [('crow', 'crow_0'), ('crow', 'crow_0', .9)]), 'birddie': (-17, .8, [('crow', 'crow_0', .75)]),
 'croc': (-17, 1.0, [('small-dino-raspy-calls', 'calls_0', .7)]), 'crochurt': (-16.5, .7, [(C1, 'grunt_03', .8)]), 'monkey': (-18, .6, [(C1, 'alien_02'), (C1, 'alien_03')]), 'monkeydie': (-17, .7, [(C1, 'scream_02', 1.2)]),
 'cat': (-16.5, 1.1, [('bear-growls', 'flac__bear_01'), ('bear-growls', 'flac__bear_02')]), 'catdie': (-16, .8, [(C1, 'monster_03')]), 'beasthurt': (-17, .6, [(R, 'creature_hurt_02'), (R, 'creature_hurt_01')]), 'beastdie': (-15.5, .8, [(C2, 'die_03')]), 'pigdie': (-16, .8, [(C1, 'monster_06', 1.3)]),
 'hiss': (-18.5, .7, [(C1, 'spit_01'), (C1, 'monster_02')]), 'spit': (-18, .6, [(C1, 'spit_02'), (C1, 'spit_03')]), 'click': (-18.5, .6, [('insect-sounds', 'insect1'), ('insect-sounds', 'insect5')]),
 'goblin': (-18, .8, [(G, 'goblin-4'), (G, 'goblin-9'), (G, 'goblin-12'), (G, 'goblin-3')]), 'goblinhurt': (-17.5, .4, [(G, 'goblin-2'), (G, 'goblin-5'), (G, 'goblin-6')]), 'goblindie': (-16.5, .6, [(G, 'goblin-15')]), 'ogre': (-15.5, .7, [(V, 'ogre2', .8), (V, 'ogre3', .8), (V, 'ogre4', .8)]),
 'tribe': (-17, .6, [(C1, 'troll_02'), (C1, 'troll_03')]), 'chomp': (-17.5, .6, [(C1, 'eat_01'), (C1, 'eat_04')]), 'plantdie': (-17, .8, [(R, 'creature_slime_02')]), 'mimic': (-15.5, .8, [(C1, 'roar_03'), (C2, 'attack_03', .7)]), 'boxopen': (-17, .4, [(H, 'wooded_box_open')]),
 'dart': (-20, .3, [(SW, 'swish-13', .5), (SW, 'swish-12', .5)]), 'thwump': (-14.5, .6, [(M, 'wood_slam_04', .7)]), 'hex': (-18, 1.0, [(R, 'spell_01', .9), (R, 'spell_02', .9)]), 'witchhurt': (-17, .5, [(C1, 'hurt_02'), (C1, 'hurt_01')]), 'wisp': (-20, 1.1, [(MG, 'magical_6_0'), (MG, 'magical_5_1')]),
 'wormroar': (-13, 1.4, [(R, 'creature_roar_02', .6)]),
 # now and then, from somewhere around you
 'a_owl': (-27, .9, [(BC, '__birdNight')]), 'a_crow': (-30, .7, [('crow', 'crow_0')]), 'a_frog': (-28, .5, [(BC, '__frog.'), ('mutant-frog', 'mutant_frog-1')]), 'a_bird': (-31, .8, [(BC, '__bird.'), (BC, '__bird2')]), 'a_vulture': (-31, 1.4, [('@vulture', 0), ('@vulture', 1)]),
 'a_rock': (-30, .9, [(B, 'rock_falling_02', .8), (B, 'rock_falling_05', .8), (B, 'rock_falling_09', .8)]), 'a_cicada': (-34, 5.0, [('swamp-environment-audio', 'cicada_2')]), 'a_gust': (-30, 2.0, [('short-wind-sound', 'short_wind')]), 'a_hall': (-32, 3.0, [('@castle', 0), ('@castle', 1), ('@castle', 2)]), 'a_leaf': (-31, .8, [(M, 'wood_cracking_01', .7)]),
}
# land loops: (average loudness dB, seconds, start, source). The game overlaps the end of a loop with its start for 2 seconds, so no seam is heard
L = {'wind': (-36, 24, 2, ('wind1', 'wind3')), 'birds': (-37, 26, 1.5, ('ambient-bird-sounds', 'isaiah658_0')), 'crickets': (-38, 11, .2, ('crickets-ambient-noise-loopable', 'crickets_1')), 'drips': (-37, 18, .5, ('dripping-water-loop', 'atmo')),
     'swamp': (-37, 26, 2, ('swamp-environment-audio', '/swamp.ogg')), 'hall': (-39, 26, 4, ('loopable-dungeon-ambience', 'ambient_1_0')), 'leaves': (-37, 26, 3, ('forest-ambience', 'Ambience_0')),
     'water': (-30, 7, 0, (W, 'loop_water_02')), 'fire': (-28, 14, .3, ('fire-crackling', 'fire-1_0'))}
def find(pack, part):
    fs = [f.replace('\\', '/') for f in glob.glob(os.path.join(SRC, pack, '*')) if part in '/' + os.path.basename(f) and not f.endswith('.txt')]
    assert len(fs) == 1, (pack, part, [os.path.basename(f) for f in fs]); return fs[0]
def dec(p): return np.frombuffer(subprocess.run([F, '-v', 'quiet', '-i', p, '-ac', '1', '-ar', str(FS), '-f', 'f32le', '-'], capture_output=True).stdout, np.float32).astype(float)
def kw(x):
    f0, g, q = 1681.974450955533, 3.999843853973347, .7071752369554196; k = np.tan(np.pi * f0 / FS); vh = 10 ** (g / 20); vb = vh ** .4996667741545416; a = 1 + k / q + k * k
    x = lfilter([(vh + vb * k / q + k * k) / a, 2 * (k * k - vh) / a, (vh - vb * k / q + k * k) / a], [1, 2 * (k * k - 1) / a, (1 - k / q + k * k) / a], x)
    f0, q = 38.13547087602444, .5003270373238773; k = np.tan(np.pi * f0 / FS); a = 1 + k / q + k * k
    return lfilter([1, -2, 1], [1, 2 * (k * k - 1) / a, (1 - k / q + k * k) / a], x)
def loud(x):
    n = int(.12 * FS); y = np.concatenate([kw(x) ** 2, np.zeros(n)]); c = np.concatenate([[0], np.cumsum(y)]); return 10 * np.log10(((c[n:] - c[:-n]) / n).max() + 1e-12)
def limit(x, c=.89):  # soft knee, so a clip lifted to its loudness never clips
    a = np.abs(x); t = c * .7; return np.where(a > t, np.sign(x) * (t + (c - t) * np.tanh((a - t) / (c - t))), x)
# sounds no pack has: made here from tones and noise. (pack '@name', a number that picks the take)
def _n(n, s): return np.random.default_rng(s).standard_normal(n)
def _bp(x, lo, hi, o=2):
    from scipy.signal import butter, sosfilt; return sosfilt(butter(o, [lo, hi], 'bandpass', fs=FS, output='sos'), x)
def _env(n, at, tail): t = np.arange(n) / FS; return np.minimum(1, t / at) * np.minimum(1, np.maximum(0, n / FS - t) / tail)
def _brass(f, d, soft=0):  # one horn: many harmonics that open up with the breath, slightly late vibrato
    n = int(d * FS); t = np.arange(n) / FS; e = np.minimum(1, t / .035) * np.minimum(1, (d - t) / .07) * (1 + .35 * np.exp(-t / .06)); o = np.zeros(n)
    for dt, a in ((1, 1), (1.004, .7), (.9965, .7)):
        ph = 2 * np.pi * np.cumsum(f * dt * (1 - .03 * np.exp(-t / .018)) * (1 + .005 * np.sin(2 * np.pi * 5.6 * t) * np.clip((t - .25) * 4, 0, 1))) / FS
        for h in range(1, 19):
            if h * f < 11000: o += a * np.sin(h * ph) * (h ** -.55) * np.exp(-((h * f - 1300) / 2600) ** 2 * .9) * e ** (1 + h * .13)
    return o
def trumpet(v):
    s = [(0, .13, 392), (.15, .13, 523.25), (.30, .13, 659.25), (.45, .85, 783.99)] if v == 0 else [(0, .11, 523.25), (.13, .11, 523.25), (.26, .13, 523.25), (.42, .85, 783.99)]
    x = np.zeros(int(1.75 * FS))
    for t, d, f in s:
        for k, a in ((1, 1), (.749 if f > 700 else .794, .5)): y = _brass(f * k, d) * a; i = int(t * FS); x[i:i + len(y)] += y
    w = np.zeros(len(x))  # a little room behind it
    for d, a in ((.031, .3), (.047, .26), (.083, .2), (.127, .15), (.19, .1), (.27, .07)): i = int(d * FS); w[i:] += x[:-i] * a
    return x + w
def _clean(x, noise, lo, hi, k=1.6):  # a field recording without its background: takes off what the quiet part of the same recording sounds like
    from scipy.signal import stft, istft
    _, _, N = stft(_bp(noise, lo, hi), FS, nperseg=1024); _, _, X = stft(_bp(x, lo, hi), FS, nperseg=1024); m = np.sqrt((np.abs(N) ** 2).mean(1))[:, None]; a = np.abs(X); g = np.clip(1 - (k * m / (a + 1e-9)) ** 2, .02, 1)
    g = (g + np.roll(g, 1, 1) + np.roll(g, -1, 1)) / 3; return istft(X * g, FS, nperseg=1024)[1][:len(x)]
def _slow(x, r): return np.interp(np.arange(0, len(x) - 1, r), np.arange(len(x)), x)
def vulture(v):  # a real turkey vulture: a long hiss from the throat (0-1), with a deep croak under it when it dives or is hit (2-3)
    r = dec(find('turkey-vulture', 'Turkey_Vulture')); a, d = ((2.0, 1.25), (2.75, 1.2), (2.2, .7), (18.45, .5))[v]; x = _clean(r[int(a * FS):int((a + d) * FS)], r[int(14 * FS):int(18 * FS)], 420, 7000); x = _slow(x, .86); n = len(x); t = np.arange(n) / FS
    x = x / (np.abs(x).max() + 1e-9) * np.minimum(1, t / .05) * np.minimum(1, np.maximum(0, n / FS - t) / .3); c = _slow(dec(find('crow', 'crow_0')), (.5, .46, .52, .44)[v]); c = c / np.abs(c).max(); i = int((.12, .3, 0, 0)[v] * FS); m = min(len(c), n - i); x[i:i + m] += c[:m] * (.45, .4, .9, 1)[v] * _env(m, .01, .12)
    return x
def eagle(v):  # a bald eagle from the Yellowstone sound library, a little deeper
    x = dec(find('bald-eagle-yellowstone', 'Bald_Eagle')); return _slow(_bp(x, 900, 8000, 3), .84)[int((.35 + .9 * v) * FS):][:int(1.0 * FS)] * _env(FS, .02, .25)[:int(1.0 * FS)]
def chirps(v):  # a handful of bats, each squeak sweeps down fast
    r = np.random.default_rng(40 + v); x = np.zeros(int(1.1 * FS)); t0 = 0.
    while t0 < .95:
        f0, k = r.uniform(5200, 7600), int(r.integers(2, 5))
        for _ in range(k):
            d = r.uniform(.022, .045); n = int(d * FS); t = np.arange(n) / n; f = f0 * (1.25 - .62 * t ** .7) * r.uniform(.95, 1.05); ph = 2 * np.pi * np.cumsum(f) / FS; y = (np.sin(ph) + .35 * np.sin(ph * .5) + .2 * np.sin(2 * ph)) * np.sin(np.pi * t) ** .7 * r.uniform(.4, 1); i = int(t0 * FS); y = y[:max(0, len(x) - i)]; x[i:i + len(y)] += y; t0 += d + r.uniform(.012, .035)
        t0 += r.uniform(.03, .13)
    return x
def wings(v):  # leathery wing beats of a swarm that flies away
    r = np.random.default_rng(60 + v); T_ = 1.7; x = np.zeros(int(T_ * FS))
    for b in range(9):
        rate, ph, a = r.uniform(9, 13.5), r.uniform(0, 1), r.uniform(.5, 1); k = 0
        while (k + ph) / rate < T_ - .1:
            t0 = (k + ph) / rate + r.uniform(-.004, .004); n = int(.055 * FS); t = np.arange(n) / FS; lo = r.uniform(150, 260); y = _bp(_n(n, int(r.integers(1e9))), lo, lo * 5) * np.minimum(1, t / .009) * np.exp(-t / .016) * a * (1 - .75 * t0 / T_); i = max(0, int(t0 * FS)); y = y[:len(x) - i]; x[i:i + len(y)] += y; k += 1
    return x
def drill(v):  # a rock drill: a motor that runs up and a bit that hammers
    n = int(1.05 * FS); t = np.arange(n) / FS; f = 74 * (1 - .45 * np.exp(-t / .09)) * (1 + .02 * np.sin(2 * np.pi * 3.1 * t)); ph = np.cumsum(f) / FS; m = 2 * (ph % 1) - 1; m = _bp(m + .5 * (2 * (ph * 2.01 % 1) - 1), 90, 1500)
    hm = (np.cumsum(np.full(n, 31.)) / FS + .1 * np.sin(2 * np.pi * 2 * t)) % 1; k = np.exp(-hm * 9); g = _bp(_n(n, 5), 500, 3200) * k; wh = np.sin(2 * np.pi * np.cumsum(f * 9.2) / FS) * .1 + np.sin(2 * np.pi * np.cumsum(f * 13.7) / FS) * .06
    return (m / np.abs(m).max() * .8 * (.6 + .4 * k) + g / np.abs(g).max() * .9 + wh) * _env(n, .03, .2)
def whirl(v):  # a stick that turns round and round through the air: (turns a second, seconds, deep or high)
    r, d, lo, hi = ((8.8, .46, 420, 1500), (8.8, .46, 380, 1350), (2.7, 1.6, 130, 620))[v]; n = int(d * FS); t = np.arange(n) / FS; w = .5 + .5 * np.sin(2 * np.pi * r * t - 1.3); x = _bp(_n(n, 9 + v), lo, hi) * w ** 2 + .55 * _bp(_n(n, 19 + v), lo * .55, lo * 1.4) * w ** 3
    return x * _env(n, .03, .06 if v < 2 else .3)
def sprout(v):  # mushrooms that squeeze out of wet soil: soft rising pops
    r = np.random.default_rng(80 + v); x = np.zeros(int(1.15 * FS)); t0 = .0
    while t0 < .98:
        d = r.uniform(.05, .1); n = int(d * FS); t = np.arange(n) / n; f = r.uniform(170, 330) * (1 + r.uniform(1.0, 1.9) * t ** 1.6); y = np.sin(2 * np.pi * np.cumsum(f) / FS) * np.sin(np.pi * np.minimum(1, t * 1.05)) ** .6 * (1 - .4 * t) * r.uniform(.45, 1); y += .16 * _bp(_n(n, int(r.integers(1e9))), 500, 2200) * np.exp(-t * 7); i = int(t0 * FS); y = y[:len(x) - i]; x[i:i + len(y)] += y; t0 += r.uniform(.05, .13)
    return x
def dig(v):  # deep under the floor: a low roll with stones grinding in it
    n = int(1.3 * FS); t = np.arange(n) / FS; r = np.random.default_rng(99 + v); g = np.interp(t, np.linspace(0, 1.3, 16), r.uniform(.45, 1, 16)); x = _bp(_n(n, 71 + v), 38, 150) * 1.4 * g
    for _ in range(26): i = int(r.uniform(0, 1.2) * FS); m = int(r.uniform(.03, .08) * FS); m = min(m, n - i); x[i:i + m] += _bp(_n(m, int(r.integers(1e9))), 220, 1100) * np.exp(-np.arange(m) / FS / .018) * r.uniform(.15, .6)
    return x * _env(n, .12, .3)
def skid(v):  # feet that slide over ice
    n = int(.75 * FS); t = np.arange(n) / FS; a = _bp(_n(n, 31 + v), 1500, 5200); b = _bp(_n(n, 33 + v), 400, 900); f = 1750 - 700 * t; return (a * (.5 + .5 * np.sin(2 * np.pi * (17 - 9 * t) * t) ** 2) + b * .5 + .06 * np.sin(2 * np.pi * np.cumsum(f) / FS)) * np.minimum(1, t / .05) * np.exp(-t * 2.4)
def roll(v):  # a heavy boulder on a stone floor: deep rumble with a slow wobble, and grit crushed under it. Swells and fades so that pieces started every half second run into each other
    n = FS; t = np.arange(n) / FS; r = np.random.default_rng(130 + v); w = .75 + .25 * np.sin(2 * np.pi * 4 * t + v * 2); x = _bp(_n(n, 131 + v), 45, 170) * w + .35 * _bp(_n(n, 141 + v), 170, 480) * w ** 2; x /= np.abs(x).max()
    for _ in range(34): i = int(r.uniform(0, .95) * FS); m = min(int(r.uniform(.015, .05) * FS), n - i); y = _bp(_n(m, int(r.integers(1e9))), 300, 1700) * np.exp(-np.arange(m) / FS / .01); x[i:i + m] += y / (np.abs(y).max() + 1e-9) * r.uniform(.08, .3)
    return x * np.sin(np.pi * np.clip(t, 0, 1)) ** .5
def squish(v):  # something small and hard into something soft and wet
    n = int(.4 * FS); t = np.arange(n) / FS; r = np.random.default_rng(150 + v); x = _bp(_n(n, 151 + v), 250, 1100) * np.exp(-t / .03) * .8
    f = (420 + 90 * v) * np.exp(-t / .07) + 130; x += np.sin(2 * np.pi * np.cumsum(f) / FS) * np.exp(-t / .055) * 1.1
    for _ in range(9): i = int(r.uniform(.03, .24) * FS); m = min(int(r.uniform(.012, .03) * FS), n - i); u = np.arange(m) / m; g = r.uniform(500, 1100) * (1 + 1.1 * u); x[i:i + m] += np.sin(2 * np.pi * np.cumsum(g) / FS) * np.sin(np.pi * u) * r.uniform(.2, .6) * np.exp(-i / FS / .14)
    return x * _env(n, .002, .08)
def dazed(v):  # the ring in the ears after a knock on the head: a dull bell with a wobble
    n = int(.75 * FS); t = np.arange(n) / FS; f = (760, 690)[v]; w = 1 + .012 * np.sin(2 * np.pi * 9 * t); x = sum(a * np.sin(2 * np.pi * np.cumsum(f * k * w) / FS) * np.exp(-t / d) for k, a, d in ((1, 1, .24), (2.76, .45, .12), (5.4, .2, .05)))
    return x * _env(n, .002, .2)
def sparks(v):  # a short burst of crackling sparks
    n = int(.55 * FS); t = np.arange(n) / FS; r = np.random.default_rng(170 + v); x = _bp(_n(n, 171 + v), 1200, 7000) * np.exp(-t / .03) * .7; t0 = 0.
    while t0 < .45: i = int(t0 * FS); m = min(int(r.uniform(.003, .012) * FS), n - i); y = _bp(_n(max(m, 64), int(r.integers(1e9))), 1800, 9000)[:m] * np.exp(-np.arange(m) / FS / .002); x[i:i + m] += y / (np.abs(y).max() + 1e-9) * r.uniform(.3, 1) * np.exp(-t0 / .2); t0 += r.exponential(.012 + t0 * .06) + .002
    b = 2 * ((np.cumsum(np.full(n, 118.)) / FS) % 1) - 1; return x / np.abs(x).max() + .35 * _bp(b, 300, 3000) * np.exp(-t / .07)
def flap(v):  # one bat close by: three quick leathery beats
    n = int(.28 * FS); x = np.zeros(n); r = np.random.default_rng(190 + v)
    for k in range(3): i = int((k * .085 + r.uniform(0, .006)) * FS); m = min(int(.06 * FS), n - i); t = np.arange(m) / FS; lo = r.uniform(170, 260); x[i:i + m] += _bp(_n(m, int(r.integers(1e9))), lo, lo * 5) * np.minimum(1, t / .009) * np.exp(-t / .016) * (1, .8, .55)[k]
    return x
def castle(v):  # far away in a big stone building, with its echo: a heavy door falls shut, a draught goes through a hall, a chain settles
    d = np.random.default_rng(210 + v); n = int(1.9 * FS)
    if v == 0:
        t = np.arange(n) / FS; x = np.zeros(n)
        for at, a in ((.02, 1), (.21, .28)): u = np.maximum(0, t - at); x += (t >= at) * a * (np.sin(2 * np.pi * (58 * u + 2.6 * (1 - np.exp(-u / .03)))) * np.exp(-u / .13) + .6 * _bp(_n(n, 211), 90, 420) * np.exp(-u / .05))
    elif v == 1: n = int(2.6 * FS); t = np.arange(n) / FS; c = np.sin(np.pi * np.clip(t / 2.6, 0, 1)) ** 2; x = (_bp(_n(n, 212), 150, 420) * c + .8 * _bp(_n(n, 213), 380, 760) * c ** 3)
    else: x = dec(find(R, 'chain_01')); s = .7; x = np.interp(np.arange(int(len(x) / s)) * s, np.arange(len(x)), x); x = _bp(x, 220, 1100); x = x / np.abs(x).max()
    m = int(1.6 * FS); h = _bp(d.standard_normal(m), 110, 1500) * np.exp(-np.arange(m) / FS / .38); h /= np.sqrt((h ** 2).sum())
    from scipy.signal import fftconvolve; w = fftconvolve(x, h); w[:len(x)] += x * (.25 if v == 2 else .6); return _bp(w, 45, 2600)
def raw(q): return globals()[q[0][1:]](q[1]) if q[0][0] == '@' else dec(find(q[0], q[1]))
def part(q):
    x = raw(q); sp = q[2] if len(q) > 2 else 1; st = q[3] if len(q) > 3 else 0; x = x[int(st * FS):]
    if sp != 1: n = int(len(x) / sp); x = np.interp(np.arange(n) * sp, np.arange(len(x)), x)
    return x
def clip(n0, db, mx, q):
    if q[0] == '+':  # several clips laid over each other: ('+', [(share, later by seconds, clip), ...])
        L_ = [(g, int(w * FS), part(c)) for g, w, c in q[1]]; x = np.zeros(max(w + len(y) for _, w, y in L_))
        for g, w, y in L_: x[w:w + len(y)] += y / (np.sqrt((kw(y) ** 2).max()) + 1e-9) * g
    else: x = part(q)
    a = np.abs(x); on = np.where(a > a.max() * .04)[0]; x = x[max(0, on[0] - 120):on[-1] + 1]
    if n0 not in ('a_cicada', 'bldroll', 'a_hall'):  # no slow build-up before the hit: start 60 ms before it is well audible
        a = np.abs(x); h = np.where(a > a.max() * .15)[0][0] - int(.06 * FS)
        if h > .1 * FS: x = x[h:].copy(); x[:2400] *= np.linspace(0, 1, 2400)
    cut = len(x) > mx * FS; x = x[:int(mx * FS)].copy(); x -= x.mean()
    f = int((.18 * min(1, len(x) / FS) if cut else .03) * FS) + 2; x[-f:] *= np.linspace(1, 0, f) ** 1.5; x[:60] *= np.linspace(0, 1, 60)
    for _ in range(3): x = limit(x * 10 ** ((db - loud(x)) / 20))
    return x
def enc(x, kind, br):
    a = ['-c:a', 'libopus', '-b:a', br, '-f', 'ogg'] if kind == 'ogg' else ['-c:a', 'libmp3lame', '-b:a', '64k' if br != '40k' else '56k', '-ar', '44100', '-f', 'mp3']
    r = subprocess.run([F, '-v', 'error', '-f', 'f32le', '-ar', str(FS), '-ac', '1', '-i', 'pipe:0', '-map_metadata', '-1', '-fflags', '+bitexact', '-flags:a', '+bitexact'] + a + ['pipe:1'], input=x.astype(np.float32).tobytes(), capture_output=True)
    assert r.stdout, r.stderr; return r.stdout
if __name__ == '__main__':
    jobs = [(n, q) for n, (db, mx, cs) in T.items() for q in cs]
    with ThreadPoolExecutor(12) as ex:
        X = list(ex.map(lambda j: clip(j[0], T[j[0]][0], T[j[0]][1], j[1]), jobs))
        for j, x in zip(jobs, X):
            d = loud(x) - T[j[0]][0]
            if abs(d) > 1: print('off by %.1f dB' % d, j)
        for kind, nm in (('ogg', 'effects.pak'), ('mp3', 'effects-mp3.pak')):
            D = list(ex.map(lambda x: enc(x, kind, '48k'), X)); ix, o = {}, 0
            for (n, _), d in zip(jobs, D): ix.setdefault(n, []).append([o, len(d)]); o += len(d)
            h = json.dumps(ix, separators=(',', ':')).encode(); open(os.path.join(OUT, nm), 'wb').write(struct.pack('<I', len(h)) + h + b''.join(D)); print(nm, len(jobs), 'clips', o // 1024, 'KB')
        for n, (db, sec, st, q) in L.items():
            x = dec(find(*q))
            if n == 'fire':  # a short recording: laid end to end at slightly different speeds, with less rumble, so it does not repeat every 3 seconds
                x = x - lfilter([.02], [1, -.98], x); o, f = np.zeros(0), int(.5 * FS); r = np.linspace(0, 1, f)
                for sp in (1, .92, 1.08, .96, 1.04):
                    y = np.interp(np.arange(int(len(x) / sp) - 1) * sp, np.arange(len(x)), x); o = np.concatenate([o[:-f], o[-f:] * np.cos(r * np.pi / 2) + y[:f] * np.sin(r * np.pi / 2), y[f:]]) if len(o) else y
                x = o
            x = x[int(st * FS):int((st + sec) * FS)].copy(); x -= x.mean(); x = limit(x * 10 ** ((db - 10 * np.log10((kw(x) ** 2).mean())) / 20))
            for k in ('ogg', 'mp3'): open(os.path.join(OUT, n + '.' + k), 'wb').write(enc(x, k, '40k'))
            print(n, '%.1f s' % (len(x) / FS), 'peak %.2f' % np.abs(x).max())
    if len(sys.argv) > 2:
        from PIL import Image, ImageDraw
        w, h, c = 150, 78, 12; im = Image.new('RGB', (w * c, h * ((len(X) + c - 1) // c))); d = ImageDraw.Draw(im)
        for i, ((n, q), x) in enumerate(zip(jobs, X)):
            m = 1024; y = np.concatenate([x, np.zeros(m)]); s = np.abs(np.fft.rfft(np.lib.stride_tricks.sliding_window_view(y, m)[::512] * np.hanning(m), axis=1)); e = np.unique(np.geomspace(2, 480, 60).astype(int))
            z = 20 * np.log10(np.array([s[:, a:b].mean(1) for a, b in zip(e[:-1], e[1:])]) + 1e-5)[::-1]; z = np.clip((z + 45) * 4, 0, 255).astype(np.uint8); tw = max(2, int(min(1, len(x) / FS / 2) * (w - 4)))
            im.paste(Image.fromarray(z).resize((tw, h - 14)), (i % c * w, i // c * h + 12)); d.text((i % c * w + 2, i // c * h), n + ' ' + str(q[1])[-12:], fill='#ffd23f')
        im.save(sys.argv[2])
