# AI 新增：沿用已验收的亮度算法，接入历史 Gamma 查表。
import cv2
import numpy as np
from historical import power_transform


def enhance(img, method, parameter):
    if method == 'Original':
        return img, {}
    lab = cv2.cvtColor(img, cv2.COLOR_BGR2LAB)
    light = lab[:,:,0].copy()
    if method == 'Gamma':
        result = power_transform(light, parameter)
        extras = {}
    elif method == 'CLAHE':
        clahe = cv2.createCLAHE(clipLimit=float(parameter), tileGridSize=(8,8))
        result = clahe.apply(light)
        extras = {}
    elif method == 'SSR':
        image = light.astype(np.float32) / 255
        sigma = float(parameter) * min(light.shape[1]/1280, light.shape[0]/720)
        illumination = cv2.GaussianBlur(image, (0,0), sigmaX=max(sigma,1e-6))
        diff = np.log(image+np.float32(1e-6))-np.log(illumination+np.float32(1e-6))
        p1,p99 = np.percentile(diff,[1,99])
        result = light.copy() if p99-p1 < 1e-6 else np.rint(np.clip((diff-p1)/(p99-p1),0,1)*255).astype(np.uint8)
        extras = dict(illumination=illumination, log_difference=diff, fallback=bool(p99-p1<1e-6))
    else:
        raise ValueError(method)
    lab[:,:,0] = result
    return cv2.cvtColor(lab, cv2.COLOR_LAB2BGR), dict(extras,original_l=light,enhanced_l=result)
