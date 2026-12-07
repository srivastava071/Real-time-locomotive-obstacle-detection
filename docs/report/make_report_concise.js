// Builds report/RailGuard_Project_Report.docx.
// Run from a folder whose node_modules has "docx":  NODE_PATH=<that>/node_modules node report/make_report.js
// Then open it in Word and update fields (Ctrl+A, F9); for the List of Figures/Tables
// set "Include label and number" (TablesOfFigures.IncludeLabel = true), or they show "Figure :".
const fs = require("fs");
const path = require("path");
const {
  Document, Packer, Paragraph, TextRun, ImageRun, Table, TableRow, TableCell, AlignmentType, WidthType,
  BorderStyle, ShadingType, HeadingLevel, PageBreak, TableOfContents, Footer, Header, PageNumber,
  NumberFormat, SequentialIdentifier, LevelFormat, SectionType, TabStopType, Tab,
} = require("docx");

const ROOT = path.resolve(__dirname, "..", "..");
const R = (...p) => path.join(ROOT, ...p);
const FONT = "Times New Roman";
const W = 9026; // text width in DXA (A4, 1" margins on both sides)

// ---------------------------------------------------------------- helpers
const run = (text, o = {}) => new TextRun({ text, font: FONT, size: o.size || 24, bold: o.bold, italics: o.italics, superScript: o.sup });
const runs = (parts, o) => (Array.isArray(parts) ? parts : [parts]).map((p) => (typeof p === "string" ? run(p, o) : p));
const P = (parts, o = {}) => new Paragraph({
  children: runs(parts, o), alignment: o.align || AlignmentType.JUSTIFIED,
  spacing: { before: o.before || 0, after: o.after === undefined ? 120 : o.after, line: o.line || 360 },
  indent: o.indent, keepNext: o.keepNext, pageBreakBefore: o.pageBreakBefore,
});
const C = (parts, o = {}) => P(parts, Object.assign({ align: AlignmentType.CENTER }, o));
const B = (text, o = {}) => run(text, Object.assign({ bold: true }, o));
const I = (text, o = {}) => run(text, Object.assign({ italics: true }, o));
const blank = (n = 1) => Array.from({ length: n }, () => new Paragraph({ children: [] }));
const bullet = (parts, level = 0) => new Paragraph({ children: runs(parts), numbering: { reference: "bullets", level }, alignment: AlignmentType.JUSTIFIED, spacing: { after: 60, line: 336 } });
const numbered = (ref, parts) => new Paragraph({ children: runs(parts), numbering: { reference: ref, level: 0 }, alignment: AlignmentType.JUSTIFIED, spacing: { after: 60, line: 336 } });

let chapterNo = 0, secNo = 0, subNo = 0;
const H1 = (title) => { chapterNo++; secNo = 0; return [
  new Paragraph({ children: [run(`CHAPTER ${chapterNo}`, { size: 28, bold: true })], alignment: AlignmentType.CENTER, spacing: { before: 480, after: 120 }, keepNext: true, keepLines: true }),
  new Paragraph({ heading: HeadingLevel.HEADING_1, children: [run(`${chapterNo}. ${title.toUpperCase()}`, { size: 32, bold: true })], alignment: AlignmentType.CENTER, spacing: { after: 360 } }),
]; };
const H1plain = (title, newPage = true) => new Paragraph({ heading: HeadingLevel.HEADING_1, children: [run(title.toUpperCase(), { size: 32, bold: true })], alignment: AlignmentType.CENTER, pageBreakBefore: newPage, spacing: { before: newPage ? 0 : 480, after: 240 } });
const H2 = (title) => { secNo++; subNo = 0; return new Paragraph({ heading: HeadingLevel.HEADING_2, children: [run(`${chapterNo}.${secNo} ${title}`, { size: 28, bold: true })], spacing: { before: 240, after: 120 }, keepNext: true }); };
const H3 = (title) => { subNo++; return new Paragraph({ heading: HeadingLevel.HEADING_3, children: [run(`${chapterNo}.${secNo}.${subNo} ${title}`, { size: 24, bold: true })], spacing: { before: 180, after: 100 }, keepNext: true }); };

const caption = (label, text) => new Paragraph({
  children: [run(`${label} `, { bold: true, size: 22 }), new TextRun({ children: [new SequentialIdentifier(label)], font: FONT, size: 22, bold: true }), run(`: ${text}`, { size: 22 })],
  alignment: AlignmentType.CENTER, spacing: { before: 60, after: 200 },
});
function figure(file, wpx, hpx, text, maxW = 520) {
  const w = Math.min(maxW, wpx), h = Math.round((w * hpx) / wpx);
  const type = file.toLowerCase().endsWith(".png") ? "png" : "jpg";
  return [
    new Paragraph({ children: [new ImageRun({ type, data: fs.readFileSync(file), transformation: { width: w, height: h }, altText: { title: text, description: text, name: path.basename(file) } })], alignment: AlignmentType.CENTER, spacing: { before: 120, after: 40 }, keepNext: true }),
    caption("Figure", text),
  ];
}
const thin = { style: BorderStyle.SINGLE, size: 4, color: "000000" };
function table(title, widths, rows, o = {}) {
  const k = W / widths.reduce((a, b) => a + b, 0);
  const cw = widths.map((x) => Math.floor(x * k));
  cw[cw.length - 1] += W - cw.reduce((a, b) => a + b, 0);
  return [
    new Paragraph({ children: [run("Table ", { bold: true, size: 22 }), new TextRun({ children: [new SequentialIdentifier("Table")], font: FONT, size: 22, bold: true }), run(`: ${title}`, { size: 22 })], alignment: AlignmentType.CENTER, spacing: { before: 200, after: 80 }, keepNext: true }),
    new Table({
      width: { size: W, type: WidthType.DXA }, columnWidths: cw,
      rows: rows.map((r, ri) => new TableRow({
        tableHeader: ri === 0, cantSplit: true,
        children: r.map((c, ci) => new TableCell({
          borders: { top: thin, bottom: thin, left: thin, right: thin }, width: { size: cw[ci], type: WidthType.DXA },
          shading: ri === 0 ? { fill: "D9E2F3", type: ShadingType.CLEAR, color: "auto" } : undefined,
          margins: { top: 40, bottom: 40, left: 80, right: 80 },
          children: String(c).split("\n").map((line) => new Paragraph({ children: [run(line, { size: o.size || 20, bold: ri === 0, font: o.mono && ri > 0 && ci === 0 ? "Courier New" : FONT })], alignment: ci === 0 || o.leftAll ? AlignmentType.LEFT : AlignmentType.CENTER, spacing: { line: 260 } })),
        })),
      })),
    }),
    new Paragraph({ children: [], spacing: { after: 120 } }),
  ];
}
function code(lines) {
  return new Table({
    width: { size: W, type: WidthType.DXA }, columnWidths: [W],
    rows: [new TableRow({ children: [new TableCell({
      borders: { top: thin, bottom: thin, left: thin, right: thin }, width: { size: W, type: WidthType.DXA },
      shading: { fill: "F2F2F2", type: ShadingType.CLEAR, color: "auto" }, margins: { top: 80, bottom: 80, left: 120, right: 120 },
      children: lines.map((l) => new Paragraph({ children: [new TextRun({ text: l.replace(/\t/g, "    ") || " ", font: "Courier New", size: 17 })], spacing: { line: 240 } })),
    })] })],
  });
}
// Pull a Python function (or method) out of a source file, verbatim.
function pyFunc(file, name, maxLines = 60) {
  const lines = fs.readFileSync(R(file), "utf8").split(/\r?\n/);
  const i = lines.findIndex((l) => new RegExp(`^\\s*def ${name}\\(`).test(l));
  if (i < 0) throw new Error(`def ${name} not found in ${file}`);
  const ind = lines[i].match(/^\s*/)[0].length;
  let j = i + 1;
  while (j < lines.length && (lines[j].trim() === "" || lines[j].match(/^\s*/)[0].length > ind)) j++;
  while (lines[j - 1].trim() === "") j--;
  return lines.slice(i, Math.min(j, i + maxLines)).map((l) => l.slice(ind));
}
const codeBlock = (file, name, max) => [code(pyFunc(file, name, max)), P(I(`Listing: ${name}() in ${file}`, { size: 20 }), { align: AlignmentType.CENTER, after: 200 })];
const eq = (text, n) => new Paragraph({
  children: [new TextRun({ children: [new Tab()], font: FONT }), run(text, { italics: true }), new TextRun({ children: [new Tab(), `(${n})`], font: FONT, size: 24 })],
  tabStops: [{ type: TabStopType.CENTER, position: W / 2 }, { type: TabStopType.RIGHT, position: W }], spacing: { before: 120, after: 120 },
});

// references come from the paper generator so both documents cite identically
const paperSrc = fs.readFileSync(R("docs", "paper", "make_paper_rewritten.js"), "utf8");
const a = paperSrc.indexOf("const refs = ["), b = paperSrc.indexOf("];", a) + 1;
const REFS = JSON.parse(paperSrc.slice(a + "const refs = ".length, b));

// results of the re-split (scene-grouped) evaluation, filled in once that run finishes
const groupedFile = R("docs", "report", "grouped_results.json");
const G = fs.existsSync(groupedFile) ? JSON.parse(fs.readFileSync(groupedFile, "utf8")) : null;

const team = [["Himanshu Srivastava", "Reg. No. 12316299"], ["Anurag Patel", "Reg. No. 12315784"], ["Siddhank Kashyap", "Reg. No. 12310242"]];

// ================================================================ FRONT MATTER (concise)
const front = [];
front.push(...blank(2),
  C(B("REAL-TIME OBSTACLE DETECTION AND COLLISION AVOIDANCE SYSTEM FOR LOCOMOTIVES USING FORWARD-FACING CAMERAS", { size: 32 }), { line: 300, after: 360 }),
  C(B("Computer Vision"), { after: 480 }),
  C(run("Submitted by"), { after: 120 }),
  ...team.map(([n, r]) => C([B(n), run(`   (${r})`)], { after: 40 })),
  ...blank(1),
  C(run("Under the guidance of"), { after: 60 }),
  C(B("Jobanpreet Singh"), { after: 20 }),
  C(run("Course Instructor, School of AI and Emerging Technologies"), { after: 600 }),
  C(B("SCHOOL OF AI AND EMERGING TECHNOLOGIES", { size: 26 }), { after: 40 }),
  C(B("LOVELY PROFESSIONAL UNIVERSITY", { size: 26 }), { after: 40 }),
  C(run("Phagwara, Punjab, India"), { after: 40 }),
  C(run("December 2026")),
);
front.push(H1plain("Certificate"),
  P("This is to certify that the project report entitled “Real-Time Obstacle Detection and Collision Avoidance System for Locomotives Using Forward-Facing Cameras”, submitted by Himanshu Srivastava, Anurag Patel and Siddhank Kashyap, is a record of the work carried out by them under my supervision for the course Computer Vision at the School of AI and Emerging Technologies, Lovely Professional University. To the best of my knowledge, the work has not been submitted elsewhere for any other course or degree."),
  ...blank(2),
  new Paragraph({ children: [run("Jobanpreet Singh"), new TextRun({ children: [new Tab(), "Date: ____________"], font: FONT, size: 24 })], tabStops: [{ type: TabStopType.RIGHT, position: W }] }),
  P("Course Instructor, School of AI and Emerging Technologies"),
  P("Lovely Professional University"),
);
front.push(H1plain("Declaration", false),
  P("We hereby declare that this project report is a record of our own work carried out as part of the course Computer Vision. The experiments, measurements and results reported here were produced by us. All other sources, datasets and software used are acknowledged and cited in the references."),
  ...blank(1),
  ...team.map(([n, r]) => P(`${n}  (${r})`, { after: 80 })),
);
front.push(H1plain("Acknowledgement"),
  P("We thank our course instructor, Jobanpreet Singh, for his guidance throughout this project, and the School of AI and Emerging Technologies, Lovely Professional University, for the opportunity to work on this problem. We also acknowledge the open resources this work builds on: Ultralytics YOLOv8, ByteTrack, OpenCV, PyTorch, and the Railway Track Obstacle Detection dataset published by Railway Research on Roboflow Universe (CC BY 4.0)."),
  P("AI-based coding and writing assistants were used during development and drafting. All experiments were run, and all results checked, by the authors."),
  P("Himanshu Srivastava, Anurag Patel, Siddhank Kashyap", { align: AlignmentType.RIGHT }),
);
front.push(H1plain("Abstract", false),
  P("A locomotive has a long braking distance, so an obstacle on the track is often seen too late to stop. This project builds RailGuard, a camera-based driver-assistance prototype that runs on an ordinary laptop CPU. For each frame from a forward-facing camera it extracts the rail corridor with classical computer vision (CLAHE, Canny edges and the Hough transform), detects and tracks obstacles with YOLOv8 and ByteTrack, estimates their distance from one camera using object-size and ground-plane cues, and compares distance and time to collision with the train's stopping distance to issue one of five alert levels."),
  P("A YOLOv8n detector fine-tuned on a 619-image railway dataset achieved 0.909 mAP@0.5 on a scene-grouped test split (0.960 on the original split, which leaked near-duplicate images). In a synthetic scene with known geometry, the mean distance error was 0.33 m up to 60 m, and at 30 km/h the warning fired at an estimated obstacle distance of 57.3 m against a 51.4 m stopping distance. On real train-camera footage, YOLOv8s raised a warning or emergency for five of six crossing events and no high-level alert over 1,436 frames of clear track. The main limitation is range, about 60 m with one wide camera. The full research paper is attached as an annexure."),
  P([B("Keywords: "), run("railway safety, obstacle detection, YOLOv8, ByteTrack, monocular distance estimation, collision warning.")]),
);
front.push(H1plain("Table of Contents"),
  new TableOfContents("Table of Contents", { hyperlink: true, headingStyleRange: "1-2" }),
);

// x_sub in running text becomes x with a real subscript
const subRuns = (text) => {
  const out = []; const re = /([A-Za-z])_([a-z]+)/g; let last = 0, m;
  while ((m = re.exec(text))) {
    if (m.index > last) out.push(run(text.slice(last, m.index)));
    out.push(run(m[1])); out.push(new TextRun({ text: m[2], font: FONT, size: 24, subScript: true }));
    last = re.lastIndex;
  }
  if (last < text.length) out.push(run(text.slice(last)));
  return out;
};
// ================================================================ CHAPTERS (concise)
const body = [];
const add = (...x) => x.flat().forEach((e) => body.push(e));

add(H1("Introduction"));
add(H2("Problem Statement"));
add(P("A train cannot steer around an obstacle; it can only brake. Assuming a 2 s reaction time and 1.0 m/s² emergency deceleration, it needs about 172 m to stop from 60 km/h and 441 m from 100 km/h. People at level crossings, cattle, elephants and fallen trees are therefore often seen by the loco pilot too late. Indian Railways recorded more than 26,000 cattle run-over cases in each of three recent years [1], and existing protection such as Kavach supervises signals and speed rather than looking for unexpected obstacles [4]."));
add(H2("Objectives"));
["Detect the running rails and build the danger corridor the train will pass through.",
  "Detect and track obstacles with a detector fine-tuned on railway images.",
  "Estimate each obstacle's distance with a single camera.",
  "Decide, from stopping distance and time to collision, which of five alert levels applies.",
  "Evaluate detection accuracy, distance accuracy, alert timing, false alarms and speed."].forEach((t) => add(numbered("obj", t)));
add(H2("Scope"));
add(P("RailGuard is a driver-assistance prototype that warns but does not brake. It was evaluated on recorded train-camera videos, a synthetic scene with known distances and a live webcam, using one RGB camera on a laptop without a GPU."));

add(H1("Literature Survey"));
add(P("Single-stage detectors such as YOLO made real-time detection practical, while two-stage detectors such as Faster R-CNN are slower [8], [9]; this project uses Ultralytics YOLOv8 with COCO-pretrained weights [12], [13] and ByteTrack for tracking [14]. Rails can be extracted with Canny edges and the Hough transform [15], [16], or with learned models such as RailNet and row-based networks trained on datasets like RailSem19 [19]–[21]. Railway-specific detectors report about 95% mAP on their own datasets [22], [23], and recent work also targets unknown obstacles [24], [25]. Monocular distance is commonly estimated from ground-plane geometry or bounding boxes [27], [28], and a review of on-board railway systems names long-range detection and distance estimation as open problems [7]. Commercial systems such as Rail Vision reach long range with visible and infrared sensors [5]."));
add(...table("Summary of selected related work", [2200, 1100, 3300, 1700], [
  ["Work", "Sensor", "Main focus", "Distance"],
  ["Ye et al. [22]", "RGB", "Lightweight railway detector (94.75% mAP)", "Not the focus"],
  ["Zhao et al. [23]", "RGB", "CNN–transformer detector (95.29% mAP)", "Not the focus"],
  ["Ristić-Durrant et al. [28]", "RGB, thermal", "Detection + box-based distance", "Learned"],
  ["Ćirić et al. [30]", "Thermal", "Track-plane homography distance", "Geometry + NN"],
  ["Rail Vision [5]", "RGB + IR", "Commercial long-range system", "Not public"],
  ["RailGuard (this work)", "RGB", "Corridor, detection, tracking, graded alerts", "Geometry"],
]));
add(P("Research gap: most works improve one stage in isolation or use costly sensors; RailGuard combines corridor reasoning, tracking, distance and stopping-distance-based alerts in one low-cost, camera-only prototype checked against ground truth."));

add(H1("System Requirements and Design"));
add(H2("Requirements"));
add(...table("Hardware and software used", [2600, 5700], [
  ["Item", "Details"],
  ["Computer", "Laptop, Intel Core i5-1235U, 16 GB RAM, no GPU, Windows 11"],
  ["Camera", "Recorded 720p train-camera videos; laptop webcam for the live demo"],
  ["Language", "Python 3.13"],
  ["Libraries", "Ultralytics 8.4.197 (YOLOv8, ByteTrack), PyTorch 2.15 CPU, OpenCV 5.0, NumPy, pandas, Matplotlib"],
], { leftAll: true }));
add(H2("Architecture"));
add(P("Each frame passes through five stages: rail detection, detection and tracking, distance estimation, on-track and approach test, and risk assessment (Figure 1). Figure 2 shows the data flow between the processes."));
add(...figure(R("docs", "paper", "fig_flowchart.png"), 1131, 1971, "RailGuard processing pipeline", 165));
add(...figure(R("docs", "report", "fig_dfd1.png"), 1800, 1500, "Data flow diagram, level 1", 360));
add(H2("Alert Levels"));
add(...table("Alert levels and actions", [1600, 4500, 2200], [
  ["Level", "Condition", "Action"],
  ["CLEAR", "No obstacle in or near the corridor", "Proceed"],
  ["MONITOR", "Obstacle partly overlaps the corridor edge", "Stay alert"],
  ["CAUTION", "On track but not yet confirmed or still far; or approaching while far", "Sound horn"],
  ["WARNING", "Confirmed on track within 1.5 × stopping distance or TTC ≤ 8 s; or approaching within 1.5 × stopping distance", "Reduce speed"],
  ["EMERGENCY", "Confirmed on track within the stopping distance or TTC ≤ 4 s", "Emergency brake"],
]));

add(H1("Implementation"));
add(H2("Rail Detection"));
add(P("Each frame is converted to greyscale, enhanced with CLAHE and blurred; Canny edges are found inside a trapezoid in front of the train, and the probabilistic Hough transform returns line segments. Near-horizontal segments are discarded, the innermost cluster on each side is kept to avoid ballast and platform edges, and a straight line is fitted to each rail and smoothed over time. The corridor is the area between the rails widened by 35% on each side."));
add(H2("Detection, Tracking and Training"));
add(P("YOLOv8 with ByteTrack detects and tracks obstacles (confidence 0.25 for people, 0.35 for other classes). A re-linking rule lets a new track ID inherit the history of a track lost within 0.5 s nearby, because fast, blurred people otherwise receive new IDs every few frames. YOLOv8n was fine-tuned for 30 epochs on the Railway Track Obstacle Detection dataset [32]; since 46 of its 67 original test images had near-duplicates in training, the data was re-split by scene (Table 4)."));
add(...table("Scene-grouped dataset split (boxes per class)", [1200, 1000, 1000, 1000, 1000, 1000, 900, 900], [
  ["Split", "Images", "Person", "Animal", "Tree", "Trash", "Car", "Rock"],
  ["Train", "433", "1573", "663", "704", "182", "8", "3"],
  ["Valid", "124", "462", "188", "268", "43", "3", "0"],
  ["Test", "62", "248", "150", "176", "6", "0", "0"],
]));
add(H2("Distance Estimation"));
add(P(subRuns("Two estimates are blended. The size estimate uses an assumed object height H_o and box height h: D_s = f · H_o / h, with focal length f = (W/2) / tan(HFOV/2). The ground estimate uses camera height H_c, pitch θ and the box's bottom row y_b: D_g = H_c / tan(θ + atan((y_b − c_y) / f)). The final distance is D = w · D_g + (1 − w) · D_s with w = max(0, 1 − D_g / 80), trusting the ground estimate more at short range.")));
add(H2("Risk Assessment"));
add(P(subRuns("The stopping distance is d_stop = v · t_r + v² / (2a) and the time to collision is TTC = D / v_c, where v_c is the closing speed from the last second of distance history. An object must be on track for three consecutive frames before WARNING or EMERGENCY, and a person or animal whose gap to the corridor will close within 1.5 s is treated as approaching. The display shows the coloured corridor, labelled boxes with distance and TTC, and the recommended action; every detection is logged to CSV.")));

add(H1("Testing"));
add(P("Fifteen automated unit tests cover the distance formulas, stopping distance, debounce, approach test, re-linking and rail detection; all pass. Table 5 lists the system tests and Table 6 the problems found and fixed during testing."));
add(...table("System test cases", [2900, 1900, 2300, 1100], [
  ["Scenario", "Expected", "Actual", "Result"],
  ["Synthetic person on track, 30 km/h", "Warning before 51.4 m", "WARNING at 57.3 m", "Pass"],
  ["Bystander 4.5 m beside the track", "No alert", "No alert", "Pass"],
  ["Clear Indian EMU track, 1,436 frames", "No alert", "No alert", "Pass"],
  ["Person crossing at night", "EMERGENCY", "EMERGENCY at 17 m", "Pass"],
  ["Cyclist approaching a crossing", "Early warning", "WARNING (approaching)", "Pass"],
  ["Person visible on rail for one frame", "WARNING", "CAUTION only", "Fail"],
  ["Station CCTV footage (not train-mounted)", "Out of scope", "Rails locked onto fences", "Fail"],
], { size: 18 }));
add(...table("Problems found and fixes", [3000, 2700, 2600], [
  ["Problem", "Cause", "Fix"],
  ["Rails locked onto ballast edges", "Other long steep lines", "Keep innermost lines"],
  ["Driver detected as obstacle", "Videos filmed behind driver", "Use front-camera footage only"],
  ["Fast people never reached WARNING", "Tracker changed IDs", "Re-linking of lost tracks"],
  ["A tree triggered the approach alert", "Rule applied to all classes", "Exclude static classes"],
  ["Test mAP looked too good", "Near-duplicate test images", "Scene-grouped re-split"],
], { size: 18 }));

add(H1("Results"));
add(H2("Detection Accuracy"));
add(P("On the scene-grouped test split the fine-tuned YOLOv8n achieved 0.909 mAP@0.5 (0.960 on the original split). For people, fine-tuning raised AP@0.5 from 0.295 for the stock COCO model to 0.859."));
add(...table("Detection results on the scene-grouped test split", [2700, 1400, 1400, 1400, 1400], [
  ["Model / class", "Precision", "Recall", "mAP@0.5", "mAP@0.5:0.95"],
  ["Fine-tuned, all classes", "0.895", "0.854", "0.909", "0.488"],
  ["Fine-tuned, person", "0.883", "0.819", "0.859", "0.338"],
  ["Stock COCO, person", "0.443", "0.323", "0.295", "0.072"],
]));
add(H2("Distance and Alert Timing"));
add(P("On the synthetic scene the mean distance error was 0.33 m up to 60 m; because the scene uses the same camera model as the estimator, this verifies the implementation rather than real-world accuracy. Table 8 shows how input size affects range and alert timing at 30 km/h."));
add(...table("Synthetic scene at 30 km/h (stopping distance 51.4 m)", [2400, 900, 1300, 1400, 1300, 1000], [
  ["Configuration", "FPS", "Range (m)", "WARNING at (m)", "EMERG. at (m)", "False alarms"],
  ["YOLOv8n, 640 px", "13.7", "21.3", "20.0", "20.0", "0"],
  ["YOLOv8s, 640 px", "5.8", "26.7", "26.0", "26.0", "0"],
  ["YOLOv8n, 1280 px", "4.7", "58.0", "57.3", "50.0", "0"],
]));
add(...figure(R("results", "figures", "risk_timeline.png"), 900, 390, "Alert level against true distance; the dotted line is the stopping distance", 460));
add(H2("Real Train Footage"));
add(P("On six labelled crossing events, YOLOv8s raised WARNING or EMERGENCY for five and at least CAUTION for all six at about 7.6 FPS; on 1,436 frames of clear Indian track no high-level alert was raised (Figure 4). The thresholds were refined on this clip, so these event results are optimistic."));
add(...figure(R("results", "figures", "train_cam_alerts_grid.jpg"), 1920, 720, "Alerts on real train-camera footage", 500));
add(H2("Discussion"));
add(P("The main limitation is range: about 58 m in the best configuration, against stopping distances of 172 m at 60 km/h and 441 m at 100 km/h. Larger input images extend range but lower the frame rate, so longer range needs better optics (a telephoto or thermal camera), not just a larger detector."));

add(H1("Conclusion and Future Scope"));
add(P("RailGuard shows that a single camera and open-source software can detect obstacles in the train's path, estimate their distance and issue graded warnings in near real time on a laptop CPU. It reached 0.909 mAP@0.5 on a clean test split, warned in time at 30 km/h in the synthetic test, and warned for five of six real crossing events while staying silent on clear track. Future work: a telephoto camera for long range, thermal imaging for night and fog, rail segmentation for curves, a larger Indian dataset, real-world distance validation, and embedded deployment."));

add(H1plain("References", false));
REFS.forEach((r, i) => add(new Paragraph({
  children: [run(`[${i + 1}]`, { size: 20 }), new TextRun({ children: [new Tab()], font: FONT, size: 20 }), run(r, { size: 20 })],
  tabStops: [{ type: TabStopType.LEFT, position: 567 }], indent: { left: 567, hanging: 567 }, spacing: { after: 60, line: 252 },
})));
add(H1plain("Appendix: Division of Work", false));
add(...table("Contribution of each team member", [2000, 2100, 2100, 2100], [
  ["", "Himanshu Srivastava", "Anurag Patel", "Siddhank Kashyap"],
  ["Modules", "Risk engine and alerts; pipeline integration", "Dataset, YOLOv8 fine-tuning, detection and tracking", "Rail detection, distance estimation, evaluation"],
  ["Presentation", "Slides 7–12", "Slides 1–6", "Slides 13–17"],
], { size: 18 }));
add(P([B("Annexure: "), run("the research paper prepared from this project follows on the next pages.")], { before: 240 }));


// ================================================================ DOCUMENT
const footer = (fmt) => new Footer({ children: [new Paragraph({ alignment: AlignmentType.CENTER, children: [new TextRun({ children: [PageNumber.CURRENT], font: FONT, size: 20 })] })] });
const header = new Header({ children: [new Paragraph({ alignment: AlignmentType.RIGHT, children: [run("RailGuard: Obstacle Detection and Collision Warning for Locomotives", { size: 18, italics: true })] })] });
const page = { size: { width: 11906, height: 16838 }, margin: { top: 1440, bottom: 1440, left: 1440, right: 1440, header: 720, footer: 720 } };

const doc = new Document({
  creator: "Himanshu Srivastava, Anurag Patel, Siddhank Kashyap",
  title: "Real-Time Obstacle Detection and Collision Avoidance System for Locomotives Using Forward-Facing Cameras",
  features: { updateFields: true },
  styles: {
    default: { document: { run: { font: FONT, size: 24 } } },
    paragraphStyles: [
      { id: "Heading1", name: "Heading 1", basedOn: "Normal", next: "Normal", quickFormat: true, run: { font: FONT, size: 32, bold: true }, paragraph: { spacing: { before: 0, after: 360 }, keepNext: true, outlineLevel: 0 } },
      { id: "Heading2", name: "Heading 2", basedOn: "Normal", next: "Normal", quickFormat: true, run: { font: FONT, size: 28, bold: true }, paragraph: { spacing: { before: 240, after: 120 }, keepNext: true, outlineLevel: 1 } },
      { id: "Heading3", name: "Heading 3", basedOn: "Normal", next: "Normal", quickFormat: true, run: { font: FONT, size: 24, bold: true }, paragraph: { spacing: { before: 180, after: 100 }, keepNext: true, outlineLevel: 2 } },
    ],
  },
  numbering: { config: [
    { reference: "bullets", levels: [{ level: 0, format: LevelFormat.BULLET, text: "•", alignment: AlignmentType.LEFT, style: { paragraph: { indent: { left: 720, hanging: 360 } } } },
      { level: 1, format: LevelFormat.BULLET, text: "–", alignment: AlignmentType.LEFT, style: { paragraph: { indent: { left: 1440, hanging: 360 } } } }] },
    { reference: "obj", levels: [{ level: 0, format: LevelFormat.DECIMAL, text: "%1.", alignment: AlignmentType.LEFT, style: { paragraph: { indent: { left: 720, hanging: 360 } } } }] },
  ] },
  sections: [
    { properties: { page: Object.assign({}, page, { pageNumbers: { start: 1, formatType: NumberFormat.LOWER_ROMAN } }) }, footers: { default: footer() }, children: front },
    { properties: { type: SectionType.NEXT_PAGE, page: Object.assign({}, page, { pageNumbers: { start: 1, formatType: NumberFormat.DECIMAL } }) }, headers: { default: header }, footers: { default: footer() }, children: body },
  ],
});

Packer.toBuffer(doc).then((buf) => {
  const out = process.env.OUT || R("docs", "report", "RailGuard_Project_Report_Concise.docx");
  fs.writeFileSync(out, buf);
  console.log("written", out, G ? "(with grouped results)" : "(grouped results pending)");
});
