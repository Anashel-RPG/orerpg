"""Blender -b --factory-startup -P facts.py -- <squares deep> <window.exr> <lean>: height, torches, glow and water for the live engine (kit/shares.py, any size)."""

import os, sys

DEEP = float(sys.argv[-3])  # how many squares the picture is deep
exec(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "kit/shares.py")).read())
