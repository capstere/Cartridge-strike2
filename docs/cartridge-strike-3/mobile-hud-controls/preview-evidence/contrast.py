"""Measure P90 luminance contrast of the composited glyph vs the exact same frame without its ink."""
import json, math, sys
from pathlib import Path
import numpy as np
from PIL import Image
def pixels(path):
    return np.asarray(Image.open(path).convert('RGB')).astype(np.int16)
def luminance(rgb):
    gamma = rgb.astype(float) / 255.
    linear = np.where(gamma <= .04045, gamma / 12.92, ((gamma + .055) / 1.055) ** 2.4)
    return linear @ [.2126,.7152,.0722] + .05
def crop(image, box, pad=0):
    x,y,w,h = box
    return image[max(0,math.floor(y-pad)):math.ceil(y+h+pad), max(0,math.floor(x-pad)):math.ceil(x+w+pad)]
def contrast(image, surround, boxes, pad=0):
    a=np.concatenate([crop(image,b,pad).reshape(-1,3) for b in boxes])
    b=np.concatenate([crop(surround,r,pad).reshape(-1,3) for r in boxes])
    ink=np.abs(a-b).max(1)>12
    if not ink.any(): return None
    la,lb=luminance(a[ink]),luminance(b[ink])
    ratio=np.maximum(la,lb)/np.minimum(la,lb)
    return {'changedPixels':int(ink.sum()),'contrastP90':round(float(np.percentile(ratio,90)),2)}
def observe(folder):
    folder=Path(folder); report=json.loads((folder/'measurement.json').read_text())
    out={}
    for scene,photo in report['photos'].items():
        rgb,surround=[pixels(folder/(scene+suffix+'.png')) for suffix in ('','-surround')]
        samples={name:contrast(rgb,surround,[button['box']]) for name,button in photo['buttons'].items()}
        samples.update({k:contrast(rgb,surround,[photo['fields'][k]]) for k in ['#health','#armor','#ammo','#ammo span','#weapon-name'] if k in photo['fields']})
        if 'crosshairLines' in photo['fields']:
            samples['crosshair']=contrast(rgb,surround,photo['fields']['crosshairLines'],2)
        out[scene]=samples
    return {'revision':report['revision'],'build':report['game']['build'],'samples':out}
if __name__=='__main__':
    data={name:observe(folder) for name,folder in zip(['before','after'],sys.argv[1:3])}
    data['method']='P90 of changed pixels (max RGB difference above 12), using WCAG relative luminance of the normal pixel and the same pixel with glyph ink suppressed. Crosshair sampling includes its 2 CSS px perimeter. These are rendered scene measurements at DPR 1.'
    if len(sys.argv)>3:Path(sys.argv[3]).write_text(json.dumps(data,indent=2)+'\n')
    for key in ['before','after']:
        print(key)
        for scene,values in data[key]['samples'].items():
            print(scene, ' '.join(f'{k}={v["contrastP90"]}' for k,v in values.items() if v))
