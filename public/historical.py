# Historical course functions copied without changes.
import numpy as np

def power_transform(image, gamma):
    table = np.zeros(256, dtype=np.uint8)
    for r in range(256):
        table[r] = round(255 * (r / 255) ** gamma)
    return table[image]

def my_histogram(image):
    counts = np.zeros(256, dtype=np.int64)
    for pixel in image.flat:
        counts[int(pixel)] += 1
    return counts

