"""
Record the riders' ability lines with Kokoro, an open (Apache 2.0) speech model.

    pip install kokoro-onnx librosa soundfile        (and ffmpeg)
    Put kokoro-v1.0.onnx and voices-v1.0.bin next to this file. They are at
    https://github.com/thewh1teagle/kokoro-onnx/releases/tag/model-files-v1.0
    python tools/voices/build.py

To use a real recording instead, replace src/assets/voice-0.mp3 (Marea), -1 (Miri) or -2 (Pinn).
"""

import os
import subprocess

import librosa
import soundfile
from kokoro_onnx import Kokoro

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, "..", "..", "src", "assets")

# voice, line, how much smaller and higher to make the speaker, how fast she talks
LINES = [
    ("af_bella", "All of this? Mine now!", 1.22, 1.0),
    ("af_nicole", "Shhh... nap time.", 1.24, 1.12),
    ("jf_alpha", "Snip, snip! Coming through!", 1.17, 1.06),
]

kokoro = Kokoro(os.path.join(HERE, "kokoro-v1.0.onnx"), os.path.join(HERE, "voices-v1.0.bin"))
for index, (voice, line, size, pace) in enumerate(LINES):
    audio, rate = kokoro.create(line, voice=voice, speed=pace / size, lang="en-us")
    # Playing it back faster raises the pitch and shrinks the voice together, like a smaller speaker.
    audio = librosa.resample(audio, orig_sr=rate * size, target_sr=rate)
    audio, _ = librosa.effects.trim(audio, top_db=38)
    raw = os.path.join(HERE, "_tmp.wav")
    soundfile.write(raw, audio, rate)
    clean = "highpass=f=130,treble=g=3:f=4500,acompressor=threshold=-20dB:ratio=3:attack=5:release=80,loudnorm=I=-14:TP=-1.5:LRA=7,apad=pad_dur=0.08"
    subprocess.run(
        ["ffmpeg", "-v", "error", "-y", "-i", raw, "-af", clean, "-ar", "44100", "-ac", "1", "-b:a", "112k", os.path.join(OUT, f"voice-{index}.mp3")],
        check=True,
    )
    os.remove(raw)
