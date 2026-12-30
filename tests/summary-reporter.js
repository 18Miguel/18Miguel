import { basename } from "node:path"

// Writes the test results as Markdown, for the summary page of a GitHub Actions run.
export default async function* reportSummary(events) {
  const files = new Map()
  const failures = []

  for await (const { type, data } of events) {
    if (type !== "test:pass" && type !== "test:fail") continue
    const file = data.file ? basename(data.file) : "Unknown file"
    const results = files.get(file) ?? { passed: 0, failed: 0, skipped: 0 }
    files.set(file, results)

    // A todo test is allowed to fail, so like Node it counts as neither.
    if (data.skip !== undefined || data.todo !== undefined) results.skipped++
    else if (type === "test:pass") results.passed++
    else {
      results.failed++
      failures.push({ file, name: data.name, error: data.details.error })
    }
  }

  const count = (key) => [...files.values()].reduce((total, results) => total + results[key], 0)
  const title = failures.length ? `❌ ${failures.length} failed` : files.size ? "✅ All tests passed" : "⚠️ No tests ran"

  yield `## ${title}\n\n`
  yield "| File | Passed | Failed | Skipped |\n| --- | ---: | ---: | ---: |\n"
  for (const [file, { passed, failed, skipped }] of files) yield `| ${file} | ${passed} | ${failed} | ${skipped} |\n`
  yield `| **Total** | **${count("passed")}** | **${count("failed")}** | **${count("skipped")}** |\n`

  for (const { file, name, error } of failures) {
    const message = error?.cause?.message ?? error?.message ?? String(error)
    yield `\n### ${name}\n\n${file}\n\n~~~~text\n${message}\n~~~~\n`
  }
}
