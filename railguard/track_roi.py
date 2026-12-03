"""Rail track detection and the "danger corridor" region of interest.

Classical pipeline (fast, no training data needed):
    grayscale -> CLAHE -> Gaussian blur -> Canny -> trapezoid mask
    -> probabilistic Hough transform -> split segments into left / right rail
    by slope -> least-squares fit x = a*y + b per rail -> temporal EMA smoothing.

The corridor is the area between the two fitted rails, widened by a margin
to cover the full width (loading gauge) of the locomotive. Anything whose
ground-contact point falls inside the corridor is "on track".
"""
import cv2
import numpy as np


class TrackDetector:
    def __init__(self, horizon_frac=0.45, margin=0.35, smoothing=0.8):
        # Rows above horizon_frac * height are ignored (sky, far background).
        self.horizon_frac = horizon_frac
        self.margin = margin
        self.smoothing = smoothing
        self.left = None   # (a, b) with x = a*y + b, normalised coordinates
        self.right = None
        self.detected = False
        self._clahe = cv2.createCLAHE(clipLimit=2.0, tileGridSize=(8, 8))

    # Default rails for a straight track seen from a centred cab camera.
    @staticmethod
    def _default_rails(horizon_frac):
        # Left rail: from (0.34, 1.0) to (0.48, horizon); right mirrored.
        def line(x_bottom, x_top):
            a = (x_bottom - x_top) / (1.0 - horizon_frac)
            return a, x_bottom - a * 1.0
        return line(0.34, 0.48), line(0.66, 0.52)

    def update(self, frame):
        h, w = frame.shape[:2]
        gray = cv2.cvtColor(frame, cv2.COLOR_BGR2GRAY)
        gray = self._clahe.apply(gray)
        gray = cv2.GaussianBlur(gray, (5, 5), 0)
        edges = cv2.Canny(gray, 50, 150)

        y_top = int(self.horizon_frac * h)
        roi = np.array([[(0.05 * w, h), (0.40 * w, y_top),
                         (0.60 * w, y_top), (0.95 * w, h)]], dtype=np.int32)
        mask = np.zeros_like(edges)
        cv2.fillPoly(mask, roi, 255)
        edges = cv2.bitwise_and(edges, mask)

        segs = cv2.HoughLinesP(edges, 1, np.pi / 180, threshold=40,
                               minLineLength=int(0.06 * h), maxLineGap=int(0.03 * h))

        left, right = [], []   # (x at image bottom, segment points)
        if segs is not None:
            # (N,1,4) in OpenCV 4, (N,4) in OpenCV 5
            for x1, y1, x2, y2 in segs.reshape(-1, 4):
                if y1 == y2:
                    continue
                dxdy = (x2 - x1) / (y2 - y1)
                # Rails are steep in the image; reject near-horizontal sleepers.
                if abs(dxdy) > 1.5:
                    continue
                xm = (x1 + x2) / 2
                x_bottom = (x1 + dxdy * (h - y1)) / w
                pts = [(x1 / w, y1 / h), (x2 / w, y2 / h)]
                # Left rail leans right going up (dx/dy < 0) and lives left of centre.
                if dxdy < -0.05 and xm < 0.55 * w:
                    left.append((x_bottom, pts))
                elif dxdy > 0.05 and xm > 0.45 * w:
                    right.append((x_bottom, pts))

        default_l, default_r = self._default_rails(self.horizon_frac)
        new_l = self._fit(self._innermost(left, inner_is_max=True))
        new_r = self._fit(self._innermost(right, inner_is_max=False))
        self.detected = new_l is not None and new_r is not None

        self.left = self._smooth(self.left, new_l, default_l)
        self.right = self._smooth(self.right, new_r, default_r)
        return self.detected

    @staticmethod
    def _innermost(cands, inner_is_max, band=0.04):
        """Keep segments of the line closest to the track centre.

        Ballast edges, platform edges and adjacent tracks also produce long
        steep lines, but they lie further from the centre than the running
        rails, so on each side we keep only the innermost cluster.
        """
        if not cands:
            return []
        xs = [c[0] for c in cands]
        ref = max(xs) if inner_is_max else min(xs)
        pts = []
        for x_bottom, seg in cands:
            if abs(x_bottom - ref) <= band:
                pts += seg
        return pts

    @staticmethod
    def _fit(pts):
        if len(pts) < 4:
            return None
        pts = np.asarray(pts)
        a, b = np.polyfit(pts[:, 1], pts[:, 0], 1)
        return float(a), float(b)

    def _smooth(self, old, new, default):
        if new is None:
            # Drift slowly back to the default when the rail is lost.
            new = default
            k = 0.95
        else:
            k = self.smoothing
        if old is None:
            return new
        return (k * old[0] + (1 - k) * new[0], k * old[1] + (1 - k) * new[1])

    def rails_x(self, y_norm):
        """Normalised x positions of left/right rail at normalised row y."""
        xl = self.left[0] * y_norm + self.left[1]
        xr = self.right[0] * y_norm + self.right[1]
        return xl, xr

    def top(self):
        """Normalised row where the corridor ends.

        Normally the horizon_frac search limit, but if the fitted rails meet
        lower than that (camera tilted down, low horizon), stop just below
        their intersection, the vanishing point, so the lines never cross.
        """
        al, bl = self.left
        ar, br = self.right
        if abs(al - ar) > 1e-9:
            vy = (br - bl) / (al - ar)
            if self.horizon_frac < vy < 0.95:
                return vy + 0.01
        return self.horizon_frac

    def corridor_bounds(self, y_norm):
        """Corridor (rails widened by margin) at normalised row y."""
        xl, xr = self.rails_x(y_norm)
        pad = (xr - xl) * self.margin
        return xl - pad, xr + pad

    def corridor_polygon(self, w, h, steps=20):
        ys = np.linspace(self.top(), 1.0, steps)
        left = [(self.corridor_bounds(y)[0] * w, y * h) for y in ys]
        right = [(self.corridor_bounds(y)[1] * w, y * h) for y in ys[::-1]]
        return np.array(left + right, dtype=np.int32)

    def overlap(self, box, w, h):
        """Fraction of a box's bottom edge that lies inside the corridor.

        The bottom edge approximates where the object touches the ground, so
        a tall object in the background that only *visually* overlaps the
        corridor is not counted.
        """
        x1, _, x2, y2 = box
        y_norm = min(max(y2 / h, self.top()), 1.0)
        cl, cr = self.corridor_bounds(y_norm)
        cl, cr = cl * w, cr * w
        inter = max(0.0, min(x2, cr) - max(x1, cl))
        return inter / max(x2 - x1, 1e-6)

    def gap(self, box, w, h):
        """Lateral gap between a box's bottom edge and the corridor, measured in
        corridor widths at that row (0 when they overlap).

        Normalising by the corridor width cancels perspective: a bystander
        standing still keeps the same gap as the train approaches, while
        someone walking towards the track shows a shrinking gap.
        """
        x1, _, x2, y2 = box
        y_norm = min(max(y2 / h, self.top()), 1.0)
        cl, cr = self.corridor_bounds(y_norm)
        cl, cr = cl * w, cr * w
        dx = max(cl - x2, x1 - cr, 0.0)
        return dx / max(cr - cl, 1e-6)
