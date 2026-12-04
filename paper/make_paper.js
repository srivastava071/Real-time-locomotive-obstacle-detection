const fs = require("fs");
const path = require("path");
const {
  Document, Packer, Paragraph, TextRun, ImageRun, Table, TableRow, TableCell,
  AlignmentType, WidthType, BorderStyle, SectionType, Tab, TabStopType, ShadingType,
} = require("docx");

const ROOT = "C:/Users/hp/Documents/sem7/computer_vision_ca";
const P = (f) => path.join(ROOT, "paper", f);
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
const CSE = "School of Computer Science and Engineering";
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

add(new Paragraph({
  children: [run("Abstract", { size: 18, bold: true, italics: true }), run("—Trains need hundreds of metres to stop, so obstacles on the line such as people at crossings, cattle and fallen trees are often seen by the loco pilot too late to avoid a collision. This paper presents RailGuard, a low-cost, camera-only driver-assistance system that runs in real time on a laptop CPU. Each frame from a forward-facing camera passes through five stages: classical rail detection (CLAHE, Canny edges and the probabilistic Hough transform) that builds a danger corridor; YOLOv8 object detection with ByteTrack tracking and a re-linking step for lost identities; monocular distance estimation that fuses an object-size prior with ground-plane geometry; an on-track and approach test; and a physics-based risk engine that compares distance and time-to-collision with the train's stopping distance to issue one of five alert levels. A YOLOv8n model fine-tuned on a 619-image railway obstacle dataset reaches 0.909 mAP@0.5 on a scene-grouped test split that shares no near-duplicate images with training (0.960 on the original, leaky split), and lifts person AP@0.5 from 0.295 for the stock model to 0.859. On a synthetic scene with exact ground truth, the mean distance error is 0.33 m within 60 m, the warning is raised 57 m ahead of a 51.4 m stopping distance at 30 km/h, and a bystander beside the track causes no false alarm. On real train-camera footage the system warns for 5 of 6 people-crossing events at about 7.6 frames per second and raises no alert on 1,436 frames of clear Indian track. Detection range, rather than detection accuracy, is identified as the main barrier at higher train speeds.", { size: 18, bold: true })],
  alignment: AlignmentType.JUSTIFIED, spacing: { after: 80 },
}));
add(new Paragraph({
  children: [run("Keywords", { size: 18, bold: true, italics: true }), run("—Railway safety, Obstacle detection, YOLOv8, Collision avoidance, Monocular distance estimation, Object tracking, Computer vision.", { size: 18, bold: true })],
  alignment: AlignmentType.JUSTIFIED, spacing: { after: 120 },
}));

// I. Introduction
add(heading("I", "Introduction"));
add(para("A train cannot steer around an obstacle. It can only brake, and braking takes a long time. Taking a reaction time of 2 s and an emergency deceleration of 1.0 m/s², a train running at 60 km/h covers about 172 m before it stops, and at 100 km/h the figure rises to about 441 m. Freight trains brake more gently and need even longer. The loco pilot therefore has to spot an obstacle, decide whether it is really on the line and react while it is still far away, which is hard at night, in fog, on curves and near unmanned level crossings."));
add(para("In India the problem is large. Indian Railways recorded 27,057 cattle run-over cases in 2019-20, 28,727 in 2021-22 and 26,180 in 2022-23 up to 23 January 2023 [1]. Government replies to Parliament put the number of elephants killed by trains between 2020-21 and 2024-25 at about 80 [2]. NCRB data for 2023 list 21,803 deaths in railway accidents; falls from trains or collisions with people on the track made up 72.8% of them, and accidents at railway crossings alone caused 2,242 deaths [3]."));
add(para("Today's safety systems are built mainly around other trains. Track circuits report whether a block section is occupied. Kavach, adopted in July 2020 as India's national automatic train protection system, supervises speed and signal aspects using RFID tags on the track, on-board and station units and radio links, and applies the brakes if the loco pilot does not respond. It is certified to SIL-4 and covered 1,548 route-km by October 2024 [4]. As far as we could find, none of these systems is meant to see an unplanned obstacle such as a person, an animal or a fallen tree. Industry has started to address the gap. Rail Vision, a start-up in which the brake maker Knorr-Bremse holds a minority stake, fuses visible and infrared cameras with AI and, according to the manufacturer, detects and classifies objects up to 2 km ahead, warning the driver and the control centre; for trams, Knorr-Bremse offers a camera-and-radar front collision warning that the driver can always override [5]. Research prototypes likewise combine cameras with LiDAR and radar [6], [7]. These solutions work, but they rely on specialised long-range sensors and add cost."));
add(para("A forward-facing camera is cheap, and modern single-stage detectors [8], [9] already recognise most of the obstacles that matter. We therefore set out to build a camera-only warning system that runs on an ordinary laptop, and to measure honestly how far such a system can go. The main contributions are:"));
add(step("1)", "An end-to-end, real-time pipeline that joins classical rail-corridor extraction, deep-learning detection and tracking, monocular distance estimation and stopping-distance-aware decisions on a laptop CPU."));
add(step("2)", "An approach test based on the lateral gap to the corridor, normalised by corridor width, plus a track re-linking step. Together they let the system warn before a person steps onto the track, even when the tracker changes that person's identity."));
add(step("3)", "An evaluation at three levels: a synthetic scene with exact ground-truth distances, a test-set evaluation of a fine-tuned detector, and event-level scoring on real train-camera footage."));
add(step("4)", "Evidence that detection range, not detection accuracy, is what limits camera-only systems at higher train speeds."));

// II. Literature review
add(heading("II", "Literature Review"));
add(para("Single-stage detectors made real-time object detection practical. YOLO [8] treated detection as one regression problem solved in a single network pass, while two-stage methods such as Faster R-CNN [10] first propose regions and are usually more accurate but slower. SSD [11] added predictions from several feature-map scales, and later YOLO versions such as YOLOv7 [12] pushed the speed–accuracy balance further. We use Ultralytics YOLOv8 [9], an anchor-free detector available in sizes from nano to extra-large, starting from weights pre-trained on MS COCO [13]. COCO already contains people, vehicles and several animals, but none of its images is taken from a driver's cab. For tracking we use ByteTrack [14], which also matches low-confidence boxes to existing tracks and so loses fewer partly hidden objects."));
add(para("The rails themselves can be found without any learning. Canny edges [15] followed by the Hough transform [16] give straight-line candidates, and CLAHE [17] restores contrast in dark frames. Kaleli and Akgul [18] traced the track ahead from the cab view with dynamic programming. Learning-based methods cope better with curves: RailNet [19] segments the rails with a CNN, and Li and Peng [20] proposed a row-based network together with the Rail-DB benchmark of 7,432 images, reporting 92.77% accuracy at 312 FPS for their lightweight model. RailSem19 [21], with 8,500 ego-view rail images and semantic labels, is the usual starting point for training such models."));
add(para("In their review of on-board obstacle detection, Ristić-Durrant et al. [7] named long-range detection, distance estimation and the shortage of data as the main open issues. Several groups have since designed detectors for railway scenes. Ye et al. [22] built a lightweight CNN for shunting operations and reported 94.75% mAP at 81 FPS, and AE-Net [23] combined convolution with a transformer module to reach 95.29% mAP at 145 FPS on its railway dataset. Wang et al. [24] paired a YOLOv8s segmentation model with incremental clustering so that obstacles of unknown type could also be found, with an average recall of 90.3%. Brucker et al. [25] attacked the same open-set problem by training only on normal track images and flagging whatever does not fit. On the data side, OSDaR23 [6] offers synchronised camera, infrared, LiDAR and radar recordings with more than 200,000 annotations, and Franke et al. [26] improved the detection of distant obstacles by pasting objects into rail scenes at a realistic scale."));
add(para("Monocular distance estimation was first studied mostly for cars. Stein et al. [27] estimated range from ground-plane geometry and showed that the error grows with the square of the distance; the pinhole model behind this is set out by Hartley and Zisserman [28]. For trains, the SMART project estimated distance from the detected bounding box with a neural network and refined the box with classical edge-based segmentation [29]. Ćirić et al. [30] mapped the image onto the rail-track plane through a homography and reported a maximum error of about 2% with a thermal camera, and Franke et al. [31] used data augmentation to train long-range distance networks from small datasets."));
add(table("I", "Selected related work", [1350, 900, 1750, 960], [
  ["Work", "Sensor", "Main focus", "Distance"],
  ["Ye et al. [22]", "RGB", "Lightweight obstacle detector (94.75% mAP, 81 FPS)", "Not the focus"],
  ["Zhao et al. [23]", "RGB", "CNN–transformer detector (95.29% mAP, 145 FPS)", "Not the focus"],
  ["Wang et al. [24]", "RGB", "YOLOv8s-seg + clustering for unknown obstacles", "Not the focus"],
  ["Brucker et al. [25]", "RGB", "Open-set obstacle segmentation", "Not the focus"],
  ["Ristić-Durrant et al. [29]", "RGB, thermal", "Detection + box-based distance", "Neural network"],
  ["Ćirić et al. [30]", "Thermal", "Distance via track-plane homography", "Geometry + NN"],
  ["This work", "RGB", "Corridor, detection, tracking, approach test, alerts", "Geometry"],
]));
add(para("Table I summarises representative studies. Research gap: most of these works improve one stage, detection or distance, and report it separately. Fewer combine track-corridor reasoning, distance estimation, tracking and a stopping-distance-based decision in one system that runs on low-cost hardware and is checked against ground truth. Our work aims at that combination using standard, freely available models, so that each stage can be explained and replaced."));

// III. Methodology
add(heading("III", "Methodology"));
add(sub("A", "Flowchart"));
add(para("Fig. 1 shows the per-frame processing pipeline. Every stage runs on each frame, and the slowest stage, the detector, sets the frame rate."));
add(fig("fig_flowchart.png", "png", 1131, 1971, "Fig. 1. RailGuard per-frame processing flowchart", 200));

add(sub("B", "Algorithm"));
add(step("1.", [run("Frame acquisition: ", { bold: true }), run("read a frame of width W and height H from the forward-facing camera.")]));
add(step("2.", [run("Rail detection and corridor: ", { bold: true }), run("convert the frame to greyscale, apply CLAHE and a Gaussian blur, and detect Canny edges inside a trapezoid region in front of the train. Find line segments with the probabilistic Hough transform, reject near-horizontal segments (sleepers), and split the rest into left and right rails by slope. On each side keep only the innermost cluster of segments, since ballast edges, platform edges and neighbouring tracks lie further out, then fit x = a·y + b by least squares and smooth it over time with an exponential moving average. The corridor is the area between the rails widened by 35% on each side for the width of the locomotive, and it ends at the vanishing point where the rails meet.")]));
add(step("3.", [run("Detection and tracking: ", { bold: true }), run("run YOLOv8 with ByteTrack. Persons are kept at confidence ≥ 0.25 and other classes at ≥ 0.35. When a new track ID appears within 0.5 s of a lost track and within 1.5 box sizes of its last position, it inherits that track's history, because fast, motion-blurred people often get a new ID every few frames.")]));
add(step("4.", [run("Distance estimation: ", { bold: true }), run("with the focal length in pixels")]));
add(eq("f = (W/2) / tan(HFOV/2)", 1));
add(para("the size prior uses an assumed real object height H_o (for example 1.7 m for a person) and the box height h in pixels:", { noIndent: true }));
add(eq("D_s = f · H_o / h", 2));
add(para("The ground-plane estimate uses the camera height H_c, the camera pitch θ, the bottom edge y_b of the box and the image centre row c_y:", { noIndent: true }));
add(eq("D_g = H_c / tan(θ + atan((y_b − c_y) / f))", 3));
add(para("The two estimates are fused, trusting the ground plane more at short range:", { noIndent: true }));
add(eq("D = w·D_g + (1 − w)·D_s,  w = max(0, 1 − D_g / 80)", 4));
add(step("5.", [run("On-track and approach test: ", { bold: true }), run("an object is on track if at least 30% of its bottom edge, where it touches the ground, lies inside the corridor. Otherwise the lateral gap g between the box and the corridor is measured in corridor widths at that row, which cancels perspective. The object is approaching if g ≤ 1, the gap shrinks faster than 0.2 widths per second, and the predicted time to enter the corridor g / (−dg/dt) is at most 1.5 s. Trees, rocks and trash cannot move and never count as approaching.")]));
add(step("6.", [run("Risk assessment: ", { bold: true }), run("for train speed v, reaction time t_r and deceleration a, the stopping distance is")]));
add(eq("d_stop = v·t_r + v² / (2a)", 5));
add(para("The closing speed v_c is the slope of a linear fit to the object's distance over the last second, or the train speed if there is too little history. The time to collision is", { noIndent: true }));
add(eq("TTC = D / v_c", 6));
add(para("An on-track object must stay on track for 3 consecutive frames (debounce) before WARNING or EMERGENCY can fire. The levels are given in Table II.", { noIndent: true }));
add(table("II", "Alert levels and actions", [1100, 2560, 1300], [
  ["Level", "Condition", "Action"],
  ["CLEAR", "No object in or near the corridor", "Proceed"],
  ["MONITOR", "Object partly overlaps the corridor", "Stay alert"],
  ["CAUTION", "On track but not yet confirmed or beyond the warning band; or approaching while far", "Sound horn"],
  ["WARNING", "On track within 1.5 × d_stop or TTC ≤ 8 s; or approaching within 1.5 × d_stop", "Reduce speed"],
  ["EMERGENCY", "Confirmed on track within d_stop or TTC ≤ 4 s", "Emergency brake"],
]));
add(step("7.", [run("Alert output: ", { bold: true }), run("the highest level over all objects is shown in a head-up display together with the colour-coded corridor, labelled boxes with distance and TTC, and the train speed and stopping distance. Every detection is written to a CSV log for analysis.")]));

add(sub("C", "Sampling Method"));
add(para("Test videos were chosen by purposive sampling: publicly available footage from cameras mounted on the front of trains, selected to cover day, night, straight track, curves, stations and level crossings (Table III). Videos recorded from behind the driver were rejected, because the system then detects the driver as an obstacle. From a news compilation of near misses, only the 58 s of footage shot by train-front cameras was kept, since its CCTV shots do not match the forward-facing camera assumption. Six people-crossing events in this clip were labelled by inspecting it second by second."));
add(table("III", "Test videos", [1900, 1500, 1560], [
  ["Video", "Conditions", "Use"],
  ["Indian EMU roof camera", "Day, multi-track yard", "False alarms on clear track"],
  ["Indian locomotive track camera", "Night", "Night rail detection"],
  ["Train-camera near misses (58 s)", "Day, dusk, night; stations, crossings", "Event-level alert scoring"],
  ["UK driver's-eye view", "Day, straight track", "Rail detection"],
  ["Swiss cab view", "Curves, level crossings", "Curve behaviour"],
  ["Synthetic scene", "Exact ground truth", "Distance and alert timing"],
]));

add(sub("D", "Dataset"));
add(para("The detector was fine-tuned on the Railway Track Obstacle Detection dataset from Roboflow Universe [32] (CC BY 4.0, 619 images at 640 × 640). Class names that differed only in case were merged. The dataset consists of bursts of photographs of the same scenes, and a perceptual-hash check showed that 46 of the 67 images in its original test split had a near-duplicate in the training split. We therefore regrouped near-duplicates by scene and kept each group within a single split; Table IV lists the resulting split and box counts. Car and rock are almost absent, which is a limitation."));
add(table("IV", "Scene-grouped dataset (boxes per class)", [900, 700, 700, 700, 700, 630, 630], [
  ["Split", "Images", "Person", "Animal", "Tree", "Trash", "Car"],
  ["Train", 433, 1573, 663, 704, 182, 8],
  ["Valid", 124, 462, 188, 268, 43, 3],
  ["Test", 62, 248, 150, 176, 6, 0],
]));
add(para("For distance and alert timing a synthetic test video was generated with a pinhole camera model (60° horizontal field of view, mounted 3 m high with 2° downward pitch) over Indian broad-gauge track (1.676 m). A person sprite approaches on the track while a second person stands 4.5 m beside it, and the exact distance of both is known in every frame."));

add(sub("E", "Model Used"));
add(step("1.", [run("YOLOv8 (n, s, m): ", { bold: true }), run("single-stage, anchor-free CNN detectors [9]. The nano model (3.2 M parameters) was fine-tuned for 30 epochs on the CPU (batch 8, image size 640, ~8.7 h). The stock COCO small and medium models were compared for real-footage recall.")]));
add(step("2.", [run("ByteTrack: ", { bold: true }), run("multi-object tracker that gives each obstacle a persistent ID, which is needed to estimate closing speed and to debounce alerts [14].")]));
add(step("3.", [run("Canny + probabilistic Hough transform: ", { bold: true }), run("model-free rail extraction that needs no labelled track data [15], [16].")]));
add(step("4.", [run("Rule-based risk engine: ", { bold: true }), run("transparent, physics-based decisions (Eqs. 5–6) rather than a learned policy, so that every alert can be explained to the driver and the examiner.")]));

// IV. Results
add(heading("IV", "Results and Discussion"));
add(sub("A", "Comparison Table"));
add(table("V", "Comparison with existing approaches", [1100, 770, 770, 770, 780, 770], [
  ["Feature", "Track circuit", "Kavach", "LiDAR / radar", "Rail Vision*", "Proposed"],
  ["Sees people / animals on track", "No", "No", "Yes", "Yes", "Yes"],
  ["Track-side infrastructure", "Yes", "Yes", "No", "No", "No"],
  ["Hardware cost", "Medium", "High", "High", "Not published", "Low"],
  ["Range beyond 300 m", "N/A", "N/A", "Sensor-dependent", "Yes (up to 2 km)", "No (~60 m)"],
  ["Driver alert", "Via signals", "Yes, with auto-brake", "Yes", "Driver + control centre", "Yes, 5 levels"],
]));
add(para("* Commercial visible + infrared system [5]; range is the manufacturer's claim, not independently measured.", { size: 16, noIndent: true }));
add(para("Table V places the proposed system among existing approaches. Signalling-based protection cannot see obstacles, while LiDAR, radar and commercial electro-optic systems such as Rail Vision [5] see far but need specialised sensors. The proposed system is the low-cost option: one ordinary camera and a laptop, with the shortest range."));

add(sub("B", "Detection Results"));
add(para("Table VI gives the results of the fine-tuned YOLOv8n on the scene-grouped test split (62 images, 580 boxes), and Table VII compares it with the stock COCO model on the person class of the same images. On the original split the same training recipe scored 0.960 mAP@0.5 and 0.565 mAP@0.5:0.95; on the clean split the scores fall to 0.909 and 0.488, so near-duplicates had inflated the original figure by about five points. Fine-tuning still almost triples person AP@0.5, from 0.295 to 0.859, mainly by finding small and partly occluded people seen from the railway viewpoint (Fig. 2). The trash class has only 6 test boxes, so its score is unreliable."));
add(table("VI", "Fine-tuned YOLOv8n, scene-grouped test split", [1160, 950, 950, 950, 950], [
  ["Class", "Precision", "Recall", "mAP@0.5", "mAP@0.5:0.95"],
  ["All", "0.895", "0.854", "0.909", "0.488"],
  ["Animal", "0.902", "0.794", "0.864", "0.497"],
  ["Person", "0.883", "0.819", "0.859", "0.338"],
  ["Trash", "0.905", "0.833", "0.955", "0.504"],
  ["Tree", "0.890", "0.970", "0.960", "0.616"],
]));
add(table("VII", "Stock vs fine-tuned, person class (grouped test split)", [1560, 850, 850, 850, 850], [
  ["Model", "P", "R", "AP@0.5", "AP@0.5:0.95"],
  ["YOLOv8n (COCO)", "0.443", "0.323", "0.295", "0.072"],
  ["YOLOv8n (fine-tuned)", "0.883", "0.819", "0.859", "0.338"],
]));
add(fig("fig_pr.png", "png", 2250, 1500, "Fig. 2. Precision–recall curves of the fine-tuned detector on the scene-grouped test split"));

add(sub("C", "Explanation of Results"));
add(para("Distance and alert timing were measured on the synthetic scene at 30 km/h, where d_stop = 51.4 m (Table VIII). With the nano model at 640 px the person is first detected only 21 m away, too late to stop. Increasing the input size to 1280 px extends the range to 58 m: the WARNING fires at 57.3 m and the EMERGENCY at 50.0 m, just inside the stopping distance, at the cost of a lower frame rate. The mean absolute distance error is 0.33 m (0.09 m for 0–20 m, 0.24 m for 20–40 m and 0.66 m for 40–60 m; Fig. 3). Because the scene was rendered with the same camera model that the estimator assumes, this error only verifies the implementation; real-world error will be larger. The bystander standing 4.5 m beside the track never caused an alert (Fig. 4)."));
add(table("VIII", "Synthetic scene, 30 km/h (d_stop = 51.4 m)", [1500, 650, 750, 750, 750, 560], [
  ["Model, input size", "FPS", "Range (m)", "WARNING at (m)", "EMERG. at (m)", "False alarms"],
  ["YOLOv8n, 640*", "13.7", "21.3", "20.0", "20.0", "0"],
  ["YOLOv8s, 640", "5.8", "26.7", "26.0", "26.0", "0"],
  ["YOLOv8n, 1280", "4.7", "58.0", "57.3", "50.0", "0"],
]));
add(para("* Measured before the approach test and re-linking were added.", { size: 16, noIndent: true }));
add(fig("fig_distance_vs_gt.png", "png", 900, 480, "Fig. 3. Estimated vs ground-truth distance (synthetic scene, 1280 px)"));
add(fig("fig_risk_timeline.png", "png", 900, 390, "Fig. 4. Alert level over time against the ideal braking point"));
add(para("On real train-camera footage, six people-crossing events were scored (Table IX). The approach test and re-linking raise the number of events that reach WARNING or EMERGENCY with YOLOv8n from 3 to 4, and the larger YOLOv8s reaches 5 of 6, with every event getting at least a horn (CAUTION). Fig. 5 shows examples: a cyclist approaching a crossing (WARNING) and people crossing at night (EMERGENCY). YOLOv8s also raised alerts on 8 frames outside the labelled events, for a car at a level crossing and a person beside the track at night, which are borderline real hazards. The fine-tuned model, despite its higher test-set score, generalised worse to this footage than the stock COCO models, which suggests that the small fine-tuning dataset has a narrow visual style. The thresholds were refined while inspecting this clip, so these event results are optimistic and should be confirmed on unseen footage."));
add(table("IX", "Real train-camera clip, 6 crossing events", [1640, 830, 830, 830, 830], [
  ["Model (640 px)", "Events WARNING+", "Events CAUTION+", "Alert frames outside events", "FPS"],
  ["YOLOv8n fine-tuned*", "3/6", "3/6", "0", "~5.5"],
  ["YOLOv8n COCO*", "3/6", "5/6", "0", "~11"],
  ["YOLOv8n COCO", "4/6", "5/6", "0", "~11"],
  ["YOLOv8s COCO", "5/6", "6/6", "8", "~7.6"],
  ["YOLOv8m COCO*", "3/6", "5/6", "11", "2.4"],
]));
add(para("* Before the approach test and re-linking.", { size: 16, noIndent: true }));
add(fig("fig_grid.jpg", "jpg", 1920, 720, "Fig. 5. Alerts on real train-camera footage (approaching cyclist, night and day crossings)"));
add(fig("fig_night.jpg", "jpg", 1280, 720, "Fig. 6. EMERGENCY for a person crossing in front of a train at night"));
add(para("On 1,436 frames of an Indian EMU running on clear multi-track line, both YOLOv8n and YOLOv8s raised no CAUTION, WARNING or EMERGENCY (Fig. 7), so the corridor test suppresses objects on neighbouring tracks and platforms."));
add(fig("fig_emu.jpg", "jpg", 1280, 720, "Fig. 7. Clear track on Indian EMU footage: no alert"));

add(sub("D", "Discussion"));
add(para("Our test-set mAP@0.5 of 0.909 on the clean split lies in the same range as the purpose-built railway detectors in [22] and [23], but the figures are not directly comparable because each was measured on a different dataset. What a single number hides is generalisation. Near-duplicate images between training and test inflated our first score by about five points, and the fine-tuned model, although far better than the stock COCO model on the dataset's own images, missed more people in unseen train footage. Splitting by scene and testing on footage from a different source are both necessary."));
add(para("The system works in real time on a CPU, finds the track on straight and gently curving line by day and night, and makes decisions that can be explained. Its main limitation is range: about 60 m in the best configuration, while the stopping distance is 172 m at 60 km/h and 441 m at 100 km/h. Larger input images extend the range but reduce the frame rate, and larger models do not by themselves solve the problem. The commercial system in [5] reaches far longer ranges by combining long-range visible and infrared optics, which supports our view that optics, not the detector, set the limit. Other failure modes observed are: straight-line rail fitting on sharp curves, small or motion-blurred people at night that are detected only for a frame or two, and camera views that are not forward-facing, such as station CCTV, where the rail detector locks onto fences and platform edges. The monocular distance also depends on assumed object heights and on camera calibration."));

// V. Conclusion
add(heading("V", "Conclusion and Future Scope"));
add(para("This work presented RailGuard, a camera-only obstacle detection and collision-warning system for locomotives that combines classical rail-corridor extraction, YOLOv8 detection with ByteTrack tracking, monocular distance estimation and a stopping-distance-aware risk engine. A fine-tuned detector reached 0.909 mAP@0.5 on a railway obstacle dataset split by scene, after we found and removed the near-duplicate leakage that had inflated the original score to 0.960. On ground-truth synthetic data the system warned in time at 30 km/h with no false alarm for a bystander, and on real train-camera footage it warned for 5 of 6 people-crossing events while staying silent on clear track. The results show that a low-cost camera can add a useful extra pair of eyes to the loco pilot, and that detection range is the key barrier to higher-speed operation."));
add(para("Future work will extend the range with a telephoto camera paired with the wide camera and with tiled, corridor-focused inference; add a thermal camera for night and fog; replace straight-line rail fitting with a segmentation network trained on RailSem19 [21] for curves; enlarge the training set with Indian footage of cattle, elephants and level crossings; validate distance against tape-measured real scenes; deploy on embedded GPUs such as the NVIDIA Jetson; and study integration with Kavach so that confirmed emergencies can assist braking."));

// References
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
  "G. Jocher, A. Chaurasia, and J. Qiu, \"Ultralytics YOLOv8,\" version 8.0.0, 2023. [Online]. Available: https://github.com/ultralytics/ultralytics",
  "S. Ren, K. He, R. Girshick, and J. Sun, \"Faster R-CNN: Towards real-time object detection with region proposal networks,\" in Advances in Neural Information Processing Systems 28 (NIPS), 2015, pp. 91–99.",
  "W. Liu et al., \"SSD: Single shot multibox detector,\" in Computer Vision – ECCV 2016, LNCS, vol. 9905. Cham, Switzerland: Springer, 2016, pp. 21–37, doi: 10.1007/978-3-319-46448-0_2.",
  "C.-Y. Wang, A. Bochkovskiy, and H.-Y. M. Liao, \"YOLOv7: Trainable bag-of-freebies sets new state-of-the-art for real-time object detectors,\" in Proc. IEEE/CVF Conf. Comput. Vis. Pattern Recognit. (CVPR), 2023, pp. 7464–7475, doi: 10.1109/CVPR52729.2023.00721.",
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
  "R. Hartley and A. Zisserman, Multiple View Geometry in Computer Vision, 2nd ed. Cambridge, U.K.: Cambridge Univ. Press, 2004, doi: 10.1017/CBO9780511811685.",
  "D. Ristić-Durrant, M. Franke, K. Michels, V. Nikolić, M. Banić, and M. Simonović, \"Deep learning-based obstacle detection and distance estimation using object bounding box,\" Facta Universitatis, Ser. Autom. Control Robot., vol. 20, no. 2, pp. 75–85, 2021, doi: 10.22190/FUACR210319006R.",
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
