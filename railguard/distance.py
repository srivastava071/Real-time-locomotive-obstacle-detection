"""Monocular distance estimation for a single forward-facing camera.

Two independent estimates are fused:

1. Size prior (pinhole model):   D = f * H_real / h_pixels
   Works at long range but depends on the assumed object height.

2. Ground-plane geometry:        D = H_cam / tan(pitch + atan((y_bottom - cy) / f))
   Uses where the object touches the ground. Very accurate near the camera,
   degrades quickly towards the horizon.

f is the focal length in pixels derived from the horizontal field of view.
"""
import math

from .config import CameraConfig, DEFAULT_OBJECT_HEIGHT, OBSTACLE_HEIGHTS


def focal_px(width, hfov_deg):
    return (width / 2) / math.tan(math.radians(hfov_deg) / 2)


def distance_from_height(box_h_px, real_h_m, f_px):
    if box_h_px <= 1:
        return math.inf
    return f_px * real_h_m / box_h_px


def distance_from_ground(y_bottom, img_h, f_px, cam: CameraConfig):
    cy = img_h / 2
    angle = math.radians(cam.pitch_deg) + math.atan((y_bottom - cy) / f_px)
    if angle <= math.radians(0.3):   # at/above horizon -> unreliable
        return math.inf
    return cam.height_m / math.tan(angle)


def estimate_distance(box, cls_name, img_w, img_h, cam: CameraConfig):
    x1, y1, x2, y2 = box
    f = focal_px(img_w, cam.hfov_deg)
    real_h = OBSTACLE_HEIGHTS.get(cls_name, DEFAULT_OBJECT_HEIGHT)

    d_size = distance_from_height(y2 - y1, real_h, f)
    d_ground = distance_from_ground(y2, img_h, f, cam)

    if math.isinf(d_ground):
        return d_size
    if math.isinf(d_size):
        return d_ground
    # Trust ground geometry more when close, size prior more when far.
    w_ground = max(0.0, min(1.0, 1.0 - d_ground / 80.0))
    return w_ground * d_ground + (1 - w_ground) * d_size
