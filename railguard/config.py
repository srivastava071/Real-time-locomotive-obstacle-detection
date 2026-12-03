"""Central configuration for the RailGuard obstacle detection system.

All physical quantities are in SI units (metres, seconds, m/s) unless the
name says otherwise. Tune these values for your camera and locomotive.
"""
from dataclasses import dataclass, field


# Classes that matter on a railway line, mapped to an assumed real-world
# height (metres). Heights are used for monocular distance estimation.
# With the stock COCO model only these classes are kept; a model fine-tuned
# on a railway dataset keeps all its classes, and unknown names fall back to
# DEFAULT_OBJECT_HEIGHT.
OBSTACLE_HEIGHTS = {
    "person": 1.70,
    "bicycle": 1.10,
    "car": 1.50,
    "motorcycle": 1.20,
    "bus": 3.20,
    "truck": 3.00,
    "cat": 0.30,
    "dog": 0.60,
    "horse": 1.60,
    "sheep": 0.90,
    "cow": 1.50,
    "elephant": 3.00,
    "bear": 1.20,
    # Typical extra classes in railway obstacle datasets
    "animal": 1.20,
    "trash": 0.30,
    "rock": 0.50,
    "tree": 3.00,
    "buffalo": 1.50,
    "goat": 0.70,
}
DEFAULT_OBJECT_HEIGHT = 1.0
# Obstacles that cannot move on their own; they never trigger the
# "approaching track" alert.
STATIC_CLASSES = {"tree", "rock", "trash"}


@dataclass
class CameraConfig:
    # Horizontal field of view of the forward-facing camera (degrees).
    hfov_deg: float = 60.0
    # Mounting height of the camera above the rail head (metres).
    height_m: float = 3.0
    # Downward tilt of the optical axis (degrees, positive = looking down).
    pitch_deg: float = 2.0


@dataclass
class TrainConfig:
    speed_kmph: float = 60.0
    # Emergency braking deceleration. Indian Railways passenger trains are
    # typically 0.8-1.2 m/s^2; heavy freight can be as low as 0.3 m/s^2.
    decel_mps2: float = 1.0
    # Driver / system reaction time before brakes take effect (seconds).
    reaction_s: float = 2.0

    @property
    def speed_mps(self) -> float:
        return self.speed_kmph / 3.6


@dataclass
class RiskConfig:
    # A warning is raised when an obstacle is inside the track corridor and
    # closer than WARNING_FACTOR x braking distance.
    warning_factor: float = 1.5
    # Time-to-collision thresholds (seconds).
    ttc_emergency_s: float = 4.0
    ttc_warning_s: float = 8.0
    # Extra width (fraction of corridor width) added on each side of the
    # rails to account for the loading gauge of the locomotive.
    corridor_margin: float = 0.35
    # An off-track object is "approaching" when it is within APPROACH_GAP
    # corridor widths of the track and its gap would close within
    # APPROACH_TIME_S seconds (e.g. a person about to cross).
    approach_gap: float = 1.0
    approach_time_s: float = 1.5


@dataclass
class Config:
    model: str = "yolov8n.pt"
    conf: float = 0.35
    # People are the most important obstacle, so keep fainter person
    # detections (night, motion blur) at a lower confidence threshold.
    person_conf: float = 0.25
    imgsz: int = 640
    camera: CameraConfig = field(default_factory=CameraConfig)
    train: TrainConfig = field(default_factory=TrainConfig)
    risk: RiskConfig = field(default_factory=RiskConfig)
