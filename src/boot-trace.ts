// TEMPORARY startup diagnostics for the Android "more than two seconds" investigation.
// Logs each boot milestone to the console and (for the emulator) POSTs it to a host listener on 10.0.2.2.
let t0 = performance.now();
let netCount = 0;

export function trace(label: string): void {
    const ms = Math.round(performance.now() - t0);
    console.log("BOOTTRACE " + label + " ms=" + ms);
    if (netCount < 400) {
        netCount += 1;
        try {
            fetch("http://10.0.2.2:8765/t?m=" + label + ":" + ms, { method: "GET" })
                .then(() => {})
                .catch(() => {});
        } catch (e) {
            // ignore network problems
        }
    }
}
