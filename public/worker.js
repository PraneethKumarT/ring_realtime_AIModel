importScripts("https://cdn.jsdelivr.net/npm/onnxruntime-web/dist/ort.min.js");

ort.env.wasm.wasmPaths = "http://127.0.0.1:8089/";

const sessionOptions = {
    executionProviders: ['cpu'], // Prioritize GPU (WebGL), then WASM, then CPU
};


if (typeof SharedArrayBuffer !== "undefined") {
    ort.env.wasm.numThreads = 4; // Use multi-threading if supported
    console.log("Multithread supported");

} else {
    console.warn("SharedArrayBuffer not supported. Falling back to single-threaded execution.");
}

if (ort.env.wasm.simd) {
    ort.env.wasm.simd = true; // Enable SIMD if supported
    console.log("SIMD supported in this browser.");

} else {
    console.warn("SIMD not supported in this browser.");
}

onmessage = async (event) => {


    const input = event.data;
    console.log("Inpput recieved " + input)
    try {
        const output = await run_model(input);
        postMessage(output);
    } catch (error) {
        console.error("Error during inference:", error);
    }
}

async function run_model(input) {
    console.log("worker started")

    const model = await ort.InferenceSession.create("http://127.0.0.1:8089/yolov11n_bestFire.onnx", sessionOptions);
    input = new ort.Tensor(Float32Array.from(input), [1, 3, 640, 640]);
    const outputs = await model.run({ images: input });
    return outputs["output0"].data;
}