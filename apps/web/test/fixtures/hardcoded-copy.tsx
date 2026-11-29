// Input for test/hardcoded-copy.test.ts: two pieces of hard-coded copy,
// and markup the test must not report.
export function HardcodedCopy({ label }: { label: string }) {
  return (
    <button type="button" aria-label="Close the dialog" title={label}>
      Close
      <span aria-hidden="true"> · </span>
    </button>
  );
}
