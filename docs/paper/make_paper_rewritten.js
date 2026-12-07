const fs = require("fs");
const path = require("path");
const {
  Document, Packer, Paragraph, TextRun, ImageRun, Table, TableRow, TableCell,
  AlignmentType, WidthType, BorderStyle, SectionType, Tab, TabStopType, ShadingType,
} = require("docx");

const ROOT = path.resolve(__dirname, "..", "..");
const P = (f) => path.join(__dirname, f);
const FONT = "Times New Roman";
const COL_W = 4960; // DXA, one IEEE column on A4 with our margins

// ---------- helpers ----------
const run = (text, o = {}) => new TextRun({ text, font: FONT, size: o.size || 20, bold: o.bold, italics: o.italics, smallCaps: o.smallCaps, superScript: o.sup, subScript: o.sub });

function para(parts, o = {}) {
  const children = (Array.isArray(parts) ? parts : [parts]).map((p) => (typeof p === "string" ? run(p, o) : p));
  return new Paragraph({
    children,
    alignment: o.align || AlignmentType.JUSTIFIED,
    spacing: { before: o.before || 0, after: o.after === undefined ? 40 : o.after, line: 228 },
    indent: o.noIndent ? undefined : { firstLine: o.firstLine === undefined ? 202 : o.firstLine },
    keepNext: o.keepNext,
  });
}

function heading(roman, text) {
  return new Paragraph({
    children: [run(`${roman}. `, { smallCaps: true }), run(text, { smallCaps: true })],
    alignment: AlignmentType.CENTER,
    spacing: { before: 160, after: 80 },
    keepNext: true,
  });
}

function sub(letter, text) {
  return new Paragraph({
    children: [run(`${letter}. ${text}`, { italics: true })],
    spacing: { before: 100, after: 60 },
    keepNext: true,
  });
}

// "1) text" style numbered step with hanging indent
function step(label, parts) {
  const children = [run(`${label} `)].concat((Array.isArray(parts) ? parts : [parts]).map((p) => (typeof p === "string" ? run(p) : p)));
  return new Paragraph({
    children,
    alignment: AlignmentType.JUSTIFIED,
    spacing: { after: 30, line: 228 },
    indent: { left: 360, hanging: 360 },
  });
}

function eq(parts, n) {
  const runs = (Array.isArray(parts) ? parts : [parts]).map((p) => (typeof p === "string" ? run(p, { italics: true }) : p));
  return new Paragraph({
    children: [new TextRun({ children: [new Tab()], font: FONT })].concat(runs, [new TextRun({ children: [new Tab(), `(${n})`], font: FONT, size: 20 })]),
    tabStops: [{ type: TabStopType.CENTER, position: COL_W / 2 }, { type: TabStopType.RIGHT, position: COL_W }],
    spacing: { before: 60, after: 60 },
  });
}

function figure(file, type, widthPx, heightPx, caption) {
  return [
    new Paragraph({
      children: [new ImageRun({ type, data: fs.readFileSync(P(file)), transformation: { width: widthPx, height: heightPx },
        altText: { title: caption, description: caption, name: file } })],
      alignment: AlignmentType.CENTER, spacing: { before: 100, after: 40 }, keepNext: true,
    }),
    new Paragraph({ children: [run(caption, { size: 16 })], alignment: AlignmentType.CENTER, spacing: { after: 120 } }),
  ];
}
const fig = (file, type, w, h, cap, width = 320) => figure(file, type, width, Math.round(width * h / w), cap);

const thin = { style: BorderStyle.SINGLE, size: 4, color: "000000" };
const borders = { top: thin, bottom: thin, left: thin, right: thin };

function table(roman, title, widths, rows) {
  const total = widths.reduce((a, b) => a + b, 0);
  const trs = rows.map((r, ri) => new TableRow({
    tableHeader: ri === 0,
    children: r.map((c, ci) => new TableCell({
      borders,
      width: { size: widths[ci], type: WidthType.DXA },
      shading: ri === 0 ? { fill: "E7E6E6", type: ShadingType.CLEAR, color: "auto" } : undefined,
      margins: { top: 30, bottom: 30, left: 60, right: 60 },
      children: [new Paragraph({ children: [run(String(c), { size: 15, bold: ri === 0 })], alignment: ci === 0 ? AlignmentType.LEFT : AlignmentType.CENTER })],
    })),
  }));
  return [
    new Paragraph({ children: [run(`TABLE ${roman}`, { size: 16 })], alignment: AlignmentType.CENTER, spacing: { before: 120, after: 0 }, keepNext: true }),
    new Paragraph({ children: [run(title, { size: 16, smallCaps: true })], alignment: AlignmentType.CENTER, spacing: { after: 60 }, keepNext: true }),
    new Table({ width: { size: total, type: WidthType.DXA }, columnWidths: widths, rows: trs, alignment: AlignmentType.CENTER }),
    new Paragraph({ children: [], spacing: { after: 80 } }),
  ];
}

function ref(n, text) {
  return new Paragraph({
    children: [run(`[${n}]`, { size: 16 }), new TextRun({ children: [new Tab()], font: FONT, size: 16 }), run(text, { size: 16 })],
    tabStops: [{ type: TabStopType.LEFT, position: 400 }],
    indent: { left: 400, hanging: 400 },
    alignment: AlignmentType.LEFT,
    spacing: { after: 30, line: 220 },
  });
}

// ---------- title block (single column) ----------
const noBorder = { style: BorderStyle.NONE, size: 0, color: "FFFFFF" };
const noBorders = { top: noBorder, bottom: noBorder, left: noBorder, right: noBorder };
const CSE = "School of AI and Emerging Technologies";
const authors = [
  ["Himanshu Srivastava", CSE, "srivastavahimanshu071@gmail.com"],
  ["Anurag Patel", CSE, "iamanuragpatel13@gmail.com"],
  ["Siddhank Kashyap", CSE, "siddhankkashyap@gmail.com"],
  ["Jobanpreet Singh", "School of AI and Emerging Technologies", "jobanpreet1992@gmail.com"],
];
const authorCellW = 3422;
const authorCell = (author) => new TableCell({
  borders: noBorders,
  width: { size: authorCellW, type: WidthType.DXA },
  children: author ? [
    new Paragraph({ children: [run(author[0], { size: 22 })], alignment: AlignmentType.CENTER }),
    new Paragraph({ children: [run(author[1], { size: 18, italics: true })], alignment: AlignmentType.CENTER }),
    new Paragraph({ children: [run("Lovely Professional University", { size: 18, italics: true })], alignment: AlignmentType.CENTER }),
    new Paragraph({ children: [run("Phagwara, Punjab, India", { size: 18 })], alignment: AlignmentType.CENTER }),
    new Paragraph({ children: [run(author[2], { size: 18 })], alignment: AlignmentType.CENTER, spacing: { after: 160 } }),
  ] : [new Paragraph({ children: [] })],
});
// IEEE layout: three authors on the first row, the fourth centred below
const authorTable = new Table({
  width: { size: authorCellW * 3, type: WidthType.DXA },
  columnWidths: [authorCellW, authorCellW, authorCellW],
  alignment: AlignmentType.CENTER,
  rows: [
    new TableRow({ children: authors.slice(0, 3).map(authorCell) }),
    new TableRow({ children: [authorCell(null), authorCell(authors[3]), authorCell(null)] }),
  ],
});

const titleSection = [
  new Paragraph({
    children: [run("Real-Time Obstacle Detection and Collision Avoidance System for Locomotives Using Forward-Facing Cameras", { size: 48 })],
    alignment: AlignmentType.CENTER, spacing: { after: 240 },
  }),
  authorTable,
  new Paragraph({ children: [], spacing: { after: 200 } }),
];

// ---------- body (two columns) ----------
const B = [];
const add = (...xs) => xs.flat().forEach((x) => B.push(x));

// ---- body of the rewritten paper (spliced into the paper generator) ----
// rich(): "_{x}" becomes a subscript, everything else plain text
const rich = (text, o = {}) => {
  const out = [];
  const re = /_\{([^}]*)\}/g;
  let last = 0, m;
  while ((m = re.exec(text))) {
    if (m.index > last) out.push(run(text.slice(last, m.index), o));
    out.push(run(m[1], Object.assign({}, o, { sub: true })));
    last = re.lastIndex;
  }
  if (last < text.length) out.push(run(text.slice(last), o));
  return out;
};
const PR = (text, o = {}) => para(rich(text, o), o);
const EQ = (text, n) => eq(rich(text, { italics: true }), n);

add(new Paragraph({
  children: [run("Abstract", { size: 18, bold: true, italics: true }), run("—A locomotive has a long braking distance, which can leave the driver with little time to respond when a person, animal, vehicle or other obstruction enters the track. This paper presents RailGuard, a camera-based driver-assistance prototype designed to identify potential obstacles in the forward railway scene and provide warnings based on their estimated position and the train's stopping distance. The system processes each video frame through five connected functions: rail-corridor extraction using contrast enhancement and edge/line detection; object detection with YOLOv8; multi-object tracking with ByteTrack and a track re-linking rule; monocular distance estimation using object-size and ground-plane cues; and a risk-assessment module that considers track overlap, approach behaviour, time to collision and estimated stopping distance. The YOLOv8n detector was fine-tuned on a 619-image railway-obstacle dataset. After near-duplicate images were grouped within individual data splits, the detector achieved 0.909 mAP@0.5, compared with 0.960 on the original split. Person AP@0.5 increased from 0.295 for the stock COCO model to 0.859 after fine-tuning. In a synthetic scene with known geometry, the mean absolute distance error was 0.33 m over a range of up to 60 m. At 30 km/h, the system issued a warning when the estimated obstacle distance was 57.3 m, compared with a calculated stopping distance of 51.4 m. In a short real train-camera clip, the YOLOv8s configuration produced a warning or emergency-level alert for five of six labelled crossing events; no high-level alert was produced over 1,436 frames of clear-track footage. These results are preliminary: the synthetic distance test uses matched camera assumptions, the real-event sample is small, and the best observed camera range remains insufficient for higher-speed operation. RailGuard should therefore be treated as a research prototype rather than a certified railway safety system.", { size: 18, bold: true })],
  alignment: AlignmentType.JUSTIFIED, spacing: { after: 80 },
}));
add(new Paragraph({
  children: [run("Keywords", { size: 18, bold: true, italics: true }), run("—Railway safety, Obstacle detection, YOLOv8, Collision warning, Monocular distance estimation, Object tracking.", { size: 18, bold: true })],
  alignment: AlignmentType.JUSTIFIED, spacing: { after: 120 },
}));

// I. Introduction
add(heading("I", "Introduction"));
add(PR("Unlike road vehicles, a train cannot steer around an obstruction. Its practical response is to reduce speed or stop, and this can require a substantial distance. The distance depends on speed, braking performance, train configuration, gradient, brake response and operating conditions. As an illustrative calculation, assuming a two-second driver reaction time and constant emergency deceleration of 1.0 m/s², the stopping distance is approximately 172 m at 60 km/h and 441 m at 100 km/h. These values are simplified estimates rather than operating limits for a particular locomotive; actual braking performance must be established from railway-specific data."));
add(PR("Obstacles may include people crossing the line, livestock, vehicles at level crossings, fallen trees and other objects. Detecting these hazards from the locomotive can be difficult when visibility is reduced by darkness, fog, rain, curves, cluttered station environments or partial occlusion. Indian railway safety reports and public statements describe the continuing impact of animal run-overs and railway-related fatalities [1]–[3]. The figures cited in those sources refer to different event categories and reporting periods, so they should not be interpreted as a single directly comparable statistic."));
add(PR("Existing railway protection systems primarily address train movement, signalling and separation. Track circuits indicate occupancy of a section, while Kavach is an automatic train protection system that monitors relevant operating conditions and can intervene when required [4]. Such systems serve an essential safety function, but they are not a substitute for forward visual recognition of every unexpected object on the track. Commercial products and research systems have therefore explored camera-based and multi-sensor obstacle perception, including combinations of visible, infrared, LiDAR and radar sensing [5]–[7]."));
add(PR("This study investigates a lower-cost alternative: a forward-facing RGB camera connected to a laptop-class computing platform. The aim is not to replace certified signalling or train-protection equipment. Instead, RailGuard explores whether a conventional camera and accessible computer-vision components can provide an interpretable warning layer for selected low-speed scenarios."));
add(PR("The main contributions are: (1) an integrated pipeline combining rail-corridor extraction, object detection, tracking, monocular range estimation and stopping-distance-aware warning logic; (2) a corridor-overlap and approach test intended to distinguish objects on or moving towards the track from nearby objects; (3) a re-linking rule intended to preserve short-lived object tracks when detector identities change; and (4) an evaluation using a scene-grouped detector split, a synthetic distance-controlled sequence and a small set of real train-camera crossing events. The evaluation also examines the limitations caused by camera range, dataset size and domain shift."));

// II. Related work
add(heading("II", "Related Work"));
add(sub("A", "Object Detection and Tracking"));
add(PR("Deep-learning object detectors have made it practical to locate and classify several object categories in a single image. The original YOLO formulation treated detection as a unified prediction task, while region-proposal approaches such as Faster R-CNN use a multi-stage process [8], [9]. SSD introduced predictions across multiple feature-map scales [10], and later YOLO variants continued to develop the speed–accuracy trade-off [11]. This paper uses the Ultralytics YOLOv8 implementation [12], initialized with weights trained on the COCO dataset [13]. COCO provides useful general object categories, but its images do not represent the viewpoint and appearance conditions of a locomotive cab consistently."));
add(PR("For temporal association, RailGuard uses ByteTrack [14]. The tracker associates detections across successive frames and can use lower-confidence detections when matching them to existing tracks. This is useful when an object is partly hidden or blurred. The implementation adds a short-term re-linking rule for cases in which a person is detected again under a new track identifier."));
add(sub("B", "Rail-Corridor Extraction"));
add(PR("Traditional image-processing methods remain useful for estimating the region occupied by the rails. Canny edge detection identifies image intensity boundaries, and the Hough transform can convert edge evidence into candidate line segments [15], [16]. Contrast-limited adaptive histogram equalization (CLAHE) can improve local contrast in frames with uneven illumination [17]. Earlier railway studies have used geometric reasoning and dynamic programming to extract rail boundaries [18]. Learning-based alternatives, including RailNet and row-based rail-detection networks, have been proposed to handle more varied rail appearances [19], [20]. RailSem19 provides semantic annotations for railway-scene understanding and is a relevant resource for future segmentation-based work [21]."));
add(sub("C", "Railway Obstacle Detection and Range Estimation"));
add(PR("Recent railway research has examined lightweight convolutional detectors, convolution–transformer combinations, segmentation-based methods and open-set obstacle detection [22]–[25]. These studies address different datasets and tasks; their reported scores should not be compared directly without considering the evaluation protocol. The OSDaR23 dataset is another useful resource because it includes synchronized recordings from multiple sensor types [6]. Object-level augmentation has also been explored as a way to increase the representation of distant obstacles in limited railway datasets [26]."));
add(PR("Estimating the distance to an object from a monocular image is challenging because apparent object size changes with range and because real object dimensions are not fixed. Earlier camera-based approaches have used ground-plane geometry and bounding-box features for range estimation [27], [28]. The pinhole-camera model provides the geometric basis for relating image measurements to scene dimensions [29]. Railway-specific work has also investigated mapping image points onto the track plane using a homography, including approaches using thermal imagery [30]. Further work has considered bounding-box augmentation for long-range estimation [31]."));
add(PR("A review by Ristić-Durrant and colleagues identifies long-range detection, distance estimation and the limited availability of suitable railway data as important challenges for on-board obstacle detection [7]. Building on that context, RailGuard focuses on integrating the individual functions into one transparent prototype. Its objective is not to claim that each component is new in isolation, but to examine how they behave together under the particular constraints of a camera-only, low-cost setup."));

// III. System design and methodology
add(heading("III", "System Design and Methodology"));
add(sub("A", "Processing Pipeline"));
add(PR("Each input frame is processed by the same sequence of modules (Fig. 1). First, the system estimates the rail corridor. Second, YOLOv8 detects candidate objects and ByteTrack associates them over time. Third, the system estimates the distance to each detection. Fourth, it checks whether the object overlaps the corridor or is moving towards it. Finally, a rule-based risk module compares the object's estimated range and time to collision with the calculated stopping distance. The highest alert level generated by any tracked object is displayed to the operator."));
add(fig("fig_flowchart.png", "png", 1131, 1971, "Fig. 1. RailGuard per-frame processing pipeline", 200));
add(sub("B", "Rail Detection and Corridor Construction"));
add(PR("The frame is converted to grayscale and enhanced using CLAHE, followed by Gaussian smoothing. Canny edge detection is applied within a trapezoidal region of interest in front of the locomotive. Candidate line segments are extracted with the probabilistic Hough transform. Near-horizontal segments, which are likely to correspond to sleepers or other scene structures, are rejected. The remaining segments are separated into left- and right-rail candidates using their slopes."));
add(PR("For each side, the implementation retains the innermost cluster of line segments to reduce interference from ballast boundaries, platforms and adjacent tracks. A line of the form x = a·y + b is fitted by least squares and smoothed over time using an exponential moving average. The region between the two estimated rails defines the base corridor. The corridor is widened by 35% on each side to approximate the locomotive's width and to provide a margin for obstacle overlap. It terminates near the estimated vanishing point. This geometric approach is computationally simple, but its reliability can decrease on sharp curves, complex junctions and scenes where the rail edges are poorly visible."));
add(sub("C", "Detection, Tracking and Re-Linking"));
add(PR("YOLOv8 is used to detect objects in each frame, with a confidence threshold of 0.25 for person detections and 0.35 for other classes. ByteTrack associates detections between frames and assigns track identifiers. A supplementary re-linking rule is applied when a recently lost track is likely to have reappeared. A new detection may inherit the history of a lost track when it appears within 0.5 seconds and within 1.5 times the previous bounding-box size of the last known position. The purpose is to reduce track fragmentation caused by motion blur, brief occlusion or intermittent detection. These thresholds are implementation settings and require validation on a larger independent dataset."));
add(sub("D", "Monocular Distance Estimation"));
add(PR("RailGuard combines two estimates: an object-size estimate and a ground-plane estimate. Let W be the image width in pixels and HFOV the camera's horizontal field of view. The focal length in pixels is approximated by:"));
add(EQ("f = (W/2) / tan(HFOV/2)", 1));
add(PR("If an object has an assumed real-world height H_{o} and its detected bounding box has pixel height h, the size-based range estimate is:", { noIndent: true }));
add(EQ("D_{s} = f · H_{o} / h", 2));
add(PR("The ground-plane estimate uses camera height H_{c}, camera pitch θ, the vertical coordinate y_{b} of the bottom of the object box and the vertical image centre c_{y}:", { noIndent: true }));
add(EQ("D_{g} = H_{c} / tan(θ + atan((y_{b} − c_{y}) / f))", 3));
add(PR("The two estimates are fused using a distance-dependent weight:", { noIndent: true }));
add(EQ("D = w·D_{g} + (1 − w)·D_{s},  w = max(0, 1 − D_{g}/80)", 4));
add(PR("This weighting gives greater influence to the ground-plane estimate at shorter ranges and gradually reduces that influence as the estimated distance increases. The method depends on camera calibration, a reasonably level ground-plane assumption and the assumed physical height of the object. It should not be interpreted as a general-purpose metric-depth solution for arbitrary scenes."));
add(sub("E", "On-Track and Approach Assessment"));
add(PR("An object is treated as being on the track when at least 30% of the bottom edge of its bounding box lies inside the rail corridor at the corresponding image row. If this condition is not met, the lateral gap g between the box and corridor is measured in units of the corridor width at that row. Normalizing the gap by corridor width is intended to reduce the effect of perspective."));
add(PR("An object outside the corridor is considered to be approaching it only when three conditions are met: g is no greater than one corridor width; the gap is closing at more than 0.2 corridor widths per second; and the predicted time to enter the corridor is at most 1.5 seconds. Static categories such as trees, rocks and discarded objects are not assigned an approach trajectory by this rule. This distinction is a heuristic and may not capture every possible hazard trajectory."));
add(sub("F", "Risk Assessment and Alert Levels"));
add(PR("The estimated stopping distance is calculated as the sum of the distance travelled during the assumed reaction interval and the braking distance under constant deceleration:"));
add(EQ("d_{stop} = v·t_{r} + v² / (2a)", 5));
add(PR("where v is train speed, t_{r} is the assumed reaction time and a is the assumed deceleration magnitude. The closing speed v_{c} is estimated from a linear fit to the object-distance history over the preceding second. If insufficient history is available, train speed is used as a fallback. Time to collision is then approximated by:", { noIndent: true }));
add(EQ("TTC = D / v_{c}", 6));
add(PR("An object must satisfy the on-track condition for three consecutive frames before a WARNING or EMERGENCY alert can be triggered. The system uses five alert levels, summarized in Table I. The alert rules are software decision thresholds, not railway operating instructions."));
add(table("I", "Alert levels and displayed actions", [1050, 2650, 1260], [
  ["Level", "Condition (as implemented)", "Displayed action"],
  ["CLEAR", "No detected object in or near the corridor", "Proceed"],
  ["MONITOR", "Object partly overlaps the corridor", "Stay alert"],
  ["CAUTION", "Object is on track but not yet confirmed, is beyond the warning band, or is approaching from outside the corridor", "Sound horn"],
  ["WARNING", "On-track object within 1.5 × stopping distance or TTC ≤ 8 s; or approaching object within 1.5 × stopping distance", "Reduce speed"],
  ["EMERGENCY", "Confirmed on-track object within the stopping distance or TTC ≤ 4 s", "Emergency brake"],
]));
add(PR("The highest alert level across all current object tracks is shown in the operator display. The display includes the estimated corridor, labelled detections, estimated range, TTC, train speed and stopping distance. Detection and alert information is also written to a CSV log for subsequent analysis."));

// IV. Data and experimental setup
add(heading("IV", "Data and Experimental Setup"));
add(sub("A", "Video Selection"));
add(PR("The real-video evaluation used purposive sampling of publicly available footage recorded from cameras mounted at the front of trains (Table II). The selected clips were intended to include daytime and nighttime scenes, straight and curved track, stations and level crossings. Footage recorded from behind the driver was excluded because the system could identify the driver as an obstacle. A 58-second segment from a compilation of near-miss events was retained only where the view came from a train-front camera; unrelated CCTV views were excluded. Six person-crossing events in this segment were labelled by reviewing the clip frame by frame. The clear-track EMU clip was not used to tune any threshold."));
add(table("II", "Test videos", [1750, 1610, 1600], [
  ["Video source", "Conditions represented", "Evaluation purpose"],
  ["Indian EMU roof camera", "Daytime, multi-track yard", "Check false alerts on clear track"],
  ["Indian locomotive track camera", "Night", "Assess rail extraction in low illumination"],
  ["Train-camera near-miss segment (58 s)", "Day, dusk and night; stations and crossings", "Score alerts for labelled crossing events"],
  ["UK driver's-eye view", "Daytime, straight track", "Observe rail extraction"],
  ["Swiss cab view", "Curves and level crossings", "Observe behaviour on curves"],
  ["Synthetic sequence", "Known camera geometry and object positions", "Measure range error and alert timing"],
]));
add(sub("B", "Detector Dataset and Split"));
add(PR("The detector was fine-tuned using the Railway Track Obstacle Detection dataset hosted on Roboflow Universe [32], which contains 619 images at 640 × 640 resolution under a CC BY 4.0 licence. Class labels differing only in capitalization were merged before training, giving six classes: person, animal, tree, trash, car and rock. The images include bursts from the same or closely related scenes, so a perceptual-hash comparison was used to identify near-duplicate images across the original partitions. The analysis found that 46 of the 67 images in the original test partition had a near-duplicate in the training partition."));
add(PR("To reduce this leakage, related images were grouped by scene and assigned to only one partition; after regrouping, no test image has a near-duplicate in the training set. The resulting scene-grouped split is reported in Table III. Car and rock are almost absent (8 and 3 training boxes, none in the test partition), so the class-wise evaluation covers person, animal, tree and trash, and the aggregate score should be read in light of the uneven class distribution."));
add(table("III", "Scene-grouped dataset split (boxes per class)", [800, 650, 650, 650, 600, 600, 510, 500], [
  ["Split", "Images", "Person", "Animal", "Tree", "Trash", "Car", "Rock"],
  ["Train", "433", "1,573", "663", "704", "182", "8", "3"],
  ["Validation", "124", "462", "188", "268", "43", "3", "0"],
  ["Test", "62", "248", "150", "176", "6", "0", "0"],
]));
add(sub("C", "Model Configuration and Hardware"));
add(PR("Three YOLOv8 model sizes (nano, small and medium) were considered. YOLOv8n, with approximately 3.2 million parameters, was fine-tuned for 30 epochs using batch size 8 and image size 640; training on the scene-grouped split took about 1.5 hours. Stock COCO-pretrained small and medium models were also evaluated on real footage. ByteTrack was used for temporal association, while Canny edge detection and the probabilistic Hough transform provided model-free rail extraction. All experiments ran on a laptop with an Intel Core i5-1235U CPU and 16 GB RAM, without a GPU, under Windows 11, using Python 3.13, Ultralytics 8.4.197, PyTorch 2.15 (CPU) and OpenCV 5.0. Frame rates reported in Section V are pipeline frame rates on this machine."));
add(sub("D", "Synthetic Distance Test"));
add(PR("A synthetic sequence was generated using a pinhole-camera model with a 60° horizontal field of view, a camera height of 3 m and a downward pitch of 2°. The scene represented Indian broad-gauge track with a gauge of 1.676 m. One person sprite moved along the track, while another person stood 4.5 m beside it. Their distances were known for each frame, allowing direct calculation of range error and checking whether the bystander generated an alert. Because the estimator and synthetic scene use the same camera model, this test evaluates implementation consistency; it does not establish real-world distance accuracy."));
add(sub("E", "Evaluation Measures"));
add(PR("Detector performance is reported using precision, recall, mAP@0.5 and mAP@0.5:0.95. The synthetic sequence is assessed using mean absolute distance error and alert timing relative to the calculated stopping distance. The real-video test is reported at event level: the number of labelled crossing events that reached WARNING or EMERGENCY, the number that reached at least CAUTION, alerts outside labelled events and measured frame rate. A separate clear-track clip is used to count high-level alerts over 1,436 frames."));

// V. Results
add(heading("V", "Results"));
add(sub("A", "Object-Detection Performance"));
add(PR("On the scene-grouped test set of 62 images and 580 annotated boxes, the fine-tuned YOLOv8n achieved 0.895 precision, 0.854 recall, 0.909 mAP@0.5 and 0.488 mAP@0.5:0.95. The class-wise values are shown in Table IV and the precision–recall curves in Fig. 2. The trash result is based on only six test boxes and should be treated as highly uncertain."));
add(table("IV", "Fine-tuned YOLOv8n, scene-grouped test split", [1160, 950, 950, 950, 950], [
  ["Class", "Precision", "Recall", "mAP@0.5", "mAP@0.5:0.95"],
  ["All", "0.895", "0.854", "0.909", "0.488"],
  ["Animal", "0.902", "0.794", "0.864", "0.497"],
  ["Person", "0.883", "0.819", "0.859", "0.338"],
  ["Trash", "0.905", "0.833", "0.955", "0.504"],
  ["Tree", "0.890", "0.970", "0.960", "0.616"],
]));
add(PR("On the original split, the same training recipe produced 0.960 mAP@0.5 and 0.565 mAP@0.5:0.95. The lower scores on the scene-grouped split indicate that near-duplicate images had made the original test result optimistic. On the grouped test images, person AP@0.5 increased from 0.295 for stock YOLOv8n to 0.859 for the fine-tuned model (Table V)."));
add(table("V", "Stock vs fine-tuned, person class (grouped test split)", [1560, 850, 850, 850, 850], [
  ["Model", "P", "R", "AP@0.5", "AP@0.5:0.95"],
  ["YOLOv8n (COCO)", "0.443", "0.323", "0.295", "0.072"],
  ["YOLOv8n (fine-tuned)", "0.883", "0.819", "0.859", "0.338"],
]));
add(fig("fig_pr.png", "png", 2250, 1500, "Fig. 2. Precision–recall curves of the fine-tuned detector on the scene-grouped test split"));
add(sub("B", "Synthetic Distance and Alert Timing"));
add(PR("At 30 km/h, the stopping-distance model gives d_{stop} = 51.4 m under the selected reaction-time and deceleration assumptions. With the 640-pixel input, YOLOv8n first detected the synthetic person at 21.3 m, which is inside the calculated stopping distance. Increasing the input size to 1,280 pixels extended the detection range to 58.0 m (Table VI). In that configuration, WARNING was triggered at 57.3 m and EMERGENCY at 50.0 m (Fig. 4). Thus, the warning threshold was crossed just beyond the modelled stopping distance, while the emergency threshold was crossed slightly inside it. The mean absolute distance error was 0.33 m over the 0–60 m test range: 0.09 m for 0–20 m, 0.24 m for 20–40 m and 0.66 m for 40–60 m (Fig. 3). The bystander standing 4.5 m beside the track did not trigger an alert."));
add(table("VI", "Synthetic scene at 30 km/h (stopping distance 51.4 m)", [1500, 650, 750, 750, 750, 560], [
  ["Model and input size", "FPS", "Range (m)", "WARNING at (m)", "EMERG. at (m)", "False alarms"],
  ["YOLOv8n, 640*", "13.7", "21.3", "20.0", "20.0", "0"],
  ["YOLOv8s, 640", "5.8", "26.7", "26.0", "26.0", "0"],
  ["YOLOv8n, 1280", "4.7", "58.0", "57.3", "50.0", "0"],
]));
add(PR("* Measured before the approach test and re-linking were added. The synthetic test uses controlled rendering and should not be presented as evidence that the same error will be achieved on operational railway footage.", { size: 16, noIndent: true }));
add(fig("fig_distance_vs_gt.png", "png", 900, 480, "Fig. 3. Estimated vs ground-truth distance (synthetic scene, 1280 px)"));
add(fig("fig_risk_timeline.png", "png", 900, 390, "Fig. 4. Alert level against true distance; the dotted line marks the stopping distance"));
add(sub("C", "Real Train-Camera Events and Clear-Track Footage"));
add(PR("Six person-crossing events were labelled in the 58-second train-camera segment (Table VII). The approach test and re-linking increased the number of events reaching WARNING or EMERGENCY for YOLOv8n from three to four. YOLOv8s reached WARNING or EMERGENCY for five of the six events and produced at least a CAUTION alert for all six, at approximately 7.6 FPS (Fig. 5, Fig. 6). It also produced eight alert frames outside the labelled events, associated with a car at a level crossing and a person beside the track at night. These may represent borderline hazards rather than unambiguous false positives."));
add(table("VII", "Real train-camera clip, six crossing events", [1640, 830, 830, 830, 830], [
  ["Model / configuration", "Events WARNING or EMERG.", "Events at least CAUTION", "Alert frames outside events", "FPS"],
  ["YOLOv8n fine-tuned*", "3/6", "3/6", "0", "~5.5"],
  ["YOLOv8n COCO*", "3/6", "5/6", "0", "~11"],
  ["YOLOv8n COCO", "4/6", "5/6", "0", "~11"],
  ["YOLOv8s COCO", "5/6", "6/6", "8", "~7.6"],
  ["YOLOv8m COCO*", "3/6", "5/6", "11", "2.4"],
]));
add(PR("* Measured before the approach test and re-linking were added.", { size: 16, noIndent: true }));
add(fig("fig_grid.jpg", "jpg", 1920, 720, "Fig. 5. Alerts on real train-camera footage: an approaching cyclist (WARNING) and people crossing by night and day (EMERGENCY)"));
add(fig("fig_night.jpg", "jpg", 1280, 720, "Fig. 6. EMERGENCY for a person crossing in front of a train at night"));
add(PR("On 1,436 frames from an Indian EMU clip showing clear multi-track running, neither YOLOv8n nor YOLOv8s produced a CAUTION, WARNING or EMERGENCY alert (Fig. 7). This result suggests that the corridor logic rejected objects on adjacent tracks and platforms in that particular clip. It does not establish a general false-alarm rate across the full range of railway environments."));
add(fig("fig_emu.jpg", "jpg", 1280, 720, "Fig. 7. Clear track on Indian EMU footage: no alert"));

// VI. Discussion
add(heading("VI", "Discussion"));
add(PR("The experiments show that the proposed components can be connected into a functioning warning prototype, but they also expose several limitations. First, the scene-grouped detector score is lower than the score obtained from the original split. This demonstrates why visually related frames should be kept within a single partition when evaluating railway video datasets. Even after fine-tuning, the model performed less consistently on the short real train-camera clip than its dataset score might suggest. This difference is consistent with a domain shift between the Roboflow images and operational footage."));
add(PR("Second, the most important practical limitation is detection range. The best synthetic configuration reached approximately 58 m, whereas the simplified stopping-distance calculation gives 172 m at 60 km/h and 441 m at 100 km/h. The present camera-only configuration therefore cannot provide the required lead distance at those speeds. Increasing image resolution extended the range in the synthetic test but reduced the measured frame rate. A larger detector did not automatically improve the event-level result. Camera optics, image resolution, exposure, object size, motion blur and environmental conditions all influence the usable detection distance."));
add(PR("Third, the range-estimation test is deliberately controlled. Because the synthetic scene and estimator share the same camera model, the 0.33 m mean absolute error primarily demonstrates that the implementation is consistent under its own assumptions. Real-world validation requires independent camera calibration, measured object dimensions, surveyed distances and a larger set of objects at different ranges and positions."));
add(PR("Fourth, the real-event sample contains only six crossing events, and the alert thresholds were tuned using the same short clip. The event results may therefore be optimistic. A stronger evaluation should use a larger set of unseen recordings from different locomotives, routes, cameras, weather conditions and times of day. It should also report event-level precision and recall with clear rules for deciding whether an alert outside a labelled event is a false positive or a legitimate warning."));
add(PR("Finally, the geometric rail detector can fail on sharp curves or when fences, platforms and neighbouring structures resemble rail boundaries. Small or blurred people at night may appear for only a few frames, and the monocular range estimate depends on assumed object height and camera calibration. The current system has not been validated for safety-critical use, and its alert labels must not be interpreted as instructions to operate or brake a train."));

// VII. Conclusion
add(heading("VII", "Conclusion and Future Work"));
add(PR("This paper presented RailGuard, a forward-camera obstacle-detection and warning prototype for locomotive scenes. The system combines classical rail-corridor extraction, YOLOv8 object detection, ByteTrack tracking, a short-term track re-linking rule, monocular range estimation and a stopping-distance-based risk engine. On a scene-grouped test split, the fine-tuned detector achieved 0.909 mAP@0.5. In a controlled synthetic sequence, the mean absolute range error was 0.33 m up to 60 m. On a short real train-camera clip, the YOLOv8s configuration produced WARNING or EMERGENCY alerts for five of six labelled crossing events, while a separate clear-track clip produced no high-level alerts over 1,436 frames."));
add(PR("These results are preliminary and do not demonstrate that the system can prevent collisions in operational service. In particular, the available detection range is substantially shorter than the calculated stopping distance at moderate and high train speeds. Future work should investigate a telephoto camera alongside the wide-angle camera, region-focused or tiled inference, and thermal sensing for low-light conditions. Rail segmentation models trained on railway-specific data such as RailSem19 may improve curve handling. The dataset should be expanded with independently recorded Indian railway footage, including people, livestock, vehicles, fallen trees and level-crossing scenarios. Distance estimates should be validated against surveyed real-world measurements, and the system should be tested on embedded hardware under representative operating conditions. Any future integration with certified train-protection equipment would require formal safety engineering, independent validation and regulatory approval."));


add(new Paragraph({ children: [run("References", { smallCaps: true })], alignment: AlignmentType.CENTER, spacing: { before: 160, after: 80 }, keepNext: true }));
const refs = [
  "Ministry of Railways, Government of India, \"Various measures by Indian Railways to prevent cattle run over incidents,\" Press Information Bureau, Feb. 3, 2023. [Online]. Available: https://pib.gov.in/PressReleaseIframePage.aspx?PRID=1896099",
  "All India Radio News, \"Environment Minister informs LS: 81 elephants died in train accidents over five years,\" Jul. 28, 2025. [Online]. Available: https://www.newsonair.gov.in/environment-minister-informs-ls-81-elephants-died-in-train-accident-over-five-years",
  "National Crime Records Bureau, Accidental Deaths & Suicides in India 2023. New Delhi, India: Ministry of Home Affairs, Government of India, 2025.",
  "Press Information Bureau, Government of India, \"Kavach: The shield of safety – India's cutting-edge automatic train protection system,\" backgrounder, Dec. 10, 2024. [Online]. Available: https://static.pib.gov.in/WriteReadData/specificdocs/documents/2024/dec/doc20241210468801.pdf",
  "Knorr-Bremse, \"Environment observation: Environmental detection for a safe train traffic,\" product page. [Online]. Available: https://rail.knorr-bremse.com/en/in/portfolio/products-and-systems/digital-solutions/environment-observation/ (accessed Nov. 3, 2026).",
  "R. Tagiew et al., \"OSDaR23: Open sensor data for rail 2023,\" in Proc. 8th Int. Conf. Robot. Autom. Eng. (ICRAE), Singapore, 2023, pp. 270–276, doi: 10.1109/ICRAE59816.2023.10458449.",
  "D. Ristić-Durrant, M. Franke, and K. Michels, \"A review of vision-based on-board obstacle detection and distance estimation in railways,\" Sensors, vol. 21, no. 10, Art. no. 3452, 2021, doi: 10.3390/s21103452.",
  "J. Redmon, S. Divvala, R. Girshick, and A. Farhadi, \"You only look once: Unified, real-time object detection,\" in Proc. IEEE Conf. Comput. Vis. Pattern Recognit. (CVPR), 2016, pp. 779–788, doi: 10.1109/CVPR.2016.91.",
  "S. Ren, K. He, R. Girshick, and J. Sun, \"Faster R-CNN: Towards real-time object detection with region proposal networks,\" in Advances in Neural Information Processing Systems 28 (NIPS), 2015, pp. 91–99.",
  "W. Liu et al., \"SSD: Single shot multibox detector,\" in Computer Vision – ECCV 2016, LNCS, vol. 9905. Cham, Switzerland: Springer, 2016, pp. 21–37, doi: 10.1007/978-3-319-46448-0_2.",
  "C.-Y. Wang, A. Bochkovskiy, and H.-Y. M. Liao, \"YOLOv7: Trainable bag-of-freebies sets new state-of-the-art for real-time object detectors,\" in Proc. IEEE/CVF Conf. Comput. Vis. Pattern Recognit. (CVPR), 2023, pp. 7464–7475, doi: 10.1109/CVPR52729.2023.00721.",
  "G. Jocher, A. Chaurasia, and J. Qiu, \"Ultralytics YOLOv8,\" version 8.0.0, 2023. [Online]. Available: https://github.com/ultralytics/ultralytics",
  "T.-Y. Lin et al., \"Microsoft COCO: Common objects in context,\" in Computer Vision – ECCV 2014, LNCS, vol. 8693. Cham, Switzerland: Springer, 2014, pp. 740–755, doi: 10.1007/978-3-319-10602-1_48.",
  "Y. Zhang et al., \"ByteTrack: Multi-object tracking by associating every detection box,\" in Computer Vision – ECCV 2022, LNCS, vol. 13682. Cham, Switzerland: Springer, 2022, pp. 1–21, doi: 10.1007/978-3-031-20047-2_1.",
  "J. Canny, \"A computational approach to edge detection,\" IEEE Trans. Pattern Anal. Mach. Intell., vol. PAMI-8, no. 6, pp. 679–698, Nov. 1986, doi: 10.1109/TPAMI.1986.4767851.",
  "R. O. Duda and P. E. Hart, \"Use of the Hough transformation to detect lines and curves in pictures,\" Commun. ACM, vol. 15, no. 1, pp. 11–15, Jan. 1972, doi: 10.1145/361237.361242.",
  "K. Zuiderveld, \"Contrast limited adaptive histogram equalization,\" in Graphics Gems IV, P. S. Heckbert, Ed. San Diego, CA, USA: Academic Press, 1994, pp. 474–485, doi: 10.1016/B978-0-12-336156-1.50061-6.",
  "F. Kaleli and Y. S. Akgul, \"Vision-based railroad track extraction using dynamic programming,\" in Proc. 12th Int. IEEE Conf. Intell. Transp. Syst. (ITSC), St. Louis, MO, USA, 2009, pp. 1–6, doi: 10.1109/ITSC.2009.5309526.",
  "Y. Wang, L. Wang, Y. H. Hu, and J. Qiu, \"RailNet: A segmentation network for railroad detection,\" IEEE Access, vol. 7, pp. 143772–143779, 2019, doi: 10.1109/ACCESS.2019.2945633.",
  "X. Li and X. Peng, \"Rail detection: An efficient row-based network and a new benchmark,\" in Proc. 30th ACM Int. Conf. Multimedia (MM '22), Lisboa, Portugal, 2022, pp. 6455–6463, doi: 10.1145/3503161.3548050.",
  "O. Zendel et al., \"RailSem19: A dataset for semantic rail scene understanding,\" in Proc. IEEE/CVF Conf. Comput. Vis. Pattern Recognit. Workshops (CVPRW), 2019, pp. 1221–1229, doi: 10.1109/CVPRW.2019.00161.",
  "T. Ye, Z. Zhao, S. Wang, F. Zhou, and X. Gao, \"A stable lightweight and adaptive feature enhanced convolution neural network for efficient railway transit object detection,\" IEEE Trans. Intell. Transp. Syst., vol. 23, no. 10, pp. 17952–17965, 2022, doi: 10.1109/TITS.2022.3156267.",
  "Z. Zhao, J. Kang, B. Wu, T. Ye, and J. Liang, \"AE-Net: A high accuracy and efficient network for railway obstacle detection based on convolution and transformer,\" IEEE Trans. Instrum. Meas., vol. 73, pp. 1–14, 2024, doi: 10.1109/TIM.2024.3372216.",
  "H. Wang, X. Liu, L. Song, Y. Zhang, X. Rong, and Y. Wang, \"Research on a train safety driving method based on fusion of an incremental clustering algorithm and lightweight shared convolution,\" Sensors, vol. 24, no. 15, Art. no. 4951, 2024, doi: 10.3390/s24154951.",
  "M. Brucker, A. Cramariuc, C. von Einem, R. Siegwart, and C. Cadena, \"Local and global information in obstacle detection on railway tracks,\" in Proc. IEEE/RSJ Int. Conf. Intell. Robots Syst. (IROS), Detroit, MI, USA, 2023, pp. 9049–9056, doi: 10.1109/IROS55552.2023.10342174.",
  "M. Franke, V. Gopinath, D. Ristić-Durrant, and K. Michels, \"Object-level data augmentation for deep learning-based obstacle detection in railways,\" Appl. Sci., vol. 12, no. 20, Art. no. 10625, 2022, doi: 10.3390/app122010625.",
  "G. P. Stein, O. Mano, and A. Shashua, \"Vision-based ACC with a single camera: Bounds on range and range rate accuracy,\" in Proc. IEEE Intell. Vehicles Symp. (IV), Columbus, OH, USA, 2003, pp. 120–125, doi: 10.1109/IVS.2003.1212895.",
  "D. Ristić-Durrant, M. Franke, K. Michels, V. Nikolić, M. Banić, and M. Simonović, \"Deep learning-based obstacle detection and distance estimation using object bounding box,\" Facta Universitatis, Ser. Autom. Control Robot., vol. 20, no. 2, pp. 75–85, 2021, doi: 10.22190/FUACR210319006R.",
  "R. Hartley and A. Zisserman, Multiple View Geometry in Computer Vision, 2nd ed. Cambridge, U.K.: Cambridge Univ. Press, 2004, doi: 10.1017/CBO9780511811685.",
  "I. Ćirić, M. Pavlović, M. Banić, M. Simonović, and V. Nikolić, \"AI powered obstacle distance estimation for onboard autonomous train operation,\" Tehnički vjesnik, vol. 29, no. 2, pp. 611–619, 2022, doi: 10.17559/TV-20210223081612.",
  "M. Franke, V. Gopinath, C. Reddy, D. Ristić-Durrant, and K. Michels, \"Bounding box dataset augmentation for long-range object distance estimation,\" in Proc. IEEE/CVF Int. Conf. Comput. Vis. Workshops (ICCVW), 2021, pp. 1669–1677, doi: 10.1109/ICCVW54120.2021.00192.",
  "Railway Research, \"Railway track obstacle detection dataset, v1,\" Roboflow Universe, 2025, license CC BY 4.0. [Online]. Available: https://universe.roboflow.com/railway-research/railway-track-obstacle-detection-gca3w"
];
refs.forEach((r, i) => B.push(ref(i + 1, r)));

const doc = new Document({
  creator: "Himanshu Srivastava, Anurag Patel, Siddhank",
  title: "Real-Time Obstacle Detection and Collision Avoidance System for Locomotives Using Forward-Facing Cameras",
  styles: { default: { document: { run: { font: FONT, size: 20 } } } },
  sections: [
    {
      properties: { page: { size: { width: 11906, height: 16838 }, margin: { top: 1080, bottom: 1440, left: 820, right: 820 } } },
      children: titleSection,
    },
    {
      properties: { type: SectionType.CONTINUOUS, column: { count: 2, space: 346 },
        page: { size: { width: 11906, height: 16838 }, margin: { top: 1080, bottom: 1440, left: 820, right: 820 } } },
      children: B,
    },
  ],
});

Packer.toBuffer(doc).then((buf) => {
  fs.writeFileSync(process.env.OUT || P("RailGuard_Research_Paper.docx"), buf);
  console.log("written");
});
