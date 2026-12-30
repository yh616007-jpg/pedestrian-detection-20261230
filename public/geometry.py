# 复用已验收的 AI 实现，源于 stage01/core.py。
import cv2
import numpy as np

HOG_CONFIG = dict(winSize=(64, 128), blockSize=(16, 16), blockStride=(8, 8),
                  cellSize=(8, 8), nbins=9, derivAperture=1, winSigma=-1,
                  histogramNormType=0, L2HysThreshold=0.2, gammaCorrection=False,
                  nlevels=64, signedGradient=False)

def hog_descriptor():
    return cv2.HOGDescriptor(*HOG_CONFIG.values())

def iou_one(box, boxes):
    boxes = np.asarray(boxes, float).reshape(-1, 4)
    area = np.maximum(0, boxes[:, 2]-boxes[:, 0])*np.maximum(0, boxes[:, 3]-boxes[:, 1])
    intersection = np.maximum(0, np.minimum(box[2:], boxes[:, 2:])-np.maximum(box[:2], boxes[:, :2])).prod(axis=1)
    union = max(0, box[2]-box[0])*max(0, box[3]-box[1])+area-intersection
    return np.divide(intersection, union, out=np.zeros_like(union), where=union>0)

def nms(boxes, scores, threshold=0.3):
    boxes = np.asarray(boxes, float).reshape(-1, 4)
    scores = np.asarray(scores, float)
    valid = np.isfinite(scores) & np.isfinite(boxes).all(axis=1) & (boxes[:, 2]>boxes[:, 0]) & (boxes[:, 3]>boxes[:, 1])
    order = np.flatnonzero(valid)
    order = order[np.argsort(-scores[order], kind='stable')]
    keep = []
    while len(order):
        first = order[0]
        keep.append(int(first))
        order = order[1:]
        order = order[iou_one(boxes[first], boxes[order]) <= threshold]
    return keep
