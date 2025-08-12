const { RingApi } = require("ring-client-api");
const express = require("express");
const path = require("path");
const fs = require("fs");
/**
 * This example creates an hls stream which is viewable in a browser
 * It also starts a web app to view the stream at http://localhost:3000
 **/

async function example() {
    const ringApi = new RingApi({
        // Replace with your refresh token
        refreshToken:
            "eyJydCI6ImV5SmhiR2NpT2lKU1V6STFOaUlzSW1wcmRTSTZJaTl2WVhWMGFDOXBiblJsY201aGJDOXFkMnR6SWl3aWEybGtJam9pWkRjMFlqTmhNV1VpTENKMGVYQWlPaUpLVjFRaWZRLmV5SnBZWFFpT2pFM05EQXlNRE0yTVRjc0ltbHpjeUk2SWxKcGJtZFBZWFYwYUZObGNuWnBZMlV0Y0hKdlpEcDFjeTFsWVhOMExURTZOREF3TWpabFlUUWlMQ0p2YVdGMElqb3hOelF3TWpBek5qRTNMQ0p5WldaeVpYTm9YMk5wWkNJNkluSnBibWRmYjJabWFXTnBZV3hmWVc1a2NtOXBaQ0lzSW5KbFpuSmxjMmhmYzJOdmNHVnpJanBiSW1Oc2FXVnVkQ0pkTENKeVpXWnlaWE5vWDNWelpYSmZhV1FpT2pFeE9UTTBNRGcyT0N3aWNtNWtJam9pTWpac04weEdhM0pXVGlJc0luTmxjM05wYjI1ZmFXUWlPaUkzT1RReU1UUXdNUzFqTURCbExUUXlNekV0T0RBNFppMDBaRFV5Wm1NMU5UWmxOMllpTENKMGVYQmxJam9pY21WbWNtVnphQzEwYjJ0bGJpSjkuU1Bta2RaV29jbUtPVWRTd0VwdzltekJkNDA0ei1GcXJxWGV2U2tIeXktYk1Ed3NYa3JuU0pYT29yX2pvNWExZ0w0N1Rzc1RUVHVDb0s5ZExYdC1iOWxtbGhDOHhRUjU2TThZQWs3cmVQWmNBMFY2MHBhdExwNjZ3bEtMbWl4QW04M3lDZWZXLWJZRGI1cl9tcGVHUTZsak93TXBrdzdrSHY0Ym9hZm9ZbGkyZnNWLWhHRWtZS2lKTlU3Qld2SVpKd1hUQjk1N3VTVEs3aWxGQ19SRmxhYlc1WDl5bkdpRjFCRXFPYjBtaHBnVE0weUpsa3pzNmliODZRbk1iZkVWcnNWRUxMZ2V1dHUxcGJmOUtST0ZfQ0NfVW9HNENVWE53ZWZlU2ZSc1lUXzJmMHNIc2xJWXpkbkxYZDVxaHRocUZNbC1YSGNiMU1oRDl5bDRDQWxrR0lBIiwiaGlkIjoiOWQ5ODIwNDMtODA5Zi01YjFiLTk5NzUtNzI5NzhkODQ2ZjBjIn0=",
        debug: true,
    });

    const [camera] = await ringApi.getCameras();

    if (!camera) {
        console.log("No cameras found");
        return;
    }

    const app = express();
    const __dirname = path.resolve(); // Use path.resolve() for the equivalent of __dirname
    const publicOutputDirectory = path.join(__dirname, "public/output");

    app.use("/", express.static(path.join(__dirname, "public")));
    app.listen(3000, () => {
        console.log(
            "Listening on port 3000.  Go to http://localhost:3000 in your browser"
        );
    });

    // Check if the directory exists
    if (!fs.existsSync(publicOutputDirectory)) {
        await fs.promises.mkdir(publicOutputDirectory);
    }

    const call = await camera.streamVideo({
        output: [
            "-preset",
            "veryfast",
            "-g",
            "25",
            "-sc_threshold",
            "0",
            "-f",
            "hls",
            "-hls_time",
            "2",
            "-hls_list_size",
            "6",
            "-hls_flags",
            "delete_segments",
            path.join(publicOutputDirectory, "stream.m3u8"),
        ],
    });

    call.onCallEnded.subscribe(() => {
        console.log("Call has ended");
        process.exit();
    });

    setTimeout(function () {
        console.log("Stopping call...");
        call.stop();
    }, 5 * 60 * 1000); // Stop after 5 minutes.
}

example().catch((e) => {
    console.error(e);
    process.exit(1);
});
