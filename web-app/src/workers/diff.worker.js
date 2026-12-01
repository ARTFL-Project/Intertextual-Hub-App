import DiffMatchPatch from "diff-match-patch";

self.addEventListener("message", (event) => {
    const differ = new DiffMatchPatch();
    differ.Diff_Timeout = 0;
    const diffs = differ.diff_main(event.data[0], event.data[1]);
    differ.diff_cleanupSemantic(diffs);
    self.postMessage(diffs.map(([op, text]) => [op, text]));
});
