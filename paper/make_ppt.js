const path = require("path");
const pptxgen = require("pptxgenjs");
const React = require("react");
const ReactDOMServer = require("react-dom/server");
const sharp = require("sharp");
const fa = require("react-icons/fa");
const gi = require("react-icons/gi");
const { applyTheme } = require("C:/Users/hp/AppData/Local/Claude-Data/anthropicpbc.claude_fnn82j28hfe8t/local-agent-mode-sessions/skills-plugin/d269ec5d-9d94-476d-b061-1c6699b32d7c/0217559c-51a2-477b-ae1f-996ecab8bc43/skills/pptx/scripts/apply_theme.js");

const ROOT = "C:/Users/hp/Documents/sem7/computer_vision_ca";
const IMG = (f) => path.join(ROOT, "paper", f);
const OUT = process.env.OUT || path.join(ROOT, "paper", "RailGuard_Presentation.pptx");

// Railway-signal palette: charcoal dominates, amber accent, signal colours for alert levels.
const THEME = {
  name: "RailGuard Signal",
  headFontFace: "Cambria",
  bodyFontFace: "Calibri",
  colors: {
    dk1: "1B2631", lt1: "FFFFFF", dk2: "4A5568", lt2: "EEF1F4",
    accent1: "F5A623", accent2: "2E9E5B", accent3: "D0021B",
    accent4: "E67E22", accent5: "3A7CA5", accent6: "8E9AAF",
    hlink: "3A7CA5", folHlink: "8E9AAF",
  },
};
const HEX = THEME.colors;

async function icon(Comp, color, size = 256) {
  const svg = ReactDOMServer.renderToStaticMarkup(React.createElement(Comp, { color: "#" + color, size: String(size) }));
  const buf = await sharp(Buffer.from(svg)).png().toBuffer();
  return "image/png;base64," + buf.toString("base64");
}

(async () => {
  const pres = new pptxgen();
  pres.layout = "LAYOUT_WIDE"; // 13.33 x 7.5
  pres.title = "Real-Time Obstacle Detection and Collision Avoidance System for Locomotives";
  pres.author = "Himanshu Srivastava, Anurag Patel, Siddhank Kashyap";
  pres.theme = { headFontFace: THEME.headFontFace, bodyFontFace: THEME.bodyFontFace };
  const C = pres.SchemeColor;

  // ---------------- layouts ----------------
  pres.defineSlideMaster({
    title: "DARK",
    background: { color: C.text1 },
    objects: [
      { placeholder: { options: { name: "title", type: "title", x: 0.8, y: 1.7, w: 11.7, h: 1.9, fontSize: 40, bold: true, color: C.background1, valign: "bottom", margin: 0 }, text: "" } },
      { placeholder: { options: { name: "body", type: "body", x: 0.8, y: 3.9, w: 11.7, h: 2.8, fontSize: 18, color: C.background2, valign: "top", margin: 0 }, text: "" } },
    ],
  });
  pres.defineSlideMaster({
    title: "CONTENT",
    background: { color: C.background1 },
    margin: [0.5, 0.6, 0.6, 0.6],
    objects: [
      { placeholder: { options: { name: "title", type: "title", x: 0.6, y: 0.35, w: 12.1, h: 0.9, fontSize: 32, bold: true, color: C.text1, valign: "middle", margin: 0 }, text: "" } },
      { text: { text: "RailGuard  |  Computer Vision Project", options: { x: 0.6, y: 7.0, w: 6, h: 0.3, fontSize: 10, color: C.accent6, margin: 0 } } },
    ],
    slideNumber: { x: 12.2, y: 7.0, w: 0.5, h: 0.3, fontSize: 10, color: C.accent6, align: "right" },
  });

  const content = (title, section) => {
    const s = pres.addSlide({ masterName: "CONTENT", sectionTitle: section });
    s.addText(title, { placeholder: "title" });
    return s;
  };
  const card = (s, x, y, w, h, name, fill = C.background2) =>
    s.addShape(pres.shapes.ROUNDED_RECTANGLE, { x, y, w, h, fill: { color: fill }, line: { color: fill }, rectRadius: 0.12, objectName: name });
  const circleIcon = (s, data, x, y, d, fill, name) => {
    s.addShape(pres.shapes.OVAL, { x, y, w: d, h: d, fill: { color: fill }, line: { color: fill }, objectName: name + " circle" });
    const p = d * 0.22;
    s.addImage({ data, x: x + p, y: y + p, w: d - 2 * p, h: d - 2 * p, objectName: name + " icon" });
  };
  const txt = (s, text, o) => s.addText(text, Object.assign({ isTextBox: true, fontSize: 16, color: C.text1, margin: 0, valign: "top" }, o));

  const I = {
    walk: await icon(fa.FaWalking, HEX.lt1), cow: await icon(gi.GiCow, HEX.lt1), tree: await icon(fa.FaTree, HEX.lt1),
    camera: await icon(fa.FaVideo, HEX.lt1), road: await icon(fa.FaRoad, HEX.lt1), cross: await icon(fa.FaCrosshairs, HEX.lt1),
    ruler: await icon(fa.FaRulerHorizontal, HEX.lt1), bell: await icon(fa.FaExclamationTriangle, HEX.lt1),
    brain: await icon(fa.FaBrain, HEX.lt1), link: await icon(fa.FaLink, HEX.lt1), id: await icon(fa.FaFingerprint, HEX.lt1),
    moon: await icon(fa.FaMoon, HEX.lt1), eye: await icon(fa.FaEye, HEX.lt1), chip: await icon(fa.FaMicrochip, HEX.lt1),
    db: await icon(fa.FaDatabase, HEX.lt1), curve: await icon(fa.FaBezierCurve, HEX.lt1), train: await icon(fa.FaTrain, HEX.lt1),
  };

  // ---------------- 1. Title ----------------
  pres.addSection({ title: "Introduction" });
  let s = pres.addSlide({ masterName: "DARK", sectionTitle: "Introduction" });
  s.addText("Real-Time Obstacle Detection and Collision Avoidance System for Locomotives", { placeholder: "title" });
  s.addText([
    { text: "Using forward-facing cameras", options: { italic: true, color: C.accent1, breakLine: true } },
    { text: " ", options: { breakLine: true } },
    { text: "Himanshu Srivastava   |   Anurag Patel   |   Siddhank Kashyap", options: { breakLine: true } },
    { text: "Computer Vision Project  |  School of Computer Science and Engineering, LPU  |  Course Instructor: Jobanpreet Singh" },
  ], { placeholder: "body" });
  circleIcon(s, I.train, 11.3, 0.6, 1.2, C.accent1, "Title train");
  s.addNotes("Introduce the team and the topic: a camera on the front of a train that acts as a second pair of eyes for the loco pilot.");

  // ---------------- 2. Problem ----------------
  s = content("Trains cannot stop in time", "Introduction");
  card(s, 0.6, 1.6, 3.6, 2.3, "Stat 60");
  txt(s, "172 m", { x: 0.85, y: 1.8, w: 3.1, h: 1.1, fontSize: 60, bold: true, color: C.accent3, fontFace: "Cambria" });
  txt(s, "to stop at 60 km/h", { x: 0.85, y: 2.95, w: 3.1, h: 0.5, fontSize: 16, color: C.text2 });
  card(s, 4.5, 1.6, 3.6, 2.3, "Stat 100");
  txt(s, "441 m", { x: 4.75, y: 1.8, w: 3.1, h: 1.1, fontSize: 60, bold: true, color: C.accent3, fontFace: "Cambria" });
  txt(s, "to stop at 100 km/h", { x: 4.75, y: 2.95, w: 3.1, h: 0.5, fontSize: 16, color: C.text2 });
  txt(s, "Stopping distance = reaction distance + braking distance (2 s reaction, 1.0 m/s² braking)", { x: 0.6, y: 4.1, w: 7.5, h: 0.6, fontSize: 14, italic: true, color: C.text2 });
  const hz = [[I.walk, "People at crossings", "Unmanned level crossings, people walking on the line"], [I.cow, "Cattle and elephants", "Frequent run-over cases in India"], [I.tree, "Fallen trees, rocks", "Often hidden by night, fog or curves"]];
  hz.forEach(([ic, h, d], i) => {
    const y = 1.6 + i * 1.15;
    circleIcon(s, ic, 8.6, y, 0.8, C.accent3, "Hazard " + i);
    txt(s, h, { x: 9.6, y: y, w: 3.2, h: 0.4, fontSize: 18, bold: true });
    txt(s, d, { x: 9.6, y: y + 0.4, w: 3.2, h: 0.6, fontSize: 14, color: C.text2 });
  });
  card(s, 0.6, 5.2, 12.1, 1.3, "Gap callout", C.text1);
  txt(s, [{ text: "The gap: ", options: { bold: true, color: C.accent1 } }, { text: "Kavach and track circuits protect against other trains. Nothing on the locomotive sees an unexpected obstacle on the track.", options: { color: C.background1 } }],
    { x: 0.95, y: 5.35, w: 11.4, h: 1.0, fontSize: 18, valign: "middle" });
  s.addNotes("By the time the driver sees an obstacle it is usually inside the stopping distance. Existing systems like Kavach handle signals and train-to-train collisions, not obstacles.");

  // ---------------- 3. Objectives ----------------
  s = content("Objectives", "Introduction");
  const obj = [["1", "Find the track", "Locate the rails and build the danger corridor the train will pass through."],
    ["2", "Detect and track obstacles", "Recognise people, animals, vehicles, rocks and trees, and follow each one over time."],
    ["3", "Measure distance", "Estimate how far each obstacle is using a single camera and geometry."],
    ["4", "Decide and alert in real time", "Compare with the stopping distance and tell the driver: horn, slow down or brake."]];
  obj.forEach(([n, h, d], i) => {
    const x = 0.6 + (i % 2) * 6.15, y = 1.6 + Math.floor(i / 2) * 2.55;
    card(s, x, y, 5.95, 2.3, "Objective " + n);
    s.addShape(pres.shapes.OVAL, { x: x + 0.35, y: y + 0.4, w: 0.9, h: 0.9, fill: { color: C.accent1 }, line: { color: C.accent1 }, objectName: "Objective number " + n });
    txt(s, n, { x: x + 0.35, y: y + 0.4, w: 0.9, h: 0.9, fontSize: 28, bold: true, color: C.text1, align: "center", valign: "middle", fontFace: "Cambria" });
    txt(s, h, { x: x + 1.5, y: y + 0.4, w: 4.2, h: 0.5, fontSize: 20, bold: true });
    txt(s, d, { x: x + 1.5, y: y + 0.95, w: 4.2, h: 1.2, fontSize: 16, color: C.text2 });
  });
  s.addNotes("Four objectives, one per stage of the pipeline.");

  // ---------------- 4. Existing systems ----------------
  s = content("Existing systems and their gaps", "Introduction");
  const hdr = (t, hl) => ({ text: t, options: { bold: true, color: C.background1, fill: { color: hl ? C.accent1 : C.text1 } } });
  const cell = (t, hl) => ({ text: t, options: hl ? { bold: true, fill: { color: C.background2 } } : {} });
  const rows = [
    ["Feature", "Track circuit", "Kavach", "LiDAR / radar", "Rail Vision*", "Proposed (ours)"],
    ["Sees people / animals on track", "No", "No", "Yes", "Yes", "Yes"],
    ["Needs track-side equipment", "Yes", "Yes", "No", "No", "No"],
    ["Hardware cost", "Medium", "High", "High", "Not published", "Low (camera + PC)"],
    ["Range beyond 300 m", "N/A", "N/A", "Sensor-dependent", "Yes (up to 2 km)", "No (~60 m now)"],
    ["Alert to driver", "Via signals", "Yes, auto-brake", "Yes", "Driver + control centre", "Yes, 5 levels"],
  ].map((r, ri) => r.map((c, ci) => (ri === 0 ? hdr(c, ci === 5) : cell(c, ci === 5))));
  s.addTable(rows, { x: 0.6, y: 1.6, w: 12.1, colW: [2.9, 1.6, 1.7, 1.8, 2.1, 2.0], fontSize: 14, color: C.text1, border: { type: "solid", pt: 0.75, color: HEX.lt2 }, rowH: 0.62, valign: "middle", margin: [0.06, 0.12, 0.06, 0.12], objectName: "Comparison table" });
  txt(s, "* Rail Vision (Knorr-Bremse partner): visible + infrared cameras with AI; the 2 km range is the manufacturer's claim. It proves the idea works in industry, using long-range sensors that are our future scope.", { x: 0.6, y: 5.6, w: 12.1, h: 0.8, fontSize: 14, italic: true, color: C.text2 });
  s.addNotes("Track circuits detect trains in a block section. Kavach prevents signal passing at danger. LiDAR prototypes are accurate but expensive. Rail Vision, partly owned by Knorr-Bremse, is a commercial camera + thermal system claiming up to 2 km; ours is the low-cost version of the same idea.");

  // ---------------- 5. Proposed system ----------------
  pres.addSection({ title: "Method" });
  s = content("Proposed system: RailGuard", "Method");
  const stages = [[I.camera, "Camera", "Forward-facing video frame"], [I.road, "Rail detection", "CLAHE, Canny, Hough → danger corridor"],
    [I.cross, "Detect + track", "YOLOv8 + ByteTrack + re-linking"], [I.ruler, "Distance", "Size prior + ground plane"], [I.bell, "Risk + alert", "Stopping distance, TTC → 5 levels"]];
  stages.forEach(([ic, h, d], i) => {
    const x = 0.6 + i * 2.5;
    card(s, x, 1.8, 2.1, 3.3, "Stage " + h);
    circleIcon(s, ic, x + 0.55, 2.1, 1.0, i === 4 ? C.accent3 : C.text1, "Stage " + h);
    txt(s, h, { x: x + 0.1, y: 3.3, w: 1.9, h: 0.5, fontSize: 18, bold: true, align: "center" });
    txt(s, d, { x: x + 0.15, y: 3.85, w: 1.8, h: 1.1, fontSize: 14, color: C.text2, align: "center" });
    if (i < 4) s.addShape(pres.shapes.RIGHT_ARROW, { x: x + 2.13, y: 3.25, w: 0.32, h: 0.4, fill: { color: C.accent1 }, line: { color: C.accent1 }, objectName: "Arrow " + i });
  });
  card(s, 0.6, 5.5, 12.1, 1.0, "Pipeline facts", C.text1);
  txt(s, [{ text: "Every frame, in real time: ", options: { bold: true, color: C.accent1 } }, { text: "~7–11 frames per second on a laptop CPU, no GPU and no track-side equipment needed.", options: { color: C.background1 } }],
    { x: 0.95, y: 5.6, w: 11.4, h: 0.8, fontSize: 18, valign: "middle" });
  s.addNotes("Walk left to right. Each stage answers one question: where is the track, what is in front, how far is it, what should the driver do.");

  // ---------------- 6. Rail detection ----------------
  s = content("Step 1: Finding the track", "Method");
  const rsteps = ["CLAHE boosts contrast in dark or hazy frames", "Canny finds edges inside a trapezoid in front of the train", "Hough transform finds straight line segments", "Keep the innermost lines on each side (ignore ballast, platforms)", "Fit each rail, smooth over time", "Widen by 35% → danger corridor up to the vanishing point"];
  rsteps.forEach((t, i) => {
    const y = 1.6 + i * 0.78;
    s.addShape(pres.shapes.OVAL, { x: 0.6, y: y, w: 0.5, h: 0.5, fill: { color: C.accent2 }, line: { color: C.accent2 }, objectName: "Rail step " + (i + 1) });
    txt(s, String(i + 1), { x: 0.6, y: y, w: 0.5, h: 0.5, fontSize: 16, bold: true, color: C.background1, align: "center", valign: "middle" });
    txt(s, t, { x: 1.3, y: y + 0.03, w: 4.6, h: 0.7, fontSize: 16 });
  });
  s.addImage({ path: IMG("fig_emu.jpg"), x: 6.3, y: 1.6, w: 6.4, h: 3.6, objectName: "Rail detection example", altText: "Cyan rail lines and green corridor on Indian EMU footage" });
  txt(s, "Cyan lines = detected rails; green area = danger corridor (Indian EMU footage).", { x: 6.3, y: 5.3, w: 6.4, h: 0.5, fontSize: 12, italic: true, color: C.text2 });
  s.addNotes("Classical computer vision, no training data needed. The innermost-cluster rule stops the fit locking onto ballast edges or neighbouring tracks.");

  // ---------------- 7. Detection and tracking ----------------
  s = content("Step 2: Detecting and tracking obstacles", "Method");
  const det = [[I.brain, "YOLOv8 detector", "One CNN pass finds people, animals, vehicles, rocks, trees and trash. People kept at confidence ≥ 0.25."],
    [I.id, "ByteTrack tracker", "Gives every obstacle an ID (#1, #2 …) so we can measure how fast it is closing in."],
    [I.link, "Re-linking (our addition)", "Fast, blurred people often get a new ID. A new ID near a just-lost track inherits its history."]];
  det.forEach(([ic, h, d], i) => {
    const y = 1.6 + i * 1.6;
    circleIcon(s, ic, 0.6, y, 0.9, C.accent5, "Det " + i);
    txt(s, h, { x: 1.75, y: y, w: 4.2, h: 0.45, fontSize: 18, bold: true });
    txt(s, d, { x: 1.75, y: y + 0.45, w: 4.2, h: 1.05, fontSize: 15, color: C.text2 });
  });
  s.addImage({ path: IMG("fig_night.jpg"), x: 6.3, y: 1.6, w: 6.4, h: 3.6, objectName: "Night emergency example", altText: "Person crossing at night flagged as emergency" });
  txt(s, "Person crossing at night: tracked, 17 m away, EMERGENCY.", { x: 6.3, y: 5.3, w: 6.4, h: 0.5, fontSize: 12, italic: true, color: C.text2 });
  s.addNotes("Tracking matters because one frame tells you where an object is; several frames tell you whether it is coming closer.");

  // ---------------- 8. Distance ----------------
  s = content("Step 3: Distance from a single camera", "Method");
  card(s, 0.6, 1.6, 5.6, 1.5, "Size prior card");
  txt(s, "Size trick", { x: 0.85, y: 1.7, w: 5.1, h: 0.4, fontSize: 18, bold: true, color: C.accent5 });
  txt(s, "D = f × real height ÷ height in pixels", { x: 0.85, y: 2.15, w: 5.1, h: 0.45, fontSize: 18, fontFace: "Cambria", italic: true });
  txt(s, "A 1.7 m person looks smaller when far away", { x: 0.85, y: 2.6, w: 5.1, h: 0.4, fontSize: 14, color: C.text2 });
  card(s, 0.6, 3.3, 5.6, 1.5, "Ground plane card");
  txt(s, "Ground trick", { x: 0.85, y: 3.4, w: 5.1, h: 0.4, fontSize: 18, bold: true, color: C.accent5 });
  txt(s, "D = camera height ÷ tan(pitch + angle to feet)", { x: 0.85, y: 3.85, w: 5.1, h: 0.45, fontSize: 18, fontFace: "Cambria", italic: true });
  txt(s, "Feet lower in the image = closer", { x: 0.85, y: 4.3, w: 5.1, h: 0.4, fontSize: 14, color: C.text2 });
  txt(s, "Both are blended: the ground trick is trusted more up close, the size trick far away.", { x: 0.6, y: 5.0, w: 5.6, h: 0.7, fontSize: 15, color: C.text2 });
  s.addImage({ path: IMG("fig_distance_vs_gt.png"), x: 6.6, y: 1.6, w: 6.1, h: 3.25, objectName: "Distance vs ground truth chart", altText: "Estimated distance tracks the true distance" });
  txt(s, [{ text: "0.33 m", options: { bold: true, fontSize: 36, color: C.accent2, fontFace: "Cambria" } }, { text: "  average error within 60 m (synthetic test)", options: { fontSize: 16, color: C.text2 } }],
    { x: 6.6, y: 5.0, w: 6.1, h: 0.8, valign: "middle" });
  s.addNotes("Be honest: the synthetic scene uses the same camera model, so this proves the maths is right. Real error will be larger.");

  // ---------------- 9. Risk logic ----------------
  s = content("Step 4: Deciding what the driver should do", "Method");
  card(s, 0.6, 1.6, 5.4, 2.0, "Stopping distance card");
  txt(s, "Stopping distance", { x: 0.85, y: 1.7, w: 4.9, h: 0.4, fontSize: 18, bold: true, color: C.accent3 });
  txt(s, "d = v·t + v² ÷ 2a", { x: 0.85, y: 2.15, w: 4.9, h: 0.6, fontSize: 28, fontFace: "Cambria", italic: true });
  txt(s, "speed v, reaction time t, braking a", { x: 0.85, y: 2.85, w: 4.9, h: 0.4, fontSize: 14, color: C.text2 });
  card(s, 0.6, 3.8, 5.4, 1.4, "TTC card");
  txt(s, "Time to collision", { x: 0.85, y: 3.9, w: 4.9, h: 0.4, fontSize: 18, bold: true, color: C.accent3 });
  txt(s, "TTC = distance ÷ closing speed", { x: 0.85, y: 4.35, w: 4.9, h: 0.6, fontSize: 22, fontFace: "Cambria", italic: true });
  txt(s, "Debounce: on track for 3 frames before strong alerts.  Approach test: warns when a person will reach the track within 1.5 s.", { x: 0.6, y: 5.4, w: 5.4, h: 1.0, fontSize: 14, color: C.text2 });
  const lv = [["EMERGENCY", "On track, inside stopping distance", "Emergency brake", C.accent3], ["WARNING", "Within 1.5 × stopping distance, or approaching", "Reduce speed", C.accent4],
    ["CAUTION", "On track but still far", "Sound horn", C.accent1], ["MONITOR", "Touching the corridor edge", "Stay alert", C.accent5], ["CLEAR", "Nothing in the path", "Proceed", C.accent2]];
  lv.forEach(([n, c, a, col], i) => {
    const y = 1.6 + i * 0.97;
    s.addShape(pres.shapes.ROUNDED_RECTANGLE, { x: 6.4, y, w: 2.2, h: 0.8, fill: { color: col }, line: { color: col }, rectRadius: 0.1, objectName: "Level " + n });
    txt(s, n, { x: 6.4, y, w: 2.2, h: 0.8, fontSize: 16, bold: true, color: C.background1, align: "center", valign: "middle" });
    txt(s, c, { x: 8.8, y: y + 0.02, w: 2.6, h: 0.8, fontSize: 14, color: C.text2, valign: "middle" });
    txt(s, a, { x: 11.4, y: y + 0.02, w: 1.3, h: 0.8, fontSize: 14, bold: true, valign: "middle" });
  });
  s.addNotes("Five levels, like railway signals. The highest level over all objects is shown on screen.");

  // ---------------- 10. Dataset ----------------
  pres.addSection({ title: "Results" });
  s = content("Dataset and training", "Results");
  s.addChart(pres.charts.BAR, [{ name: "Training boxes", labels: ["Person", "Tree", "Animal", "Trash", "Car"], values: [1573, 704, 663, 182, 8] }], {
    x: 0.6, y: 1.5, w: 7.2, h: 4.9, barDir: "bar", showTitle: true, title: "Labelled boxes per class (training split)", titleFontSize: 16, titleColor: HEX.dk1, titleFontFace: "+mn-lt",
    chartColors: [HEX.accent5], showValue: true, dataLabelPosition: "outEnd", dataLabelFontSize: 14, dataLabelColor: HEX.dk1, dataLabelFontFace: "+mn-lt",
    catAxisLabelColor: HEX.dk2, catAxisLabelFontSize: 14, catAxisLabelFontFace: "+mn-lt", catAxisOrientation: "maxMin", valAxisHidden: true,
    valGridLine: { style: "none" }, catGridLine: { style: "none" }, showLegend: false, objectName: "Class distribution chart",
  });
  const ds = [["619", "images, split by scene (433 / 124 / 62)"], ["30", "epochs of YOLOv8n fine-tuning on CPU (~1.5 h)"], ["CC BY 4.0", "Roboflow railway obstacle dataset"]];
  ds.forEach(([n, l], i) => {
    const y = 1.6 + i * 1.6;
    card(s, 8.2, y, 4.5, 1.4, "Dataset stat " + i);
    txt(s, n, { x: 8.45, y: y + 0.1, w: 4.0, h: 0.7, fontSize: i === 2 ? 30 : 40, bold: true, color: C.accent5, fontFace: "Cambria", valign: "middle" });
    txt(s, l, { x: 8.45, y: y + 0.8, w: 4.0, h: 0.5, fontSize: 14, color: C.text2 });
  });
  s.addNotes("Cars and rocks are almost absent, which is a dataset limitation we report.");

  // ---------------- 11. Detection results ----------------
  s = content("Detection accuracy: 90.9% mAP", "Results");
  const big = [["90.9%", "mAP@0.5 (clean test set)"], ["89.5%", "Precision"], ["85.4%", "Recall"]];
  big.forEach(([n, l], i) => {
    const y = 1.6 + i * 1.6;
    card(s, 0.6, y, 4.2, 1.4, "Detection stat " + i);
    txt(s, n, { x: 0.85, y: y + 0.1, w: 3.7, h: 0.8, fontSize: 44, bold: true, color: i === 0 ? C.accent2 : C.text1, fontFace: "Cambria", valign: "middle" });
    txt(s, l, { x: 0.85, y: y + 0.9, w: 3.7, h: 0.4, fontSize: 14, color: C.text2 });
  });
  s.addChart(pres.charts.BAR, [
    { name: "Stock YOLOv8n (COCO)", labels: ["AP@0.5", "AP@0.5:0.95"], values: [0.295, 0.072] },
    { name: "Fine-tuned YOLOv8n", labels: ["AP@0.5", "AP@0.5:0.95"], values: [0.859, 0.338] },
  ], {
    x: 5.2, y: 1.5, w: 7.5, h: 4.7, barDir: "col", barGrouping: "clustered", showTitle: true, title: "Person detection on the clean test set: stock vs fine-tuned", titleFontSize: 16, titleColor: HEX.dk1, titleFontFace: "+mn-lt",
    chartColors: [HEX.accent6, HEX.accent2], showValue: true, dataLabelPosition: "outEnd", dataLabelFontSize: 14, dataLabelColor: HEX.dk1, dataLabelFormatCode: "0.00", dataLabelFontFace: "+mn-lt",
    catAxisLabelColor: HEX.dk2, catAxisLabelFontSize: 14, catAxisLabelFontFace: "+mn-lt", valAxisHidden: true, valAxisMaxVal: 1,
    valGridLine: { style: "none" }, catGridLine: { style: "none" }, showLegend: true, legendPos: "b", legendFontSize: 14, legendFontFace: "+mn-lt", legendColor: HEX.dk2, objectName: "Stock vs fine-tuned chart",
  });
  txt(s, "The original split gave 96.0%, but 46 of its 67 test images had near-copies in training. We re-split by scene, so no test scene was seen in training: 90.9% is the honest score.", { x: 0.6, y: 6.3, w: 12.1, h: 0.55, fontSize: 12, italic: true, color: C.text2 });
  s.addNotes("Fine-tuning almost tripled person AP@0.5 on the clean test set, from 0.30 to 0.86. If asked about the 96%: the original dataset split leaked near-duplicate photos into the test set; we found it with perceptual hashing and re-split by scene, which dropped the score by about five points to the honest 90.9%.");

  // ---------------- 12. Synthetic alert timing ----------------
  s = content("Does the warning come in time?", "Results");
  s.addImage({ path: IMG("fig_risk_timeline.png"), x: 0.6, y: 1.6, w: 7.6, h: 3.29, objectName: "Risk timeline", altText: "Alert level rising before the stopping distance" });
  txt(s, "Synthetic test with exact distances: train at 30 km/h, person standing on the track, second person 4.5 m beside it.", { x: 0.6, y: 5.05, w: 7.6, h: 0.8, fontSize: 14, italic: true, color: C.text2 });
  const syn = [["57 m", "first WARNING (stopping distance 51.4 m)", C.accent2], ["0", "false alarms for the bystander", C.accent2], ["21 → 58 m", "detection range, 640 → 1280 px input", C.text1]];
  syn.forEach(([n, l, col], i) => {
    const y = 1.6 + i * 1.6;
    card(s, 8.6, y, 4.1, 1.4, "Synthetic stat " + i);
    txt(s, n, { x: 8.85, y: y + 0.1, w: 3.6, h: 0.8, fontSize: 36, bold: true, color: col, fontFace: "Cambria", valign: "middle" });
    txt(s, l, { x: 8.85, y: y + 0.9, w: 3.6, h: 0.45, fontSize: 14, color: C.text2 });
  });
  s.addNotes("Key finding: range, not accuracy, is the bottleneck. A bigger input doubles range but slows the system.");

  // ---------------- 13. Real footage ----------------
  s = content("Results on real train footage", "Results");
  s.addImage({ path: IMG("fig_grid.jpg"), x: 0.6, y: 1.55, w: 7.4, h: 2.78, objectName: "Real footage alerts", altText: "Six frames of real alerts on train camera footage" });
  txt(s, "Approaching cyclist → WARNING; people crossing by night and day → EMERGENCY.", { x: 0.6, y: 4.4, w: 7.4, h: 0.4, fontSize: 12, italic: true, color: C.text2 });
  card(s, 0.6, 5.0, 7.4, 1.4, "Clear track callout", C.text1);
  txt(s, [{ text: "0 alerts ", options: { bold: true, color: C.accent2, fontSize: 28, fontFace: "Cambria" } }, { text: "on 1,436 frames of clear Indian EMU track", options: { color: C.background1, fontSize: 18 } }],
    { x: 0.9, y: 5.1, w: 6.9, h: 1.2, valign: "middle" });
  s.addChart(pres.charts.BAR, [{ name: "Events warned", labels: ["v8n before", "v8n after", "v8s after", "v8m"], values: [3, 4, 5, 3] }], {
    x: 8.3, y: 1.5, w: 4.4, h: 4.9, barDir: "col", showTitle: true, title: "Crossing events warned (of 6), YOLOv8 models", titleFontSize: 16, titleColor: HEX.dk1, titleFontFace: "+mn-lt",
    chartColors: [HEX.accent6, HEX.accent5, HEX.accent2, HEX.accent6], showValue: true, dataLabelPosition: "outEnd", dataLabelFontSize: 14, dataLabelColor: HEX.dk1, dataLabelFontFace: "+mn-lt",
    catAxisLabelColor: HEX.dk2, catAxisLabelFontSize: 12, catAxisLabelFontFace: "+mn-lt", valAxisHidden: true, valAxisMaxVal: 6, valAxisMinVal: 0,
    valGridLine: { style: "none" }, catGridLine: { style: "none" }, showLegend: false, objectName: "Events warned chart",
  });
  s.addNotes("YOLOv8s with our approach test and re-linking warned for 5 of 6 crossings at about 7.6 FPS. YOLOv8m was too slow at 2.4 FPS.");

  // ---------------- 14. Live demo ----------------
  pres.addSection({ title: "Demo and conclusion" });
  s = content("Live demonstration", "Demo and conclusion");
  const demos = [[I.train, "Real train camera", "People crossing by day and night", ["--source", "data/videos/train_cam_people_on_track_demo.mp4", "--model yolov8s.pt"]],
    [I.eye, "Synthetic test", "Alert rises yellow → orange → red", ["--source data/synthetic/synthetic.mp4", "--speed 30 --imgsz 1280"]],
    [I.road, "Clear Indian track", "Stays green: no false alarms", ["--source data/videos/india_emu_roof_camera.mp4"]],
    [I.camera, "Live webcam", "Walk into the centre, then step aside", ["--source 0 --speed 10 --cam-height 1.0"]]];
  demos.forEach(([ic, h, d, cmd], i) => {
    const x = 0.6 + (i % 2) * 6.15, y = 1.6 + Math.floor(i / 2) * 2.5;
    card(s, x, y, 5.95, 2.25, "Demo " + h);
    circleIcon(s, ic, x + 0.3, y + 0.3, 0.8, C.accent1, "Demo " + i);
    txt(s, h, { x: x + 1.3, y: y + 0.3, w: 4.4, h: 0.45, fontSize: 20, bold: true });
    txt(s, d, { x: x + 1.3, y: y + 0.78, w: 4.4, h: 0.4, fontSize: 15, color: C.text2 });
    const lines = ["python run.py --show"].concat(cmd);
    txt(s, lines.map((l, k) => ({ text: (k ? "  " : "") + l, options: { breakLine: k < lines.length - 1 } })), { x: x + 0.3, y: y + 1.3, w: 5.5, h: 0.85, fontSize: 12, fontFace: "Courier New", color: C.text1 });
  });
  s.addNotes("Run demos 1 and 4 live. Keep the screen recording ready as a backup.");

  // ---------------- 15. Limitations and future ----------------
  s = content("Limitations and future scope", "Demo and conclusion");
  txt(s, "Limitations", { x: 0.6, y: 1.5, w: 5.9, h: 0.5, fontSize: 22, bold: true, color: C.accent3 });
  txt(s, "Future scope", { x: 6.8, y: 1.5, w: 5.9, h: 0.5, fontSize: 22, bold: true, color: C.accent2 });
  const lim = [[I.eye, "Range ~60 m", "Not enough at 100 km/h (441 m)"], [I.curve, "Sharp curves", "Straight-line rail fit"], [I.moon, "Night blur", "Fast people seen for 1–2 frames"], [I.db, "Small dataset", "Few cars and rocks"]];
  const fut = [[I.eye, "Telephoto + wide camera", "Long-range, corridor-focused detection"], [I.moon, "Thermal camera", "Night and fog"], [I.curve, "Rail segmentation", "Train on RailSem19 for curves"], [I.chip, "Jetson + Kavach", "On-board GPU, assisted braking"]];
  const rowsLF = (list, x, col, tag) => list.forEach(([ic, h, d], i) => {
    const y = 2.2 + i * 1.12;
    circleIcon(s, ic, x, y, 0.75, col, tag + i);
    txt(s, h, { x: x + 0.95, y: y - 0.02, w: 4.9, h: 0.4, fontSize: 18, bold: true });
    txt(s, d, { x: x + 0.95, y: y + 0.38, w: 4.9, h: 0.4, fontSize: 14, color: C.text2 });
  });
  rowsLF(lim, 0.6, C.accent3, "Limit ");
  rowsLF(fut, 6.8, C.accent2, "Future ");
  s.addNotes("Being honest about limitations is a strength. Range is the main one.");

  // ---------------- 16. References ----------------
  s = content("Key references", "Demo and conclusion");
  const refs = [
    "J. Redmon et al., \"You only look once: Unified, real-time object detection,\" CVPR, 2016.",
    "G. Jocher, A. Chaurasia, J. Qiu, \"Ultralytics YOLOv8,\" 2023, github.com/ultralytics/ultralytics.",
    "Y. Zhang et al., \"ByteTrack: Multi-object tracking by associating every detection box,\" ECCV, 2022.",
    "R. O. Duda, P. E. Hart, \"Use of the Hough transformation to detect lines and curves in pictures,\" Commun. ACM, 1972.",
    "D. Ristić-Durrant, M. Franke, K. Michels, \"A review of vision-based on-board obstacle detection and distance estimation in railways,\" Sensors, 2021.",
    "O. Zendel et al., \"RailSem19: A dataset for semantic rail scene understanding,\" CVPR Workshops, 2019.",
    "Railway Research, \"Railway track obstacle detection dataset,\" Roboflow Universe, CC BY 4.0, 2025.",
    "Knorr-Bremse, \"Environment observation\" (Rail Vision), product page, rail.knorr-bremse.com, accessed Nov. 2026.",
  ];
  txt(s, refs.map((r, i) => ({ text: `[${i + 1}]  ${r}`, options: { breakLine: i < refs.length - 1, paraSpaceAfter: 10 } })), { x: 0.6, y: 1.6, w: 12.1, h: 5.0, fontSize: 15, color: C.text2 });
  s.addNotes("Full reference list is in the research paper.");

  // ---------------- 17. Conclusion ----------------
  s = pres.addSlide({ masterName: "DARK", sectionTitle: "Demo and conclusion" });
  s.addText("A second pair of eyes for the loco pilot", { placeholder: "title" });
  s.addText([
    { text: "Camera-only pipeline running in real time on a laptop CPU", options: { bullet: true, breakLine: true } },
    { text: "91% mAP detector on a clean test split; warns for 5 of 6 real crossings, silent on clear track", options: { bullet: true, breakLine: true } },
    { text: "Next step: longer range with telephoto and thermal cameras", options: { bullet: true, breakLine: true } },
    { text: " ", options: { breakLine: true } },
    { text: "Thank you. Questions?", options: { bold: true, color: C.accent1, fontSize: 24 } },
  ], { placeholder: "body" });
  s.addNotes("Close with the three takeaways and invite questions.");

  await pres.writeFile({ fileName: OUT });
  await applyTheme(OUT, THEME);
  console.log("written", OUT);
})().catch((e) => { console.error(e); process.exit(1); });
