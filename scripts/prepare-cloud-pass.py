"""Offline Seceda cloud pass. Usage: python prepare-cloud-pass.py MASTER.mp4 FFMPEG

The graded plate (source time 9s) is the terrain. Encode ONLY areas containing
weather, never a second moving copy of the ridgeline. Two real, forward-running
source ranges replenish different parts of the cloud bank at different times.
No optical-flow interpolation, reversed frames, or global camera dissolve.
"""
import subprocess as sp
import sys
import tempfile
from pathlib import Path

import cv2
import numpy as np

MASTER, FF = sys.argv[1:]
OUT = Path(__file__).resolve().parents[1] / 'public/images/hero/seceda'
GRADE = ('eq=contrast=1.075:brightness=-0.013:saturation=1.09:gamma=0.96,'
         'colorbalance=rs=-0.014:bs=0.016:rh=0.02:bh=-0.024:pl=1,'
         'huesaturation=colors=y+g:saturation=-0.32:strength=100:lightness=1')
# The matte is drawn inside the *common* cloud silhouette across the shot.
# Leave an extra band clear around rock edges and the hiking trail.
SKY = [(0,0),(959,0),(959,240),(940,238),(910,266),(857,266),(797,258),
       (747,242),(714,243),(662,217),(648,217),(620,165),(605,162),
       (590,139),(567,140),(561,168),(547,159),(528,190),(509,181),
       (490,188),(450,151),(422,150),(400,167),(365,175),(352,229),(333,259),(0,259)]
MIST = [(0,100),(140,201),(180,272),(260,287),(331,268),(366,262),(399,265),
        (462,260),(489,264),(492,291),(482,335),(477,382),(463,403),(418,414),
        (380,455),(341,539),(0,539)]


def render(name, w, h, crop, work):
    matte = np.zeros((540,960), np.uint8)
    for poly in (SKY,MIST): cv2.fillPoly(matte,[np.int32(poly)],255)
    matte = cv2.GaussianBlur(matte,(0,0),5)
    y,x = np.mgrid[0:540,0:960].astype(np.float32)
    # A soft, irregular replenishment front follows the wind from right to left;
    # a given patch mixes for only ~0.8s, not for a third of the whole shot.
    phase = (1-x/960)*1.9 + .20*np.sin(y/62 + x/87) + .1*np.sin(y/30)
    if crop:
        # Same exact production framing as the portrait poster: x=1600..3040 in UHD.
        matte = matte[:,400:760]; phase = phase[:,400:760]
    matte = cv2.resize(matte,(w,h)); phase=cv2.resize(phase,(w,h))
    alpha = np.full((h,w,4),255,np.uint8); alpha[:,:,3]=255-matte
    cv2.imwrite(str(OUT/f'{name}-land.png'), cv2.resize(alpha,(w//2,h//2),interpolation=cv2.INTER_AREA))
    # Retain a generous coloured gutter beneath the feather at all DPRs.
    skip = cv2.dilate(matte,np.ones((15,15),np.uint8)) == 0
    # Decode & grade ONCE in display coordinates. Lossless working frames are
    # disk backed; peak memory does not grow with the duration of the clip.
    filt = (('crop=1440:2160:1600:0,' if crop else '')+f'scale={w}:{h}:flags=lanczos,'+GRADE+',format=yuv420p')
    raw=work/f'{name}.yuv'; n=192; lead=84; size=w*h*3//2
    # 24000/1001 fps: source frame 216 is the poster; preserve its native cadence.
    sp.run([FF,'-v','error','-y','-i',MASTER,'-an','-filter_threads','4','-vf',
            f'trim=start_frame={216-lead}:end_frame={216+n},'+filt,'-fps_mode','passthrough','-f','rawvideo',str(raw)],check=True)
    frames=np.memmap(raw,mode='r',dtype='uint8',shape=(lead+n,size))
    proc=sp.Popen([FF,'-v','error','-y','-f','rawvideo','-pixel_format','yuv420p','-video_size',f'{w}x{h}',
        '-framerate','24000/1001','-i','pipe:0','-an','-c:v','libx264','-crf','19','-preset','fast','-threads','4',
        '-g','48','-keyint_min','48','-sc_threshold','0','-colorspace','bt709','-color_primaries','bt709',
        '-color_trc','bt709','-color_range','tv','-movflags','+faststart',str(OUT/f'{name}.mp4')],stdin=sp.PIPE)
    try:
        for i in range(n):
            a=frames[lead+i]; j=i-(n-lead)
            amount = None
            if j>=0:
                t=np.clip((j/24-.34-phase)/.80,0,1); amount=t*t*(3-2*t)
            pos=0
            for channel,(ww,hh,neutral) in enumerate(((w,h,16),(w//2,h//2,128),(w//2,h//2,128))):
                sl=slice(pos,pos+ww*hh); pos+=ww*hh
                plane=a[sl].reshape(hh,ww).copy()
                if amount is not None:
                    if channel==1: amount=cv2.resize(amount,(ww,hh),interpolation=cv2.INTER_AREA)
                    b=frames[j][sl].reshape(hh,ww)
                    plane=np.uint8(np.rint(plane*(1-amount)+b*amount))
                plane[skip if channel==0 else skip[::2,::2]]=neutral
                proc.stdin.write(plane.tobytes())
    finally:
        proc.stdin.close(); code=proc.wait(); del frames
    if code: raise RuntimeError('Encoding failed')
    # TemporaryDirectory cleans up after all memmap views leave scope.


if __name__=='__main__':
    cv2.setNumThreads(3)
    with tempfile.TemporaryDirectory() as temp:
        for spec in [('cloud-wide',1600,900,False),('cloud-portrait',768,1152,True)]:
            render(*spec,Path(temp))
