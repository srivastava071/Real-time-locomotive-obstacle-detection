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

const ROOT = path.resolve(__dirname, "..");
const R = (...p) => path.join(ROOT, ...p);
const FONT = "Times New Roman";
const W = 8306; // text width in DXA (A4, 1.5" left, 1" right)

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
  new Paragraph({ children: [run(`CHAPTER ${chapterNo}`, { size: 28, bold: true })], alignment: AlignmentType.CENTER, pageBreakBefore: true, spacing: { after: 120 } }),
  new Paragraph({ heading: HeadingLevel.HEADING_1, children: [run(`${chapterNo}. ${title.toUpperCase()}`, { size: 32, bold: true })], alignment: AlignmentType.CENTER, spacing: { after: 360 } }),
]; };
const H1plain = (title) => new Paragraph({ heading: HeadingLevel.HEADING_1, children: [run(title.toUpperCase(), { size: 32, bold: true })], alignment: AlignmentType.CENTER, pageBreakBefore: true, spacing: { after: 360 } });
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
const paperSrc = fs.readFileSync(R("paper", "make_paper.js"), "utf8");
const a = paperSrc.indexOf("const refs = ["), b = paperSrc.indexOf("];", a) + 1;
const REFS = JSON.parse(paperSrc.slice(a + "const refs = ".length, b));

// results of the re-split (scene-grouped) evaluation, filled in once that run finishes
const groupedFile = R("report", "grouped_results.json");
const G = fs.existsSync(groupedFile) ? JSON.parse(fs.readFileSync(groupedFile, "utf8")) : null;

const team = [["Himanshu Srivastava", "Reg. No. 12316299"], ["Anurag Patel", "Reg. No. 12315784"], ["Siddhank Kashyap", "Reg. No. 12310242"]];

// ================================================================ FRONT MATTER
const front = [];
front.push(...blank(2),
  C(B("REAL-TIME OBSTACLE DETECTION AND COLLISION AVOIDANCE SYSTEM FOR LOCOMOTIVES USING FORWARD-FACING CAMERAS", { size: 32 }), { line: 300, after: 360 }),
  C(I("A Project Report submitted in partial fulfilment of the requirements for the course"), { after: 60 }),
  C(B("Computer Vision"), { after: 480 }),
  C(run("Submitted by"), { after: 120 }),
  ...team.map(([n, r]) => C([B(n), run(`   (${r})`)], { after: 40 })),
  ...blank(1),
  C(run("Under the guidance of"), { after: 60 }),
  C(B("Jobanpreet Singh"), { after: 20 }),
  C(run("Course Instructor, School of Computer Science and Engineering"), { after: 600 }),
  C(B("SCHOOL OF COMPUTER SCIENCE AND ENGINEERING", { size: 26 }), { after: 40 }),
  C(B("LOVELY PROFESSIONAL UNIVERSITY", { size: 26 }), { after: 40 }),
  C(run("Phagwara, Punjab, India"), { after: 40 }),
  C(run("December 2026")),
);

front.push(H1plain("Certificate"),
  P("This is to certify that the project report entitled “Real-Time Obstacle Detection and Collision Avoidance System for Locomotives Using Forward-Facing Cameras”, submitted by Himanshu Srivastava, Anurag Patel and Siddhank Kashyap, is a record of the work carried out by them under my supervision for the course Computer Vision at the School of Computer Science and Engineering, Lovely Professional University. To the best of my knowledge, the work has not been submitted elsewhere for any other course or degree."),
  ...blank(4),
  new Paragraph({ children: [run("Jobanpreet Singh"), new TextRun({ children: [new Tab(), "Date: ____________"], font: FONT, size: 24 })], tabStops: [{ type: TabStopType.RIGHT, position: W }] }),
  P("Course Instructor, School of Computer Science and Engineering"),
  P("Lovely Professional University"),
);

front.push(H1plain("Declaration"),
  P("We hereby declare that the project report entitled “Real-Time Obstacle Detection and Collision Avoidance System for Locomotives Using Forward-Facing Cameras” is a record of our own work carried out as part of the course Computer Vision. The experiments, measurements and results reported here were produced by us. All other sources, datasets and software used are acknowledged and cited in the references."),
  ...blank(3),
  ...team.map(([n, r]) => new Paragraph({ children: [run(`${n}  (${r})`), new TextRun({ children: [new Tab(), "Signature: ____________"], font: FONT, size: 24 })], tabStops: [{ type: TabStopType.RIGHT, position: W }], spacing: { after: 360 } })),
);

front.push(H1plain("Acknowledgement"),
  P("We thank our course instructor, Jobanpreet Singh, for the direction and feedback given throughout this project, and the School of Computer Science and Engineering, Lovely Professional University, for the opportunity to work on a problem of real public importance."),
  P("We are grateful to the creators of the open resources this work is built on: the Ultralytics YOLOv8 and ByteTrack projects, OpenCV, PyTorch, the Railway Research team who published their obstacle dataset on Roboflow Universe under CC BY 4.0, and the people who share train-camera footage publicly, without which testing on real railway scenes would not have been possible."),
  P("AI-based coding and writing assistants were used during development and drafting. All experiments were run, and all results checked and verified, by the authors. [Keep or remove this paragraph according to the university's policy on AI tools.]"),
  ...blank(2),
  P("Himanshu Srivastava, Anurag Patel, Siddhank Kashyap", { align: AlignmentType.RIGHT }),
);

front.push(H1plain("Abstract"),
  P("A train needs hundreds of metres to stop, so a person, animal or fallen tree on the line is often seen by the loco pilot too late. Indian Railways recorded more than 26,000 cattle run-over cases in each of three recent years, and existing protection systems such as Kavach supervise signals and speed but do not look for unexpected obstacles. This project builds RailGuard, a camera-only driver-assistance prototype that runs in real time on an ordinary laptop CPU."),
  P("For every frame from a forward-facing camera the system finds the running rails with classical computer vision (CLAHE, Canny edges, probabilistic Hough transform and line fitting) and turns them into a danger corridor; detects and tracks obstacles with YOLOv8 and ByteTrack, adding a re-linking step for identities that the tracker loses; estimates each obstacle's distance from one camera by fusing an object-size prior with ground-plane geometry; tests whether the obstacle is on the track or about to step onto it; and compares distance and time-to-collision with the train's stopping distance to issue one of five alert levels, from CLEAR to EMERGENCY."),
  P(G ? `A YOLOv8n model fine-tuned on a 619-image railway obstacle dataset reached 0.960 mAP@0.5 on the dataset's original test split. We found that 46 of those 67 test images had a near-duplicate in the training set, so we re-split the data by scene; on the clean split the model scores ${G.all.map50.toFixed(3)} mAP@0.5, which we treat as the honest figure. On a synthetic scene with exact ground truth the mean distance error is 0.33 m within 60 m, the warning is raised 57 m ahead of a 51.4 m stopping distance at 30 km/h, and a bystander beside the track never triggers an alert. On real train-camera footage the system warns for 5 of 6 people-crossing events at about 7.6 frames per second and stays silent on 1,436 frames of clear Indian track. The main limitation found is detection range, about 60 m with a single wide camera, which is enough at low speed but not for high-speed main-line running.`
    : "A YOLOv8n model fine-tuned on a 619-image railway obstacle dataset reached 0.960 mAP@0.5 on the dataset's original test split; we found that this split leaks near-duplicate images from training into testing, and report a re-evaluation on a scene-grouped split. On a synthetic scene with exact ground truth the mean distance error is 0.33 m within 60 m, the warning is raised 57 m ahead of a 51.4 m stopping distance at 30 km/h, and a bystander beside the track never triggers an alert. On real train-camera footage the system warns for 5 of 6 people-crossing events at about 7.6 frames per second and stays silent on 1,436 frames of clear Indian track. The main limitation found is detection range, about 60 m with a single wide camera."),
  P([B("Keywords: "), run("railway safety, obstacle detection, YOLOv8, ByteTrack, Hough transform, monocular distance estimation, collision warning, computer vision.")]),
);

front.push(H1plain("Table of Contents"),
  new TableOfContents("Table of Contents", { hyperlink: true, headingStyleRange: "1-3" }),
  H1plain("List of Figures"),
  new TableOfContents("List of Figures", { hyperlink: true, captionLabelIncludingNumbers: "Figure" }),
  H1plain("List of Tables"),
  new TableOfContents("List of Tables", { hyperlink: true, captionLabelIncludingNumbers: "Table" }),
  H1plain("List of Abbreviations"),
  ...table("Abbreviations used in this report", [1600, 6700], [
    ["Term", "Meaning"],
    ["ATP", "Automatic Train Protection"], ["CLAHE", "Contrast Limited Adaptive Histogram Equalisation"],
    ["CNN", "Convolutional Neural Network"], ["COCO", "Common Objects in Context (dataset)"], ["CPU / GPU", "Central / Graphics Processing Unit"],
    ["DFD", "Data Flow Diagram"], ["EMA", "Exponential Moving Average"], ["EMU", "Electric Multiple Unit (suburban train)"],
    ["FPS", "Frames Per Second"], ["HFOV", "Horizontal Field Of View"], ["HUD", "Head-Up Display"], ["IoU", "Intersection over Union"],
    ["MAE", "Mean Absolute Error"], ["mAP", "mean Average Precision"], ["NCRB", "National Crime Records Bureau"],
    ["ROI", "Region Of Interest"], ["TTC", "Time To Collision"], ["YOLO", "You Only Look Once (object detector family)"],
  ], { leftAll: true }),
);

// ================================================================ CHAPTERS
const body = [];
const add = (...x) => x.flat().forEach((e) => body.push(e));

// ---------- 1 Introduction
add(H1("Introduction"));
add(H2("Background"));
add(P("Rail is the backbone of passenger and freight transport in India, and its safety has improved greatly over the last decades. Most of that improvement has come from protecting trains against each other: track circuits, interlocking, automatic signalling and, most recently, the indigenous automatic train protection system Kavach [4]. A different kind of accident is much harder to prevent. A person walking on the line, a herd of cattle crossing an unfenced section, an elephant in a forest stretch or a tree brought down by a storm can appear in front of a train at any time and place, and none of the signalling equipment knows it is there."));
add(P("Against such obstacles the only defence today is the loco pilot's eyesight. The pilot has to notice the obstacle, judge whether it is really on the track rather than beside it, and brake. The physics is unforgiving: a train cannot steer, and with a typical emergency deceleration of about 1 m/s² it needs roughly 170 m to stop from 60 km/h and more than 400 m from 100 km/h (Section 5.6). At night, in fog, on curves or in a crowded suburban section the obstacle is often seen only when it is already inside that distance."));
add(H2("Problem Statement"));
add(P("To design and build a low-cost, real-time system that watches the track ahead through a camera mounted on the front of a locomotive, detects obstacles that lie in or are about to enter the train's path, estimates how far away they are, and warns the loco pilot early enough, and in a graded way, to sound the horn, slow down or brake."));
add(H2("Motivation"));
add(P("Official figures show the scale of the problem. Indian Railways recorded 27,057 cattle run-over cases in 2019-20, 19,960 in 2020-21, 28,727 in 2021-22 and 26,180 in 2022-23 up to 23 January 2023 [1]. Replies to Parliament put the number of elephants killed by trains between 2020-21 and 2024-25 at about 80 [2]. According to NCRB data for 2023, railway accidents caused 21,803 deaths; falls from trains or collisions with people on the track accounted for 72.8% of them, and accidents at railway crossings for another 2,242 deaths [3]."));
add(P("Industry has recognised the gap. Rail Vision, a company in which the brake manufacturer Knorr-Bremse holds a stake, sells a system that combines visible and infrared cameras with AI and, according to the manufacturer, detects obstacles up to 2 km ahead [5]. Such systems depend on specialised long-range optics. Our motivation was to see how much of this capability can be achieved with one ordinary camera, open-source software and a laptop, and to measure honestly where such a system stops being enough."));
add(H2("Objectives"));
add(numbered("obj", "To detect the running rails in each frame and derive the danger corridor through which the train will pass."));
add(numbered("obj", "To detect and track obstacles (people, animals, vehicles, rocks, trees and debris) with a deep-learning detector fine-tuned on railway images."));
add(numbered("obj", "To estimate the distance to each obstacle using a single camera and the geometry of the scene."));
add(numbered("obj", "To decide, using the train's stopping distance and the time to collision, which of five alert levels applies, and to warn early when a person is about to step onto the track."));
add(numbered("obj", "To evaluate detection accuracy, distance accuracy, alert timing, false alarms and speed with reproducible experiments."));
add(H2("Scope of the Project"));
add(P("RailGuard is a driver-assistance prototype. It warns the loco pilot; it does not apply real brakes, and it is not certified for safety-critical use. It was developed and evaluated on recorded train-camera videos, a synthetic test scene with known distances and a live laptop webcam, not on a running locomotive. It assumes a forward-facing camera mounted on the train and uses a single monocular camera without LiDAR, radar or a thermal sensor."));
add(H2("Organisation of the Report"));
add(P("Chapter 2 reviews the literature on object detection, rail detection, railway obstacle detection and distance estimation. Chapter 3 lists the hardware and software requirements. Chapter 4 presents the system design, with the architecture, data flow diagrams and module descriptions. Chapter 5 describes the implementation of each module, and Chapter 6 the testing carried out. Chapter 7 reports and discusses the results, and Chapter 8 concludes with limitations and future scope. The appendices explain how to run the project and how the work was divided among the team."));

// ---------- 2 Literature Survey
add(H1("Literature Survey"));
add(H2("Object Detection"));
add(P("Modern object detectors fall into two families. Two-stage detectors such as Faster R-CNN [10] first propose candidate regions with a region proposal network and then classify and refine each region; they are accurate but comparatively slow. Single-stage detectors predict boxes and classes in one pass. YOLO [8] framed detection as a single regression problem over a grid, which made real-time detection practical, and SSD [11] added predictions from several feature-map scales so that small and large objects are both handled. Successive YOLO versions kept improving the trade-off between speed and accuracy; YOLOv7 [12], for example, introduced a set of training-time techniques that raise accuracy without slowing inference."));
add(P("This project uses Ultralytics YOLOv8 [9]. It has an anchor-free detection head, comes in five sizes from nano (n) to extra-large (x), and offers one interface for training, validation, prediction and tracking. Its public weights are pre-trained on MS COCO [13], whose 80 classes include persons, cars, trucks and several animals such as cows, horses and elephants, which covers most railway obstacles. COCO images, however, are everyday photographs, not views from a driver's cab, which is why fine-tuning on railway images was part of this work."));
add(H2("Multi-Object Tracking"));
add(P("A detector looks at each frame on its own. To know whether an obstacle is getting closer, the same object must be followed from frame to frame. ByteTrack [14] does this by associating detections with existing tracks using motion prediction and box overlap; its key idea is to also use low-confidence detections in a second round of matching, so that partly hidden or blurred objects keep their identity instead of being dropped. ByteTrack is built into Ultralytics and is used here. As Chapter 6 shows, fast and blurred people can still receive a new identity every few frames, which led us to add a re-linking step."));
add(H2("Rail Track Detection"));
add(P("Finding the rails is closely related to lane detection for cars. The classical approach combines an edge detector such as Canny [15] with the Hough transform [16], which finds straight lines by letting every edge pixel vote for the lines that pass through it. Contrast enhancement such as CLAHE [17] helps in dark or hazy frames. Kaleli and Akgul [18] showed that the rails ahead can be traced from the cab view with dynamic programming."));
add(P("Learning-based methods handle curves and clutter better. RailNet [19] segments the railroad with a convolutional network. Li and Peng [20] proposed a row-based rail detection network together with the Rail-DB benchmark of 7,432 images, reporting 92.77% accuracy at 312 frames per second for their lightweight model. RailSem19 [21] provides 8,500 images from the ego-perspective of trains and trams with semantic labels and is the usual dataset for training such models. We chose the classical approach because it needs no labelled track data and runs in a few milliseconds, and we list segmentation as future work for curves."));
add(H2("Railway Obstacle Detection"));
add(P("Ristić-Durrant et al. [7] reviewed vision-based on-board obstacle detection and distance estimation for railways and identified long-range detection, reliable distance estimation and the lack of public data as the main open problems. Several groups have since designed detectors specifically for railway scenes. Ye et al. [22] built a lightweight network for shunting operations and reported 94.75% mAP at 81 FPS, and AE-Net [23] combined convolution with a transformer module to reach 95.29% mAP at 145 FPS on its dataset. Wang et al. [24] paired a YOLOv8s segmentation model with incremental clustering so that obstacles of unknown type can also be found, with an average recall of 90.3%."));
add(P("Closed-set detectors only recognise the classes they were trained on. Brucker et al. [25] addressed this by learning what normal track looks like and flagging anything that does not fit. On the data side, OSDaR23 [6] provides synchronised camera, infrared, LiDAR and radar recordings with more than 200,000 annotations, and Franke et al. [26] improved the detection of distant obstacles by inserting objects into rail scenes at a realistic scale."));
add(H2("Monocular Distance Estimation"));
add(P("Measuring distance from a single camera was first studied for cars. Stein et al. [27] estimated range from the position of a vehicle's contact point on the road plane and showed that the error grows with the square of the distance. The underlying pinhole camera model is described by Hartley and Zisserman [28]. For trains, the European SMART project estimated distance from the detected bounding box with a neural network and refined the box with classical edge-based segmentation [29]; Ćirić et al. [30] mapped the image onto the rail-track plane through a homography and reported a maximum error of about 2% with a thermal camera; and Franke et al. [31] used data augmentation to train long-range distance networks from small datasets. RailGuard uses a purely geometric approach that combines a size prior with the ground plane, which needs no distance labels."));
add(H2("Existing Industrial Systems"));
add(P("Kavach, adopted in July 2020 as India's national automatic train protection system, supervises speed and signal aspects using RFID tags on the track, on-board and station units and radio links, and applies the brakes if the loco pilot does not respond; it is certified to Safety Integrity Level 4 and covered 1,548 route-km by October 2024 [4]. It is not designed to detect obstacles. Knorr-Bremse offers a camera-and-radar front collision warning for trams, which the driver can always override, and, through Rail Vision, a visible-and-infrared obstacle detection system for main lines that the manufacturer says detects objects up to 2 km away [5]."));
add(H2("Summary and Research Gap"));
add(...table("Summary of selected related work", [1900, 1000, 3200, 1500], [
  ["Work", "Sensor", "Main contribution", "Distance"],
  ["Ye et al. [22]", "RGB", "Lightweight railway obstacle detector (94.75% mAP, 81 FPS)", "Not the focus"],
  ["Zhao et al. [23]", "RGB", "CNN–transformer detector (95.29% mAP, 145 FPS)", "Not the focus"],
  ["Wang et al. [24]", "RGB", "YOLOv8s-seg + clustering for unknown obstacles", "Not the focus"],
  ["Brucker et al. [25]", "RGB", "Open-set obstacle segmentation on tracks", "Not the focus"],
  ["Ristić-Durrant et al. [29]", "RGB, thermal", "Detection + bounding-box distance network", "Learned"],
  ["Ćirić et al. [30]", "Thermal", "Distance via track-plane homography", "Geometry + NN"],
  ["Rail Vision [5]", "RGB + IR", "Commercial long-range detection (claimed 2 km)", "Not public"],
  ["RailGuard (this work)", "RGB", "Corridor + detection + tracking + approach test + graded alerts", "Geometry"],
]));
add(P("Most published work improves one stage, detection or distance, and evaluates it on its own, while commercial systems rely on specialised long-range sensors. Fewer works combine track-corridor reasoning, tracking, distance estimation and a stopping-distance-based decision in one system that runs on low-cost hardware and is checked against ground truth. RailGuard aims at that combination using standard, freely available models, so that every stage can be explained, measured and replaced."));

// ---------- 3 Requirements
add(H1("System Requirements"));
add(H2("Hardware Requirements"));
add(...table("Hardware requirements", [2300, 3000, 3000], [
  ["Component", "Used in this project", "For on-train use"],
  ["Processor", "Laptop CPU (x86-64), no GPU", "Embedded GPU (e.g. NVIDIA Jetson)"],
  ["Camera", "Recorded 720p train-camera videos; laptop webcam for the live demo", "Forward-facing camera at the front of the locomotive; telephoto and thermal for long range"],
  ["Memory / storage", "8 GB RAM or more recommended; about 2 GB for code, model and videos", "Same, plus storage for event recording"],
  ["Display", "Laptop screen (live window)", "Cab display and buzzer"],
]));
add(H2("Software Requirements"));
add(...table("Software used (versions as installed)", [2500, 1500, 4300], [
  ["Software", "Version", "Purpose"],
  ["Python", "3.13.15", "Programming language"],
  ["Ultralytics", "8.4.197", "YOLOv8 detection, training and ByteTrack tracking"],
  ["PyTorch (CPU)", "2.15.0", "Deep-learning back end"],
  ["OpenCV", "5.0.0", "Image processing, Hough transform, video input/output, display"],
  ["NumPy / pandas", "2.5.4 / 3.1.0", "Numerical work, logs and evaluation"],
  ["Matplotlib", "3.11.2", "Graphs for evaluation"],
  ["lap", "–", "Assignment solver used by ByteTrack"],
  ["PyYAML", "6.0.3", "Dataset configuration files"],
  ["pytest", "–", "Unit tests"],
  ["FFmpeg, yt-dlp", "–", "Downloading and cutting test videos"],
  ["Operating system", "Windows 11", "Development and demonstration"],
]));
add(H2("Functional Requirements"));
["The system shall read frames from a video file, an image or a live camera.",
  "The system shall locate the two running rails and draw the danger corridor on every frame.",
  "The system shall detect obstacles of the supported classes and give each a persistent track ID.",
  "The system shall estimate the distance to each obstacle in metres.",
  "The system shall classify each obstacle as on track, approaching the track or off track.",
  "The system shall compute the stopping distance from the train speed, reaction time and deceleration given by the operator.",
  "The system shall raise one of five alert levels and show it, with the recommended action, on a head-up display.",
  "The system shall log every detection to a CSV file and write a run summary with frame rate and alert counts."].forEach((t) => add(bullet(t)));
add(H2("Non-Functional Requirements"));
[["Real-time: ", "at least 5 frames per second on a laptop CPU, so that a warning appears within a fraction of a second."],
  ["Reliability: ", "no strong alert from a single-frame detection glitch (debouncing), and no alert for people or objects beside the track."],
  ["Explainability: ", "every alert must be traceable to a rule and a measured quantity (distance, time to collision)."],
  ["Configurability: ", "camera height, field of view, train speed, braking and thresholds can be changed without editing code."],
  ["Low cost: ", "only one ordinary camera and open-source software."]].forEach(([h, t]) => add(bullet([B(h), run(t)])));

// ---------- 4 Design
add(H1("System Design"));
add(H2("System Architecture"));
add(P("RailGuard processes each frame through a fixed pipeline of five stages (Figure 1). Classical image processing finds the rails, a neural network finds and tracks the obstacles, geometry gives their distance, and simple physics decides the alert. Keeping the stages separate means that each can be tested and improved on its own."));
add(...figure(R("paper", "fig_flowchart.png"), 1131, 1971, "Per-frame processing pipeline of RailGuard", 300));
add(H2("Data Flow Diagram – Level 0"));
add(P("At the highest level (Figure 2) the system receives video frames from the camera and parameters from the operator, and sends alerts to the loco pilot and records to a log."));
add(...figure(R("report", "fig_dfd0.png"), 1750, 800, "Data flow diagram, level 0 (context diagram)"));
add(H2("Data Flow Diagram – Level 1"));
add(P("Figure 3 breaks the system into its five processes. Rail detection (1.0) and detection and tracking (2.0) both work on the raw frame; distance estimation (3.0) uses the boxes and the camera parameters; risk assessment (4.0) combines corridor, boxes, distances and train speed; display and logging (5.0) produces the HUD and the records."));
add(...figure(R("report", "fig_dfd1.png"), 1800, 1500, "Data flow diagram, level 1"));
add(H2("Module Description"));
add(...table("Modules of the system", [2300, 2100, 1900, 2000], [
  ["Module (file)", "Responsibility", "Input", "Output"],
  ["Track detector\n(railguard/track_roi.py)", "Find rails, build corridor, test overlap and lateral gap", "Frame", "Rail lines, corridor polygon"],
  ["Pipeline\n(railguard/pipeline.py)", "Run YOLOv8 + ByteTrack, call other modules, draw HUD", "Frame, time", "Objects with assessments, annotated frame"],
  ["Distance\n(railguard/distance.py)", "Monocular distance from box size and ground plane", "Box, class, camera config", "Distance (m)"],
  ["Risk assessor\n(railguard/risk.py)", "Stopping distance, TTC, debounce, approach test, re-linking", "Track ID, distance, overlap, gap", "Alert level, TTC"],
  ["Configuration\n(railguard/config.py)", "Camera, train and threshold parameters", "–", "Config objects"],
  ["Runner (run.py)", "Command-line entry point, video I/O, logging", "Video / webcam / image", "Output video, log.csv, summary.json"],
  ["Training (train.py, tools/)", "Dataset preparation, fine-tuning, evaluation", "Labelled images", "Weights, metrics"],
]));
add(H2("Alert Level Design"));
add(...table("Alert levels, conditions and actions", [1600, 4500, 2200], [
  ["Level", "Condition", "Action shown"],
  ["CLEAR", "No obstacle in or near the corridor", "Proceed"],
  ["MONITOR", "Obstacle partly overlaps the corridor edge", "Proceed – object near track"],
  ["CAUTION", "On track but not yet confirmed (fewer than 3 frames) or beyond the warning band; or approaching while still far", "Sound horn"],
  ["WARNING", "Confirmed on track within 1.5 × stopping distance or TTC ≤ 8 s; or approaching within 1.5 × stopping distance", "Reduce speed – service brake"],
  ["EMERGENCY", "Confirmed on track within the stopping distance or TTC ≤ 4 s", "Apply emergency brake"],
]));
add(H2("Key Parameters"));
add(P("All physical parameters are kept in one configuration file so that the system can be adapted to another camera or train. The table below lists the defaults and the reason for each."));
add(...table("Default parameters (railguard/config.py)", [2600, 1300, 4400], [
  ["Parameter", "Default", "Reason"],
  ["Camera HFOV", "60°", "Typical wide dash or roof camera"],
  ["Camera height", "3.0 m", "Roughly the cab window height above rail level"],
  ["Camera pitch", "2° down", "Horizon slightly above image centre"],
  ["Train speed", "60 km/h", "Set per run with --speed"],
  ["Emergency deceleration", "1.0 m/s²", "Passenger trains are typically 0.8–1.2 m/s²"],
  ["Reaction time", "2.0 s", "Driver perception and brake build-up"],
  ["Warning factor", "1.5 × d_stop", "Gives the driver time to slow before an emergency"],
  ["TTC thresholds", "4 s / 8 s", "Emergency / warning"],
  ["Corridor margin", "35% each side", "Locomotive is wider than the track gauge"],
  ["On-track overlap", "≥ 30% of box bottom edge", "Ground-contact point inside the corridor"],
  ["Debounce", "3 frames", "Suppresses one-frame false detections"],
  ["Approach test", "gap ≤ 1 corridor width, entry within 1.5 s", "Warn before a person steps onto the track"],
  ["Detection confidence", "0.35 (person 0.25)", "People matter most and are often blurred"],
]));

// ---------- 5 Implementation
add(H1("Implementation"));
add(H2("Project Structure"));
add(code([
  "computer_vision_ca/",
  "├── railguard/            core package",
  "│   ├── config.py         camera, train and threshold settings",
  "│   ├── track_roi.py      rail detection and danger corridor",
  "│   ├── distance.py       monocular distance estimation",
  "│   ├── risk.py           stopping distance, TTC, alert levels",
  "│   └── pipeline.py       per-frame pipeline and HUD drawing",
  "├── run.py                command-line runner (video / webcam / image)",
  "├── train.py              YOLOv8 fine-tuning",
  "├── tools/                dataset preparation, synthetic video, evaluation",
  "├── tests/test_core.py    unit tests",
  "├── data/                 videos, datasets, synthetic scene",
  "├── runs/                 outputs of every run and training",
  "└── results/figures/      figures used in the paper and report",
]));
add(P("", { after: 60 }));
add(H2("Rail Detection and Danger Corridor"));
add(P("Each frame is converted to greyscale, its contrast is equalised with CLAHE, and it is smoothed with a Gaussian blur before Canny edge detection. Only edges inside a trapezoid in front of the train are kept. The probabilistic Hough transform then returns line segments. Near-horizontal segments (sleepers) are discarded, and the remainder are split into left and right candidates by slope: the left rail leans to the right as it rises in the image and the right rail to the left."));
add(P("A frame usually contains many other long, steep lines: ballast edges, platform edges and neighbouring tracks. They all lie further from the centre than the running rails, so on each side only the innermost cluster of segments is kept. A straight line x = a·y + b is fitted to each side by least squares and smoothed over time with an exponential moving average, so the corridor does not jitter. If a rail is lost, the estimate drifts slowly back to a default straight track. The corridor is the area between the rails widened by 35% on each side, and it stops just below the vanishing point where the two fitted rails meet."));
add(P("Two tests use the corridor. The overlap test measures how much of an object's bottom edge, its contact with the ground, lies inside the corridor; using the bottom edge stops a tall object in the background from counting as on the track. The gap test measures how far an off-track object is from the corridor, in corridor widths at that image row, which removes the effect of perspective."));
add(...codeBlock("railguard/track_roi.py", "overlap"));
add(...codeBlock("railguard/track_roi.py", "gap"));
add(H2("Obstacle Detection and Tracking"));
add(P("Detection and tracking are done in one call to the Ultralytics tracker with the ByteTrack configuration. With the stock COCO model only railway-relevant classes are kept (person, vehicles and animals); a fine-tuned model keeps all its own classes. Because people are the most important obstacle and are often small or blurred, person detections are kept from a confidence of 0.25 while other classes need 0.35."));
add(P("Testing on real footage (Section 6.4) showed that a fast-moving person could receive a new track ID every few frames, which reset the debounce counter and the approach history every time. We therefore added re-linking: when a new ID appears within 0.5 s of a lost track and within 1.5 box sizes of its last position, it inherits that track's history."));
add(...codeBlock("railguard/risk.py", "_relink"));
add(H2("Fine-Tuning the Detector"));
add(P("The Railway Track Obstacle Detection dataset (Railway Research, Roboflow Universe, CC BY 4.0) [32] contains 619 images at 640 × 640 pixels. Its classes appeared twice with different capitalisation (for example car and Car), so tools/prepare_dataset.py merges names case-insensitively, rewrites every label file and writes a clean data.yaml. YOLOv8n was fine-tuned from COCO weights for 30 epochs with batch size 8 and image size 640 on the laptop CPU, which took about 8.7 hours. Figure 4 shows the training curves."));
add(...table("Fine-tuning dataset, original split: images and boxes per class", [1200, 1000, 1000, 1000, 1000, 1000, 900, 900], [
  ["Split", "Images", "Person", "Animal", "Tree", "Trash", "Car", "Rock"],
  ["Train", "429", "1605", "713", "835", "153", "7", "2"],
  ["Valid", "123", "434", "226", "205", "47", "4", "1"],
  ["Test", "67", "244", "62", "108", "31", "0", "0"],
]));
add(...figure(R("results", "figures", "results.png"), 2400, 1200, "Training and validation curves of the fine-tuned YOLOv8n"));
add(P("The dataset consists of bursts of photographs of the same scenes. A check with perceptual image hashing (tools/group_split.py) showed that 46 of the 67 test images had a near-duplicate in the training split, so the original test score overstates how well the model generalises. The images were therefore regrouped by scene, keeping each group of near-duplicates within one split, and the model was retrained with identical settings (about 1.5 hours) and re-evaluated on this scene-grouped split (Section 7.1). The split is clean: no test image in it has a near-duplicate in training."));
add(...table("Scene-grouped split used for the final model: images and boxes per class", [1200, 1000, 1000, 1000, 1000, 1000, 900, 900], [
  ["Split", "Images", "Person", "Animal", "Tree", "Trash", "Car", "Rock"],
  ["Train", "433", "1573", "663", "704", "182", "8", "3"],
  ["Valid", "124", "462", "188", "268", "43", "3", "0"],
  ["Test", "62", "248", "150", "176", "6", "0", "0"],
]));
add(H2("Distance Estimation"));
add(P("The focal length in pixels follows from the image width W and the horizontal field of view:"));
add(eq("f = (W / 2) / tan(HFOV / 2)", 1));
add(P("The size prior uses an assumed real height H_o for each class (1.7 m for a person, 1.5 m for a cow or car, 3 m for a tree) and the box height h in pixels:"));
add(eq("D_s = f · H_o / h", 2));
add(P("The ground-plane estimate uses the camera height H_c, the pitch θ and the image row y_b of the box's bottom edge, with c_y the image centre row:"));
add(eq("D_g = H_c / tan(θ + atan((y_b − c_y) / f))", 3));
add(P("The ground plane is precise up close but very sensitive to small pixel errors far away, while the size prior degrades gracefully with distance but depends on the assumed height. The two are blended with a weight that trusts the ground plane more at short range:"));
add(eq("D = w · D_g + (1 − w) · D_s,   w = max(0, 1 − D_g / 80)", 4));
add(...codeBlock("railguard/distance.py", "estimate_distance"));
add(H2("Risk Assessment and Alert Logic"));
add(P("For a train speed v, reaction time t_r and deceleration a, the stopping distance is the distance travelled during the reaction time plus the braking distance:"));
add(eq("d_stop = v · t_r + v² / (2a)", 5));
add(P("The closing speed v_c of each tracked obstacle is the slope of a straight line fitted to its distance over the last second; until enough history exists the obstacle is assumed to be stationary, so the closing speed equals the train speed. The time to collision is:"));
add(eq("TTC = D / v_c", 6));
add(P("An on-track obstacle must stay on track for three consecutive frames before WARNING or EMERGENCY can fire. An off-track person or animal is marked as approaching when it is within one corridor width of the track, the gap is shrinking faster than 0.2 widths per second, and at that rate it would enter the corridor within 1.5 s. Trees, rocks and trash cannot move and never count as approaching. The overall level for a frame is the highest level among all obstacles."));
add(...codeBlock("railguard/risk.py", "stopping_distance"));
add(...codeBlock("railguard/risk.py", "assess", 40));
add(H2("Pipeline, Display and Logging"));
add(P("run.py opens the source, creates the RailGuard pipeline and processes frames in order. For each frame the pipeline updates the rail detector, runs the tracker, estimates distance and overlap for every box, asks the risk assessor for a level and draws the result: the corridor filled in the colour of the current level, the rails in cyan, each obstacle's box labelled with its ID, class, distance and TTC, and a banner with the level and recommended action, the train speed, the stopping distance and the processing time. At WARNING and EMERGENCY a coloured border is drawn around the whole frame. Every detection is written to log.csv, and summary.json records the frame rate, the latency and the number of frames at each level."));
add(...figure(R("results", "figures", "true_positive_person_on_track_night.jpg"), 1280, 720, "Head-up display during an EMERGENCY: a person crossing in front of a train at night"));
add(H2("Synthetic Test Scene"));
add(P("Distances in real videos are unknown, so a synthetic test video was generated (tools/make_synthetic_video.py). A pinhole camera with a 60° field of view, mounted 3 m high with a 2° downward pitch, looks along Indian broad-gauge track (1.676 m). A person sprite approaches on the track from about 120 m while a second person stands 4.5 m beside it. Because every frame is rendered from known positions, the exact distance and box of both people are written to a ground-truth file, which tools/evaluate.py compares with the system's log."));
add(H2("Evaluation Tools"));
add(bullet([B("tools/evaluate.py: "), run("matches the system's detections to the synthetic ground truth by IoU and reports recall, detection range, distance error by range, alert timing, false alarms and latency, with graphs.")]));
add(bullet([B("tools/score_events.py: "), run("scores alerts on the real train-camera clip against six hand-labelled people-crossing events.")]));
add(bullet([B("tools/group_split.py: "), run("re-splits the dataset by scene using perceptual hashing so that near-duplicates never appear in both training and testing.")]));
add(bullet([B("tests/test_core.py: "), run("unit tests for the geometry and risk logic.")]));

// ---------- 6 Testing
add(H1("Testing"));
add(H2("Testing Strategy"));
add(P("Testing was carried out at four levels: unit tests for the model-free parts of the code; a synthetic scene with exact ground truth for distance and alert timing; real train-camera videos for rail detection, false alarms and crossing events; and a live webcam test in the classroom setting that will be used for the demonstration."));
add(H2("Unit Testing"));
add(P("Fifteen automated tests check the geometry and decision logic without needing the neural network. All fifteen pass."));
add(...table("Unit tests (tests/test_core.py) – all passing", [4300, 4000], [
  ["Test", "What it checks"],
  ["test_focal_length_60deg", "Focal length formula for a 60° lens"],
  ["test_height_prior_distance", "Size-prior distance (Eq. 2)"],
  ["test_ground_plane_distance_roundtrip", "Ground-plane distance inverts the projection exactly"],
  ["test_above_horizon_is_infinite", "Points above the horizon give no distance"],
  ["test_fused_distance_reasonable", "Fused estimate within 5% for a consistent scene"],
  ["test_stopping_distance_formula", "Eq. 5 at 72 km/h"],
  ["test_off_track_never_alarms", "Objects beside the track stay CLEAR or MONITOR"],
  ["test_debounce_then_emergency", "Two CAUTION frames, then EMERGENCY"],
  ["test_far_obstacle_is_caution_then_warning", "Distance bands give CAUTION and WARNING"],
  ["test_closing_speed_regression", "Closing speed recovered from distance history"],
  ["test_track_detector_finds_synthetic_rails", "Rails located on a drawn image; overlap test"],
  ["test_person_walking_onto_track_…", "Approach test raises WARNING"],
  ["test_static_bystander_is_not_approaching", "No approach alert for a standing person"],
  ["test_gap_is_zero_on_track_and_positive_beside", "Lateral gap measurement"],
  ["test_new_id_near_lost_track_inherits_debounce", "Re-linking keeps the debounce count"],
], { mono: true }));
add(H2("Test Cases"));
add(...table("System test cases", [2700, 2000, 2200, 1000], [
  ["Input / scenario", "Expected", "Actual", "Result"],
  ["Synthetic: person on track, 30 km/h (d_stop 51.4 m), 1280 px", "WARNING before 51.4 m", "WARNING at 57.3 m, EMERGENCY at 50.0 m", "Pass"],
  ["Synthetic: bystander 4.5 m beside the track", "No alert", "0 alert frames", "Pass"],
  ["Indian EMU, clear track, 1,436 frames", "No CAUTION or higher", "0 alert frames", "Pass"],
  ["Train camera: person crossing at night", "EMERGENCY", "EMERGENCY at 17 m", "Pass"],
  ["Train camera: cyclist approaching a crossing", "Early warning", "WARNING (approaching)", "Pass"],
  ["Train camera: person on the rail for one frame at a level crossing", "WARNING", "CAUTION only", "Fail (detector limit)"],
  ["Tree beside the track, not moving", "No approach alert", "No approach alert after the static-class rule", "Pass"],
  ["Live webcam, 10 km/h, person walks into the centre", "Rising alert, EMERGENCY when close", "EMERGENCY on 111 of 243 frames", "Pass"],
  ["Station CCTV footage (not train-mounted)", "Out of scope", "Rails locked onto fences and platform edges", "Fail (out of scope)"],
  ["Cab video filmed from behind the driver", "Out of scope", "Driver detected as an obstacle", "Fail (out of scope)"],
], { size: 18 }));
add(H2("Problems Found and Fixed"));
add(P("Testing on real footage exposed several problems that synthetic data had not. The table below lists them with the fix adopted; several of them shaped the final design."));
add(...table("Problems found during testing and their fixes", [3000, 2600, 2700], [
  ["Problem observed", "Cause", "Fix"],
  ["Program crashed on the Hough output", "OpenCV 5 returns line segments as (N, 4) instead of (N, 1, 4)", "Reshape the output to (−1, 4)"],
  ["Rail lines locked onto the ballast edge", "Ballast and platform edges are also long steep lines", "Keep only the innermost cluster of segments on each side"],
  ["Fitted rails crossed above the horizon", "Two straight lines always meet; drawing went past the vanishing point", "Stop the corridor just below the rails' intersection"],
  ["Loco pilot detected as an obstacle", "Many 'cab ride' videos are filmed from behind the driver", "Use only front-mounted camera footage; state the assumption"],
  ["Rails detected on fences in station CCTV shots", "Camera not on the train", "Cut the near-miss video to its train-camera part (58 s)"],
  ["Fast people never reached WARNING", "ByteTrack gave a new ID every few frames, resetting history", "Re-linking of new IDs to recently lost tracks"],
  ["People missed in blurred night frames", "Confidence below the general threshold", "Separate, lower threshold (0.25) for persons"],
  ["A 'tree' triggered the approach alert", "Approach test applied to every class", "Static classes (tree, rock, trash) excluded"],
  ["Test mAP looked too good", "46 of 67 test images had near-duplicates in training", "Scene-grouped re-split and re-training"],
], { size: 18 }));

// ---------- 7 Results
add(H1("Results and Discussion"));
add(H2("Detection Accuracy"));
add(P("The first table below gives the results of the fine-tuned YOLOv8n on the original test split of the dataset, and the second compares it with the stock COCO model on the person class of the same 67 images. Fine-tuning more than doubled person AP@0.5, from 0.383 to 0.929. The precision–recall curves and the confusion matrix follow the tables."));
add(...table("Fine-tuned YOLOv8n on the original test split (67 images, 445 boxes)", [1800, 1600, 1600, 1600, 1700], [
  ["Class", "Precision", "Recall", "mAP@0.5", "mAP@0.5:0.95"],
  ["All", "0.938", "0.911", "0.960", "0.565"], ["Animal", "0.893", "0.903", "0.965", "0.552"],
  ["Person", "0.948", "0.815", "0.929", "0.443"], ["Trash", "0.952", "0.935", "0.952", "0.568"], ["Tree", "0.959", "0.991", "0.995", "0.696"],
]));
add(...table("Stock vs fine-tuned model, person class, original test split", [2700, 1400, 1400, 1400, 1400], [
  ["Model", "Precision", "Recall", "AP@0.5", "AP@0.5:0.95"],
  ["YOLOv8n (COCO, stock)", "0.722", "0.316", "0.383", "0.126"],
  ["YOLOv8n (fine-tuned)", "0.948", "0.815", "0.929", "0.443"],
]));
add(...figure(R("results", "figures", "BoxPR_curve_test.png"), 2250, 1500, "Precision–recall curves on the original test split"));
add(...figure(R("results", "figures", "confusion_matrix_normalized.png"), 3000, 2250, "Normalised confusion matrix of the fine-tuned detector"));
add(H3("Re-evaluation on a scene-grouped split"));
if (G) {
  add(P(`Because 46 of the 67 original test images had near-duplicates in training, the figures above overstate generalisation. On the scene-grouped split (${G.split.train} training, ${G.split.valid} validation and ${G.split.test} test images, with no scene shared between splits), the model retrained in the same way gives the results in the table below. ${G.comment}`));
  add(...table("Fine-tuned YOLOv8n on the scene-grouped test split", [1800, 1600, 1600, 1600, 1700],
    [["Class", "Precision", "Recall", "mAP@0.5", "mAP@0.5:0.95"]].concat(G.rows)));
  add(P(`On the same clean test images the stock COCO model reaches only ${G.stock_person[2]} person AP@0.5, against ${G.ft_person[2]} for the fine-tuned model, so fine-tuning still almost triples person accuracy. These clean-split figures are the ones we treat as the result of this project.`));
  add(...table("Stock vs fine-tuned model, person class, scene-grouped test split", [2700, 1400, 1400, 1400, 1400], [
    ["Model", "Precision", "Recall", "AP@0.5", "AP@0.5:0.95"],
    ["YOLOv8n (COCO, stock)"].concat(G.stock_person), ["YOLOv8n (fine-tuned)"].concat(G.ft_person)]));
  add(...figure(R("results", "figures", "BoxPR_curve_grouped_test.png"), 2250, 1500, "Precision–recall curves on the scene-grouped test split"));
  add(...figure(R("results", "figures", "results_grouped.png"), 2400, 1200, "Training and validation curves on the scene-grouped split"));
} else {
  add(P("Because 46 of the 67 original test images had near-duplicates in training, the figures above overstate generalisation. The model is being retrained on a scene-grouped split in which no scene is shared between training and testing; its results will be added here. [PENDING]"));
}
add(H2("Distance Estimation"));
add(P("On the synthetic scene (YOLOv8n, 1280 px input) the mean absolute distance error was 0.33 m (0.9%): 0.09 m between 0 and 20 m, 0.24 m between 20 and 40 m and 0.66 m between 40 and 60 m (figures below). The error grows with distance, as the theory predicts. Because the synthetic scene is rendered with the same camera model that the estimator assumes, this result verifies the implementation rather than real-world accuracy; a tape-measured experiment with a real camera is needed for that."));
add(...figure(R("runs", "synthetic_1280", "eval", "distance_vs_gt.png"), 900, 480, "Estimated and true distance over time on the synthetic scene"));
add(...figure(R("runs", "synthetic_1280", "eval", "distance_error.png"), 900, 480, "Absolute distance error by range"));
add(H2("Alert Timing"));
add(P("The table below shows how input size and model affect detection range and alert timing at 30 km/h. With the nano model at 640 px the person was first detected 21 m away, far inside the 51.4 m stopping distance. Doubling the input size to 1280 px extended the range to 58 m, so the WARNING fired at 57.3 m and the EMERGENCY at 50.0 m, just in time, at the cost of a lower frame rate (see the alert timeline below). The bystander never caused an alert in any configuration."));
add(...table("Synthetic scene at 30 km/h (stopping distance 51.4 m)", [2300, 900, 1300, 1400, 1400, 1000], [
  ["Model, input size", "FPS", "Range (m)", "First WARNING (m)", "First EMERG. (m)", "False alarms"],
  ["YOLOv8n, 640 px*", "13.7", "21.3", "20.0", "20.0", "0"],
  ["YOLOv8s, 640 px", "5.8", "26.7", "26.0", "26.0", "0"],
  ["YOLOv8n, 1280 px", "4.7", "58.0", "57.3", "50.0", "0"],
]));
add(P(I("* Measured before the approach test and re-linking were added.", { size: 20 })));
add(...figure(R("runs", "synthetic_1280", "eval", "risk_timeline.png"), 900, 390, "Alert level against true distance; the dotted line is the stopping distance"));
add(H2("Results on Real Train Footage"));
add(P("Six people-crossing events were labelled in 58 s of train-front camera footage from a news compilation of near misses. The table below counts how many events reached WARNING or EMERGENCY and how many at least reached CAUTION. The approach test and re-linking raised YOLOv8n from 3 to 4 warned events, and YOLOv8s reached 5 of 6, with every event at least producing a horn. The eight YOLOv8s alert frames outside the labelled events were for a car at a level crossing and a person beside the track at night, both arguably real hazards. Because the thresholds were refined while inspecting this clip, these numbers are optimistic and should be confirmed on unseen footage."));
add(...table("Real train-camera clip, six people-crossing events", [2500, 1500, 1500, 1500, 1300], [
  ["Model (640 px)", "Events at WARNING+", "Events at CAUTION+", "Alert frames outside events", "FPS"],
  ["YOLOv8n fine-tuned*", "3 / 6", "3 / 6", "0", "~5.5"],
  ["YOLOv8n COCO*", "3 / 6", "5 / 6", "0", "~11"],
  ["YOLOv8n COCO", "4 / 6", "5 / 6", "0", "~11"],
  ["YOLOv8s COCO", "5 / 6", "6 / 6", "8", "~7.6"],
  ["YOLOv8m COCO*", "3 / 6", "5 / 6", "11", "2.4"],
]));
add(P(I("* Before the approach test and re-linking were added.", { size: 20 })));
add(...figure(R("results", "figures", "train_cam_alerts_grid.jpg"), 1920, 720, "Alerts on real train-camera footage: approaching cyclist (WARNING) and people crossing (EMERGENCY)"));
add(P("On 1,436 frames of an Indian EMU running on a clear multi-track line, neither YOLOv8n nor YOLOv8s raised a single CAUTION, WARNING or EMERGENCY: people and objects on neighbouring tracks and platforms were correctly treated as off the corridor."));
add(...figure(R("results", "figures", "india_emu_clear_track.jpg"), 1280, 720, "Clear track on Indian EMU footage: no alert"));
add(P("An interesting result is that the fine-tuned model, despite its far higher test-set score, missed more people in this unseen footage than the stock COCO models. Together with the near-duplicate finding, this shows that a single test-set number can hide poor generalisation, and that testing on footage from a different source is essential."));
add(H2("Processing Speed"));
add(...table("Processing speed on the laptop CPU", [3300, 2500, 2500], [
  ["Configuration", "Frames per second", "Use"],
  ["YOLOv8n, 640 px", "≈ 11–14", "Fastest; live webcam demo"],
  ["YOLOv8s, 640 px", "≈ 7.6", "Best balance on real footage"],
  ["YOLOv8n, 1280 px", "≈ 4.7–5.6", "Longest range"],
  ["YOLOv8m, 640 px", "2.4", "Too slow for real time on CPU"],
]));
add(...figure(R("runs", "synthetic_1280", "eval", "latency.png"), 900, 480, "Processing latency per frame (YOLOv8n, 1280 px)"));
add(H2("Comparison with Existing Approaches"));
add(...table("Comparison with existing approaches", [2300, 1150, 1150, 1250, 1250, 1200], [
  ["Feature", "Track circuit", "Kavach", "LiDAR / radar", "Rail Vision*", "RailGuard"],
  ["Sees people and animals on track", "No", "No", "Yes", "Yes", "Yes"],
  ["Needs track-side equipment", "Yes", "Yes", "No", "No", "No"],
  ["Hardware cost", "Medium", "High", "High", "Not published", "Low"],
  ["Range beyond 300 m", "N/A", "N/A", "Sensor-dependent", "Yes (up to 2 km)", "No (~60 m)"],
  ["Alert", "Via signals", "Yes, with auto-brake", "Yes", "Driver + control centre", "Yes, 5 levels"],
], { size: 18 }));
add(P(I("* Commercial system [5]; the range is the manufacturer's claim.", { size: 20 })));
add(H2("Discussion: Why Range Is the Limit"));
add(P("A detector needs an object to cover a minimum number of pixels, roughly 25–45 pixels in height for a person in our tests. With a 60° lens the focal length at 640 px input is about 554 px, so a 1.7 m person at 100 m is only about 9 pixels tall and cannot be recognised. The table below compares the detection range we achieved with the stopping distance at different speeds."));
add(...table("Detection range against stopping distance", [2000, 2300, 4000], [
  ["Train speed", "Stopping distance", "Can RailGuard see far enough?"],
  ["30 km/h", "51 m", "Yes, with 1280 px input (range ~58 m)"],
  ["60 km/h", "172 m", "No – warning comes too late to stop, but still gives extra seconds"],
  ["100 km/h", "441 m", "No"],
]));
add(P("Larger models did not solve this; the limit is optical. A narrower lens makes distant objects proportionally larger: with a 6–7° telephoto lens on a 4K camera, a sitting person at 500 m would be about 30 pixels tall. This is consistent with the commercial system in [5], which reaches long ranges by combining long-range visible and infrared optics. On the clean side, the system is already useful at low speeds, in shunting yards, near stations and at level crossings, and it never raised a false alarm for objects beside the track."));

// ---------- 8 Conclusion
add(H1("Conclusion and Future Scope"));
add(H2("Conclusion"));
add(P("This project built RailGuard, a camera-only obstacle detection and collision warning system for locomotives that runs in real time on a laptop CPU. It combines classical rail-corridor extraction, YOLOv8 detection with ByteTrack tracking and track re-linking, monocular distance estimation, an approach test for people about to step onto the track, and a stopping-distance-aware risk engine with five alert levels."));
const conc = (G ? `Fine-tuning raised person detection on railway images from 0.383 to 0.929 AP@0.5 on the original split, and the model reaches ${G.all.map50.toFixed(3)} mAP@0.5 on a clean, scene-grouped split. ` : "Fine-tuning raised person detection on railway images from 0.383 to 0.929 AP@0.5 on the original split. ") + "On ground-truth synthetic data the system warned in time at 30 km/h with a mean distance error of 0.33 m and no false alarm for a bystander; on real train-camera footage it warned for 5 of 6 people-crossing events and stayed silent on 1,436 frames of clear track. The work also showed two lessons that go beyond this project: a dataset split can hide near-duplicates and inflate accuracy, and for a train the limiting factor is how far the camera can see, not how good the detector is.";
add(P(conc));
add(H2("Limitations"));
["Detection range of about 60 m with one wide camera, enough only at low speed.",
  "Straight-line rail fitting struggles on sharp curves.",
  "Small or motion-blurred people at night may be detected for only a frame or two.",
  "Small training dataset, with almost no examples of cars and rocks.",
  "Monocular distance depends on assumed object heights and camera calibration; real-world accuracy has not yet been measured.",
  "Tested on recorded videos and a webcam, not on a running locomotive; the system warns and does not brake."].forEach((t) => add(bullet(t)));
add(H2("Future Scope"));
[["Long-range optics: ", "a wide camera for the near field and curves combined with a telephoto camera on a pan-tilt mount that follows the track, targeting 300–500 m."],
  ["Corridor zoom: ", "a second detection pass on a full-resolution crop around the vanishing point, which should roughly double range on existing cameras."],
  ["Thermal imaging: ", "an infrared camera so that people and animals stand out at night and in fog."],
  ["Sensor fusion: ", "radar for fog and rain, LiDAR for exact distance."],
  ["Unknown obstacles: ", "anomaly detection on the track region, and training data with sitting or lying people and animals."],
  ["Better rail model: ", "a segmentation network trained on RailSem19 for curves and junctions."],
  ["Embedded deployment: ", "an on-board GPU such as NVIDIA Jetson, and integration with Kavach so that confirmed emergencies can assist braking."],
  ["Real-world validation: ", "distance measured against a tape at known distances, and testing on Indian footage of cattle, elephants and level crossings."]].forEach(([h, t]) => add(bullet([B(h), run(t)])));

// ---------- References
add(H1plain("References"));
REFS.forEach((r, i) => add(new Paragraph({
  children: [run(`[${i + 1}]`, { size: 22 }), new TextRun({ children: [new Tab()], font: FONT, size: 22 }), run(r, { size: 22 })],
  tabStops: [{ type: TabStopType.LEFT, position: 567 }], indent: { left: 567, hanging: 567 }, spacing: { after: 100, line: 276 },
})));

// ---------- Appendices
add(H1plain("Appendix A: How to Run the Project"));
add(P("Open a Command Prompt in the project folder. PowerShell blocks the activation script by default, so the virtual environment's Python is called directly."));
const cmds = [
  ["Run on a real train-camera video with a live window (press q to stop):", ".venv\\Scripts\\python.exe run.py --source data/videos/train_cam_people_on_track_demo.mp4 --model yolov8s.pt --show"],
  ["Run the synthetic test with known distances at 30 km/h:", ".venv\\Scripts\\python.exe run.py --source data/synthetic/synthetic.mp4 --speed 30 --imgsz 1280 --show"],
  ["Evaluate that run against ground truth:", ".venv\\Scripts\\python.exe tools/evaluate.py --run runs/synthetic --gt data/synthetic/ground_truth.csv --speed 30"],
  ["Live webcam demonstration at 10 km/h:", ".venv\\Scripts\\python.exe run.py --source 0 --speed 10 --cam-height 1.0 --show"],
  ["Fine-tune the detector:", ".venv\\Scripts\\python.exe train.py --data data/rail_dataset/data.yaml --epochs 30"],
  ["Run the unit tests:", ".venv\\Scripts\\python.exe -m pytest -q tests"],
];
cmds.forEach(([t, c]) => { add(P(t, { after: 40 })); add(code([c])); add(P("", { after: 80 })); });
add(P("Each run writes its output to runs/<name>/: the annotated video, log.csv with every detection, and summary.json with frame rate and alert counts. Useful options are --speed (km/h), --decel (m/s²), --imgsz (640 or 1280), --hfov and --cam-height for the camera, and --model to choose the weights."));
add(H1plain("Appendix B: Division of Work"));
add(...table("Contribution of each team member", [2000, 2100, 2100, 2100], [
  ["", "Himanshu Srivastava", "Anurag Patel", "Siddhank Kashyap"],
  ["Modules", "Risk engine and alerts; pipeline integration and HUD", "Dataset preparation, YOLOv8 fine-tuning, detection and tracking", "Rail detection, distance estimation, synthetic evaluation"],
  ["Report chapters", "1, 4, 5.6–5.7, 8", "Abstract, 2, 3, 5.3–5.4", "5.2, 5.5, 6, 7, appendices"],
  ["Experiments", "Alert logic tests; live demo", "Training and mAP evaluation; dataset re-split", "Synthetic scene; real-video tests"],
  ["Presentation (in order: Anurag, Himanshu, Siddhank)", "Slides 7–12", "Slides 1–6", "Slides 13–17"],
], { size: 18 }));

// ================================================================ DOCUMENT
const footer = (fmt) => new Footer({ children: [new Paragraph({ alignment: AlignmentType.CENTER, children: [new TextRun({ children: [PageNumber.CURRENT], font: FONT, size: 20 })] })] });
const header = new Header({ children: [new Paragraph({ alignment: AlignmentType.RIGHT, children: [run("RailGuard: Obstacle Detection and Collision Warning for Locomotives", { size: 18, italics: true })] })] });
const page = { size: { width: 11906, height: 16838 }, margin: { top: 1440, bottom: 1440, left: 2160, right: 1440, header: 720, footer: 720 } };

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
  const out = process.env.OUT || R("report", "RailGuard_Project_Report.docx");
  fs.writeFileSync(out, buf);
  console.log("written", out, G ? "(with grouped results)" : "(grouped results pending)");
});
