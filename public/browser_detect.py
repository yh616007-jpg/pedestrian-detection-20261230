# AI编写：浏览器适配。正式模型、增强函数及HOG配置不变。
import json, time
import cv2
import numpy as np
from enhancement import enhance
from geometry import hog_descriptor, nms

correction = np.array([.14426877322903764,.04545454545454551,.8557312267709624,.9545454545454545])

def prepare(method, detector):
    global img, processed, ratio, dw, dh
    data = np.fromfile('/input.bin', dtype=np.uint8)
    img = cv2.imdecode(data, cv2.IMREAD_COLOR)
    if img is None:
        raise ValueError('图片无法解码，请上传JPG或PNG图片')
    h,w = img.shape[:2]
    if w*h > 6000000:
        raise ValueError('图片超过600万像素，请缩小后再上传')
    parameter = {'Original':None,'Gamma':.8,'CLAHE':2,'SSR':80}[method]
    processed,_ = enhance(img,method,parameter)
    cv2.imwrite('/original.png',img)
    cv2.imwrite('/processed.png',processed)
    if detector != 'hog':
        size = 960 if detector=='finetuned' else 640
        ratio = min(size/h,size/w)
        rw,rh = round(w*ratio),round(h*ratio)
        dw,dh = ((size-rw)%32)/2,((size-rh)%32)/2
        canvas = cv2.resize(processed,(rw,rh),interpolation=cv2.INTER_LINEAR)
        canvas = cv2.copyMakeBorder(canvas,round(dh-.1),round(dh+.1),round(dw-.1),round(dw+.1),cv2.BORDER_CONSTANT,value=(114,114,114))
        tensor = np.ascontiguousarray(canvas[:,:,::-1].transpose(2,0,1)[None],dtype=np.float32)/255
        tensor.tofile('/tensor.bin')
        shape = list(tensor.shape)
    else:
        shape = []
    return json.dumps(dict(width=w,height=h,shape=shape))

def run_hog():
    start = time.perf_counter()
    gray = cv2.cvtColor(processed,cv2.COLOR_BGR2GRAY)
    h,w = gray.shape
    hog = hog_descriptor()
    hog.setSVMDetector(np.load('/hog.npy'))
    scale = 2.16
    boxes,scores,layers = [],[],[]
    # 仅保留冻结工作点以上的显示结果，不用于计算AP。
    while round(w*scale)>=64 and round(h*scale)>=128:
        lw,lh = round(w*scale),round(h*scale)
        plane = cv2.resize(gray,(lw,lh))
        xy,score = hog.detect(plane,hitThreshold=.9597021075896919,winStride=(8,8),padding=(0,0))
        xy = np.asarray(xy).reshape(-1,2)
        raw = np.column_stack((xy,xy+[64,128]))/[lw/w,lh/h,lw/w,lh/h]
        origin = raw[:,[0,1,0,1]]
        box = np.clip(origin+correction*(raw[:,[2,3,2,3]]-origin),0,[w,h,w,h])
        valid = (box[:,2]>box[:,0]) & (box[:,3]>box[:,1])
        boxes.extend(box[valid]); scores.extend(np.asarray(score)[valid])
        layers.append(len(xy))
        scale /= 1.1
    keep = nms(boxes,scores,.3)
    return json.dumps(dict(boxes=[dict(box=boxes[i].tolist(),score=float(scores[i])) for i in keep],candidates=len(scores),layers=layers,seconds=time.perf_counter()-start,threshold=.9597021075896919))

def post_yolo(shape, detector):
    out = np.fromfile('/output.bin',dtype=np.float32).reshape(shape)[0].T
    point = .29172220826148987 if detector=='finetuned' else .14347641170024872
    classes = np.argmax(out[:,4:],axis=1)
    scores = np.max(out[:,4:],axis=1)
    valid = (classes==0) & (scores>=point)
    out,scores = out[valid],scores[valid]
    boxes = np.column_stack((out[:,:2]-out[:,2:4]/2,out[:,:2]+out[:,2:4]/2))
    keep = nms(boxes,scores,.45)[:1000]
    h,w = img.shape[:2]
    boxes = np.clip((boxes-np.array([dw,dh,dw,dh]))/ratio,0,[w,h,w,h])
    return json.dumps(dict(boxes=[dict(box=boxes[i].tolist(),score=float(scores[i])) for i in keep if boxes[i,2]>boxes[i,0] and boxes[i,3]>boxes[i,1]],candidates=len(scores),threshold=point))
