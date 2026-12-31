import { readFileSync } from "node:fs"
import { resolve } from "node:path"

const root = resolve(import.meta.dirname, "../..")
const semverPattern = /^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)$/

const version = readFileSync(resolve(root, "VERSION"), "utf8").trim()
if (!semverPattern.test(version)) {
  console.error(`Invalid SemVer in VERSION: "${version}"`)
  process.exit(1)
}

const manifest = JSON.parse(
  readFileSync(resolve(root, ".release-please-manifest.json"), "utf8"),
)
const spaPkg = JSON.parse(
  readFileSync(resolve(root, "spa/package.json"), "utf8"),
)
const apiPlatformYaml = readFileSync(
  resolve(root, "api/config/packages/api_platform.yaml"),
  "utf8",
)
const apiVersionMatch = apiPlatformYaml.match(
  /^\s*version:\s*([^\s#]+)\s+#\s*x-release-please-version\s*$/m,
)

const errors = []

if (manifest["."] !== version) {
  errors.push(
    `.release-please-manifest.json ("${manifest["."]}") !== VERSION ("${version}")`,
  )
}

if (spaPkg.version !== version) {
  errors.push(`spa/package.json ("${spaPkg.version}") !== VERSION ("${version}")`)
}

if (!apiVersionMatch) {
  errors.push(
    `api/config/packages/api_platform.yaml is missing "version: <semver> # x-release-please-version"`,
  )
} else if (apiVersionMatch[1] !== version) {
  errors.push(
    `api/config/packages/api_platform.yaml ("${apiVersionMatch[1]}") !== VERSION ("${version}")`,
  )
}

if (errors.length > 0) {
  console.error("Version synchronization check failed:")
  for (const err of errors) {
    console.error(`  - ${err}`)
  }
  process.exit(1)
}

console.log(`All version files are synchronized at ${version}.`)
