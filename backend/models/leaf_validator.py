"""Leaf-validation gate for KrishiMitra AI. Call before disease inference."""
import json, math
from pathlib import Path
import numpy as np
from PIL import Image, ImageOps
import tensorflow as tf

class LeafValidator:
    def __init__(self, model_dir, require_benchmark=True):
        root=Path(model_dir)
        self.config=json.loads((root/'leaf_validator_config.json').read_text())
        if require_benchmark and not self.config.get('benchmark_pass',False):
            raise RuntimeError('Leaf validator did not pass its dataset benchmark.')
        self.threshold=float(self.config['accept_threshold'])
        if not math.isfinite(self.threshold) or not 0<=self.threshold<=1:
            raise RuntimeError('No usable calibrated leaf threshold.')
        self.width,self.height=map(int,self.config['input_size'])
        errors=[]
        for name in ('leaf_validator.keras','leaf_validator.h5'):
            try:
                self.model=tf.keras.models.load_model(root/name,compile=False)
                break
            except Exception as e: errors.append(f'{name}: {e}')
        else: raise RuntimeError('Cannot load leaf validator: '+'; '.join(errors))
        if tuple(self.model.input_shape[1:])!=(self.height,self.width,3) or self.model.output_shape[-1]!=1:
            raise RuntimeError('Validator shape does not match configuration.')
    def validate(self,image):
        # image is an already decoded PIL Image. No filenames influence predictions.
        image=ImageOps.exif_transpose(image).convert('RGB').resize((self.width,self.height),Image.Resampling.BILINEAR)
        x=np.asarray(image,dtype=np.float32)[None]
        score=float(np.asarray(self.model(x,training=False)).reshape(-1)[0])
        if not math.isfinite(score) or not 0<=score<=1: raise RuntimeError('Invalid leaf model output.')
        return {'accepted':score>=self.threshold,'leaf_score':score,'threshold':self.threshold}
