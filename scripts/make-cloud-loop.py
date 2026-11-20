"""Construct the ungraded 8 s Seceda loop. Offline only: numpy, opencv-python-headless, ffmpeg.

The physical wrap is between source frames 215 and 216. In the preceding three
seconds both sides are *moving*; low-resolution optical flow keeps the ridgeline
registered while dissolving. Work on the native Y/U/V planes, not RGB.
"""
import subprocess
import sys

import cv2
import numpy as np

W, H, FIRST, N, OVERLAP = 3840, 2160, 216, 192, 72
SHAPES = [(H, W), (H // 2, W // 2), (H // 2, W // 2)]
BYTE_COUNT = W * H * 3 // 2


def stream(ffmpeg, source, start, length):
    cmd = [ffmpeg, '-v', 'error', '-nostdin', '-threads', '3', '-i', source, '-an',
           '-vf', f'trim=start_frame={start}:end_frame={start + length}',
           '-fps_mode', 'passthrough', '-pix_fmt', 'yuv420p', '-f', 'rawvideo', 'pipe:1']
    with subprocess.Popen(cmd, stdout=subprocess.PIPE) as proc:
        try:
            for _ in range(length):
                frame = proc.stdout.read(BYTE_COUNT)
                if len(frame) != BYTE_COUNT:
                    raise ValueError('Truncated source or unexpected master dimensions')
                yield frame
        finally:
            proc.stdout.close()
        if proc.wait():
            raise RuntimeError('Frame decode failed')


def blend(a, b, i, flow, grids):
    # End on the exact preceding source frame, not a duplicate of frame zero.
    if i == 0 or i == OVERLAP - 1:
        return a if i == 0 else b
    t = i / (OVERLAP - 1)
    t = t**3 * (10 + t * (-15 + 6*t))
    def proxy(buf):
        y = np.frombuffer(buf, np.uint8, W * H).reshape(H, W)
        return cv2.resize(y, (768, 432), interpolation=cv2.INTER_AREA)
    ly, ry = proxy(a), proxy(b)
    forward = cv2.GaussianBlur(flow.calc(ly, ry, None), (0, 0), 1.4)
    backward = cv2.GaussianBlur(flow.calc(ry, ly, None), (0, 0), 1.4)
    pieces, offset = [], 0
    for h, w in SHAPES:
        if offset == 0 or offset == W * H:
            scale = w / 768
            def map_for(field, amount):
                shift = cv2.resize(field, (w, h)) * (amount * scale)
                return cv2.convertMaps(grids[w] - shift, None, cv2.CV_16SC2)
            ma, mb = map_for(forward, t), map_for(backward, 1-t)
        def sample(buf, maps):
            plane = np.frombuffer(buf, np.uint8, w*h, offset).reshape(h, w)
            return cv2.remap(plane, *maps, cv2.INTER_LINEAR, borderMode=cv2.BORDER_REFLECT_101)
        pieces.append(cv2.addWeighted(sample(a, ma), 1-t, sample(b, mb), t, 0).tobytes())
        offset += h*w
    return b''.join(pieces)


def main(source, ffmpeg, output):
    cv2.setNumThreads(4)
    flow = cv2.DISOpticalFlow_create(cv2.DISOPTICAL_FLOW_PRESET_MEDIUM)
    grids = {w: np.dstack(np.meshgrid(np.arange(w, dtype=np.float32), np.arange(h, dtype=np.float32))) for h, w in set(SHAPES)}
    lead = iter(stream(ffmpeg, source, FIRST-OVERLAP, OVERLAP))
    with open(output, 'xb') as dest:
        for i, frame in enumerate(stream(ffmpeg, source, FIRST, N)):
            j = i - (N - OVERLAP)
            dest.write(frame if j < 0 else blend(frame, next(lead), j, flow, grids))
    assert next(lead, None) is None


if __name__ == '__main__':
    main(*sys.argv[1:])
