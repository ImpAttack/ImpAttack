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
T = {
 # digging a bush: a different rustle every time, and a twig that snaps when the bush is gone
 'bush': (-17, .5, [(LF, '/rustle' + n, .8, s) for n, s in (('09', .04), ('10', .02), ('15', .05), ('16', .05), ('18', .06), ('19', .17))]), 'bushgone': (-15.5, .8, [(LF, '/rustle' + n, .8, s) for n, s in (('02', 0), ('14', .1), ('20', .05))]), 'twig': (-20, .4, [(M, 'wood_cracking_01'), (M, 'wood_cracking_03', 1.15)]),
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
 'maw': (-17, 1.3, [(R, 'spell_fire_04'), (R, 'spell_fire_03')]), 'fireball': (-18, .9, [(R, 'spell_fire_05'), (R, 'spell_fire_06'), (R, 'spell_fire_01')]), 'hellfire': (-15, 1.9, [(K, 'Fire Spell Impact 2', .8)]),
 'geyser': (-17, 1.2, [(ST, 'Marker _3', .7), (ST, 'Marker _1', .75)]), 'plague': (-17.7, .8, [(R, 'creature_slime_01'), (W, 'slime_09'), (W, 'slime_13')]), 'tar': (-18, .8, [(W, 'slime_10', .8), (W, 'slime_04', .8)]),
 'hatch': (-17.5, .8, [(C1, 'eat_02'), (B, 'bfh1_breaking_03')]), 'spore': (-18.5, 1.2, [(K, 'Plant Spell Impact 2'), (K, 'Plant Spell Impact 3')]), 'web': (-19, .6, [(W, 'slime_11'), (W, 'slime_08'), (W, 'slime_05')]),
 'spider': (-18, .6, [(C2, 'bug_08', .85), (C2, 'bug_13', .8)]), 'venom': (-18, .5, [(V, 'bite-small.'), (V, 'bite-small2'), (V, 'bite-small3')]), 'spikeset': (-18.5, .5, [(M, 'metal_hit_01'), (M, 'metal_hit_04')]),
 'spikes': (-15, .9, [(B, 'rock_breaking_02'), (R, 'stones_03')]), 'chain': (-17.5, .9, [(R, 'chain_01'), (R, 'chain_02'), (R, 'chain_03')]), 'ballspin': (-17, 1.1, [(R, 'chain_03', .7), (R, 'chain_02', .6)]),
 'boomer': (-20, .4, [(SW, 'swish-7', .5), (SW, 'swish-9', .5)]), 'sword': (-18, .7, [(S, '__sword.1.'), (S, '__sword.2'), (S, '__sword.5'), (S, '__sword.6')]), 'spear': (-17.5, .6, [(K, 'knife_slice_'), (K, 'knife_slice2')]),
 'fang': (-16, .7, [(C2, 'attack_02', .8), (C2, 'attack_04', .8)]), 'thunder': (-14.5, 1.9, [(K, 'Lightning Spell Impact 3'), (K, 'Lightning Spell Impact 5')]), 'chainzap': (-16.5, 1.1, [(K, 'HeavyZap'), (K, 'Lightning Spell Impact 1')]),
 'zaplet': (-20.5, .4, [(K, 'ElectroZap'), (K, 'ElectroZap', 1.2)]), 'bm_lightning': (-15.9, 1.5, [(K, 'Lightning Spell Impact 2'), (K, 'Lightning Spell Impact 4')]), 'totem': (-17.5, .7, [(AV, 'totem_open')]), 'totemx': (-17.5, .7, [(AV, 'totem_close')]),
 'frost': (-14.5, 1.4, [(K, 'Ice Spell Impact 1'), (K, 'Ice Spell Impact 4')]), 'bm_frost': (-15.8, 1.3, [(K, 'Ice Spell Impact 2'), (K, 'Ice Spell Impact 3')]), 'lance': (-17.5, .8, [(K, 'Ice Spell Impact 5')]),
 'shatter': (-13.5, .7, [(IS, 'IceShatters__LedasLuzta33'), (IS, 'IceShatters__LedasLuzta4'), (IS, 'IceShatters__LedasLuzta5')]), 'blackice': (-16.6, 1.0, [('ice-spells', 'coldsnap'), ('ice-spells', 'ice.wav')]),
 'slip': (-21, .4, [(SW, 'swish-1.', .45), (SW, 'swish-4', .45)]), 'melt': (-20, .8, [(ST, 'Marker _5'), (ST, 'Marker _2')]), 'bm_poison': (-18.5, 1.0, [(ST, 'Marker _4', .7), (W, 'bubble_03')]),
 'cloud': (-18.8, 1.5, [(K, 'Wind Spell Impact 3')]), 'echo': (-18, 1.0, [(H, 'gong_02')]), 'blink': (-20, .6, [(E, 'teleport_1')]), 'tele': (-18.5, 1.2, [('teleport-spell', 'teleport.wav')]), 'warp': (-17, 1.8, [(MG, 'magical_3_1'), (MG, 'magical_1_0')]),
 'drill': (-18, .9, [('30-cc0-sfx-loops', 'saw')]), 'polarity': (-18.5, 1.1, [(E, 'powerdown')]), 'magnet': (-17.2, .8, [(K, 'EMP_01'), (K, 'EMP_02')]), 'spring': (-19.5, .7, [(H, 'spring_02'), (H, 'spring_07'), (H, 'spring_09')]),
 'mirror': (-18.5, 1.0, [(CU, 'Cure2')]), 'reflect': (-16.5, .8, [(H2, 'glass_05'), (H2, 'glass_06')]), 'decoy': (-20, .9, [(K, 'Retro Charge Magic 11')]), 'cloak': (-18, 1.4, [(K, 'Wind Spell Impact 2')]), 'sight': (-18, 2.2, [(GV, 'output _8_')]),
 'gaze': (-17, 1.0, [(K, 'Earth Spell Impact 2')]), 'drain': (-17, 1.6, [('energy-drain', 'PowerDrain')]), 'blood': (-16, .9, [(R, 'creature_die_01', 1.2)]), 'curse': (-15.5, 2.4, [(GV, 'output _12_')]), 'wail': (-12.5, 1.9, [('ghost', 'ghost.wav')]),
 'raise': (-16.5, 1.6, [(GM, 'wav__qubodup-GhostMoan05')]), 'rage': (-16.5, .8, [(C2, 'roar_04', 1.15), (C2, 'monster_12', 1.15)]), 'arms': (-15.5, 1.4, [(H, 'gong_01')]), 'greed': (-20, .7, [(R, 'item_coins_01'), (R, 'item_coins_02'), (R, 'item_coins_03')]),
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
 'bird': (-18, 1.1, [('vulture-imitation', 'vulture-1.wav')]), 'eagle': (-18, .8, [('vulture-imitation', 'vulture-1.wav', 1.35)]), 'caw': (-16.5, .7, [('crow', 'crow_0'), ('crow', 'crow_0', .9)]), 'birddie': (-17, .8, [('crow', 'crow_0', .75)]),
 'croc': (-17, 1.0, [('small-dino-raspy-calls', 'calls_0', .7)]), 'crochurt': (-16.5, .7, [(C1, 'grunt_03', .8)]), 'monkey': (-18, .6, [(C1, 'alien_02'), (C1, 'alien_03')]), 'monkeydie': (-17, .7, [(C1, 'scream_02', 1.2)]),
 'cat': (-16.5, 1.1, [('bear-growls', 'flac__bear_01'), ('bear-growls', 'flac__bear_02')]), 'catdie': (-16, .8, [(C1, 'monster_03')]), 'beasthurt': (-17, .6, [(R, 'creature_hurt_02'), (R, 'creature_hurt_01')]), 'beastdie': (-15.5, .8, [(C2, 'die_03')]), 'pigdie': (-16, .8, [(C1, 'monster_06', 1.3)]),
 'hiss': (-18.5, .7, [(C1, 'spit_01'), (C1, 'monster_02')]), 'spit': (-18, .6, [(C1, 'spit_02'), (C1, 'spit_03')]), 'click': (-18.5, .6, [('insect-sounds', 'insect1'), ('insect-sounds', 'insect5')]),
 'goblin': (-18, .8, [(G, 'goblin-4'), (G, 'goblin-9'), (G, 'goblin-12'), (G, 'goblin-3')]), 'goblinhurt': (-17.5, .4, [(G, 'goblin-2'), (G, 'goblin-5'), (G, 'goblin-6')]), 'goblindie': (-16.5, .6, [(G, 'goblin-15')]), 'ogre': (-15.5, .7, [(V, 'ogre2', .8), (V, 'ogre3', .8), (V, 'ogre4', .8)]),
 'tribe': (-17, .6, [(C1, 'troll_02'), (C1, 'troll_03')]), 'chomp': (-17.5, .6, [(C1, 'eat_01'), (C1, 'eat_04')]), 'plantdie': (-17, .8, [(R, 'creature_slime_02')]), 'mimic': (-15.5, .8, [(C1, 'roar_03'), (C2, 'attack_03', .7)]), 'boxopen': (-17, .4, [(H, 'wooded_box_open')]),
 'dart': (-20, .3, [(SW, 'swish-13', .5), (SW, 'swish-12', .5)]), 'thwump': (-14.5, .6, [(M, 'wood_slam_04', .7)]), 'hex': (-18, 1.0, [(R, 'spell_01', .9), (R, 'spell_02', .9)]), 'witchhurt': (-17, .5, [(C1, 'hurt_02'), (C1, 'hurt_01')]), 'wisp': (-20, 1.1, [(MG, 'magical_6_0'), (MG, 'magical_5_1')]),
 'wormroar': (-13, 1.4, [(R, 'creature_roar_02', .6)]),
 # now and then, from somewhere around you
 'a_owl': (-27, .9, [(BC, '__birdNight')]), 'a_crow': (-30, .7, [('crow', 'crow_0')]), 'a_frog': (-28, .5, [(BC, '__frog.'), ('mutant-frog', 'mutant_frog-1')]), 'a_bird': (-31, .8, [(BC, '__bird.'), (BC, '__bird2')]), 'a_vulture': (-31, 1.2, [('vulture-imitation', 'vulture-1.wav', .9)]),
 'a_rock': (-30, .9, [(B, 'rock_falling_02', .8), (B, 'rock_falling_05', .8), (B, 'rock_falling_09', .8)]), 'a_cicada': (-34, 5.0, [('swamp-environment-audio', 'cicada_2')]), 'a_gust': (-30, 2.0, [('short-wind-sound', 'short_wind')]), 'a_creak': (-31, .6, [(M, 'wood_squeak_01', .5), (M, 'metal_open_01', .6)]), 'a_leaf': (-31, .8, [(M, 'wood_cracking_01', .7)]),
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
def clip(n0, db, mx, q):
    x = dec(find(q[0], q[1])); sp = q[2] if len(q) > 2 else 1; st = q[3] if len(q) > 3 else 0; x = x[int(st * FS):]
    if sp != 1: n = int(len(x) / sp); x = np.interp(np.arange(n) * sp, np.arange(len(x)), x)
    a = np.abs(x); on = np.where(a > a.max() * .04)[0]; x = x[max(0, on[0] - 120):on[-1] + 1]
    if n0 != 'a_cicada':  # no slow build-up before the hit: start 60 ms before it is well audible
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
            im.paste(Image.fromarray(z).resize((tw, h - 14)), (i % c * w, i // c * h + 12)); d.text((i % c * w + 2, i // c * h), n + ' ' + q[1][-12:], fill='#ffd23f')
        im.save(sys.argv[2])
