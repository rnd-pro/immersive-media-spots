"""
Turns the sounds and the pictures of the repair into files for the web. build.js starts it:
blender -b --factory-startup --python encode.py -- sound|repair
"""
import json
import sys
from pathlib import Path

import bpy

FOLDER = Path(__file__).parent
CACHE = FOLDER / 'cache'
MEDIA = FOLDER.parent / 'media'

SOUNDS = ('sound-healthy', 'sound-damaged')


def start(path):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    render = scene.render
    render.filepath = str(path)
    render.use_file_extension = False
    render.image_settings.file_format = 'FFMPEG'
    video = render.ffmpeg
    video.format = 'MPEG4'
    video.audio_codec = 'AAC'
    video.audio_bitrate = 160
    video.audio_mixrate = 44100
    # The pictures already have their final colors
    scene.view_settings.view_transform = 'Standard'
    scene.sequencer_colorspace_settings.name = 'sRGB'
    return scene, scene.sequence_editor_create().strips


def encode_sound(name):
    scene, strips = start(MEDIA / f'{name}.m4a')
    sound = strips.new_sound(name, str(CACHE / f'{name}.wav'), 1, 1)
    scene.render.ffmpeg.codec = 'NONE'
    scene.render.resolution_x = scene.render.resolution_y = 16
    scene.frame_end = round(sound.frame_final_duration)
    # Blender does not start without a picture
    strips.new_effect('empty', 'COLOR', 2, frame_start=1, frame_end=scene.frame_end + 1)
    bpy.ops.render.render(animation=True)


def encode_repair():
    data = json.loads((CACHE / 'repair.json').read_text())
    scene, strips = start(MEDIA / 'repair.mp4')
    render = scene.render
    render.fps = data['fps']
    render.resolution_x, render.resolution_y = round(data['width']), round(data['height'])
    render.ffmpeg.codec = 'H264'
    # Keeps the file under 5 MB
    render.ffmpeg.constant_rate_factor = 'NONE'
    render.ffmpeg.video_bitrate = 2000
    render.ffmpeg.ffmpeg_preset = 'BEST'
    render.ffmpeg.gopsize = data['fps'] * 3
    scene.frame_end = data['frameCount']

    folder = CACHE / 'repair'
    picture = folder / '0001.webp'
    video = strips.new_image('video', str(picture), 1, 1)
    for i in range(1, data['frameCount']):
        path = folder / f'{i + 1:04}.webp'
        picture = path if path.exists() else picture
        video.elements.append(picture.name)
    for channel, part in enumerate(data['thermal'], 2):
        layer = strips.new_image(part['name'], str(folder / f"{part['name']}.webp"), channel, 1)
        layer.frame_final_duration = data['frameCount']
        layer.blend_type = 'ALPHA_OVER'
        for time, opacity in part['opacity']:
            layer.blend_alpha = opacity
            layer.keyframe_insert('blend_alpha', frame=1 + time * data['fps'])
    strips.new_sound('sound', str(CACHE / 'repair.wav'), 9, 1)
    bpy.ops.render.render(animation=True)


if __name__ == '__main__':
    if 'sound' in sys.argv:
        for name in SOUNDS:
            encode_sound(name)
    if 'repair' in sys.argv:
        encode_repair()
