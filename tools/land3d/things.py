"""Small models of the things you use and collect (waypoints, districts, treasure, chests, fires, sandbox stations) for the turning camera.
   python things.py <work folder> [forge | scene | deco1 | deco2 | deco3 | gems]    (forge: the machines of the Lava Forge, land3d/forge.*, only loaded in that zone; scene: the houses, tents, doors, mine shafts and furniture of the campaign and its story scenes, land3d/scene.*)    a folder per downloaded model, as props.py wants them, with qem.exe and mesh.exe (tools/npc-baker/mesh.c) beside them
   Writes land3d/things.webp + things.bin and, for phones, things-s.*. Same layout as props.bin (see props.py), but 1 unit = 1 tile, the floor is y = 0 and nothing sways.
"""
import sys, os, json, struct, subprocess, numpy as np
import props as K
from PIL import Image
W, OUT = K.W, K.OUT
# name: where from ('glb' or 'kind number' of mesh.c), triangles, triangles on a phone, width of a downloaded model (its longest side is 1.9) or scale, turn, lean back, brightness, lift of the dark parts, closed skin (see props.py)
THINGS = dict(way=['glb', 900, 420, .50, 0, 0, 1.25, .95, 0], amu=['glb', 460, 240, .31, 0, .6, 1.25, .95, 0], bars=['glb', 260, 150, .31, 0, 0, 1.2, .95, 0], idol=['glb', 700, 340, .33, 0, 0, 1.25, .95, 0], pot=['glb', 600, 300, .31, 0, 0, 1.25, .9, 0],
    tchest=['glb', 800, 380, .40, 0, 0, 1.25, .9, 0], bag=['glb', 460, 240, .30, 0, 0, 1.25, .9, 0], braz=['glb', 900, 420, .45, 0, 0, 1.6, .75, 130], camp=['glb', 600, 280, .44, 0, 0, 1.3, .9, 0], torch=['glb', 260, 130, .27, 0, 0, 1.4, .8, 0],
    nest=['glb', 700, 330, .47, 0, 0, 1.3, .9, 90], wrack=['glb', 1100, 480, .52, 0, 0, 1.35, .85, 0], organ=['glb', 900, 420, .56, 0, 0, 1.4, .85, 0], anvil=['glb', 700, 330, .50, 0, 0, 1.4, .85, 0], mpool=['glb', 700, 330, .52, 0, 0, 1.0, 1, 0], lavap=['glb', 700, 330, .52, 0, 0, 1.2, .95, 0], stump=['glb', 260, 130, .40, 0, 0, 1.25, 1, 60],
    merc0=['mercpost 0', 1100, 520, .66, 0, 0, 1, 1, 0], merc1=['mercpost 1', 1100, 520, .66, 0, 0, 1, 1, 0], merc2=['mercpost 2', 1100, 520, .66, 0, 0, 1, 1, 0], rack=['sandbox 1', 1000, 460, .84, 0, 0, 1, 1, 0], table=['sandbox 2', 1000, 460, .84, 0, 0, 1, 1, 0], lever0=['sandbox 3', 360, 200, .84, 0, 0, 1, 1, 0], lever1=['sandbox 4', 360, 200, .84, 0, 0, 1, 1, 0])
FORGE = dict(lbraz=['glb', 1100, 460, .56, 0, 0, 1.3, .95, 0], mono=['glb', 1200, 480, .86, 0, 0, 1.5, .9, 0], furn=['glb', 1700, 640, 1.0, 0, 0, 1.55, .9, 0], valve=['glb', 1300, 520, .86, 0, 0, 1.3, .95, 0], mcart=['glb', 1200, 480, .60, 0, 0, .95, 1, 0], loco=['glb', 2400, 900, 1.55, 0, 0, 1.9, .85, 0],
    lpil=['glb', 700, 300, .80, 0, 0, 1.25, .95, 0], boil=['glb', 1200, 480, .78, 0, 0, 1.6, .9, 0], icage=['glb', 1500, 560, .76, 0, 0, 1.8, .85, 0], wboil=['glb', 1500, 560, .92, 0, 0, 1.25, .95, 0], ithr=['glb', 1800, 700, 1.1, 0, 0, 2.2, .85, 0], pipes=['glb', 1700, 640, .94, 0, 0, 1.25, .95, 0])
SCENE = dict(shaft=['glb', 2200, 900, 1, 0, 0, 1.35, .9, 0], arch=['glb', 760, 320, 1, 0, 0, 1.3, .9, 0], leaf=['glb', 260, 140, 1, 0, 0, 1.55, .85, 0], irondoor=['glb', 420, 200, 1, 0, 0, 1.9, .8, 0], cage=['glb', 700, 420, 1, 0, 0, 1.4, .9, 0], cageo=['glb', 560, 340, 1, 0, 0, 1.4, .9, 0], tent=['glb', 900, 380, 1, 0, 0, 1.25, .95, 0],
    house=['glb', 1700, 680, 1, 0, 0, 1.35, .9, 0], roof=['glb', 520, 220, 1, 0, 0, 1.15, .95, 0], stall=['glb', 1900, 760, 1, 0, 0, 1.3, .9, 0], cauldron=['glb', 900, 380, 1, 0, 0, 1.3, .9, 0], totem=['glb', 900, 380, 1, 0, 0, 1.15, .95, 0], throne=['glb', 1200, 480, 1, 0, 0, 1.25, .95, 0],
    pole=['glb', 240, 130, 1, 0, 0, .95, 1, 0], wban=['glb', 260, 150, 1, 0, 0, .95, 1, 0], gban=['glb', 260, 150, 1, 0, 0, .95, 1, 0], bench=['glb', 260, 140, 1, 0, 0, 1.2, .95, 0], table=['glb', 420, 200, 1, 0, 0, 1.35, .9, 0], barrel=['glb', 420, 220, 1, 0, 0, 1.25, .95, 0], crates=['glb', 700, 320, 1, 0, 0, 1.0, 1, 0], picks=['glb', 700, 320, 1, 0, 0, 1.15, .95, 0])
# what fills the levels (free models, folder 'Level scenery'): deco1 the Kingdom, its woods and swamp; deco2 the caves and castles; deco3 desert, mountains, jungle and the Lava Forge
DECO1 = dict(lamp=['glb', 420, 220, 1, 0, 0, 1.25, 0.92, 0], well=['glb', 1100, 460, 1, 0, 0, 1.25, 0.92, 0], grava=['glb', 500, 220, 1, 0, 0, 1.25, 0.92, 0], gravb=['glb', 500, 220, 1, 0, 0, 1.35, 0.92, 0], wagon=['glb', 1200, 500, 1, 0, 0, 1.25, 0.92, 0], cartb=['glb', 1200, 500, 1, 0, 0, 1.25, 0.92, 0], logs=['glb', 600, 280, 1, 0, 0, 1.25, 0.92, 0], mlog=['glb', 500, 220, 1, 0, 0, 1.3, 0.92, 0], snag=['glb', 560, 260, 1, 0, 0, 1.3, 0.92, 0], scare=['glb', 800, 360, 1, 0, 0, 1.25, 0.92, 0], mpil=['glb', 500, 220, 1, 0, 0, 1.3, 0.92, 0], marc=['glb', 900, 380, 1, 0, 0, 1.25, 0.92, 0], gmush=['glb', 700, 320, 1, 0, 0, 1.3, 0.92, 0])
DECO2 = dict(stal=['glb', 500, 220, 1, 0, 0, 1.4, 0.92, 0], cryp=['glb', 560, 260, 1, 0, 0, 1.2, 0.92, 0], cryt=['glb', 560, 260, 1, 0, 0, 1.2, 0.92, 0], gmush=['glb', 700, 320, 1, 0, 0, 1.3, 0.92, 0], bonep=['glb', 900, 380, 1, 0, 0, 1.3, 0.92, 0], bpil=['glb', 500, 220, 1, 0, 0, 1.3, 0.92, 0], coff=['glb', 500, 240, 1, 0, 0, 1.35, 0.92, 0], knst=['glb', 1000, 420, 1, 0, 0, 1.2, 0.92, 0], garg=['glb', 1000, 420, 1, 0, 0, 1.35, 0.92, 0], colm=['glb', 600, 260, 1, 0, 0, 1.15, 0.92, 0], book=['glb', 600, 280, 1, 0, 0, 1.4, 0.92, 0], cande=['glb', 700, 340, 1, 0, 0, 1.5, 0.92, 0])
DECO3 = dict(spire=['glb', 460, 200, 1, 0, 0, 1.2, 0.92, 0], obel=['glb', 360, 160, 1, 0, 0, 1.15, 0.92, 0], sphx=['glb', 900, 380, 1, 0, 0, 1.15, 0.92, 0], dskul=['glb', 800, 340, 1, 0, 0, 1.25, 0.92, 0], pots=['glb', 700, 320, 1, 0, 0, 1.2, 0.92, 0], icec=['glb', 560, 260, 1, 0, 0, 1.15, 0.92, 0], ispk=['glb', 560, 260, 1, 0, 0, 1.15, 0.92, 0], shead=['glb', 700, 320, 1, 0, 0, 1.2, 0.92, 0], ltow=['glb', 900, 380, 1, 0, 0, 1.4, 0.92, 0], lobe=['glb', 900, 380, 1, 0, 0, 1.4, 0.92, 0], stal=['glb', 500, 220, 1, 0, 0, 1.3, 0.92, 0], bonep=['glb', 900, 380, 1, 0, 0, 1.3, 0.92, 0], gmush=['glb', 700, 320, 1, 0, 0, 1.3, 0.92, 0], mpil=['glb', 500, 220, 1, 0, 0, 1.3, 0.92, 0], mlog=['glb', 500, 220, 1, 0, 0, 1.3, 0.92, 0])
# the gems of the lair levels and the altar they stand on (folder 'Gemstones')
GEMS = dict(altar=['glb', 900, 400, .62, 0, 0, 1.7, .85, 0], amethyst=['glb', 700, 320, .30, 0, 0, 1.25, .95, 0], ice=['glb', 700, 320, .30, 0, 0, 1.15, .95, 0], emerald=['glb', 700, 320, .30, 0, 0, 1.3, .92, 0], fire=['glb', 700, 320, .30, 0, 0, 1.6, .85, 0], ruby=['glb', 900, 400, .33, 0, 0, 1.35, .92, 0], ember=['glb', 800, 380, .36, 0, 0, 1.5, .85, 0], sapphire=['glb', 620, 320, .33, 0, 0, 1.5, .95, 0])
# the spring pad in three pieces (base, coil, top), so the coil can stretch; the crates of level 4, the boulders, slabs and fire mouths of 3-Secret, the powder kegs of the mine carts
# bmf bmp bml bmi bmn: the bombs (fire, poison, lightning, frost, napalm), made from the art of their icons
EXTRA = dict(bmf=['glb', 900, 420, .25, 0, 0, 1.15, .95, 0], bmp=['glb', 760, 360, .25, 0, 0, 1.15, .95, 0], bml=['glb', 900, 420, .25, 0, 0, 1.45, .9, 0], bmi=['glb', 900, 420, .25, 0, 0, 1.0, 1, 0], bmn=['glb', 900, 420, .25, 0, 0, 1.2, .95, 0],
    padb=['glb', 260, 130, .43, 0, 0, 1.55, .85, 0], padc=['glb', 620, 300, .43, 0, 0, 1.7, .85, 0], padt=['glb', 320, 150, .43, 0, 0, 1.55, .85, 0], crate=['glb', 700, 320, .43, 0, 0, .78, 1, 0], boulder=['glb', 620, 280, .46, 0, 0, .5, 1, 0], slab=['glb', 420, 200, .52, 0, 0, .42, 1, 0],
    medal=['glb', 1100, 460, .36, 0, 0, 1.2, .92, 0], keg=['glb', 620, 260, .39, 0, 0, .85, 1, 0], grub=['glb', 520, 240, .40, 0, 0, 1.15, .95, 0], zhand=['glb', 760, 340, .50, 0, 0, 2.0, .85, 0], pansy=['glb', 1000, 420, .52, 0, 0, 2.1, .85, 0],
    fboul=['glb', 1500, 640, .52, 0, 0, 1.1, .95, 0], fvial=['glb', 900, 400, .27, 0, 0, 1.35, .92, 0])  # fboul: the boulder you push, cracked open round a fossil; fvial: the vial of Foam Blast, its amber turned yellow
# 18-Secret, the Dragon Nursery: the sleeping dragon on her nest, the hatchlings, the egg, the cook's stove and pan
NURS = dict(egg=['glb', 700, 320, .40, 0, 0, 1.5, .85, 0], hatch=['glb', 1500, 560, .45, 0, 0, 1.35, .9, 0], stove=['glb', 1100, 460, .55, 0, 0, 1.7, .85, 0], dragon=['glb', 5200, 1900, 1.5, 0, 0, 1.3, .92, 0], pan=['glb', 420, 200, .42, 0, 0, 2.2, .8, 0])
# 23-Secret, the Rusty Forge: a piece of pipe (lies down), the boiler, the trip hammer (head down), cogs, the crane's magnet and its anvil
RUST = dict(pipe2=['glb', 420, 180, .53, 0, 1.5708, 1.5, .85, 0], boil2=['glb', 1400, 560, .85, 0, 0, 1.05, .9, 0], ham=['glb', 420, 200, .62, 0, 3.1416, 1.5, .85, 0], cog=['glb', 620, 260, .52, 0, 0, 1.3, .85, 0], cogf=['glb', 420, 180, .52, 0, 1.5708, 1.2, .85, 0], mag=['glb', 420, 200, .42, 0, 3.1416, 1.3, .85, 0], anvil2=['glb', 420, 200, 1.2, 0, 0, .95, 1, 0])
# 28-Secret, the Bramble Orchard: the straw hive, the scarecrow, a bee, the bramble, an apple, the cider barrel
ORCH = dict(hive=['glb', 700, 320, .62, 0, 0, 1.25, .92, 0], scare=['glb', 1100, 460, .98, 0, 0, 1.3, .92, 0], bee=['glb', 420, 220, .36, 0, 0, 1.3, .92, 0], bram=['glb', 760, 340, .52, 0, 0, 1.35, .92, 0], apple=['glb', 420, 200, .42, 0, 0, 1.15, .95, 0], barrel=['glb', 420, 220, .48, 0, 0, 1.25, .95, 0], garnet=['glb', 900, 400, .33, 0, 0, 1.7, .9, 0])
# 33-Secret, the Deep Quarry: the gilded mirror, the orb on its pillar, a rock pile, a slab, a crystal shard, the topaz
QUAR = dict(mirror=['glb', 1100, 480, .70, 0, 0, 1.3, .92, 0], orbp=['glb', 900, 420, .82, 0, 0, 1.4, .92, 0], rockp=['glb', 620, 300, .57, 0, 0, 1.05, .92, 0], slab=['glb', 300, 160, .53, 0, 0, 1.5, .92, 0], shard=['glb', 420, 220, .2, 0, 0, 1.4, .92, 0], topaz=['glb', 900, 400, .33, 0, 0, 1.8, .95, 0])
# 38-Secret, the Thunder Tor: the bronze rooster, the thunder orb, the mill, a pillar of ice, the aquamarine
STOR = dict(vane=['glb', 1100, 460, .80, 0, 0, 1.4, .92, 0], orb=['glb', 1300, 520, .46, 0, 0, 1.25, .92, 0], mill=['glb', 4200, 1600, 2.3, 0, 0, 1.2, .95, 0], icec=['glb', 620, 280, .62, 0, 0, 1.15, .95, 0], aqua=['glb', 900, 400, .33, 0, 0, 1.4, .95, 0])
# 43-Secret, the Plague Bog: the bubble plant, puffball, leech, basket of toad eggs, the kettle and what goes in it, the emerald
BOGG = dict(bub=['glb', 1200, 480, .48, 0, 0, 1.3, .92, 0], puff=['glb', 420, 220, .40, 0, 0, 1.3, .95, 0], leech=['glb', 700, 320, .44, 0, 0, 1.3, .9, 0], basket=['glb', 1100, 460, .42, 0, 0, 1.1, .95, 0], kettle=['glb', 1100, 460, .92, 0, 0, 1.5, .88, 0],
    eye=['glb', 420, 200, .30, 0, 0, 1.1, 1, 0], mand=['glb', 900, 400, .42, 0, 0, 1.4, .92, 0], snail=['glb', 700, 320, .38, 0, 0, 1.3, .92, 0], mush=['glb', 420, 200, .38, 0, 0, 1.2, .95, 0], eel=['glb', 700, 320, .40, 0, 0, 1.35, .92, 0], emerald=['glb', 900, 400, .33, 0, 0, 1.3, .92, 0])
# 48-Secret, the Ember Forge: the sluice post, the sword mould, the hearth, the coal heap, the crucible, an anvil
OASI = dict(sprng=['glb', 900, 400, .34, 0, 0, 1.4, .95, 0], turt=['glb', 1500, 600, .62, 0, 0, 1.3, .92, 0], goos=['glb', 1300, 520, .5, 0, 0, 1.15, .95, 0], frogf=['glb', 2600, 900, 1.5, 0, 0, 1.25, .92, 0], wjug=['glb', 1200, 480, .8, 0, 0, 1.2, .92, 0], eelm=['glb', 1100, 460, .6, 0, 0, 1.3, .92, 0])
JUNT = dict(jadeg=['glb', 900, 400, .34, 0, 0, 1.4, .95, 0], jagh=['glb', 2600, 900, 1.2, 0, 0, 1.25, .92, 0], gmask=['glb', 1800, 640, .8, 0, 0, 1.25, .92, 0], jdrum=['glb', 1200, 480, 1.1, 0, 0, 1.25, .92, 0], gtot=['glb', 2200, 800, .95, 0, -.5, 1.25, .92, 0], sball=['glb', 1500, 600, .8, 0, 0, 1.3, .95, 0])  # 73-Secret: jade, the stone jaguars, masks, drums, totem heads and the golden ball
PYRA = dict(sunst=['glb', 900, 400, .34, 0, 0, 1.8, .95, 0], coffa=['glb', 1200, 500, 1.0, 0, 1.5708, 1.5, .92, 0], coffb=['glb', 1200, 500, 1.0, 0, 1.5708, 1.5, .92, 0], coffg=['glb', 1200, 500, 1.0, 0, 1.5708, 1.5, .92, 0], sphnx=['glb', 2600, 900, 1.5, 0, 0, 1.5, .92, 0], obels=['glb', 900, 380, 1.0, 0, 0, 1.2, .92, 0], canop=['glb', 1100, 460, .62, 0, 0, 1.2, .92, 0], sund=['glb', 1100, 460, .5, 0, 0, 1.2, .95, 0], btlg=['glb', 420, 160, .42, 0, 0, 1.0, .95, 0])
SUMM = dict(ice=['glb', 900, 400, .36, 0, 0, 1.8, .95, 0], vent=['glb', 1500, 600, .62, 0, 0, 1.35, .9, 0], fwood=['glb', 1100, 460, .52, 0, 0, 1.35, .92, 0], icem=['glb', 1300, 560, .95, 0, 0, 1.45, .95, 0], beacon=['glb', 1900, 750, .95, 0, 0, 1.3, .92, 0], snowb=['glb', 800, 380, .60, 0, 0, 1.2, 1, 0])
RATV = dict(sluice=['glb', 1100, 460, .60, 0, 0, 1.35, .9, 0], topaz=['glb', 900, 400, .33, 0, 0, 1.8, .95, 0], tchest=['glb', 1100, 450, .56, 0, 0, 1.3, .9, 0], bag=['glb', 460, 240, .42, 0, 0, 1.25, .9, 0], cheese=['glb', 500, 260, .34, 0, 0, 1.35, 1, 0], rattrap=['glb', 1700, 700, 1.15, 0, 0, 1.4, .9, 0], scales=['glb', 1700, 700, .92, 0, 0, 1.35, .88, 0])
EMBF = dict(sluice=['glb', 1100, 460, .60, 0, 0, 1.35, .9, 0], mould=['glb', 900, 400, .50, 0, 0, 1.35, .9, 0], hearth=['glb', 2200, 900, .80, 0, 0, 1.3, .92, 0], coal=['glb', 800, 360, .62, 0, 0, .42, 1, 0], kettle=['glb', 1100, 460, .80, 0, 0, 1.3, .88, 0], anvil2=['glb', 700, 320, .95, 0, 0, 2.1, .88, 0])
# Imp Camp: the gates, the Fortune Wheel in two pieces (it turns), the stalls and what stands round them, the crystals of the cave
# (a phone tile holds about 380 triangles; the picture has 8 x 8 places, more than 64 make every place smaller)
CAMP = dict(wheeld=['glb', 1900, 720, 1.05, 0, 0, 1.2, .95, 0], wheels=['glb', 420, 200, 1.05, 0, 0, 2.0, .85, 0], anvil=['glb', 900, 370, .62, 0, 0, 1.4, .88, 0], forge1=['glb', 8000, 3600, 1.3, 0, 0, 1.25, .95, 0], tent=['glb', 900, 370, 1.25, 0, 0, 1.25, .92, 0],
    shaft=['glb', 2600, 900, 1.35, 0, 0, 1.35, .9, 0], wrack=['glb', 1300, 370, .78, 0, 0, 1.35, .88, 0], scare=['glb', 1000, 370, .80, 0, 0, 1.35, .92, 0], mirror=['glb', 1100, 370, .85, 0, 0, 1.3, .92, 0], orbp=['glb', 800, 360, .72, 0, 0, 1.4, .92, 0], keg=['glb', 520, 240, .39, 0, 0, .9, 1, 0],
    bench=['glb', 260, 140, .62, 0, 0, 0.95, .95, 0], barrel=['glb', 420, 220, .36, 0, 0, 1.05, .92, 0],
    stairs=['glb', 1600, 370, 1.75, 0, 0, 1.7, .88, 0], board=['glb', 1500, 480, .95, 0, 0, 1.35, .92, 0], lskel=['glb', 1600, 370, .72, 0, 0, 1.45, .9, 0], sskel=['glb', 1600, 370, .45, 0, 0, 1.45, .9, 0], tchest=['glb', 900, 370, .46, 0, 0, 1.3, .9, 0],
    igate=['glb', 6500, 2200, 1.4, 0, 0, 1.4, .9, 0], hermit=['glb', 4500, 1700, 1.2, 0, 0, 1.3, .92, 0], crypt=['glb', 9000, 3000, 1.35, 0, 0, .95, 1, 0],
    crates=['glb', 800, 370, .62, 0, 0, 0.95, .92, 0], lamp=['glb', 420, 220, .78, 0, 0, 1, .92, 0], logs=['glb', 600, 280, .55, 0, 0, 0.95, .92, 0], cartb=['glb', 1100, 370, .72, 0, 0, 1, .92, 0], pots=['glb', 700, 320, .5, 0, 0, 1.2, .92, 0], picks=['glb', 600, 300, .6, 0, 0, 1.1, .92, 0], table=['glb', 600, 300, .6, 0, 0, 0.95, .92, 0])  # the way out, the bulletin board, the dead at Battle Ground, the chests at Treasure Hunt
BIG = dict(forge1=4, crypt=4, igate=3, hermit=3, shaft=2, stairs=2, wheeld=2, board=2)  # models that get more places of the picture (squared)
FROM = dict(jadeg='sapphire', sball='boulder', sprng='sapphire', turt='turtle', goos='goose', eelm='eel', sunst='topaz', coffg='coffa', snowb='boulder', coal='ember', wheeld='wheel', wheels='wheel', kettle='cauldron', cogf='cog', padb='pad', padc='pad', padt='pad', medal='medallion', cageo='cage', wban='banner', gban='banner', pole='banner', roof='house', arch='door', leaf='door', fvial='vial')  # a part of another model
LEAF = lambda c: (abs(c[:, 0]) < .349) & (abs(c[:, 2]) < .085) & (c[:, 1] < .45 + .205 * np.sqrt(np.clip(1 - (c[:, 0] / .35) ** 2, 0, 1)))
CLOTH = lambda c: (c[:, 0] < .195) & (c[:, 1] > -.5)
def ROOF(c): h = c[:, 1] + 1.05 * abs(c[:, 0] + .11); return (h > .77) & ~((h > .87) & (abs(c[:, 2] + .12) < .115) & (c[:, 0] > -.06))
def pale(t): l = t.reshape(-1, 3).astype(np.float32) @ [.45, .4, .15]; return np.clip(l * 1.7, 0, 235).astype(np.uint8)[:, None].repeat(3, 1)
def grey(t):  # the red cloth turned white, so the game can give it any colour
    t = t.reshape(-1, 3).astype(np.float32); r, g, b = t.T; m = np.clip((r - 2.2 * g) / 40, 0, 1)[:, None]; return (t * (1 - m) + np.clip(r, 0, 255)[:, None] * [.9, .9, .9] * m).astype(np.uint8)
def yellow(t):  # amber turned into a bright yellow, dark wood and string stay
    t = t.reshape(-1, 3).astype(np.float32); r, g, b = t.T; m = (np.clip((r - b - 45) / 50, 0, 1) * np.clip((r - 95) / 50, 0, 1))[:, None]; l = np.clip(r * 1.18, 0, 255)[:, None]; return (t * (1 - m) + l * [1, .82, .16] * m).astype(np.uint8)
RECOL = dict(gban=grey, roof=pale, fvial=yellow)
DISC = lambda c: (np.hypot(c[:, 0], c[:, 1] - .105) < .795) & (abs(c[:, 2]) < .37)
CUT = dict(wheeld=DISC, wheels=lambda c: ~DISC(c), padb=lambda c: c[:, 1] < -.70, padc=lambda c: (c[:, 1] >= -.70) & (c[:, 1] < .68), padt=lambda c: c[:, 1] >= .68, medal=lambda c: c[:, 1] > -9, dragon=lambda c: c[:, 1] > -.79, anvil2=lambda c: (c[:, 1] > .1) & (abs(c[:, 0]) < .47) & (abs(c[:, 2]) < .17), cageo=lambda c: ~((c[:, 2] > .45) & (abs(c[:, 0]) < .62) & (c[:, 1] > -.72) & (c[:, 1] < .74)), wban=CLOTH, gban=CLOTH, pole=lambda c: ~CLOTH(c), house=lambda c: ~ROOF(c), roof=ROOF, leaf=LEAF, arch=lambda c: ~LEAF(c))  # the middles of the triangles that stay: the cage without its front bars, the cloth without its post, the stone arch and the leaf that swings in it
SET = 'things'
if len(sys.argv) > 2 and sys.argv[2] == 'forge': THINGS, SET = FORGE, 'forge'; K.TINT['furn0'] = K.TINT['furn1'] = [1.15, .82, .66]
if len(sys.argv) > 2 and sys.argv[2] == 'scene': THINGS, SET = SCENE, 'scene'; K.SPECK = dict(crates=16, table=16, cage=16, cageo=16); K.TINT['totem0'] = K.TINT['totem1'] = [.95, .82, .62]
if len(sys.argv) > 2 and sys.argv[2] == 'gems': THINGS, SET = GEMS, 'gems'
if len(sys.argv) > 2 and sys.argv[2] == 'extra': THINGS, SET = EXTRA, 'extra'; K.TINT['zhand0'] = K.TINT['zhand1'] = [.72, 1.0, .62]  # the dead gardener's hand is as green as he is
if len(sys.argv) > 2 and sys.argv[2] in ('nurs', 'rust', 'orch', 'quar', 'stor', 'bogg', 'embf', 'ratv', 'summ', 'pyra', 'oasi', 'junt', 'camp'): SET = sys.argv[2]; THINGS = dict(nurs=NURS, rust=RUST, orch=ORCH, quar=QUAR, stor=STOR, bogg=BOGG, embf=EMBF, ratv=RATV, summ=SUMM, pyra=PYRA, oasi=OASI, junt=JUNT, camp=CAMP)[SET]; K.SPECK = dict(crates=16, table=16) if SET == 'camp' else {}; K.TINT['snowb0'] = K.TINT['snowb1'] = [2.1, 2.3, 2.6]; K.TINT['coffg0'] = K.TINT['coffg1'] = [1.7, 1.25, .45]; K.TINT['jadeg0'] = K.TINT['jadeg1'] = [.55, 1.7, .75]; K.TINT['sball0'] = K.TINT['sball1'] = [2.6, 1.75, .45]; K.TINT['sprng0'] = K.TINT['sprng1'] = [.55, 1.25, 1.35]; K.TINT['sunst0'] = K.TINT['sunst1'] = [1.5, 1.0, .55]; K.TINT['crypt0'] = K.TINT['crypt1'] = [.80, .92, 1.15]; K.TINT['basket0'] = K.TINT['basket1'] = [.62, 1.0, .55]  # toad eggs are green
if len(sys.argv) > 2 and sys.argv[2].startswith('deco'): THINGS, SET = {'deco1': DECO1, 'deco2': DECO2, 'deco3': DECO3}[sys.argv[2]], sys.argv[2]
STRIPS = ['#b8c4d0 #ffffff', '#5a3a1e #a87844', '#3c6a24 #8cc04a']  # crystal (tinted in the game), wood, leaf
K.TINT['mpool0'] = K.TINT['mpool1'] = [.8, .62, .86]  # a quieter blue
def code(name, kind, f):
    D = os.path.join(W, name); os.makedirs(D, exist_ok=True); os.chdir(D); E = dict(os.environ, PSTC=f); M = os.path.join(W, 'mesh.exe'); run = lambda *a: subprocess.run([M, *map(str, a)], check=True, capture_output=True, env=E); run('solid', kind, 0, .008, 'w_pos0.bin', 'w_idx0.bin', 'w_meta.txt')
    P = np.fromfile('w_pos0.bin', np.float32).reshape(-1, 3); F = np.fromfile('w_idx0.bin', np.int32).reshape(-1, 3); r = np.random.default_rng(3); a, b, c = P[F[:, 0]], P[F[:, 1]], P[F[:, 2]]; ar = np.linalg.norm(np.cross(b - a, c - a), axis=1); k = r.choice(len(F), 350000, p=ar / ar.sum()); u, v = r.random((2, len(k), 1)); g = u + v > 1; u = np.where(g, 1 - u, u); v = np.where(g, 1 - v, v); q = (a[k] + u * (b[k] - a[k]) + v * (c[k] - a[k])).astype(np.float32); q.tofile('q.bin'); run('shade', kind, 0, 'q.bin', 's.bin')
    b = open('s.bin', 'rb').read(); n, w = struct.unpack_from('<2i', b); Q = np.frombuffer(b, '<f4', n * w, 8).reshape(n, w); co = 255 * np.clip(Q[:, 3:6] * 1.3, 0, 1) ** (1 / 2.2); return q, Q[:, :3].copy(), co.astype(np.float32)
def kit(name):
    T = []; n = len(STRIPS)
    def tri(p, k, v): T.append((p, [((k + .5) / n, x) for x in v]))
    def quad(a, b, c, d, k, v0, v1): tri([a, b, c], k, (v0, v0, v1)); tri([a, c, d], k, (v0, v1, v1))
    if name == 'cry':
        r = lambda y, q, i: np.array([np.cos(i * 1.0472) * q, y, np.sin(i * 1.0472) * q]); L = [(0, .012), (.07, .062), (.19, .07), (.30, .004)]
        for i in range(6):
            for j in range(3): quad(r(*L[j], i), r(*L[j + 1], i), r(*L[j + 1], i + 1), r(*L[j], i + 1), 0, .1 + .4 * (i % 2), .5 + .45 * ((i + j) % 2))
    if name == 'rotor':
        for b in range(4):
            a = b * 1.5708; d = np.array([np.cos(a), 0, np.sin(a)]); s = np.array([-d[2], 0, d[0]]); up = np.array([0, 1., 0]); P = []
            for i in range(6): t = i / 5; w = [.03, .045, .075, .09, .075, .01][i]; h = .035 * (1 - .4 * t); P.append((d * (.03 + .43 * t) + s * w + s * .05 * t * t + up * (h + .02 * np.sin(t * 3)), d * (.03 + .43 * t) - s * w + s * .05 * t * t + up * (-h + .02 * np.sin(t * 3))))
            for i in range(5):
                for f in (1, -1): x = (P[i][0], P[i + 1][0], P[i + 1][1], P[i][1]); quad(*(x if f > 0 else x[::-1]), 1, .25 + .1 * i, .45 + .1 * i)
            l = d * .3; quad(l + s * .02 + up * .04, l + s * .12 + d * .06 + up * .06, l + s * .2 + up * .05, l + s * .12 - d * .06 + up * .06, 2, .3, .95)
        for i in range(6): r = lambda y, q, i: np.array([np.cos(i * 1.0472) * q, y, np.sin(i * 1.0472) * q]); quad(r(-.32, .045, i), r(.03, .04, i), r(.03, .04, i + 1), r(-.32, .045, i + 1), 1, .2, .6); quad(r(.03, .05, i), r(.08, .01, i), r(.08, .01, i + 1), r(.03, .05, i + 1), 1, .5, .9)
    p = np.array([t[0] for t in T], float); uv = np.array([t[1] for t in T], float); c = p.reshape(-1, 3).mean(0); fn = np.cross(p[:, 1] - p[:, 0], p[:, 2] - p[:, 0]); fn /= np.linalg.norm(fn, axis=1, keepdims=True) + 1e-9; fn[((p.mean(1) - c) * fn).sum(1) < 0] *= -1 if name != 'rotor' else 1
    vn = np.repeat(fn[:, None], 3, 1)
    return p, vn, uv
KIT = ['cry', 'rotor'] if SET == 'things' else []
def make(a):
    n, s, tile = a; src, t0, t1, sc, turn, lean, br, lift, sh = THINGS[n]; q = None
    if src != 'glb': q = code(n + str(s), *src.split()); nm = n + str(s)
    else:
        nm = n + str(s); os.makedirs(f'{W}/{nm}', exist_ok=True)
        if n in CUT and not os.path.exists(f'{W}/{nm}/w_idx0.bin'): V, F = np.fromfile(f'{W}/{FROM.get(n, n)}/w_pos0.bin', np.float32).reshape(-1, 3), np.fromfile(f'{W}/{FROM.get(n, n)}/w_idx0.bin', np.int32).reshape(-1, 3); F[CUT[n](V[F].mean(1))].tofile(f'{W}/{nm}/w_idx0.bin')
        if n in RECOL and not os.path.exists(f'{W}/{nm}/tex0.bin'): RECOL[n](np.fromfile(f'{W}/{FROM[n]}/tex0.bin', np.uint8)).tofile(f'{W}/{nm}/tex0.bin')
        for f in ('pos.npy', 'uv.npy', 'nor.npy', 'idx.npy', 'tex0.bin', 'w_pos0.bin', 'w_idx0.bin'):
            o = f'{W}/{FROM.get(n, n)}/{f}'; o = o if os.path.exists(o) else o.replace('0.bin', '.bin')
            if not os.path.exists(f'{W}/{nm}/{f}'): os.link(o, f'{W}/{nm}/{f}')
    im, p, vn, uv = K.bake(nm, (t0, t1)[s], sh, tile, br, lift, q); p = p - np.array([0, .95, 0]) * (q is not None)
    if n == 'way':  # its own crystal is taken out: the game puts one in the player's colour there
        x = (uv.mean(1) * tile).astype(int); c = im[x[:, 1], x[:, 0]].astype(float); m = p.mean(1); cr = (m[:, 1] > 1.2) & (np.hypot(m[:, 0], m[:, 2]) < .3) & (c.min(1) > 150); print('crystal', cr.sum(), p[cr].reshape(-1, 3).min(0), p[cr].reshape(-1, 3).max(0)); p, vn, uv = p[~cr], vn[~cr], uv[~cr]
    c, d = np.cos(lean), np.sin(lean); R = np.array([[1, 0, 0], [0, c, d], [0, -d, c]]); p = p @ R.T; vn = vn @ R.T; p *= sc; p[..., 1] -= p[..., 1].min(); p[..., 2] -= (p[..., 2].min() + p[..., 2].max()) / 2 if q is None else 0
    return im, p, vn, uv
if __name__ == '__main__':
    from concurrent.futures import ProcessPoolExecutor as E
    for s, full, sfx in ((0, 4096 if SET == 'camp' else 2048, ''), (1, 2048 if SET == 'camp' else 1024, '-s')):  # the picture's sides must be a power of two
        nm = list(THINGS); big = [BIG.get(n, 1) for n in nm] if SET == 'camp' else [1] * len(nm); g = int(np.ceil(np.sqrt(sum(b * b for b in big) + 1))); tile = full // g; used = np.zeros((g, g), bool); used[-1, -1] = 1; spot = {}
        for i in sorted(range(len(nm)), key=lambda i: -big[i]):  # the big ones first; the last tile is the strips'
            b = big[i]; spot[i] = next((y, x) for y in range(g - b + 1) for x in range(g - b + 1) if not used[y:y + b, x:x + b].any()); used[spot[i][0]:spot[i][0] + b, spot[i][1]:spot[i][1] + b] = 1
        im = np.zeros((full, full, 3), np.uint8); head, body, at = {}, [], 0
        with E(6) as ex: R = list(ex.map(make, [(n, s, tile * b) for n, b in zip(nm, big)]))
        h = lambda c: np.array([int(c[i:i + 2], 16) for i in (1, 3, 5)], float); T = np.zeros((tile, tile, 3)); t = np.linspace(0, 1, tile)[:, None]
        for i, x in enumerate(STRIPS): a, b = map(h, x.split()); T[:, i * tile // len(STRIPS):(i + 1) * tile // len(STRIPS)] = (a + (b - a) * t)[:, None]
        im[(g - 1) * tile:g * tile, (g - 1) * tile:g * tile] = T.astype(np.uint8)
        for q in KIT: p, vn, uv = kit(q); R.append((None, p, vn, uv * (1 - 8 / tile) + 4 / tile))
        for i, (q, (pic, p, vn, uv)) in enumerate(zip(nm + KIT, R)):
            y, x = spot[i] if pic is not None else (g - 1, g - 1); w = tile * (big[i] if pic is not None else 1)
            if pic is not None: im[y * tile:y * tile + w, x * tile:x * tile + w] = pic
            uv = (uv * w + np.array([x, y]) * tile) / full; p, vn, uv = p.reshape(-1, 3), vn.reshape(-1, 3), uv.reshape(-1, 2); rec = np.zeros(len(p), np.dtype([('p', '<i2', 3), ('n', 'i1', 3), ('s', 'i1'), ('u', '<u2', 2)])); rec['p'] = np.round(p * 8192); rec['n'] = np.round(vn * 127); rec['u'] = np.round(np.clip(uv, 0, 1) * 65535); head[q] = [at, len(p)]; at += len(p); body.append(rec.tobytes()); print(sfx, q, len(p) // 3, np.ptp(p, axis=0).round(2))
        b = json.dumps(head).encode(); b += b' ' * (-len(b) % 4); open(f'{OUT}/{SET}{sfx}.bin', 'wb').write(np.int32(len(b)).tobytes() + b + b''.join(body)); Image.fromarray(im).save(f'{OUT}/{SET}{sfx}.webp', quality=84, method=6); print(sfx or 'full', im.shape, [os.path.getsize(f'{OUT}/{SET}{sfx}.{e}') // 1024 for e in ('bin', 'webp')], 'KB')
