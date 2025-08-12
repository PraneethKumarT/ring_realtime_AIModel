let interval;
let frameCount = 0; // Counter for processed frames
let detectionHistory = []; // Stores true/false for the last 100 frames
const MAX_FRAMES = 10;    // Track last 100 frames
const THRESHOLD = 0.8;     // 80% threshold
let previousFireArea = 0;  // Tracks total fire area in the previous frame


//These variables are for fire area tracking
let fireAreasHistory = []; // Array to store total fire area for the last x frames
let fireAreaIncreaseHistory = []; // Boolean array to track increases
const MAX_FRAMES_HISTORY = 10; // Number of frames to track for fire area changes
const AREA_INCREASE_PERCENT = 0.5; // 50% of frames threshold for increasing fire area


const worker = new Worker("worker.js");
let boxes = [];
let busy = false;

function prepare_input(img) {
    if (img.videoWidth === 0 || img.videoHeight === 0) {
        console.warn("Video dimensions are not ready yet.");
        return null; // Skip processing if dimensions are invalid
    }


    const canvas = document.createElement("canvas");
    canvas.width = 640;
    canvas.height = 640;
    const context = canvas.getContext("2d");
    context.drawImage(img, 0, 0, 640, 640);

    const data = context.getImageData(0, 0, 640, 640).data;
    const red = [], green = [], blue = [];
    for (let index = 0; index < data.length; index += 4) {
        red.push(data[index] / 255);
        green.push(data[index + 1] / 255);
        blue.push(data[index + 2] / 255);
    }
    return [...red, ...green, ...blue];
}




// async function run_model(input) {
//     const model = await ort.InferenceSession.create("http://127.0.0.1:8082");
//     input = new ort.Tensor(Float32Array.from(input), [1, 3, 640, 640]);
//     const outputs = await model.run({ images: input });
//     return outputs["output0"].data;
// }

function process_output(output, img_width, img_height) {
    let boxes = [];
    let fireCount = 0;   // Counter for Fire detections
    let smokeCount = 0;  // Counter for Smoke detections
    let totalFireArea = 0; // Total fire area in the current frame

    for (let index = 0; index < 8400; index++) {
        const [class_id, prob] = [...Array(3).keys()]
            .map(col => [col, output[8400 * (col + 4) + index]])
            .reduce((accum, item) => item[1] > accum[1] ? item : accum, [0, 0]);
        if (prob < 0.2) {
            continue;
        }
        const label = yolo_classes[class_id];
        const xc = output[index];
        const yc = output[8400 + index];
        const w = output[2 * 8400 + index];
        const h = output[3 * 8400 + index];
        const x1 = (xc - w / 2) / 640 * img_width;
        const y1 = (yc - h / 2) / 640 * img_height;
        const x2 = (xc + w / 2) / 640 * img_width;
        const y2 = (yc + h / 2) / 640 * img_height;
        boxes.push([x1, y1, x2, y2, label, prob]);
        if (label === "Fire") {
            fireCount++;
            const fireArea = (x2 - x1) * (y2 - y1); // Calculate fire box area
            totalFireArea += fireArea;             // Accumulate total fire area
        } else if (label === "Smoke") {
            const smokeArea = (x2 - x1) * (y2 - y1); // Calculate fire box area
            totalFireArea += smokeArea;             // Accumulate total fire area
            smokeCount++;
        }
    }

    // Track fire/smoke detection in history
    const isDetected = fireCount > 0 || smokeCount > 0;
    detectionHistory.push(isDetected);


    // Update fire area history and increase history
    if (fireAreasHistory.length > 0) {
        const lastFireArea = fireAreasHistory[fireAreasHistory.length - 1];
        fireAreaIncreaseHistory.push(totalFireArea > lastFireArea); // Push true if increased
    } else {
        fireAreaIncreaseHistory.push(false); // No increase for the first frame
    }


    fireAreasHistory.push(totalFireArea);

    if (fireAreasHistory.length > MAX_FRAMES_HISTORY) {
        fireAreasHistory.shift(); // Remove the oldest entry
        fireAreaIncreaseHistory.shift(); // Remove the oldest increase status
    }

    // Check if fire area increased in x% of the frames
    const increaseCount = fireAreaIncreaseHistory.filter(increase => increase).length;
    const increaseRate = increaseCount / fireAreaIncreaseHistory.length;

    console.log(" fireAreasHistory " + fireAreasHistory)
    console.log("increaseCount " + increaseCount)



    // Maintain the history size
    if (detectionHistory.length > MAX_FRAMES) {
        detectionHistory.shift(); // Remove oldest entry
    }


    console.log(" detectionHistory " + detectionHistory)
    console.log("detection count " + detectionHistory.filter(detected => detected).length)

    const detectionRate = detectionHistory.filter(detected => detected).length / detectionHistory.length;
    if (detectionRate >= THRESHOLD && increaseRate >= AREA_INCREASE_PERCENT) {
        console.log("Serious fire detected! 80% of the last 10 frames contain fire or smoke.");
    }



    boxes = boxes.sort((box1, box2) => box2[5] - box1[5])
    console.log("boxes ", boxes)

    const result = [];
    while (boxes.length > 0) {
        result.push(boxes[0]);
        boxes = boxes.filter(box => iou(boxes[0], box) < 0.7);
    }
    console.log(`Fire Count: ${fireCount}, Smoke Count: ${smokeCount}`);

    return result;
}



function iou(box1, box2) {
    return intersection(box1, box2) / union(box1, box2);
}

function union(box1, box2) {
    const [box1_x1, box1_y1, box1_x2, box1_y2] = box1;
    const [box2_x1, box2_y1, box2_x2, box2_y2] = box2;
    const box1_area = (box1_x2 - box1_x1) * (box1_y2 - box1_y1)
    const box2_area = (box2_x2 - box2_x1) * (box2_y2 - box2_y1)
    return box1_area + box2_area - intersection(box1, box2)
}

function intersection(box1, box2) {
    const [box1_x1, box1_y1, box1_x2, box1_y2] = box1;
    const [box2_x1, box2_y1, box2_x2, box2_y2] = box2;
    const x1 = Math.max(box1_x1, box2_x1);
    const y1 = Math.max(box1_y1, box2_y1);
    const x2 = Math.min(box1_x2, box2_x2);
    const y2 = Math.min(box1_y2, box2_y2);
    return (x2 - x1) * (y2 - y1)
}

const yolo_classes = ["Fire", "Smoke", "Other"]



function draw_boxes(canvas, boxes) {

    const ctx = canvas.getContext("2d");

    ctx.strokeStyle = "#00FF00";
    ctx.lineWidth = 3;
    ctx.font = "18px serif";

    boxes.forEach(([x1, y1, x2, y2, label]) => {
        console.log("Drawing boxes")

        ctx.strokeRect(x1, y1, x2 - x1, y2 - y1);
        ctx.fillStyle = "#00ff00";
        const width = ctx.measureText(label).width;
        ctx.fillRect(x1, y1, width + 10, 25);
        ctx.fillStyle = "#000000";
        ctx.fillText(label, x1, y1 + 18);
    });
}

worker.onmessage = (event) => {
    const output = event.data;
    const canvas = document.querySelector("canvas");
    boxes = process_output(output, canvas.width, canvas.height);
    if (boxes.length >= 0)
        draw_boxes(canvas, boxes);
    busy = false;
};

document.addEventListener("DOMContentLoaded", function () {
    const LIVE_STREAM_URL = "output/stream.m3u8",
        video = document.getElementById("video"),
        canvas = document.getElementById("overlayCanvas"),
        context = canvas.getContext("2d");

    let interval;

    document.body.appendChild(canvas);
    canvas.style.display = "block"; // Make sure canvas is visible

    if (Hls.isSupported()) {
        const hls = new Hls({ liveDurationInfinity: true });
        hls.loadSource(LIVE_STREAM_URL);
        hls.attachMedia(video);
        hls.on(Hls.Events.MANIFEST_PARSED, function () {
            video.play();
        });
    } else if (video.canPlayType("application/vnd.apple.mpegurl")) {
        video.src = LIVE_STREAM_URL;
        video.addEventListener("loadedmetadata", function () {
            video.play();
        });
    }

    video.addEventListener("play", () => {
        canvas.width = video.videoWidth;
        canvas.height = video.videoHeight;
        canvas.style.width = video.clientWidth + "px";
        canvas.style.height = video.clientHeight + "px";
        interval = setInterval(() => {
            if (video.videoWidth === 0 || video.videoHeight === 0) {
                console.warn("Video dimensions not ready yet. Skipping frame.");
                return;
            }

            ctx = canvas.getContext("2d");
            // const testBoxes = [
            //     [50, 50, 200, 200, "Fire"],
            //     [250, 100, 400, 300, "Smoke"],
            //     [100, 300, 300, 500, "Other"]
            // ];



            context.drawImage(video, 0, 0);

            draw_boxes(canvas, boxes);

            console.log("start");

            // Ensure draw_boxes and prepare_input are defined before calling

            const input = prepare_input(canvas);
            if (!busy) {
                worker.postMessage(input);
                busy = true;
            }

        }, 30);
    });
});
