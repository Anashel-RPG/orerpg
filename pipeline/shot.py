"""The same camera, light and layers as our own maps (kit/camera.py), for a map of any size in one frame."""

import os

exec(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "kit/camera.py")).read())
